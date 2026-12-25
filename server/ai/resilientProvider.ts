import {
  AIProvider,
  AIOptions,
  AIChatMessage,
  AIChatResponse,
  safeParseAndRepairJSON,
} from './AIProvider';
import { OpenRouterProvider, resolveOpenRouterModel } from './openrouter';
import { GeminiProvider } from './geminiProvider';
import { XKiroProvider } from './xkiroProvider';
import { recordAiCall, captureError } from '../measurement';
import { estimateTokens } from '../aiPricing';

/**
 * Phase 3 cost metering: every provider attempt (including failovers) is
 * recorded per feature/user/day. Real usage is used when the provider
 * returns it (chat on OpenRouter/xKiro); otherwise tokens are estimated
 * from text length and flagged estimated=true.
 */
async function metered<T>(
  provider: AIProvider,
  method: string,
  inputText: string,
  extraInputTokens: number,
  run: () => Promise<T>,
  extract: (result: T) => { outputText: string; model?: string; usage?: { promptTokens?: number; completionTokens?: number } }
): Promise<T> {
  const started = Date.now();
  try {
    const result = await run();
    const { outputText, model, usage } = extract(result);
    const hasUsage = typeof usage?.promptTokens === 'number' || typeof usage?.completionTokens === 'number';
    recordAiCall({
      provider: provider.providerName,
      model: model || provider.defaultModel,
      inputTokens: hasUsage ? (usage?.promptTokens ?? estimateTokens(inputText)) : estimateTokens(inputText) + extraInputTokens,
      outputTokens: hasUsage ? (usage?.completionTokens ?? estimateTokens(outputText)) : estimateTokens(outputText),
      estimated: !hasUsage,
      success: true,
      durationMs: Date.now() - started,
    });
    return result;
  } catch (err) {
    recordAiCall({
      provider: provider.providerName,
      model: provider.defaultModel,
      inputTokens: estimateTokens(inputText) + extraInputTokens,
      outputTokens: 0,
      estimated: true,
      success: false,
      durationMs: Date.now() - started,
    });
    captureError(err, { type: 'ai_provider_error', feature: method });
    throw err;
  }
}

const messagesText = (messages: AIChatMessage[]) => messages.map((m) => m.content).join('\n');

/** Truncated, secret-scrubbed provider error reason for logs. */
export function providerErrorReason(err: any): string {
  const raw = String(err?.message || err || 'unknown error');
  return raw
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [redacted]')
    .replace(/\b(sk-[A-Za-z0-9_-]{8,}|AIza[A-Za-z0-9_-]{8,})\b/g, '[redacted]')
    .replace(/\s+/g, ' ')
    .slice(0, 300);
}

function logProviderFailure(provider: string, method: string, err: any, switching: boolean): void {
  console.log(
    `[AI Orchestrator] ${provider} ${method} failed: ${providerErrorReason(err)}${switching ? ' — switching to next provider' : ''}`
  );
}

export type AIProviderName = 'xkiro' | 'openrouter' | 'gemini';
export type AITaskKind = 'text' | 'vision';

/**
 * Route by task:
 * - text/structured/stream/chat (blueprint, titles, hooks): xKiro first
 *   (Mistral Large = trusted accuracy), then pinned OpenRouter Mistral
 *   Large, then Gemini.
 * - vision (thumbnails, storyboard frames): Gemini first (reliable
 *   vision), then OpenRouter Gemini Flash, then xKiro vision last.
 * A forced provider goes first, remaining providers follow in task order.
 */
export function providerOrderForTask(kind: AITaskKind, forced?: AIProviderName): AIProviderName[] {
  const base: AIProviderName[] =
    kind === 'vision' ? ['gemini', 'openrouter', 'xkiro'] : ['xkiro', 'openrouter', 'gemini'];
  if (!forced) return base;
  return [forced, ...base.filter((n) => n !== forced)];
}

