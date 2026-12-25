/**
 * AI Provider Abstraction Interface for TubeReverse (ChannelDNA)
 * Decouples the application reasoning from specific LLM providers.
 */

export interface AIOptions {
  temperature?: number;
  maxTokens?: number;
  systemPrompt?: string;
  model?: string;
  responseFormat?: 'json' | 'text';
  signal?: AbortSignal;
}

export interface AIChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AIChatResponse {
  content: string;
  model: string;
  provider: string;
  usage?: {
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
  };
}

export interface AIProvider {
  readonly providerName: string;
  readonly defaultModel: string;

  /**
   * Generates a simple text response given a prompt.
   */
  generateText(prompt: string, options?: AIOptions): Promise<string>;

  /**
   * Generates validated structured JSON matching a generic schema.
   * Includes automated JSON repair and schema validation.
   */
  generateStructured<T>(
    prompt: string,
    schemaDescription?: string,
    options?: AIOptions
  ): Promise<T>;

  /**
   * Streams text chunks via callback as they arrive from the LLM.
   */
  streamText(
    prompt: string,
    onChunk: (chunk: string) => void,
    options?: AIOptions
  ): Promise<string>;

  /**
   * Streams chat messages with conversation history via callback.
   */
  streamChat(
    messages: AIChatMessage[],
    onChunk: (chunk: string) => void,
    options?: AIOptions
  ): Promise<string>;

  /**
   * Performs non-streaming multi-turn chat.
   */
  chat(messages: AIChatMessage[], options?: AIOptions): Promise<AIChatResponse>;

  /**
   * Analyzes an image URL with a grounding prompt.
   */
  analyzeImage(
    imageUrl: string,
    prompt: string,
    options?: AIOptions
  ): Promise<string>;

  /**
   * Analyzes multiple images (URLs or base64 data) with a vision prompt.
   */
  analyzeMultipleImages?(
    images: Array<{ url?: string; base64?: string; mimeType?: string; id?: string }>,
    prompt: string,
    options?: AIOptions
  ): Promise<string>;

  /**
   * Analyzes public YouTube video URLs directly using multimodal video understanding.
   */
  analyzeYouTubeVideos?(
    videoUrls: string[],
    prompt: string,
    options?: AIOptions
  ): Promise<string>;
}

/** Combine an optional caller signal with a timeout signal (either aborts). */
export function combineAbortSignals(a?: AbortSignal, b?: AbortSignal): AbortSignal | undefined {
  if (!a) return b;
  if (!b) return a;
  const controller = new AbortController();
  const forward = (s: AbortSignal) => () => controller.abort(s.reason);
  if (a.aborted) controller.abort(a.reason);
  else a.addEventListener('abort', forward(a), { once: true });
  if (b.aborted) controller.abort(b.reason);
  else b.addEventListener('abort', forward(b), { once: true });
  return controller.signal;
}

/**
 * Safe JSON Extractor & Repair Utility
 * Robustly parses LLM output, strips Markdown fences, fixes trailing commas,
 * trims trailing non-whitespace content, and handles syntax quirks.
 */
export function safeParseAndRepairJSON<T>(rawText: string, fallback?: T): T {
  if (!rawText || typeof rawText !== 'string') {
    if (fallback !== undefined) return fallback;
    throw new Error('Empty or invalid text provided for JSON parsing.');
  }

  let cleaned = rawText.trim();

  // Strip Markdown code fences if present
  if (cleaned.includes('```json')) {
    cleaned = cleaned.split('```json')[1].split('```')[0].trim();
  } else if (cleaned.includes('```')) {
    cleaned = cleaned.split('```')[1].split('```')[0].trim();
  }

  // Find outermost JSON structure { ... } or [ ... ]
  const firstBrace = cleaned.indexOf('{');
  const firstBracket = cleaned.indexOf('[');
  let startIndex = -1;

  if (firstBrace !== -1 && (firstBracket === -1 || firstBrace < firstBracket)) {
    startIndex = firstBrace;
    const lastBrace = cleaned.lastIndexOf('}');
    if (lastBrace !== -1) {
      cleaned = cleaned.substring(startIndex, lastBrace + 1);
    }
  } else if (firstBracket !== -1) {
    startIndex = firstBracket;
    const lastBracket = cleaned.lastIndexOf(']');
    if (lastBracket !== -1) {
      cleaned = cleaned.substring(startIndex, lastBracket + 1);
    }
  }

  const tryParse = (str: string): { success: boolean; data?: T; error?: any } => {
    try {
      return { success: true, data: JSON.parse(str) as T };
    } catch (err: any) {
      // Check if error is "Unexpected non-whitespace character after JSON at position X"
      const match = err?.message?.match(/position\s+(\d+)/i);
      if (match && match[1]) {
        const pos = parseInt(match[1], 10);
        if (pos > 0 && pos < str.length) {
          try {
            const truncated = str.slice(0, pos).trim();
            return { success: true, data: JSON.parse(truncated) as T };
          } catch {
            // continue
          }
        }
      }
      return { success: false, error: err };
    }
  };

  // 1. Direct Attempt
  const attempt1 = tryParse(cleaned);
  if (attempt1.success && attempt1.data !== undefined) {
    return attempt1.data;
  }

  // 2. Second Attempt: Repair common LLM JSON syntax issues
  try {
    let repaired = cleaned
      // Remove line comments only when preceded by start-of-line or whitespace (never inside https:// URLs)
      .replace(/(^|\s)\/\/.*$/gm, '$1')
      // Remove block comments (/* ... */)
      .replace(/\/\*[\s\S]*?\*\//g, '')
      // Remove trailing commas before closing braces/brackets
      .replace(/,\s*([}\]])/g, '$1')
      // Remove non-printable control characters (except newline/tab)
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g, '');

    const attempt2 = tryParse(repaired);
    if (attempt2.success && attempt2.data !== undefined) {
      return attempt2.data;
    }

    // 3. Third Attempt: Truncated JSON repair (e.g. unclosed object / array due to token limit)
    let truncatedRepaired = repaired.replace(/,\s*$/, '');
    const openBraces = (truncatedRepaired.match(/\{/g) || []).length;
    const closeBraces = (truncatedRepaired.match(/\}/g) || []).length;
    const openBrackets = (truncatedRepaired.match(/\[/g) || []).length;
    const closeBrackets = (truncatedRepaired.match(/\]/g) || []).length;

    for (let i = 0; i < openBrackets - closeBrackets; i++) {
      truncatedRepaired += ']';
    }
    for (let i = 0; i < openBraces - closeBraces; i++) {
      truncatedRepaired += '}';
    }

    const attempt3 = tryParse(truncatedRepaired);
    if (attempt3.success && attempt3.data !== undefined) {
      return attempt3.data;
    }
  } catch (repairErr) {
    console.warn('[AIProvider] Repair attempt encountered error:', repairErr);
  }

  if (fallback !== undefined) {
    console.warn('[AIProvider] JSON repair failed, returning fallback schema object.');
    return fallback;
  }

  throw new Error(`Failed to parse and repair JSON from AI response: ${attempt1.error?.message || 'Invalid JSON format'}`);
}
