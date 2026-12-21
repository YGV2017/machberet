import type { IPageProcessor, PageWarpOptions } from '../../core/image/IPageProcessor';
import { isValidPageQuad } from '../../core/pageValidation';
import type { PageQuad, WarpedPage } from '../../core/types';
import { runImageWorker } from './runImageWorker';

export class HomographyProcessor implements IPageProcessor {
  readonly id = 'homography';

  async detectPageBoundary(image: ImageBitmap | Uint8Array, spreadHint = false, signal?: AbortSignal): Promise<PageQuad | null> {
    signal?.throwIfAborted();
    if (image instanceof Uint8Array && !image.length) throw new Error('The page image is empty.');
    const source = image instanceof Uint8Array ? { bytes: Uint8Array.from(image) } : { bitmap: image };
    return runImageWorker({ kind: 'detect', spreadHint, ...source }, signal);
  }

  async warpAndNormalize(
    imageBytes: Uint8Array,
    quad: PageQuad,
    options: PageWarpOptions,
    signal?: AbortSignal,
  ): Promise<WarpedPage> {
    signal?.throwIfAborted();
    if (!isValidPageQuad(quad)) throw new Error('The four corners must enclose a convex page.');
    if (imageBytes.byteLength === 0) throw new Error('The page image is empty.');
    // Transfer a copy so that the same source can be cropped again.
    const bytes = Uint8Array.from(imageBytes);
    return runImageWorker({ kind: 'warp', bytes, quad, options }, signal);
  }
}
