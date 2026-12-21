import type { DrawingAsset, DrawingBox, MaskedPage, WarpedPage } from '../types';

export interface PreparedRegions {
  readonly maskedPage: MaskedPage;
  readonly drawingAssets: readonly DrawingAsset[];
}

export interface InkRegion extends Pick<DrawingBox, 'x' | 'y' | 'width' | 'height'> {
  readonly kind: 'writing' | 'drawing' | 'uncertain';
}

export interface InkGroup extends InkRegion {
  readonly members: readonly InkRegion[];
  readonly links: readonly {
    readonly type: 'duplicate' | 'contains' | 'line' | 'fragment';
    readonly from: InkRegion;
    readonly to: InkRegion;
  }[];
}

export interface IRegionDetector {
  previewInk?(page: WarpedPage, spread: boolean, signal?: AbortSignal): Promise<readonly InkGroup[]>;
  suggestDrawingBoxes?(
    page: WarpedPage,
    model: Blob,
    isTwoPageSpread: boolean,
    signal?: AbortSignal,
  ): Promise<readonly DrawingBox[]>;
  prepare(
    page: WarpedPage,
    boxes: readonly DrawingBox[],
    noteSlug?: string,
    signal?: AbortSignal,
  ): Promise<PreparedRegions>;
}
