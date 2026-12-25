import {
  AIProvider,
  AIOptions,
  AIChatMessage,
  AIChatResponse,
  safeParseAndRepairJSON,
  combineAbortSignals,
} from './AIProvider';

/** Hard per-model timeout: a hung xKiro model fails over in 45s, not minutes. */
export const XKIRO_CALL_TIMEOUT_MS = 45_000;
/** Primary model + at most 1 fallback model per chat/stream/vision call. */
export const XKIRO_MAX_CANDIDATE_MODELS = 2;

export interface XKiroModel {
  id: string;
  object?: string;
  created?: number;
  owned_by?: string;
  vision: boolean;
  context_length?: number;
  description?: string;
  capabilities?: {
    vision?: boolean;
    function_calling?: boolean;
    streaming?: boolean;
    structured_outputs?: boolean;
  };
}

export interface XKiroConnectionStatus {
  configured: boolean;
  connected: boolean;
  provider: 'xkiro';
  baseUrl: string;
  totalModels: number;
  visionModelsCount: number;
  visionModels: string[];
  allModels: string[];
  activeModel: string;
  latencyMs?: number;
  error?: string;
  timestamp: string;
}

/**
 * xKiro AI Provider for TubeReverse (ChannelDNA)
 * Connects to xKiro's OpenAI-compatible API gateway (Base URL: https://api.xkiro.com/v1)
 * Supports dynamic model catalog discovery, vision identification, and authenticated inference.
 */
export class XKiroProvider implements AIProvider {
  readonly providerName = 'xkiro';
  readonly defaultModel: string;
  private apiKey: string;
  private baseUrl: string;
  private cachedModels: XKiroModel[] | null = null;
  private lastModelsFetchTime = 0;
  private readonly CACHE_TTL_MS = 1000 * 60 * 30; // 30 minutes cache

  constructor(apiKey?: string, model?: string, baseUrl?: string) {
    this.apiKey =
      apiKey ||
      process.env.XKIRO_API_KEY ||
      process.env.X_KIRO_API_KEY ||
      '';
    this.baseUrl = (baseUrl || process.env.XKIRO_BASE_URL || 'https://api.xkiro.com/v1').replace(/\/+$/, '');
    const envModel = process.env.XKIRO_MODEL || '';
    const validEnvModel = envModel.includes('/') ? envModel : '';
    this.defaultModel = model || validEnvModel || 'mistralai/mistral-large-2512';
  }

  /**
   * Safe check if API key is present in environment (without exposing it)
   */
  isConfigured(): boolean {
    return Boolean(this.apiKey && this.apiKey.trim().length > 0);
  }

