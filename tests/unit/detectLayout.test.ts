import { expect, it } from 'vitest';
import { AutoLayoutDetector } from '../../src/adapters/region/AutoLayoutDetector';
import { detectDrawingLayout, layoutDrawingBoxes } from '../../src/adapters/region/detectLayout';

it('maps Paddle image and chart candidates into a tile with integer edges and prefers stronger overlaps', () => {
  const rows = Float32Array.from([
    1, 0.55, 6, 8, 30, 50,
    1, 0.85, -2.4, 6.3, 35.6, 48.8,
    18, 0.72, 42.1, 2.6, 101.8, 99,
    2, 0.99, 40, 40, 60, 60,
    18, 0.49, 40, 40, 60, 60,
    1, 0.88, 45, 47, 40, 57,
    1, Number.NaN, 45, 47, 50, 57,
    1, 0.99, 50, 54, Number.POSITIVE_INFINITY, 60,
  ]);
  const boxes = layoutDrawingBoxes(rows, 100, 100, 80);
  expect(boxes).toMatchObject([
    { index: 1, x: 100, y: 6, width: 36, height: 43 },
    { index: 2, x: 142, y: 3, width: 58, height: 77 },
  ]);
  expect(boxes[0]?.id).not.toBe(boxes[1]?.id);
});

it('rejects unsupported checkpoint files and cancellation before loading a detector', async () => {
  const model = new Blob(['wrong checkpoint']);
  const page = { width: 5, height: 5, imageBytes: Uint8Array.of(1), enhanceMode: 'original' } as const;
  await expect(detectDrawingLayout({ kind: 'layout', bytes: page.imageBytes, width: 5, height: 5, model,
    isTwoPageSpread: false })).rejects.toThrow('Choose the PP-DocLayout-S ONNX checkpoint');
  await expect(new AutoLayoutDetector().suggestDrawingBoxes(page, model, false, AbortSignal.abort()))
    .rejects.toHaveProperty('name', 'AbortError');
});
