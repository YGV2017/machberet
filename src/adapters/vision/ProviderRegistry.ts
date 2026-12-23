import { invoke } from '@tauri-apps/api/core';
import type { IProviderRegistry, ProviderProfile, ProviderSelection } from '../../core/vision/IProviderRegistry';
import type { ProviderKind } from '../../core/types';
import { OllamaProvider } from './OllamaProvider';
import { LlamaCppProvider } from './LlamaCppProvider';
import { OpenRouterProvider } from './OpenRouterProvider';
import { OpenAICompatProvider } from './OpenAICompatProvider';
import { OnnxVisionProvider } from './OnnxVisionProvider';
import { record } from './visionProviderData';
import type { OnnxModelConfig } from '../../core/types';

const storageKey = 'machberet.provider-settings.v1';
const urls: Record<ProviderKind, string> = {
  local_ollama: 'http://localhost:11434',
  local_llamacpp: 'http://localhost:8080',
  openrouter: 'https://openrouter.ai/api/v1',
  openai_compat: 'https://api.openai.com/v1',
  local_onnx: '',
};

function normalizedUrl(input: string, kind?: ProviderKind): string {
  if (kind === 'local_onnx') return input.trim();
  if (input.trim() === '') return '';
  const url = URL.parse(input.trim());
  if (!url || !['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
      url.href.includes('?') || url.href.includes('#') || url.href.length > 512) throw 'InvalidEndpoint';
  if (!url.pathname.endsWith('/')) url.pathname += '/';
  return url.href;
}

function readSelection(value: unknown, kind: ProviderKind): ProviderSelection | undefined {
  const entry = record(value);
  const config = record(entry?.config);
  const baseUrl = entry?.baseUrl;
  if (typeof baseUrl !== 'string' || typeof config?.modelId !== 'string' || !config.modelId.trim()) return;
  try {
    const { modelId, temperature, thinkingLevel, spreadDirection } = config;
    return {
      profile: {
        kind, baseUrl: normalizedUrl(baseUrl, kind),
        ...(kind === 'openai_compat' && entry?.manualVisionModel === modelId && { manualVisionModel: modelId }),
      },
      config: {
        providerId: kind, modelId,
        ...(typeof temperature === 'number' && temperature >= 0 && temperature <= 2 && { temperature }),
        ...((thinkingLevel === 'off' || thinkingLevel === 'low' || thinkingLevel === 'medium' || thinkingLevel === 'high') && { thinkingLevel }),
        ...((spreadDirection === 'auto' || spreadDirection === 'rtl_spread' || spreadDirection === 'ltr_spread') && { spreadDirection }),
      },
    };
  } catch {
    return undefined;
  }
}

export class ProviderRegistry implements IProviderRegistry {
  private profiles = new Map<ProviderKind, ProviderSelection>();
  private selected?: ProviderKind;
  private onnxModels = new Map<string, { bytes: Uint8Array; config: OnnxModelConfig }>();

  constructor(private readonly storage: Pick<Storage, 'getItem' | 'setItem'>, private readonly command = invoke) {
    try {
      const value = record(JSON.parse(storage.getItem(storageKey) ?? 'null'));
      const storedProfiles = record(value?.profiles);
      for (const kind of Object.keys(urls) as ProviderKind[]) {
        const selection = readSelection(storedProfiles?.[kind], kind);
        if (selection) {
          this.profiles.set(kind, selection);
          if (value?.selected === kind) this.selected = kind;
        }
      }
    } catch {
      // A damaged or unavailable settings store does not prevent a new session.
    }
  }

  getProfile(kind: ProviderKind) {
    return this.profiles.get(kind)?.profile ?? { kind, baseUrl: urls[kind] };
  }

  getSelection() {
    return this.selected && this.profiles.get(this.selected);
  }

  select({ profile, config }: ProviderSelection) {
    const clean = readSelection({ baseUrl: profile.baseUrl, manualVisionModel: profile.manualVisionModel, config }, profile.kind);
    if (!clean) throw new Error('Select a model and enter a valid endpoint.');
    this.profiles.set(profile.kind, clean);
    this.selected = profile.kind;
    try {
      this.storage.setItem(storageKey, JSON.stringify({
        selected: this.selected,
        profiles: Object.fromEntries(Array.from(this.profiles, ([kind, entry]) => [kind, {
          baseUrl: entry.profile.baseUrl, manualVisionModel: entry.profile.manualVisionModel, config: entry.config,
        }])),
      }));
    } catch {
      // The current session can still use the selected provider.
    }
  }

  private endpoint(profile: ProviderProfile) {
    return { providerId: profile.kind, baseUrl: normalizedUrl(profile.baseUrl, profile.kind) };
  }

  hasKey(profile: ProviderProfile) {
    if (profile.kind === 'local_onnx') return Promise.resolve(false);
    return this.command<boolean>('provider_has_key', { endpoint: this.endpoint(profile) });
  }

  saveKey(profile: ProviderProfile, key: string) {
    if (profile.kind === 'local_onnx') return Promise.resolve();
    return this.command<void>('store_provider_key', { endpoint: this.endpoint(profile), key });
  }

  removeKey(profile: ProviderProfile) {
    if (profile.kind === 'local_onnx') return Promise.resolve();
    return this.command<void>('remove_provider_key', { endpoint: this.endpoint(profile) });
  }

  registerOnnxModel(id: string, bytes: Uint8Array, config: OnnxModelConfig) {
    this.onnxModels.set(id, { bytes: bytes.slice(), config });
  }

  async connect(profile: ProviderProfile) {
    const { providerId: id, baseUrl } = this.endpoint(profile);
    const hasStoredApiKey = await this.hasKey(profile);
    const settings = { id, baseUrl, hasStoredApiKey };
    switch (profile.kind) {
      case 'local_ollama': return new OllamaProvider(settings);
      case 'local_llamacpp': return new LlamaCppProvider(settings);
      case 'openrouter': return new OpenRouterProvider(settings);
      case 'openai_compat': return new OpenAICompatProvider({
        ...settings,
        ...(profile.manualVisionModel && { modelCapabilities: new Map([[profile.manualVisionModel, { supportsVision: true }]]) }),
      });
      case 'local_onnx': {
        const entry = this.onnxModels.get(baseUrl);
        return new OnnxVisionProvider({
          ...settings,
          ...(entry && { modelBytes: entry.bytes, config: entry.config }),
        });
      }
    }
  }

  async listModels(profile: ProviderProfile, signal?: AbortSignal) {
    const provider = await this.connect(profile);
    signal?.throwIfAborted();
    return provider.listModels(signal);
  }
}
