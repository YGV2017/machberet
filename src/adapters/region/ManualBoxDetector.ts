import type { IRegionDetector, PreparedRegions } from '../../core/region/IRegionDetector';
import { validateDrawingBoxes } from '../../core/region/drawingBoxes';
import type { DrawingBox, WarpedPage } from '../../core/types';
import { runImageWorker } from '../image/runImageWorker';

const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10];

export class ManualBoxDetector implements IRegionDetector {
  async prepare(page: WarpedPage, boxes: readonly DrawingBox[], noteSlug?: string, signal?: AbortSignal): Promise<PreparedRegions> {
    signal?.throwIfAborted();
    const { width, height, imageBytes } = page;
    if (![width, height].every((side) => Number.isSafeInteger(side) && side > 0) ||
        !pngSignature.every((byte, index) => imageBytes[index] === byte)) {
      throw new Error('A corrected PNG page is required to prepare drawings.');
    }
    if (noteSlug !== undefined && (!noteSlug.trim() || [...noteSlug].some((char) => '/\\:*?"<>|'.includes(char) || char < ' '))) {
      throw new Error('The note slug must be a valid filename component.');
    }
    validateDrawingBoxes(boxes, width, height);
    if (boxes.length === 0) return { maskedPage: { pngBytes: imageBytes, drawingRefs: [] }, drawingAssets: [] };
    const bytes = Uint8Array.from(imageBytes);
    return runImageWorker({ kind: 'regions', bytes, width, height, boxes, noteSlug }, signal);
  }
}