  /**
   * Helper to build secure authentication headers.
   * Throws clear error if key is missing.
   */
  private getAuthHeaders(): Record<string, string> {
    if (!this.apiKey) {
      throw new Error(
        'XKIRO_API_KEY environment variable is not configured. Please set XKIRO_API_KEY in your environment.'
      );
    }
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${this.apiKey}`,
      'User-Agent': 'TubeReverse-ChannelDNA/2.5.0',
    };
  }

  /**
   * Dynamically fetches the model catalog from xKiro GET /models
   * Inspects and identifies free-tier and vision-capable models dynamically.
   */
  async fetchAvailableModels(forceRefresh = false): Promise<XKiroModel[]> {
    const now = Date.now();
    if (!forceRefresh && this.cachedModels && now - this.lastModelsFetchTime < this.CACHE_TTL_MS) {
      return this.cachedModels;
    }

    if (!this.isConfigured()) {
      return [];
    }

    const headers = this.getAuthHeaders();
    const url = `${this.baseUrl}/models`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errText = await response.text();
        let parsed = errText;
        try {
          const j = JSON.parse(errText);
          parsed = j.error?.message || j.message || errText;
        } catch {
          // ignore
        }
        if (response.status === 401) {
          throw new Error(`xKiro Authentication Failed (401): Invalid API Key. (${parsed})`);
        }
        throw new Error(`xKiro Models API Error (${response.status}): ${parsed}`);
      }

      const body = await response.json();
      const rawList: any[] = Array.isArray(body?.data) ? body.data : Array.isArray(body) ? body : [];

      // Prioritize access_tier === 'free' models so we never hit 403 pay-as-you-go wallet blocks
      const freeModels = rawList.filter((m: any) => !m.access_tier || m.access_tier === 'free');
      const effectiveList = freeModels.length > 0 ? freeModels : rawList;

      const parsedModels: XKiroModel[] = effectiveList.map((m: any) => {
        const id = String(m.id || m.name || '');
        const idLower = id.toLowerCase();
        
        // Check if model explicitly has vision flag or matches vision/multimodal indicators
        const explicitVision = Boolean(
          m.vision === true ||
          m.capabilities?.vision === true ||
          (Array.isArray(m.modalities) && m.modalities.includes('image')) ||
          (Array.isArray(m.modalities) && m.modalities.includes('vision'))
        );

        const heuristicVision = Boolean(
          idLower.includes('vision') ||
          idLower.includes('vl') ||
          idLower.includes('4o') ||
          idLower.includes('claude-3') ||
          idLower.includes('gemini') ||
          idLower.includes('pixtral') ||
          idLower.includes('qwen-vl') ||
          idLower.includes('llava') ||
          idLower.includes('omni')
        );

        return {
          id,
          object: m.object || 'model',
          created: m.created,
          owned_by: m.owned_by || 'xkiro',
          vision: explicitVision || heuristicVision,
          context_length: m.context_length || m.max_tokens,
          description: m.description || m.display_name,
          capabilities: {
            vision: explicitVision || heuristicVision,
            function_calling: Boolean(m.capabilities?.function_calling || m.capabilities?.tools),
            streaming: true,
            structured_outputs: Boolean(m.capabilities?.structured_outputs),
          },
        };
      });

      this.cachedModels = parsedModels;
      this.lastModelsFetchTime = now;
      return parsedModels;
    } catch (err: any) {
      clearTimeout(timeoutId);
      if (err.name === 'AbortError') {
        throw new Error('xKiro API timeout while fetching model catalog (12s limit).');
      }
      throw err;
    }
  }

  /**
   * Retrieves all available models with vision: true
   */
  async getVisionModels(forceRefresh = false): Promise<XKiroModel[]> {
    const models = await this.fetchAvailableModels(forceRefresh);
    return models.filter((m) => m.vision);
  }

  /**
   * Tests authenticated connectivity and inspects model catalog
   * Returns non-sensitive status report.
   */
  async testConnectivity(): Promise<XKiroConnectionStatus> {
    const timestamp = new Date().toISOString();

    if (!this.isConfigured()) {
      return {
        configured: false,
        connected: false,
        provider: 'xkiro',
        baseUrl: this.baseUrl,
        totalModels: 0,
        visionModelsCount: 0,
        visionModels: [],
        allModels: [],
        activeModel: this.defaultModel,
        error: 'XKIRO_API_KEY is not set in environment variables.',
        timestamp,
      };
    }

    const start = Date.now();
    try {
      const models = await this.fetchAvailableModels(true);
      const latencyMs = Date.now() - start;
      const visionModels = models.filter((m) => m.vision).map((m) => m.id);
      const allModelIds = models.map((m) => m.id);

      // Pick optimal active model: prefer defaultModel if present, else first vision model, else first model
      let activeModel = this.defaultModel;
      if (!allModelIds.includes(activeModel) && visionModels.length > 0) {
        activeModel = visionModels[0];
      } else if (!allModelIds.includes(activeModel) && allModelIds.length > 0) {
        activeModel = allModelIds[0];
      }

      return {
        configured: true,
        connected: true,
        provider: 'xkiro',
        baseUrl: this.baseUrl,
        totalModels: models.length,
        visionModelsCount: visionModels.length,
        visionModels,
        allModels: allModelIds,
        activeModel,
        latencyMs,
        timestamp,
      };
    } catch (err: any) {
      return {
        configured: true,
        connected: false,
        provider: 'xkiro',
        baseUrl: this.baseUrl,
        totalModels: 0,
        visionModelsCount: 0,
        visionModels: [],
        allModels: [],
        activeModel: this.defaultModel,
        latencyMs: Date.now() - start,
        error: err?.message || String(err),
        timestamp,
      };
    }
  }

  async generateText(prompt: string, options?: AIOptions): Promise<string> {
    const messages: AIChatMessage[] = [];
    if (options?.systemPrompt) {
      messages.push({ role: 'system', content: options.systemPrompt });
    }
    messages.push({ role: 'user', content: prompt });

    const resp = await this.chat(messages, options);
    return resp.content;
  }

  async generateStructured<T>(
    prompt: string,
    schemaDescription?: string,
    options?: AIOptions
  ): Promise<T> {
    const systemPrompt = [
      options?.systemPrompt || 'You are an objective analytical engine for YouTube reverse-engineering.',
      'CRITICAL: Return ONLY clean, valid, unformatted JSON. Do not include markdown codeblocks, conversational preamble, or postscript notes.',
      schemaDescription ? `SCHEMA DEFINITION:\n${schemaDescription}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    const rawResponse = await this.generateText(prompt, {
      ...options,
      systemPrompt,
      responseFormat: 'json',
      temperature: options?.temperature ?? 0.2,
    });

    return safeParseAndRepairJSON<T>(rawResponse);
  }

