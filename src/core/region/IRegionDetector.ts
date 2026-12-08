import type { DrawingAsset, DrawingBox, MaskedPage, WarpedPage } from '../types';

export interface PreparedRegions {
  readonly maskedPage: MaskedPage;
  readonly drawingAssets: readonly DrawingAsset[];
}

export interface IRegionDetector {
  prepare(
    page: WarpedPage,
    boxes: readonly DrawingBox[],
    noteSlug?: string,
    signal?: AbortSignal,
  ): Promise<PreparedRegions>;
}
