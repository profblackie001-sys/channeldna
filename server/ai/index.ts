import { AIProvider } from './AIProvider';
import { OpenRouterProvider, resolveOpenRouterModel } from './openrouter';
import { GeminiProvider } from './geminiProvider';
import { XKiroProvider } from './xkiroProvider';
import { ResilientAIProvider, isRateLimitOrQuotaError, isRecoverableProviderError } from './resilientProvider';

export * from './AIProvider';
export * from './openrouter';
export * from './geminiProvider';
export * from './xkiroProvider';
export * from './resilientProvider';
export * from './cache';
export * from './rateLimiter';
export * from './analysisPipeline';

let defaultProviderInstance: AIProvider | null = null;

export interface AIConfiguration {
  provider: 'openrouter' | 'gemini' | 'xkiro';
  model: string;
  isCustomModel: boolean;
  xkiroConfigured?: boolean;
}

/**
 * Returns the currently active AI provider and model metadata
 */
export function getActiveAIConfig(): AIConfiguration {
  const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
  const hasOpenRouterKey = Boolean(process.env.OPENROUTER_API_KEY && process.env.OPENROUTER_API_KEY.trim().length > 0);
  const openRouterModel = resolveOpenRouterModel(process.env.OPENROUTER_MODEL);
  const hasXKiroKey = Boolean(
    (process.env.XKIRO_API_KEY && process.env.XKIRO_API_KEY.trim().length > 0) ||
    (process.env.X_KIRO_API_KEY && process.env.X_KIRO_API_KEY.trim().length > 0)
  );

  // Gemini is natively fast and reliable
  if (hasGeminiKey || !hasOpenRouterKey) {
    return {
      provider: 'gemini',
      model: 'gemini-4-hydrogen',
      isCustomModel: false,
      xkiroConfigured: hasXKiroKey,
    };
  }

  return {
    provider: 'openrouter',
    model: openRouterModel,
    isCustomModel: Boolean(process.env.OPENROUTER_MODEL),
    xkiroConfigured: hasXKiroKey,
  };
}

/**
 * Factory to get or initialize the AI Provider.
 * Returns a ResilientAIProvider that manages primary (OpenRouter), secondary (Gemini),
 * and optional tertiary (xKiro) backends with automated failover on rate-limiting.
 */
export function getAIProvider(forceProvider?: 'openrouter' | 'gemini' | 'xkiro'): AIProvider {
  if (forceProvider) {
    return new ResilientAIProvider(forceProvider);
  }

  if (defaultProviderInstance) {
    return defaultProviderInstance;
  }

  defaultProviderInstance = new ResilientAIProvider();
  return defaultProviderInstance;
}