  async streamText(
    prompt: string,
    onChunk: (chunk: string) => void,
    options?: AIOptions
  ): Promise<string> {
    const messages: AIChatMessage[] = [];
    if (options?.systemPrompt) {
      messages.push({ role: 'system', content: options.systemPrompt });
    }
    messages.push({ role: 'user', content: prompt });

    return this.streamChat(messages, onChunk, options);
  }

  private static workingModelCache: string | null = null;
  private static modelCooldownUntil = new Map<string, number>();

  private static markModelCooldown(model: string, status: number): void {
    if (status === 429 || status === 500 || status === 502 || status === 503) {
      XKiroProvider.modelCooldownUntil.set(model, Date.now() + 90_000);
    }
  }

  private getCandidateModels(requestedModel: string): string[] {
    const validReq = requestedModel && requestedModel.includes('/') ? requestedModel : 'mistralai/mistral-large-2512';
    const candidates = [
      validReq,
      XKiroProvider.workingModelCache,
      'mistralai/mistral-large-2512',
      'mistralai/ministral-14b',
      'cohere/command-a-plus',
      'cohere/command-a',
      'mistralai/mistral-medium-3.5',
      'cohere/command-r-plus-08-2024',
      'cohere/command-a-vision',
      'mistralai/ministral-8b',
    ].filter((m): m is string => Boolean(m && m.includes('/')));
    const unique = Array.from(new Set(candidates));
    const now = Date.now();
    const ready = unique.filter((m) => (XKiroProvider.modelCooldownUntil.get(m) || 0) <= now);
    const cooling = unique.filter((m) => (XKiroProvider.modelCooldownUntil.get(m) || 0) > now);
    return [...ready, ...cooling].slice(0, XKIRO_MAX_CANDIDATE_MODELS);
  }

  /** Per-model 45s timeout combined with any caller signal. */
  private timedSignal(options?: AIOptions): { signal?: AbortSignal; clear: () => void; timedOut: () => boolean } {
    const controller = new AbortController();
    let fired = false;
    const timer = setTimeout(() => { fired = true; controller.abort(); }, XKIRO_CALL_TIMEOUT_MS);
    return {
      signal: combineAbortSignals(options?.signal, controller.signal),
      clear: () => clearTimeout(timer),
      timedOut: () => fired,
    };
  }

