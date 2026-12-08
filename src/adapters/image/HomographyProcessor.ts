import type { IPageProcessor, PageWarpOptions } from '../../core/image/IPageProcessor';
import { isValidPageQuad } from '../../core/pageValidation';
import type { PageQuad, WarpedPage } from '../../core/types';
import { runImageWorker } from './runImageWorker';

export class HomographyProcessor implements IPageProcessor {
  readonly id = 'homography';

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
