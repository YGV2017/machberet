import { describe, expect, it, vi } from 'vitest';
import { autoCropImportedPage } from '../../src/core/image/autoCropPage';
import type { IPageProcessor } from '../../src/core/image/IPageProcessor';
import type { IImageLoader } from '../../src/core/ingest/IImageLoader';
import type { ImportedPage } from '../../src/core/ingest/ingestSource';
import type { PageQuad, WarpedPage } from '../../src/core/types';

function makePage(): ImportedPage {
  return {
    id: 'p1',
    sourceInput: { id: 's1', fileName: 'scan.png', mimeType: 'image/png' },
    image: new File([new Uint8Array([1, 2, 3])], 'scan.png', { type: 'image/png' }),
    width: 100,
    height: 200,
    preview: { url: 'blob:raw', width: 100, height: 200, release: vi.fn() },
  };
}

function makeLoader(release = vi.fn()): IImageLoader {
  return {
    load: vi.fn(async (id: string, file: File) => ({
      sourceInput: { id, fileName: file.name, mimeType: 'image/png' as const },
      width: 80,
      height: 160,
      preview: { url: 'blob:warped', width: 80, height: 160, release },
    })),
  };
}

const warped: WarpedPage = { imageBytes: new Uint8Array([9, 8, 7]), width: 80, height: 160, enhanceMode: 'original' };

describe('autoCropImportedPage', () => {
  it('applies detected corners and returns auto cropKind', async () => {
    const quad: PageQuad = {
      topLeft: { x: 10, y: 10 }, topRight: { x: 90, y: 10 },
      bottomRight: { x: 90, y: 190 }, bottomLeft: { x: 10, y: 190 },
      isTwoPageSpread: false,
    };
    const processor: IPageProcessor = {
      id: 'test',
      detectPageBoundary: vi.fn().mockResolvedValue(quad),
      warpAndNormalize: vi.fn().mockResolvedValue(warped),
    };
    const result = await autoCropImportedPage(makePage(), processor, makeLoader(), new AbortController().signal);
    expect(result.cropKind).toBe('auto');
    expect(result.quad).toEqual(quad);
    expect(processor.warpAndNormalize).toHaveBeenCalledWith(expect.any(Uint8Array), quad, { enhanceMode: 'original' }, expect.any(AbortSignal));
  });

  it('falls back to full image when detection misses or throws', async () => {
    const missProcessor: IPageProcessor = {
      id: 'miss',
      detectPageBoundary: vi.fn().mockResolvedValue(null),
      warpAndNormalize: vi.fn().mockResolvedValue(warped),
    };
    const miss = await autoCropImportedPage(makePage(), missProcessor, makeLoader(), new AbortController().signal);
    expect(miss.cropKind).toBe('full_fallback');
    expect(miss.quad.topLeft).toEqual({ x: 0, y: 0 });
    expect(miss.quad.bottomRight).toEqual({ x: 100, y: 200 });

    const errProcessor: IPageProcessor = {
      id: 'err',
      detectPageBoundary: vi.fn().mockRejectedValue(new Error('No contour')),
      warpAndNormalize: vi.fn().mockResolvedValue(warped),
    };
    const fallback = await autoCropImportedPage(makePage(), errProcessor, makeLoader(), new AbortController().signal);
    expect(fallback.cropKind).toBe('full_fallback');
  });

  it('propagates abort signals without suppressing cancellation', async () => {
    const controller = new AbortController();
    const processor: IPageProcessor = {
      id: 'abort',
      detectPageBoundary: vi.fn(async () => { controller.abort(); throw new DOMException('Aborted', 'AbortError'); }),
      warpAndNormalize: vi.fn(),
    };
    await expect(autoCropImportedPage(makePage(), processor, makeLoader(), controller.signal)).rejects.toHaveProperty('name', 'AbortError');
    expect(processor.warpAndNormalize).not.toHaveBeenCalled();
  });
});