  async streamChat(
    messages: AIChatMessage[],
    onChunk: (chunk: string) => void,
    options?: AIOptions
  ): Promise<string> {
    const headers = this.getAuthHeaders();
    const initialModel = XKiroProvider.workingModelCache || options?.model || this.defaultModel;
    const candidates = this.getCandidateModels(initialModel);
    let lastErr: any = null;

    for (const model of candidates) {
      const payload = {
        model,
        messages: messages.map((m) => ({
          role: m.role,
          content: m.content,
        })),
        temperature: options?.temperature ?? 0.3,
        max_tokens: options?.maxTokens ?? 4096,
        stream: true,
      };

      const timed = this.timedSignal(options);
      let emitted = false;
      try {
      const response = await fetch(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: timed.signal,
      });

      if (!response.ok) {
        const errorText = await response.text();
        let parsedError = errorText;
        try {
          const errorJson = JSON.parse(errorText);
          parsedError = errorJson.error?.message || errorText;
        } catch {
          // ignore
        }

        if (response.status === 401) {
          throw new Error(`xKiro Authentication Failed: Invalid API Key. (${parsedError})`);
        }
        if (
          response.status === 403 ||
          response.status === 404 ||
          response.status === 400 ||
          response.status === 429 ||
          response.status >= 500
        ) {
          XKiroProvider.markModelCooldown(model, response.status);
          lastErr = new Error(`xKiro API Error (${response.status}) on ${model}: ${parsedError}`);
          continue;
        }
        throw new Error(`xKiro API Error (${response.status}): ${parsedError}`);
      }

      if (!response.body) {
        throw new Error('xKiro response body is not readable.');
      }

      XKiroProvider.workingModelCache = model;

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let fullText = '';
      let buffer = '';

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed || trimmed.startsWith(':')) continue;

            if (trimmed.startsWith('data: ')) {
              const dataStr = trimmed.substring(6).trim();
              if (dataStr === '[DONE]') break;

              try {
                const data = JSON.parse(dataStr);
                const chunkText = data.choices?.[0]?.delta?.content || '';
                if (chunkText) {
                  emitted = true;
                  fullText += chunkText;
                  onChunk(chunkText);
                }
              } catch {
                // Ignore partial JSON chunks
              }
            }
          }
        }
      } finally {
        reader.releaseLock();
      }

      return fullText;
      } catch (err: any) {
        // Timeout/abort before any chunk: try the fallback model. If chunks
        // already reached the caller, failing over would duplicate output.
        if (timed.timedOut() && !emitted) {
          XKiroProvider.markModelCooldown(model, 503);
          lastErr = new Error(`xKiro timeout after ${XKIRO_CALL_TIMEOUT_MS / 1000}s on ${model} (streamChat)`);
          continue;
        }
        throw err;
      } finally {
        timed.clear();
      }
    }

    throw lastErr || new Error('No working xKiro model available for streamChat.');
  }

  async chat(messages: AIChatMessage[], options?: AIOptions): Promise<AIChatResponse> {
    const headers = this.getAuthHeaders();
    const initialModel = XKiroProvider.workingModelCache || options?.model || this.defaultModel;
    const candidates = this.getCandidateModels(initialModel);
    let lastErr: any = null;

    for (const model of candidates) {
      const payload = {
        model,
        messages: messages.map((m) => {
          let content: any = m.content;
          if (typeof m.content === 'string' && m.content.startsWith('[{') && m.content.includes('"type"')) {
            try {
              content = JSON.parse(m.content);
            } catch {
              content = m.content;
            }
          }
          return {
            role: m.role,
            content,
          };
        }),
        temperature: options?.temperature ?? 0.2,
        max_tokens: options?.maxTokens ?? 4096,
        stream: false,
      };

      const timed = this.timedSignal(options);
      let response: Response;
      try {
        response = await fetch(`${this.baseUrl}/chat/completions`, {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
          signal: timed.signal,
        });
      } catch (err: any) {
        timed.clear();
        if (timed.timedOut()) {
          XKiroProvider.markModelCooldown(model, 503);
          lastErr = new Error(`xKiro timeout after ${XKIRO_CALL_TIMEOUT_MS / 1000}s on ${model} (chat)`);
          continue;
        }
        throw err;
      }

      if (!response.ok) {
        timed.clear();
        const errorText = await response.text();
        let parsedError = errorText;
        try {
          const errorJson = JSON.parse(errorText);
          parsedError = errorJson.error?.message || errorText;
        } catch {
          // ignore
        }

        if (response.status === 401) {
          throw new Error(`xKiro Authentication Failed: Invalid API Key. (${parsedError})`);
        }
        if (
          response.status === 403 ||
          response.status === 404 ||
          response.status === 400 ||
          response.status === 429 ||
          response.status >= 500
        ) {
          XKiroProvider.markModelCooldown(model, response.status);
          lastErr = new Error(`xKiro API Error (${response.status}) on ${model}: ${parsedError}`);
          continue;
        }
        throw new Error(`xKiro API Error (${response.status}): ${parsedError}`);
      }

      const data = await response.json().finally(() => timed.clear());
      const content = data.choices?.[0]?.message?.content || '';

      if (content) {
        XKiroProvider.workingModelCache = model;
        return {
          content,
          model: data.model || model,
          provider: 'xkiro',
          usage: {
            promptTokens: data.usage?.prompt_tokens,
            completionTokens: data.usage?.completion_tokens,
            totalTokens: data.usage?.total_tokens,
          },
        };
      }
    }

    throw lastErr || new Error('No working xKiro model available for chat.');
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
    const contentParts: any[] = [{ type: 'text', text: prompt }];

    for (let idx = 0; idx < images.length; idx++) {
      const img = images[idx];
      let imgUrl = img.url;
      if (!imgUrl && img.base64) {
        const mime = img.mimeType || 'image/jpeg';
        const cleanBase64 = img.base64.startsWith('data:')
          ? img.base64
          : `data:${mime};base64,${img.base64}`;
        imgUrl = cleanBase64;
      }

      if (imgUrl) {
        contentParts.push({
          type: 'image_url',
          image_url: { url: imgUrl },
        });
      }
    }

    const messages: AIChatMessage[] = [
      {
        role: 'user',
        content: JSON.stringify(contentParts),
      },
    ];

    const preferredVisionOrder = [
      options?.model,
      'cohere/aya-vision-32b',
      'cohere/command-a-vision',
      'mistralai/mistral-large-2512',
      'mistralai/ministral-14b',
      'mistralai/mistral-medium-3.5',
    ].filter((m): m is string => Boolean(m));

    let visionCandidates: string[] = [];
    try {
      const visionList = await this.getVisionModels();
      const catalogIds = visionList.map((m) => m.id);
      const orderedCatalog = [
        ...preferredVisionOrder.filter((id) => catalogIds.includes(id)),
        ...catalogIds.filter((id) => !preferredVisionOrder.includes(id)),
      ];
      visionCandidates = orderedCatalog.slice(0, XKIRO_MAX_CANDIDATE_MODELS);
    } catch {
      visionCandidates = preferredVisionOrder.slice(0, XKIRO_MAX_CANDIDATE_MODELS);
    }

    if (visionCandidates.length === 0) {
      visionCandidates = [this.defaultModel];
    }

    let lastVisionErr: any = null;
    for (const visionModel of visionCandidates) {
      try {
        const resp = await this.chat(messages, {
          ...options,
          model: visionModel,
        });
        if (resp.content && resp.content.trim().length > 0) {
          return resp.content;
        }
      } catch (err: any) {
        lastVisionErr = err;
        continue;
      }
    }

    throw lastVisionErr || new Error('All xKiro vision models failed for image analysis.');
  }
}
