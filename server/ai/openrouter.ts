import {
  AIProvider,
  AIOptions,
  AIChatMessage,
  AIChatResponse,
  safeParseAndRepairJSON,
  combineAbortSignals,
} from './AIProvider';

/**
 * OpenRouter AI Provider for TubeReverse (ChannelDNA)
 * Communicates with OpenRouter's unified inference gateway.
 */
/**
 * Pinned default text model. 'openrouter/free' routes each request to a
 * random free model (unpredictable quality, malformed JSON), so an unset
 * or free OPENROUTER_MODEL resolves to Mistral Large — the same model
 * family used via xKiro for blueprint/title accuracy. NOTE: this is a
 * PAID model on OpenRouter (see aiPricing estimate $2/$6 per 1M tokens);
 * it only runs when xKiro fails over, but it is no longer $0.
 */
export const OPENROUTER_PINNED_TEXT_MODEL = 'mistralai/mistral-large';

export function resolveOpenRouterModel(model?: string): string {
  const m = (model || '').trim();
  if (!m || m.toLowerCase().includes('free')) return OPENROUTER_PINNED_TEXT_MODEL;
  return m;
}

export class OpenRouterProvider implements AIProvider {
  readonly providerName = 'openrouter';
  readonly defaultModel: string;
  private apiKey: string;
  private baseUrl = 'https://openrouter.ai/api/v1';

  constructor(apiKey?: string, model?: string) {
    this.apiKey = apiKey || process.env.OPENROUTER_API_KEY || '';
    this.defaultModel = resolveOpenRouterModel(model || process.env.OPENROUTER_MODEL);
  }

  private getAuthHeaders(): Record<string, string> {
    if (!this.apiKey) {
      throw new Error(
        'OPENROUTER_API_KEY environment variable is not configured. Please set OPENROUTER_API_KEY in your environment or Settings.'
      );
    }
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${this.apiKey}`,
      'HTTP-Referer': 'https://ai.studio/build',
      'X-Title': 'TubeReverse ChannelDNA Analyst',
    };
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
      'CRITICAL: Return ONLY clean, valid, unformatted JSON. Do not include markdown codeblocks, markdown backticks, conversational preamble, or postscript explanations.',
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

  async streamChat(
    messages: AIChatMessage[],
    onChunk: (chunk: string) => void,
    options?: AIOptions
  ): Promise<string> {
    const headers = this.getAuthHeaders();
    const model = resolveOpenRouterModel(options?.model || this.defaultModel);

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

    // 60s hard cap covering headers AND stream body read.
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60000);

    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: combineAbortSignals(options?.signal, controller.signal),
      });
    } catch (err) {
      clearTimeout(timeoutId);
      throw err;
    }

    if (!response.ok) {
      const errorText = await response.text();
      let parsedError = errorText;
      try {
        const errorJson = JSON.parse(errorText);
        parsedError = errorJson.error?.message || errorText;
      } catch (e) {
        // ignore
      }

      if (response.status === 401) {
        throw new Error(`OpenRouter Authentication Failed: Invalid API Key. (${parsedError})`);
      } else if (response.status === 429) {
        throw new Error(`OpenRouter Rate Limit Reached: ${parsedError}. Please try again shortly.`);
      } else if (response.status === 404 || response.status === 400) {
        throw new Error(`OpenRouter Model '${model}' Unavailable or Invalid: ${parsedError}`);
      }

      throw new Error(`OpenRouter API Error (${response.status}): ${parsedError}`);
    }

    if (!response.body) {
      throw new Error('OpenRouter response body is not readable.');
    }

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
                fullText += chunkText;
                onChunk(chunkText);
              }
            } catch (e) {
              // Ignore partial JSON lines in SSE stream
            }
          }
        }
      }
    } finally {
      clearTimeout(timeoutId);
      reader.releaseLock();
    }

    if (!fullText.trim()) {
      throw new Error('OpenRouter stream returned empty content.');
    }

    return fullText;
  }

  async chat(messages: AIChatMessage[], options?: AIOptions): Promise<AIChatResponse> {
    const headers = this.getAuthHeaders();
    const model = resolveOpenRouterModel(options?.model || this.defaultModel);

    const payload: Record<string, any> = {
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
      max_tokens: options?.maxTokens ?? 3000,
      stream: false,
    };

    let lastErr: any = null;
    // 1 retry (2 attempts total) at 25s each: fail over to the next
    // provider fast instead of burning ~82s here.
    for (let attempt = 0; attempt < 2; attempt++) {
      if (attempt > 0) {
        await new Promise((r) => setTimeout(r, 2500 * attempt));
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 25000);
      let response: Response;
      try {
        response = await fetch(`${this.baseUrl}/chat/completions`, {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
          signal: combineAbortSignals(options?.signal, controller.signal),
        });
      } catch (fetchErr: any) {
        clearTimeout(timeoutId);
        lastErr = fetchErr;
        continue;
      }
      // Timer stays live through body read below (25s total per attempt).

      if (!response.ok) {
        clearTimeout(timeoutId);
        const errorText = await response.text();
        let parsedError = errorText;
        try {
          const errorJson = JSON.parse(errorText);
          parsedError = errorJson.error?.message || errorText;
        } catch (e) {
          // ignore
        }

        if (response.status === 401) {
          throw new Error(`OpenRouter Authentication Failed: Invalid API Key. (${parsedError})`);
        }
        if (response.status === 429 || response.status >= 500) {
          lastErr = new Error(`OpenRouter Rate Limit / Server Error (${response.status}): ${parsedError}`);
          continue;
        }
        if (response.status === 404 || response.status === 400) {
          throw new Error(`OpenRouter Model '${model}' Unavailable: ${parsedError}`);
        }

        throw new Error(`OpenRouter API Error (${response.status}): ${parsedError}`);
      }

      const data = await response.json().finally(() => clearTimeout(timeoutId));
      const msgObj = data.choices?.[0]?.message;
      let content = (msgObj?.content || '').trim();

      // Some free reasoning models put JSON output in reasoning if content is empty
      if (!content && typeof msgObj?.reasoning === 'string') {
        const reasoningText = msgObj.reasoning.trim();
        const jsonStart = reasoningText.indexOf('{');
        const jsonEnd = reasoningText.lastIndexOf('}');
        if (jsonStart !== -1 && jsonEnd > jsonStart) {
          content = reasoningText.slice(jsonStart, jsonEnd + 1);
        }
      }

      if (content) {
        return {
          content,
          model: data.model || model,
          provider: 'openrouter',
          usage: {
            promptTokens: data.usage?.prompt_tokens,
            completionTokens: data.usage?.completion_tokens,
            totalTokens: data.usage?.total_tokens,
          },
        };
      }
      lastErr = new Error('OpenRouter returned empty content.');
    }

    throw lastErr || new Error('OpenRouter returned empty content after retries.');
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

    // Vision always uses the pinned Gemini Flash model unless the caller
    // explicitly requested a model (the text default, Mistral Large, is
    // not the vision route).
    const visionModel = options?.model || 'google/gemini-2.0-flash-001';

    const resp = await this.chat(messages, {
      ...options,
      model: visionModel,
    });
    return resp.content;
  }
}

