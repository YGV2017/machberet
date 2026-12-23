import type { ProviderConfig, OnnxModelConfig, ProviderKind, VisionModel } from '../types';
import type { IVisionProvider } from './IVisionProvider';

export interface ProviderProfile {
  readonly kind: ProviderKind;
  readonly baseUrl: string;
  readonly manualVisionModel?: string;
}

export interface ProviderSelection {
  readonly profile: ProviderProfile;
  readonly config: ProviderConfig;
}

export const providerNames: Record<ProviderKind, string> = {
  local_ollama: 'Ollama',
  local_llamacpp: 'llama.cpp',
  openrouter: 'OpenRouter',
  openai_compat: 'OpenAI-compatible',
  local_onnx: 'ONNX Runtime (local)',
};

export interface IProviderRegistry {
  getProfile(kind: ProviderKind): ProviderProfile;
  getSelection(): ProviderSelection | undefined;
  select(selection: ProviderSelection): void;
  hasKey(profile: ProviderProfile): Promise<boolean>;
  saveKey(profile: ProviderProfile, key: string): Promise<void>;
  removeKey(profile: ProviderProfile): Promise<void>;
  listModels(profile: ProviderProfile, signal?: AbortSignal): Promise<readonly VisionModel[]>;
  connect(profile: ProviderProfile): Promise<IVisionProvider>;
  registerOnnxModel?(id: string, bytes: Uint8Array, config: OnnxModelConfig): void;
}

export function providerErrorMessage(error: unknown): string {
  switch (error) {
    case 'InvalidEndpoint': return 'Enter a valid HTTP or HTTPS endpoint without credentials, a query, or a fragment.';
    case 'InvalidKey': return 'Enter a valid API key.';
    case 'AuthFailed': return 'The provider could not authenticate. Check the saved API key.';
    case 'CredentialStoreUnavailable': return 'The system credential store is unavailable.';
    case 'InsecureCredentialTransport': return 'Use HTTPS when sending a saved API key to a remote endpoint.';
    case 'NetworkUnreachable': return 'Could not reach the provider. Check the endpoint and whether the server is running.';
    case 'TimedOut': return 'The provider took too long to respond.';
    case 'RateLimited': return 'The provider is rate limiting requests. Try again in a moment.';
    case 'InvalidResponse': return 'The provider returned an invalid response.';
    case 'ResponseTooLarge': return 'The provider response exceeded the app’s size limit.';
    case 'RequestTooLarge': return 'The page exceeded the provider request size limit.';
    case 'Cancelled': return 'Cancelled.';
    default: return error instanceof Error ? error.message : 'The provider could not complete the request.';
  }
}
