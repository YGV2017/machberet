import { invoke } from '@tauri-apps/api/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OnnxVisionProvider } from '../../src/adapters/vision/OnnxVisionProvider';
import { ProviderRegistry } from '../../src/adapters/vision/ProviderRegistry';
import { runOcrWorker } from '../../src/adapters/vision/runOcrWorker';
import type { OnnxModelConfig } from '../../src/core/types';

vi.mock('@tauri-apps/api/core', async (original) => ({
  ...await original<typeof import('@tauri-apps/api/core')>(), invoke: vi.fn(),
}));
vi.mock('../../src/adapters/vision/runOcrWorker', () => ({ runOcrWorker: vi.fn() }));

const modelBytes = Uint8Array.of(9, 8, 7, 6);
const pngBytes = Uint8Array.of(1, 2, 3);
const config: OnnxModelConfig = {
  id: 'heocr', inputSize: 320, mean: [0.1, 0.2, 0.3], std: [0.9, 0.8, 0.7],
  vocab: ['_', 'א', 'b'], maxRecommendedImagePx: 1600,
};
const settings = { id: 'local_onnx', baseUrl: 'heocr', hasStoredApiKey: false, modelBytes, config };
const options = { modelId: 'heocr', spreadDirection: 'rtl_spread' } as const;

beforeEach(() => {
  vi.mocked(invoke).mockReset();
  vi.mocked(runOcrWorker).mockReset().mockResolvedValue({ type: 'text', value: 'שלום English' });
});

describe('OnnxVisionProvider', () => {
  it('lists the loaded model with local OCR capabilities and none without model bytes', async () => {
    expect(await new OnnxVisionProvider({ id: 'local_onnx', baseUrl: 'heocr', hasStoredApiKey: false }).listModels())
      .toEqual([]);
    const provider = new OnnxVisionProvider(settings);
    expect(provider.id).toBe('local_onnx');
    expect(await provider.listModels()).toEqual([{
      id: 'heocr', label: 'heocr',
      capabilities: {
        supportsVision: true, supportsThinking: false, supportsTemperature: false,
        supportsBoxProposal: false, maxRecommendedImagePx: 1600,
      },
    }]);
  });

  it('transcribes a masked page in the ONNX worker with the configured tensor settings', async () => {
    const provider = new OnnxVisionProvider(settings);
    const signal = new AbortController().signal;
    await expect(provider.transcribePage(pngBytes, options, signal)).resolves.toEqual({ markdown: 'שלום English' });
    const request = vi.mocked(runOcrWorker).mock.calls[0]?.[0];
    expect(request).toBeDefined();
    if (!request) throw new Error('Expected an OCR worker request.');
    expect(request.kind).toBe('ocr');
    expect(request.modelBytes).toEqual(modelBytes);
    expect(request.modelBytes).not.toBe(modelBytes);
    expect(request.pngBytes).toEqual(pngBytes);
    expect(request.pngBytes).not.toBe(pngBytes);
    expect(new TextDecoder().decode(request.vocabBytes)).toBe('["_","א","b"]');
    expect(request).toMatchObject({
      inputSize: 320, mean: config.mean, std: config.std, lineMode: true, modelFamily: 'paddle_ctc',
    });
    expect(vi.mocked(runOcrWorker).mock.calls[0]?.[1]).toBe(signal);
  });

  it('forwards the handwriting model family and settings to the worker', async () => {
    const provider = new OnnxVisionProvider({
      id: 'local_onnx', baseUrl: 'heocr-handwriting.onnx', hasStoredApiKey: false, modelBytes,
      config: {
        id: 'heocr-handwriting.onnx', inputSize: 64, modelFamily: 'heocr_handwriting',
        mean: [0.5, 0.5, 0.5], std: [0.5, 0.5, 0.5], maxRecommendedImagePx: 3200,
      },
    });
    await provider.transcribePage(pngBytes, { modelId: 'heocr-handwriting.onnx' });
    expect(vi.mocked(runOcrWorker).mock.calls[0]?.[0]).toMatchObject({
      inputSize: 64, lineMode: true, modelFamily: 'heocr_handwriting',
    });
  });

  it('uses the default tensor settings when no config is registered', async () => {
    const provider = new OnnxVisionProvider({ id: 'local_onnx', baseUrl: 'plain.onnx', hasStoredApiKey: false, modelBytes });
    expect(await provider.listModels()).toEqual([expect.objectContaining({
      id: 'plain.onnx', capabilities: expect.objectContaining({ maxRecommendedImagePx: 3200 }),
    })]);
    await provider.transcribePage(pngBytes, { modelId: 'plain.onnx' });
    expect(vi.mocked(runOcrWorker).mock.calls[0]?.[0]).toMatchObject({
      modelBytes, vocabBytes: undefined, inputSize: 48, lineMode: true, modelFamily: 'paddle_ctc',
      mean: [0.5, 0.5, 0.5], std: [0.5, 0.5, 0.5],
    });
  });

  it('rejects without a loaded model and honors cancellation before starting the worker', async () => {
    const empty = new OnnxVisionProvider({ id: 'local_onnx', baseUrl: 'heocr', hasStoredApiKey: false });
    await expect(empty.transcribePage(pngBytes, options)).rejects.toThrow('No ONNX model is loaded');
    await expect(new OnnxVisionProvider(settings).transcribePage(pngBytes, options, AbortSignal.abort())).rejects.toBe('Cancelled');
    expect(runOcrWorker).not.toHaveBeenCalled();
  });
});

describe('ProviderRegistry ONNX support', () => {
  it('registers a session-scoped ONNX model and connects without the native key store', async () => {
    let saved: string | null = null;
    const storage = { getItem: () => saved, setItem: (_: string, value: string) => { saved = value; } };
    const registry = new ProviderRegistry(storage);
    const profile = { kind: 'local_onnx', baseUrl: 'heocr' } as const;
    expect(await registry.listModels(profile)).toEqual([]);
    registry.registerOnnxModel('heocr', modelBytes, config);
    await expect(registry.hasKey(profile)).resolves.toBe(false);
    await registry.saveKey(profile, 'ignored');
    await registry.removeKey(profile);
    expect(invoke).not.toHaveBeenCalled();
    expect(await registry.connect(profile)).toBeInstanceOf(OnnxVisionProvider);
    expect(await registry.listModels(profile)).toEqual([expect.objectContaining({
      id: 'heocr', capabilities: expect.objectContaining({ supportsVision: true, supportsThinking: false }),
    })]);
    expect(await new ProviderRegistry(storage).listModels(profile)).toEqual([]);
    registry.select({ profile, config: { providerId: 'local_onnx', modelId: 'heocr' } });
    expect(saved).not.toBeNull();
    expect(new ProviderRegistry(storage).getSelection()).toEqual({
      profile: { kind: 'local_onnx', baseUrl: 'heocr' },
      config: { providerId: 'local_onnx', modelId: 'heocr' },
    });
  });
});