export function isRateLimitOrQuotaError(err: any): boolean {
  if (!err) return false;
  const msg = (err.message || String(err)).toLowerCase();
  const status = err.status || err.statusCode || err.code;

  if (
    status === 429 ||
    status === '429' ||
    status === 'RESOURCE_EXHAUSTED' ||
    status === 503 ||
    status === '503' ||
    status === 'UNAVAILABLE'
  ) {
    return true;
  }

  return (
    msg.includes('429') ||
    msg.includes('503') ||
    msg.includes('resource_exhausted') ||
    msg.includes('high demand') ||
    msg.includes('spikes in demand') ||
    msg.includes('rate limit') ||
    msg.includes('free-models-per-day') ||
    msg.includes('add 10 credits') ||
    msg.includes('exceeded your current quota') ||
    msg.includes('quota') ||
    msg.includes('too many requests') ||
    msg.includes('overloaded') ||
    msg.includes('capacity') ||
    msg.includes('rate_limit_exceeded')
  );
}

const providerCooldownUntil = new Map<string, number>();

function markProviderCooldown(providerName: string, err: any) {
  if (isRateLimitOrQuotaError(err)) {
    const msg = String(err?.message || err).toLowerCase();
    const isDailyQuota =
      msg.includes('generaterequestsperday') ||
      msg.includes('per day') ||
      msg.includes('free_tier_requests') ||
      msg.includes('free-models-per-day');
    providerCooldownUntil.set(providerName, Date.now() + (isDailyQuota ? 15 * 60_000 : 60_000));
  }
}

export function isRecoverableProviderError(err: any): boolean {
  if (!err) return false;
  if (isRateLimitOrQuotaError(err)) return true;

  const msg = (err.message || String(err)).toLowerCase();
  return (
    msg.includes('unauthorized') ||
    msg.includes('authentication failed') ||
    msg.includes('invalid api key') ||
    msg.includes('not configured') ||
    msg.includes('model unavailable') ||
    msg.includes('unavailable') ||
    msg.includes('does not exist') ||
    msg.includes('not found') ||
    msg.includes('empty content') ||
    msg.includes('empty or invalid text') ||
    msg.includes('403') ||
    msg.includes('404') ||
    msg.includes('503') ||
    msg.includes('502') ||
    msg.includes('500') ||
    msg.includes('fetch failed') ||
    msg.includes('econnrefused') ||
    msg.includes('timeout') ||
    msg.includes('aborted')
  );
}

/**
 * Resilient Multi-Provider Orchestrator
 * Routes by task (see providerOrderForTask): text xKiro -> OpenRouter ->
 * Gemini; vision Gemini -> OpenRouter -> xKiro. Automatic 60s cooldown
 * on quota errors; every failure logs provider, method and reason.
 */
export class ResilientAIProvider implements AIProvider {
  readonly providerName: string;
  readonly defaultModel: string;
  private forcedProviderName?: 'openrouter' | 'gemini' | 'xkiro';

  constructor(forcedProvider?: 'openrouter' | 'gemini' | 'xkiro') {
    this.forcedProviderName = forcedProvider;
    const hasXKiro = Boolean(
      (process.env.XKIRO_API_KEY && process.env.XKIRO_API_KEY.trim().length > 0) ||
      (process.env.X_KIRO_API_KEY && process.env.X_KIRO_API_KEY.trim().length > 0)
    );
    const rawXKiroModel = process.env.XKIRO_MODEL || '';
    const validXKiroModel = rawXKiroModel.includes('/') ? rawXKiroModel : 'mistralai/mistral-large-2512';

    if (forcedProvider) {
      this.providerName = forcedProvider;
      this.defaultModel = forcedProvider === 'openrouter'
        ? resolveOpenRouterModel(process.env.OPENROUTER_MODEL)
        : forcedProvider === 'xkiro' 
          ? validXKiroModel 
          : 'gemini-4-hydrogen';
    } else if (hasXKiro) {
      this.providerName = 'xkiro';
      this.defaultModel = validXKiroModel;
    } else {
      this.providerName = 'gemini';
      this.defaultModel = 'gemini-4-hydrogen';
    }
  }

