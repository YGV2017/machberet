import { invoke } from '@tauri-apps/api/core';
import { beforeEach, expect, it, vi } from 'vitest';
import { ProviderRegistry } from '../../src/adapters/vision/ProviderRegistry';

vi.mock('@tauri-apps/api/core', async (original) => ({
  ...await original<typeof import('@tauri-apps/api/core')>(), invoke: vi.fn(),
}));

beforeEach(() => { vi.mocked(invoke).mockReset(); });

it('persists provider and model choices, and writes API keys only to the native store', async () => {
  let saved: string | null = null;
  const storage = { getItem: () => saved, setItem: (_: string, value: string) => { saved = value; } };
  const registry = new ProviderRegistry(storage);
  const local = { kind: 'local_ollama', baseUrl: 'http://192.168.1.10:11434' } as const;
  const compatible = { kind: 'openai_compat', baseUrl: 'https://example.test/custom/v1', manualVisionModel: 'vision' } as const;
  await registry.saveKey(compatible, 'synthetic-secret-token');
  expect(invoke).toHaveBeenCalledWith('store_provider_key', {
    endpoint: { providerId: 'openai_compat', baseUrl: 'https://example.test/custom/v1/' }, key: 'synthetic-secret-token',
  });
  registry.select({ profile: local, config: { providerId: local.kind, modelId: 'qwen3.5:2b', temperature: 0 } });
  registry.select({ profile: compatible, config: { providerId: compatible.kind, modelId: 'vision', spreadDirection: 'rtl_spread' } });
  expect(saved).not.toContain('synthetic-secret-token');

  const restored = new ProviderRegistry(storage);
  expect(restored.getProfile('local_ollama').baseUrl).toBe('http://192.168.1.10:11434/');
  expect(restored.getSelection()).toEqual({
    profile: { ...compatible, baseUrl: 'https://example.test/custom/v1/' },
    config: { providerId: 'openai_compat', modelId: 'vision', spreadDirection: 'rtl_spread' },
  });
  vi.mocked(invoke).mockResolvedValue(true);
  await expect(restored.hasKey(compatible)).resolves.toBe(true);
  await restored.removeKey(compatible);
  expect(invoke).toHaveBeenLastCalledWith('remove_provider_key', {
    endpoint: { providerId: 'openai_compat', baseUrl: 'https://example.test/custom/v1/' },
  });
});

it('rejects embedded credentials and recovers from invalid stored settings', async () => {
  const registry = new ProviderRegistry({ getItem: () => '{invalid', setItem: vi.fn() });
  expect(registry.getSelection()).toBeUndefined();
  expect(registry.getProfile('local_ollama').baseUrl).toBe('http://localhost:11434');
  await expect(registry.connect({ kind: 'openai_compat', baseUrl: 'https://user:key@example.test/v1' })).rejects.toBe('InvalidEndpoint');
  await expect(registry.listModels({ kind: 'local_llamacpp', baseUrl: 'http://example.test/?key=token' })).rejects.toBe('InvalidEndpoint');
  expect(invoke).not.toHaveBeenCalled();
});
