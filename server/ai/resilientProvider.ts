import {
  AIProvider,
  AIOptions,
  AIChatMessage,
  AIChatResponse,
  safeParseAndRepairJSON,
} from './AIProvider';
import { OpenRouterProvider } from './openrouter';
import { GeminiProvider } from './geminiProvider';
import { XKiroProvider } from './xkiroProvider';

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
 * Seamlessly manages primary, secondary, and fallback LLM backends
 * (Gemini -> OpenRouter -> xKiro) with automatic 60s cooldown on quota errors.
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
        ? (process.env.OPENROUTER_MODEL || 'openrouter/free') 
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

  private getProviderChain(): AIProvider[] {
    const chain: AIProvider[] = [];
    const hasGemini = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
    const hasOpenRouter = Boolean(process.env.OPENROUTER_API_KEY && process.env.OPENROUTER_API_KEY.trim().length > 0);
    const hasXKiro = Boolean(
      (process.env.XKIRO_API_KEY && process.env.XKIRO_API_KEY.trim().length > 0) ||
      (process.env.X_KIRO_API_KEY && process.env.X_KIRO_API_KEY.trim().length > 0)
    );

    if (this.forcedProviderName === 'xkiro') {
      if (hasXKiro) chain.push(new XKiroProvider());
      if (hasGemini) chain.push(new GeminiProvider());
      if (hasOpenRouter) chain.push(new OpenRouterProvider());
    } else if (this.forcedProviderName === 'openrouter') {
      if (hasOpenRouter) chain.push(new OpenRouterProvider());
      if (hasXKiro) chain.push(new XKiroProvider());
      if (hasGemini) chain.push(new GeminiProvider());
    } else if (this.forcedProviderName === 'gemini') {
      if (hasGemini) chain.push(new GeminiProvider());
      if (hasXKiro) chain.push(new XKiroProvider());
      if (hasOpenRouter) chain.push(new OpenRouterProvider());
    } else {
      // Fastest verified chain: xKiro -> Gemini -> OpenRouter (skipping unset keys)
      if (hasXKiro) {
        chain.push(new XKiroProvider());
      }
      if (hasGemini) {
        chain.push(new GeminiProvider());
      }
      if (hasOpenRouter) {
        chain.push(new OpenRouterProvider());
      }
    }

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
    const chain = this.getProviderChain();
    let lastError: any = null;

    for (const provider of chain) {
      try {
        return await provider.generateText(prompt, options);
      } catch (err: any) {
        lastError = err;
        markProviderCooldown(provider.providerName, err);
        if (isRecoverableProviderError(err)) {
          console.log(`[AI Orchestrator] Switching from ${provider.providerName} to next provider...`);
          continue;
        }
      }
    }

    throw lastError || new Error('All AI providers exhausted.');
  }

  async generateStructured<T>(
    prompt: string,
    schemaDescription?: string,
    options?: AIOptions
  ): Promise<T> {
    const chain = this.getProviderChain();
    let lastError: any = null;

    for (const provider of chain) {
      try {
        return await provider.generateStructured<T>(prompt, schemaDescription, options);
      } catch (err: any) {
        lastError = err;
        markProviderCooldown(provider.providerName, err);
        if (isRecoverableProviderError(err)) {
          console.log(`[AI Orchestrator] Switching from ${provider.providerName} to next provider...`);
          continue;
        }
        console.log(`[AI Orchestrator] Retrying structured output on next provider after ${provider.providerName}...`);
      }
    }

    throw lastError || new Error('All AI providers failed for structured generation.');
  }

  async streamText(
    prompt: string,
    onChunk: (chunk: string) => void,
    options?: AIOptions
  ): Promise<string> {
    const chain = this.getProviderChain();
    let lastError: any = null;

    for (const provider of chain) {
      try {
        return await provider.streamText(prompt, onChunk, options);
      } catch (err: any) {
        lastError = err;
        markProviderCooldown(provider.providerName, err);
        if (isRecoverableProviderError(err)) {
          console.log(`[AI Orchestrator] Switching streamText from ${provider.providerName} to next provider...`);
          continue;
        }
      }
    }

    throw lastError || new Error('All AI providers failed for streamText.');
  }

  async streamChat(
    messages: AIChatMessage[],
    onChunk: (chunk: string) => void,
    options?: AIOptions
  ): Promise<string> {
    const chain = this.getProviderChain();
    let lastError: any = null;

    for (const provider of chain) {
      try {
        return await provider.streamChat(messages, onChunk, options);
      } catch (err: any) {
        lastError = err;
        markProviderCooldown(provider.providerName, err);
        if (isRecoverableProviderError(err)) {
          console.log(`[AI Orchestrator] Switching streamChat from ${provider.providerName} to next provider...`);
          continue;
        }
      }
    }

    throw lastError || new Error('All AI providers failed for streamChat.');
  }

  async chat(messages: AIChatMessage[], options?: AIOptions): Promise<AIChatResponse> {
    const chain = this.getProviderChain();
    let lastError: any = null;

    for (const provider of chain) {
      try {
        return await provider.chat(messages, options);
      } catch (err: any) {
        lastError = err;
        markProviderCooldown(provider.providerName, err);
        if (isRecoverableProviderError(err)) {
          console.log(`[AI Orchestrator] Switching chat from ${provider.providerName} to next provider...`);
          continue;
        }
      }
    }

    throw lastError || new Error('All AI providers failed for chat.');
  }

  async analyzeImage(imageUrl: string, prompt: string, options?: AIOptions): Promise<string> {
    const chain = this.getProviderChain();
    let lastError: any = null;

    for (const provider of chain) {
      try {
        return await provider.analyzeImage(imageUrl, prompt, options);
      } catch (err: any) {
        lastError = err;
        markProviderCooldown(provider.providerName, err);
        if (isRecoverableProviderError(err)) {
          console.log(`[AI Orchestrator] Switching image analysis from ${provider.providerName} to next provider...`);
          continue;
        }
      }
    }

    throw lastError || new Error('All AI providers failed for image analysis.');
  }

  async analyzeMultipleImages(
    images: Array<{ url?: string; base64?: string; mimeType?: string; id?: string }>,
    prompt: string,
    options?: AIOptions
  ): Promise<string> {
    const chain = this.getProviderChain();
    let lastError: any = null;

    for (const provider of chain) {
      if (provider.analyzeMultipleImages) {
        try {
          return await provider.analyzeMultipleImages(images, prompt, options);
        } catch (err: any) {
          lastError = err;
          markProviderCooldown(provider.providerName, err);
          if (isRecoverableProviderError(err)) {
            console.log(`[AI Orchestrator] Switching multi-image analysis from ${provider.providerName} to next provider...`);
            continue;
          }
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
      return await gemini.analyzeYouTubeVideos(videoUrls, prompt, options);
    } catch (err: any) {
      markProviderCooldown('gemini', err);
      throw err;
    }
  }
}