  private getProviderChain(kind: AITaskKind = 'text'): AIProvider[] {
    const configured: Record<AIProviderName, boolean> = {
      gemini: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0),
      openrouter: Boolean(process.env.OPENROUTER_API_KEY && process.env.OPENROUTER_API_KEY.trim().length > 0),
      xkiro: Boolean(
        (process.env.XKIRO_API_KEY && process.env.XKIRO_API_KEY.trim().length > 0) ||
        (process.env.X_KIRO_API_KEY && process.env.X_KIRO_API_KEY.trim().length > 0)
      ),
    };
    const make = (name: AIProviderName): AIProvider =>
      name === 'xkiro' ? new XKiroProvider() : name === 'openrouter' ? new OpenRouterProvider() : new GeminiProvider();

    const chain = providerOrderForTask(kind, this.forcedProviderName)
      .filter((name) => configured[name])
      .map(make);

    // Fallback safety if none configured so error surfaces cleanly
    if (chain.length === 0) {
      chain.push(new GeminiProvider());
    }

    const now = Date.now();
    const ready = chain.filter((p) => (providerCooldownUntil.get(p.providerName) || 0) <= now);
    const cooling = chain.filter((p) => (providerCooldownUntil.get(p.providerName) || 0) > now);
    return [...ready, ...cooling];
  }

  async generateText(prompt: string, options?: AIOptions): Promise<string> {
    const chain = this.getProviderChain('text');
    let lastError: any = null;

    for (const provider of chain) {
      try {
        return await metered(provider, 'generateText', (options?.systemPrompt || '') + prompt, 0, () => provider.generateText(prompt, options), (text) => ({ outputText: text }));
      } catch (err: any) {
        lastError = err;
        markProviderCooldown(provider.providerName, err);
        const recoverable = isRecoverableProviderError(err);
        logProviderFailure(provider.providerName, 'generateText', err, recoverable);
        if (recoverable) continue;
      }
    }

    throw lastError || new Error('All AI providers exhausted.');
  }

  async generateStructured<T>(
    prompt: string,
    schemaDescription?: string,
    options?: AIOptions
  ): Promise<T> {
    const chain = this.getProviderChain('text');
    let lastError: any = null;

    for (const provider of chain) {
      try {
        return await metered(provider, 'generateStructured', (options?.systemPrompt || '') + prompt + (schemaDescription || ''), 0, () => provider.generateStructured<T>(prompt, schemaDescription, options), (value) => ({ outputText: JSON.stringify(value ?? '') }));
      } catch (err: any) {
        lastError = err;
        markProviderCooldown(provider.providerName, err);
        // Structured output: always try the next provider (a malformed-JSON
        // failure on one model often succeeds on another).
        logProviderFailure(provider.providerName, 'generateStructured', err, true);
      }
    }

    throw lastError || new Error('All AI providers failed for structured generation.');
  }

  async streamText(
    prompt: string,
    onChunk: (chunk: string) => void,
    options?: AIOptions
  ): Promise<string> {
    const chain = this.getProviderChain('text');
    let lastError: any = null;

    for (const provider of chain) {
      try {
        return await metered(provider, 'streamText', (options?.systemPrompt || '') + prompt, 0, () => provider.streamText(prompt, onChunk, options), (text) => ({ outputText: text }));
      } catch (err: any) {
        lastError = err;
        markProviderCooldown(provider.providerName, err);
        const recoverable = isRecoverableProviderError(err);
        logProviderFailure(provider.providerName, 'streamText', err, recoverable);
        if (recoverable) continue;
      }
    }

    throw lastError || new Error('All AI providers failed for streamText.');
  }

  async streamChat(
    messages: AIChatMessage[],
    onChunk: (chunk: string) => void,
    options?: AIOptions
  ): Promise<string> {
    const chain = this.getProviderChain('text');
    let lastError: any = null;

    for (const provider of chain) {
      try {
        return await metered(provider, 'streamChat', (options?.systemPrompt || '') + messagesText(messages), 0, () => provider.streamChat(messages, onChunk, options), (text) => ({ outputText: text }));
      } catch (err: any) {
        lastError = err;
        markProviderCooldown(provider.providerName, err);
        const recoverable = isRecoverableProviderError(err);
        logProviderFailure(provider.providerName, 'streamChat', err, recoverable);
        if (recoverable) continue;
      }
    }

    throw lastError || new Error('All AI providers failed for streamChat.');
  }

  async chat(messages: AIChatMessage[], options?: AIOptions): Promise<AIChatResponse> {
    const chain = this.getProviderChain('text');
    let lastError: any = null;

    for (const provider of chain) {
      try {
        return await metered(provider, 'chat', (options?.systemPrompt || '') + messagesText(messages), 0, () => provider.chat(messages, options), (r) => ({ outputText: r.content, model: r.model, usage: r.usage }));
      } catch (err: any) {
        lastError = err;
        markProviderCooldown(provider.providerName, err);
        const recoverable = isRecoverableProviderError(err);
        logProviderFailure(provider.providerName, 'chat', err, recoverable);
        if (recoverable) continue;
      }
    }

    throw lastError || new Error('All AI providers failed for chat.');
  }

  async analyzeImage(imageUrl: string, prompt: string, options?: AIOptions): Promise<string> {
    const chain = this.getProviderChain('vision');
    let lastError: any = null;

    for (const provider of chain) {
      try {
        return await metered(provider, 'analyzeImage', prompt, 1000, () => provider.analyzeImage(imageUrl, prompt, options), (text) => ({ outputText: text }));
      } catch (err: any) {
        lastError = err;
        markProviderCooldown(provider.providerName, err);
        const recoverable = isRecoverableProviderError(err);
        logProviderFailure(provider.providerName, 'analyzeImage', err, recoverable);
        if (recoverable) continue;
      }
    }

    throw lastError || new Error('All AI providers failed for image analysis.');
  }

  async analyzeMultipleImages(
    images: Array<{ url?: string; base64?: string; mimeType?: string; id?: string }>,
    prompt: string,
    options?: AIOptions
  ): Promise<string> {
    const chain = this.getProviderChain('vision');
    let lastError: any = null;

    for (const provider of chain) {
      if (provider.analyzeMultipleImages) {
        try {
          return await metered(provider, 'analyzeMultipleImages', prompt, 1000 * images.length, () => provider.analyzeMultipleImages!(images, prompt, options), (text) => ({ outputText: text }));
        } catch (err: any) {
          lastError = err;
          markProviderCooldown(provider.providerName, err);
          const recoverable = isRecoverableProviderError(err);
          logProviderFailure(provider.providerName, 'analyzeMultipleImages', err, recoverable);
          if (recoverable) continue;
        }
      }
    }

    throw lastError || new Error('All AI providers failed for multiple image analysis.');
  }

  async analyzeYouTubeVideos(
    videoUrls: string[],
    prompt: string,
    options?: AIOptions
  ): Promise<string> {
    const hasGemini = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
    if (!hasGemini) {
      throw new Error('GEMINI_API_KEY is not configured for direct YouTube video inspection.');
    }
    const cooldownUntil = providerCooldownUntil.get('gemini') || 0;
    if (cooldownUntil > Date.now()) {
      throw new Error('Primary video inspection model is in quota cooldown; using frame sheet fallback.');
    }
    const gemini = new GeminiProvider();
    try {
      return await metered(gemini, 'analyzeYouTubeVideos', prompt, 5000 * videoUrls.length, () => gemini.analyzeYouTubeVideos(videoUrls, prompt, options), (text) => ({ outputText: text }));
    } catch (err: any) {
      markProviderCooldown('gemini', err);
      logProviderFailure('gemini', 'analyzeYouTubeVideos', err, false);
      throw err;
    }
  }
}
