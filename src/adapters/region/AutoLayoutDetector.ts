import type { InkGroup } from '../../core/region/IRegionDetector';
import type { DrawingBox, WarpedPage } from '../../core/types';
import { runImageWorker } from '../image/runImageWorker';
import { ManualBoxDetector } from './ManualBoxDetector';

export class AutoLayoutDetector extends ManualBoxDetector {
  async previewInk(page: WarpedPage, spread: boolean, signal?: AbortSignal) {
    signal?.throwIfAborted();
    return runImageWorker<readonly InkGroup[]>({
      kind: 'ink', bytes: Uint8Array.from(page.imageBytes), spread,
    }, signal);
  }

  async suggestDrawingBoxes(page: WarpedPage, model: Blob, isTwoPageSpread: boolean, signal?: AbortSignal) {
    signal?.throwIfAborted();
    const { imageBytes, width, height } = page;
    return runImageWorker<readonly DrawingBox[]>({
      kind: 'layout', bytes: Uint8Array.from(imageBytes), width, height, model, isTwoPageSpread,
    }, signal);
  }
}
