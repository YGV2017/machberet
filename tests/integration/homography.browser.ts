import { describe, expect, it, vi } from 'vitest';
import { HomographyProcessor } from '../../src/adapters/image/HomographyProcessor';
import { fullImageQuad, pageCorners } from '../../src/core/image/pageGeometry';
import type { PageQuad, Point2D, WarpedPage } from '../../src/core/types';
import rotatedExifUrl from '../fixtures/rotated-exif.jpg?url';

const spread: PageQuad = {
  topLeft: { x: 28, y: 18 },
  topRight: { x: 176, y: 31 },
  bottomRight: { x: 161, y: 103 },
  bottomLeft: { x: 18, y: 90 },
  isTwoPageSpread: true,
};

function fill(context: OffscreenCanvasRenderingContext2D, color: string, points: Point2D[]) {
  context.fillStyle = color;
  context.beginPath();
  for (const { x, y } of points) context.lineTo(x, y);
  context.closePath();
  context.fill();
}

async function makeSkewedSpread() {
  const canvas = new OffscreenCanvas(200, 120);
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#0000ff';
  context.fillRect(0, 0, 200, 120);
  const { topLeft, topRight, bottomRight, bottomLeft } = spread;
  const foldTop = { x: 102, y: 24.5 };
  const foldBottom = { x: 89.5, y: 96.5 };
  fill(context, '#404040', [topLeft, foldTop, foldBottom, bottomLeft]);
  fill(context, '#d0c8a8', [foldTop, topRight, bottomRight, foldBottom]);
  return new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer());
}

async function croppedPixels(page: WarpedPage) {
  const bitmap = await createImageBitmap(new Blob([Uint8Array.from(page.imageBytes)], { type: 'image/png' }));
  try {
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = canvas.getContext('2d', { willReadFrequently: true })!;
    context.drawImage(bitmap, 0, 0);
    return context;
  } finally {
    bitmap.close();
  }
}

describe('HomographyProcessor in the crop worker', () => {
  const processor = new HomographyProcessor();

  it('maps a reduced JPEG back to full oriented coordinates and rejects a single leaf in spread mode', async () => {
    const canvas = new OffscreenCanvas(1800, 1200);
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#37373f';
    context.fillRect(0, 0, 1800, 1200);
    context.translate(0, 1200);
    context.rotate(-Math.PI / 2);
    const expected = [{ x: 180, y: 110 }, { x: 1090, y: 230 }, { x: 980, y: 1650 }, { x: 70, y: 1520 }];
    fill(context, '#fefbf0', expected);
    context.fillStyle = 'black';
    context.font = '40px sans-serif';
    context.fillText('מחברת · Notebook', 350, 420);
    // Reuse the fixture's JPEG start marker and APP1 segment (orientation 6).
    const header = (await (await fetch(rotatedExifUrl)).blob()).slice(0, 105);
    const photo = await canvas.convertToBlob({ type: 'image/jpeg' });
    const source = new Uint8Array(await new Blob([header, photo.slice(2)]).arrayBuffer());
    const quad = await processor.detectPageBoundary(source);
    expect(quad?.isTwoPageSpread).toBe(false);
    pageCorners.forEach((key, index) => {
      expect(Math.abs(quad![key].x - expected[index]!.x)).toBeLessThan(5);
      expect(Math.abs(quad![key].y - expected[index]!.y)).toBeLessThan(5);
    });
    expect(await processor.detectPageBoundary(source, true)).toBeNull();
  });

  it('leaves borrowed bitmaps open and terminates workers on misses, errors and aborts', async () => {
    const blank = await createImageBitmap(new ImageData(350, 200));
    const terminate = vi.spyOn(Worker.prototype, 'terminate');
    try {
      expect(await processor.detectPageBoundary(blank)).toBeNull();
      expect(blank.width).toBe(350);
      await expect(processor.detectPageBoundary(Uint8Array.of(1))).rejects.toThrow();
      const controller = new AbortController();
      const request = processor.detectPageBoundary(blank, false, controller.signal);
      controller.abort();
      await expect(request).rejects.toHaveProperty('name', 'AbortError');
      expect(terminate).toHaveBeenCalledTimes(3);
    } finally {
      terminate.mockRestore();
      blank.close();
    }
  });

  it('suggests the four outside corners of a skewed two-page spread', async () => {
    const source = await makeSkewedSpread();
    const quad = await processor.detectPageBoundary(source, true);
    expect(quad?.isTwoPageSpread).toBe(true);
    for (const corner of pageCorners) {
      expect(Math.abs(quad![corner].x - spread[corner].x)).toBeLessThan(3);
      expect(Math.abs(quad![corner].y - spread[corner].y)).toBeLessThan(3);
    }
    expect(source.byteLength).toBeGreaterThan(0);
  });

  it('rectifies both halves of a skewed spread and drops its outside background', async () => {
    const source = await makeSkewedSpread();
    const page = await processor.warpAndNormalize(source, spread, { enhanceMode: 'original', maxLongEdgePx: 120 });
    expect([page.width, page.height]).toEqual([120, 59]);
    const pixels = await croppedPixels(page);
    for (const y of [5, 30, 53]) {
      expect([...pixels.getImageData(10, y, 1, 1).data]).toEqual([64, 64, 64, 255]);
      expect([...pixels.getImageData(110, y, 1, 1).data]).toEqual([208, 200, 168, 255]);
    }
    expect(source.byteLength).toBeGreaterThan(0);
    const cleaned = await processor.warpAndNormalize(source, spread, { enhanceMode: 'clean_color' });
    const cleanPixels = await croppedPixels(cleaned);
    const cleanPaper = cleanPixels.getImageData(120, 35, 1, 1).data;
    expect(cleanPaper[0]).toBeGreaterThan(208);
    expect(cleanPaper[0]).toBeGreaterThan(cleanPaper[2]!);
    const bw = await processor.warpAndNormalize(source, spread, { enhanceMode: 'bw_doc' });
    const bwPixels = await croppedPixels(bw);
    expect([...bwPixels.getImageData(15, 35, 1, 1).data]).toEqual([0, 0, 0, 255]);
    expect([...bwPixels.getImageData(120, 35, 1, 1).data]).toEqual([255, 255, 255, 255]);
  });

  it('applies EXIF orientation before interpreting single-page coordinates', async () => {
    const bytes = new Uint8Array(await (await fetch(rotatedExifUrl)).arrayBuffer());
    const page = await processor.warpAndNormalize(bytes, fullImageQuad(800, 1200), {
      enhanceMode: 'original', maxLongEdgePx: 120,
    });
    expect([page.width, page.height]).toEqual([80, 120]);
    const context = await croppedPixels(page);
    expect(context.getImageData(40, 20, 1, 1).data[0]).toBeGreaterThan(150);
    expect(context.getImageData(40, 100, 1, 1).data[2]).toBeGreaterThan(150);
  });

  it('rejects invalid geometry and decoding errors, and cancels an active request', async () => {
    const source = await makeSkewedSpread();
    const options = { enhanceMode: 'original' } as const;
    await expect(processor.warpAndNormalize(source, fullImageQuad(0, 60), options)).rejects.toThrow('convex');
    await expect(processor.warpAndNormalize(Uint8Array.of(1, 2, 3), spread, options)).rejects.toThrow();
    const controller = new AbortController();
    const pending = processor.warpAndNormalize(source, spread, options, controller.signal);
    controller.abort();
    await expect(pending).rejects.toHaveProperty('name', 'AbortError');
    await expect(processor.warpAndNormalize(source, spread, options)).resolves.toMatchObject({ width: 149 });
  });
});
