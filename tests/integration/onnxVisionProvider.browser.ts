import { expect, it } from 'vitest';
import { OnnxVisionProvider } from '../../src/adapters/vision/OnnxVisionProvider';
import { parseCharset } from '../../src/core/ocr/ctcDecoding';

const modelUrl = import.meta.env.VITE_MACHBERET_ONNX_OCR_TEST_MODEL;
const vocabUrl = import.meta.env.VITE_MACHBERET_ONNX_OCR_TEST_VOCAB;
const configuredInputSize = Number(import.meta.env.VITE_MACHBERET_ONNX_OCR_TEST_INPUT_SIZE) || 48;

async function syntheticPagePng(): Promise<Uint8Array> {
  const canvas = new OffscreenCanvas(160, 64);
  try {
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not open a canvas for the OCR fixture.');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, 160, 64);
    context.fillStyle = '#111';
    context.fillRect(12, 18, 136, 6);
    context.fillRect(12, 34, 96, 6);
    const blob = await canvas.convertToBlob({ type: 'image/png' });
    return new Uint8Array(await blob.arrayBuffer());
  } finally {
    canvas.width = canvas.height = 0;
  }
}

it('reports an unusable ONNX model from the real worker and keeps the stored model bytes reusable', async () => {
  const page = await syntheticPagePng();
  const provider = new OnnxVisionProvider({
    id: 'local_onnx', baseUrl: 'invalid.onnx', hasStoredApiKey: false,
    modelBytes: Uint8Array.from([0, 1, 2, 3, 4, 5, 6, 7]),
    config: { id: 'invalid.onnx', inputSize: 64, mean: [0.5, 0.5, 0.5], std: [0.5, 0.5, 0.5], maxRecommendedImagePx: 3200 },
  });
  const fail = (promise: Promise<unknown>) => promise.then(() => undefined, (error: unknown) => error);
  const first = await fail(provider.transcribePage(page, { modelId: 'invalid.onnx' }));
  expect(first).toBeDefined();
  expect(first instanceof Error ? first.message : String(first))
    .not.toMatch(/detached|cloned|Could not start the background worker|Could not read the result/i);
  const second = await fail(provider.transcribePage(page, { modelId: 'invalid.onnx' }));
  expect(second instanceof Error ? second.message : String(second)).toBe(first instanceof Error ? first.message : String(first));
  await expect(provider.listModels()).resolves.toHaveLength(1);
});

it.skipIf(!modelUrl)('transcribes a synthetic page through a local ONNX OCR model', async () => {
  const response = await fetch(modelUrl);
  if (!response.ok) throw new Error(`Could not read the local ONNX OCR test model (${response.status}).`);
  const modelBytes = new Uint8Array(await response.arrayBuffer());
  let vocab: string[] | undefined;
  if (vocabUrl) {
    const vocabResponse = await fetch(vocabUrl);
    if (!vocabResponse.ok) throw new Error(`Could not read the local ONNX OCR test vocabulary (${vocabResponse.status}).`);
    vocab = [...parseCharset(await vocabResponse.text())];
  }
  const provider = new OnnxVisionProvider({
    id: 'local_onnx', baseUrl: 'local-ocr.onnx', hasStoredApiKey: false, modelBytes,
    config: {
      id: 'local-ocr.onnx', inputSize: configuredInputSize, lineMode: true,
      mean: [0.5, 0.5, 0.5], std: [0.5, 0.5, 0.5],
      maxRecommendedImagePx: 3200, ...(vocab && { vocab }),
    },
  });
  const { markdown } = await provider.transcribePage(await syntheticPagePng(), { modelId: 'local-ocr.onnx' });
  expect(typeof markdown).toBe('string');
});
