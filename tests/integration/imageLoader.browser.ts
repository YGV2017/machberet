import { describe, expect, it } from 'vitest';
import { ImageLoader } from '../../src/adapters/ingest/ImageLoader';
import fixtureUrl from '../fixtures/rotated-exif.jpg?url';

describe('ImageLoader in the browser', () => {
  const loader = new ImageLoader();

  it('orients JPEG pixels, caps the preview, reads real EXIF and releases the object URL', async () => {
    const file = new File([await (await fetch(fixtureUrl)).blob()], 'מחברת.jpg');
    const { sourceInput, width, height, preview } = await loader.load('source-1', file);
    try {
      expect(sourceInput).toEqual({
        id: 'source-1',
        fileName: 'מחברת.jpg',
        mimeType: 'image/jpeg',
        capturedAt: '2026-11-29T11:14:15.000Z',
      });
      expect([width, height]).toEqual([800, 1200]);
      expect([preview.width, preview.height]).toEqual([341, 512]);
      const bitmap = await createImageBitmap(await (await fetch(preview.url)).blob());
      try {
        expect([bitmap.width, bitmap.height]).toEqual([341, 512]);
        const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')!;
        context.drawImage(bitmap, 0, 0);
        const top = context.getImageData(170, 80, 1, 1).data;
        const bottom = context.getImageData(170, 420, 1, 1).data;
        expect(top[0]).toBeGreaterThan(150);
        expect(bottom[2]).toBeGreaterThan(150);
      } finally {
        bitmap.close();
      }
    } finally {
      preview.release();
    }
    await expect(fetch(preview.url)).rejects.toThrow();
  });

  it.each(['image/png', 'image/webp'])('opens %s without EXIF, including a wide spread', async (mimeType) => {
    const canvas = new OffscreenCanvas(360, 120);
    canvas.getContext('2d')!.fillRect(0, 0, 360, 120);
    const file = new File([await canvas.convertToBlob({ type: mimeType })], 'spread', { type: 'application/octet-stream' });
    const loaded = await loader.load('spread', file);
    try {
      expect(loaded.sourceInput.mimeType).toBe(mimeType);
      expect(loaded.sourceInput.capturedAt).toBeUndefined();
      expect([loaded.width, loaded.height, loaded.preview.width, loaded.preview.height]).toEqual([360, 120, 360, 120]);
    } finally {
      loaded.preview.release();
    }
  });

  it('rejects unsupported files and respects cancellation', async () => {
    const file = new File(['invalid bytes'], 'not-an-image.png', { type: 'image/png' });
    await expect(loader.load('invalid', file)).rejects.toThrow('Choose a JPEG, PNG, or WebP image.');
    await expect(loader.load('invalid', file, AbortSignal.abort())).rejects.toHaveProperty('name', 'AbortError');
  });
});
