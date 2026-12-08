import { describe, expect, it } from 'vitest';
import { HomographyProcessor } from '../../src/adapters/image/HomographyProcessor';
import { ManualBoxDetector } from '../../src/adapters/region/ManualBoxDetector';
import { fullImageQuad } from '../../src/core/image/pageGeometry';
import type { DrawingBox, WarpedPage } from '../../src/core/types';

const boxes: DrawingBox[] = [
  { id: 'left', index: 1, x: 30, y: 85, width: 270, height: 140 },
  { id: 'right', index: 2, x: 410, y: 85, width: 270, height: 140 },
];

async function correctedSpread(): Promise<WarpedPage> {
  const canvas = new OffscreenCanvas(720, 300);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffeedd';
  ctx.fillRect(0, 0, 360, 300);
  ctx.fillStyle = '#eeffee';
  ctx.fillRect(360, 0, 360, 300);
  ctx.font = '25px sans-serif';
  ctx.fillStyle = '#611455';
  ctx.fillText('Notes and sketches', 30, 48);
  ctx.fillText('דף מחברת — sketch 2', 410, 48);
  for (const box of boxes) {
    ctx.fillStyle = box.index === 1 ? '#c50849' : '#0349b1';
    ctx.fillRect(box.x, box.y, box.width, box.height);
    ctx.fillStyle = '#000';
    ctx.fillRect(box.x + 20, box.y + 20, 30, 30);
  }
  const source = new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer());
  return new HomographyProcessor().warpAndNormalize(source, fullImageQuad(720, 300, true), { enhanceMode: 'original' });
}

async function getContext(bytes: Uint8Array) {
  const bitmap = await createImageBitmap(new Blob([Uint8Array.from(bytes)], { type: 'image/png' }));
  try {
    const ctx = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(bitmap, 0, 0);
    return ctx;
  } finally {
    bitmap.close();
  }
}

describe('drawing preparation in the real image worker', () => {
  const detector = new ManualBoxDetector();

  it('extracts exact unmasked pixels and renders separately numbered placeholders on both sides of a bilingual spread', async () => {
    const page = await correctedSpread();
    const source = await getContext(page.imageBytes);
    const { maskedPage, drawingAssets } = await detector.prepare(page, boxes, 'מחברת');
    expect(maskedPage.drawingRefs).toEqual(['DRAWING_1', 'DRAWING_2']);
    expect(drawingAssets.map(({ assetFileName, boxId, width, height }) => [assetFileName, boxId, width, height])).toEqual([
      ['מחברת-drawing-1.png', 'left', 270, 140], ['מחברת-drawing-2.png', 'right', 270, 140],
    ]);
    const mask = await getContext(maskedPage.pngBytes);
    expect([mask.canvas.width, mask.canvas.height]).toEqual([page.width, page.height]);
    expect(mask.getImageData(0, 0, page.width, 85).data).toEqual(source.getImageData(0, 0, page.width, 85).data);
    expect(mask.getImageData(301, 85, 109, 140).data).toEqual(source.getImageData(301, 85, 109, 140).data);
    const labels = [];
    for (const [i, asset] of drawingAssets.entries()) {
      const { x, y, width, height } = boxes[i]!;
      const crop = await getContext(asset.pngBytes);
      expect([crop.canvas.width, crop.canvas.height]).toEqual([width, height]);
      expect(crop.getImageData(0, 0, width, height).data).toEqual(source.getImageData(x, y, width, height).data);
      expect([...mask.getImageData(x, y, 1, 1).data]).toEqual([17, 17, 17, 255]);
      expect([...mask.getImageData(x + 22, y + 22, 1, 1).data]).toEqual([255, 255, 255, 255]);
      const glyphs = mask.getImageData(x + 14, y + 40, width - 28, 60).data;
      const darkGlyphPixels = glyphs.filter((value, index) => index % 4 === 0 && value < 75).length;
      expect(darkGlyphPixels).toBeGreaterThan(400);
      labels.push(glyphs);
    }
    expect(labels[0]).not.toEqual(labels[1]);
    expect(page.imageBytes.byteLength).toBeGreaterThan(0);
  });

  it('passes through pages with zero drawings and uses page-local filenames before export', async () => {
    const page = await correctedSpread();
    const { maskedPage, drawingAssets } = await detector.prepare(page, []);
    expect(maskedPage.pngBytes).toBe(page.imageBytes);
    expect(maskedPage.drawingRefs).toEqual([]);
    expect(drawingAssets).toEqual([]);
    expect((await detector.prepare(page, boxes)).drawingAssets[0]?.assetFileName).toBe('drawing_1.png');
  });

  it('handles undersized regions, invalid inputs, and active cancellation', async () => {
    const page = await correctedSpread();
    await expect(detector.prepare(page, [{ ...boxes[0]!, width: 8 }])).rejects.toThrow('Enlarge Drawing 1');
    await expect(detector.prepare(page, [{ ...boxes[0]!, x: 600 }])).rejects.toThrow('inside the corrected page');
    await expect(detector.prepare(page, [boxes[0]!, { ...boxes[1]!, x: 150 }])).rejects.toThrow('must not overlap');
    await expect(detector.prepare(page, boxes, '../elsewhere')).rejects.toThrow('filename component');
    await expect(detector.prepare({ ...page, imageBytes: Uint8Array.of(1) }, boxes)).rejects.toThrow('corrected PNG');
    await expect(detector.prepare({ ...page, width: page.width + 1 }, boxes)).rejects.toThrow('dimensions');
    const controller = new AbortController();
    const pending = detector.prepare(page, boxes, undefined, controller.signal);
    controller.abort();
    await expect(pending).rejects.toHaveProperty('name', 'AbortError');
    await expect(detector.prepare(page, boxes)).resolves.toHaveProperty('drawingAssets.length', 2);
  });
});
