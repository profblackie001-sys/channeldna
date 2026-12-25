import { GoogleGenAI } from '@google/genai';
import {
  AIProvider,
  AIOptions,
  AIChatMessage,
  AIChatResponse,
  safeParseAndRepairJSON,
} from './AIProvider';

const GEMINI_FALLBACK_MODELS = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite', 'gemini-2.5-flash'] as const;
/** Hard per-model-call timeout so a hung Gemini request fails over instead of stalling the pipeline. */
export const GEMINI_CALL_TIMEOUT_MS = 60_000;
const modelCooldownUntil = new Map<string, number>();

function isGeminiRecoverableError(err: any): boolean {
  if (!err) return false;
  const status = err.status || err.statusCode || err.code;
  const msg = String(err.message || err).toLowerCase();
  return (
    status === 429 ||
    status === '429' ||
    status === 503 ||
    status === '503' ||
    status === 502 ||
    status === '502' ||
    status === 500 ||
    status === '500' ||
    status === 'RESOURCE_EXHAUSTED' ||
    status === 'UNAVAILABLE' ||
    msg.includes('429') ||
    msg.includes('503') ||
    msg.includes('502') ||
    msg.includes('resource_exhausted') ||
    msg.includes('unavailable') ||
    msg.includes('high demand') ||
    msg.includes('spikes in demand') ||
    msg.includes('overloaded') ||
    msg.includes('exceeded your current quota') ||
    msg.includes('quota') ||
    msg.includes('rate limit') ||
    msg.includes('too many requests') ||
    msg.includes('timeout') ||
    msg.includes('timed out') ||
    msg.includes('aborted')
  );
}

function recordModelCooldown(model: string, err: any): void {
  if (!isGeminiRecoverableError(err)) return;
  const msg = String(err?.message || err).toLowerCase();
  const isDailyQuota =
    msg.includes('generaterequestsperday') ||
    msg.includes('per day') ||
    msg.includes('free_tier_requests');
  const cooldownMs = isDailyQuota ? 30 * 60_000 : 2 * 60_000;
  modelCooldownUntil.set(model, Date.now() + cooldownMs);
}

function getOrderedGeminiModels(preferredModel?: string): string[] {
  const base = preferredModel
    ? [preferredModel, ...GEMINI_FALLBACK_MODELS.filter((m) => m !== preferredModel)]
    : [...GEMINI_FALLBACK_MODELS];
  const now = Date.now();
  const ready = base.filter((m) => (modelCooldownUntil.get(m) || 0) <= now);
  const cooling = base.filter((m) => (modelCooldownUntil.get(m) || 0) > now);
  return [...ready, ...cooling];
}

/**
 * Gemini AI Provider for ChannelDNA
 * Uses @google/genai SDK with automatic model-level failover
 * between gemini-4-hydrogen and gemini-3.1-flash-lite on quota or high-demand spikes.
 */
export class GeminiProvider implements AIProvider {
  readonly providerName = 'gemini';
  readonly defaultModel = 'gemini-4-hydrogen';
  private aiClient: GoogleGenAI | null = null;

