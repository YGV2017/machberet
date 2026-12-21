import type { IImageLoader, ImagePreview } from '../ingest/IImageLoader';
import type { ImportedPage } from '../ingest/ingestSource';
import type { PageQuad, WarpedPage } from '../types';
import type { IPageProcessor } from './IPageProcessor';
import { fullImageQuad } from './pageGeometry';

export type CropKind = 'auto' | 'full_fallback' | 'manual';

export interface AutoCropResult {
  readonly quad: PageQuad;
  readonly page: WarpedPage;
  readonly preview: ImagePreview;
  readonly cropKind: Exclude<CropKind, 'manual'>;
}

export async function autoCropImportedPage(
  sourcePage: ImportedPage,
  processor: IPageProcessor,
  imageLoader: IImageLoader,
  signal: AbortSignal,
): Promise<AutoCropResult> {
  const bytes = new Uint8Array(await sourcePage.image.arrayBuffer());
  signal.throwIfAborted();

  let detected: PageQuad | null | undefined;
  if (processor.detectPageBoundary) {
    try {
      detected = await processor.detectPageBoundary(bytes, false, signal);
    } catch {
      signal.throwIfAborted();
    }
  }
  signal.throwIfAborted();

  const quad = detected ?? fullImageQuad(sourcePage.width, sourcePage.height, false);
  const cropKind: AutoCropResult['cropKind'] = detected ? 'auto' : 'full_fallback';
  const warped = await processor.warpAndNormalize(bytes, quad, { enhanceMode: 'original' }, signal);
  signal.throwIfAborted();

  const file = new File([Uint8Array.from(warped.imageBytes)], 'crop.png', { type: 'image/png' });
  const { preview } = await imageLoader.load(sourcePage.id, file, signal);
  if (signal.aborted) {
    preview.release();
    signal.throwIfAborted();
  }
  return { quad, page: warped, preview, cropKind };
}