  private getClient(): GoogleGenAI {
    if (!this.aiClient) {
      this.aiClient = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });
    }
    return this.aiClient;
  }

  private buildConfig(options?: AIOptions, forceJson = false): Record<string, any> {
    const config: Record<string, any> = {};
    if (options?.systemPrompt) {
      config.systemInstruction = options.systemPrompt;
    }
    if (forceJson || options?.responseFormat === 'json') {
      config.responseMimeType = 'application/json';
    }
    return config;
  }

  private async executeWithModelFallback<T>(
    preferredModel: string | undefined,
    fn: (client: GoogleGenAI, model: string) => Promise<T>
  ): Promise<{ result: T; modelUsed: string }> {
    const client = this.getClient();
    const models = getOrderedGeminiModels(preferredModel);
    let lastError: any = null;

    for (const model of models) {
      try {
        // NOTE: Promise.race bounds how long we WAIT; the underlying SDK
        // request is not aborted and may still complete/bill in background.
        let timer: ReturnType<typeof setTimeout> | undefined;
        const result = await Promise.race([
          fn(client, model),
          new Promise<never>((_, reject) => {
            timer = setTimeout(
              () => reject(new Error(`Gemini call timeout after ${GEMINI_CALL_TIMEOUT_MS / 1000}s on ${model}`)),
              GEMINI_CALL_TIMEOUT_MS
            );
          }),
        ]).finally(() => clearTimeout(timer));
        return { result, modelUsed: model };
      } catch (err: any) {
        lastError = err;
        recordModelCooldown(model, err);
        if (isGeminiRecoverableError(err)) {
          continue;
        }
        throw err;
      }
    }

    throw lastError || new Error('Gemini models temporarily unavailable.');
  }

  async generateText(prompt: string, options?: AIOptions): Promise<string> {
    const { result } = await this.executeWithModelFallback(options?.model, async (client, model) => {
      const response = await client.models.generateContent({
        model,
        contents: prompt,
        config: this.buildConfig(options),
      });
      return response.text || '';
    });
    return result;
  }

  async generateStructured<T>(
    prompt: string,
    schemaDescription?: string,
    options?: AIOptions
  ): Promise<T> {
    const systemPrompt = [
      options?.systemPrompt || 'You are an objective analytical engine for YouTube channel reverse-engineering.',
      'CRITICAL: Return ONLY valid JSON matching the requested schema. Do not include markdown fences or extra text.',
      schemaDescription ? `SCHEMA DEFINITION:\n${schemaDescription}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    const { result } = await this.executeWithModelFallback(options?.model, async (client, model) => {
      const response = await client.models.generateContent({
        model,
        contents: prompt,
        config: this.buildConfig({ ...options, systemPrompt }, true),
      });
      const text = response.text || '';
      return safeParseAndRepairJSON<T>(text);
    });

    return result;
  }

  async streamText(
    prompt: string,
    onChunk: (chunk: string) => void,
    options?: AIOptions
  ): Promise<string> {
    const { result } = await this.executeWithModelFallback(options?.model, async (client, model) => {
      const responseStream = await client.models.generateContentStream({
        model,
        contents: prompt,
        config: this.buildConfig(options),
      });

      let fullText = '';
      for await (const chunk of responseStream) {
        const chunkText = chunk.text || '';
        fullText += chunkText;
        onChunk(chunkText);
      }
      return fullText;
    });

    return result;
  }

  async streamChat(
    messages: AIChatMessage[],
    onChunk: (chunk: string) => void,
    options?: AIOptions
  ): Promise<string> {
    let systemInstruction = options?.systemPrompt;
    const contents: any[] = [];

    for (const msg of messages) {
      if (msg.role === 'system') {
        systemInstruction = (systemInstruction ? systemInstruction + '\n\n' : '') + msg.content;
      } else {
        contents.push({
          role: msg.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: msg.content }],
        });
      }
    }

    if (contents.length === 0) {
      contents.push({ role: 'user', parts: [{ text: 'Hello' }] });
    }

    const { result } = await this.executeWithModelFallback(options?.model, async (client, model) => {
      const responseStream = await client.models.generateContentStream({
        model,
        contents,
        config: this.buildConfig({ ...options, systemPrompt: systemInstruction }),
      });

      let fullText = '';
      for await (const chunk of responseStream) {
        const chunkText = chunk.text || '';
        fullText += chunkText;
        onChunk(chunkText);
      }
      return fullText;
    });

    return result;
  }

  async chat(messages: AIChatMessage[], options?: AIOptions): Promise<AIChatResponse> {
    let systemInstruction = options?.systemPrompt;
    const contents: any[] = [];

    for (const msg of messages) {
      if (msg.role === 'system') {
        systemInstruction = (systemInstruction ? systemInstruction + '\n\n' : '') + msg.content;
      } else {
        contents.push({
          role: msg.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: msg.content }],
        });
      }
    }

    const { result, modelUsed } = await this.executeWithModelFallback(
      options?.model,
      async (client, model) => {
        const response = await client.models.generateContent({
          model,
          contents,
          config: this.buildConfig({ ...options, systemPrompt: systemInstruction }),
        });
        return response.text || '';
      }
    );

    return {
      content: result,
      model: modelUsed,
      provider: 'gemini',
    };
  }

  async analyzeImage(
    imageUrl: string,
    prompt: string,
    options?: AIOptions
  ): Promise<string> {
    return this.analyzeMultipleImages([{ url: imageUrl }], prompt, options);
  }

  async analyzeMultipleImages(
    images: Array<{ url?: string; base64?: string; mimeType?: string; id?: string }>,
    prompt: string,
    options?: AIOptions
  ): Promise<string> {
    const parts: any[] = [{ text: prompt }];

    for (const img of images) {
      if (img.base64) {
        let mime = img.mimeType || 'image/jpeg';
        let rawBase64 = img.base64;
        if (rawBase64.includes(';base64,')) {
          const split = rawBase64.split(';base64,');
          mime = split[0].replace('data:', '') || mime;
          rawBase64 = split[1];
        }
        parts.push({
          inlineData: {
            mimeType: mime,
            data: rawBase64,
          },
        });
      } else if (img.url) {
        parts.push({ text: `\nImage Reference: ${img.url}` });
      }
    }

    const { result } = await this.executeWithModelFallback(options?.model, async (client, model) => {
      const response = await client.models.generateContent({
        model,
        contents: [{ role: 'user', parts }],
        config: this.buildConfig(options),
      });
      return response.text || '';
    });

    return result;
  }

  async analyzeYouTubeVideos(
    videoUrls: string[],
    prompt: string,
    options?: AIOptions
  ): Promise<string> {
    const parts: any[] = [];
    for (const url of videoUrls) {
      if (url && url.startsWith('http')) {
        parts.push({
          fileData: {
            fileUri: url,
          },
        });
      }
    }
    parts.push({ text: prompt });

    const { result } = await this.executeWithModelFallback(options?.model, async (client, model) => {
      const response = await client.models.generateContent({
        model,
        contents: [{ role: 'user', parts }],
        config: this.buildConfig(options),
      });
      return response.text || '';
    });

    return result;
  }
}
