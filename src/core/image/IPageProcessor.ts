import type { EnhanceMode, PageQuad, WarpedPage } from '../types';

export interface PageWarpOptions {
  readonly enhanceMode: EnhanceMode;
  readonly maxLongEdgePx?: number;
}

export interface IPageProcessor {
  readonly id: string;
  detectPageBoundary?(image: ImageBitmap | Uint8Array, spreadHint?: boolean): Promise<PageQuad>;
  warpAndNormalize(
    imageBytes: Uint8Array,
    quad: PageQuad,
    options: PageWarpOptions,
    signal?: AbortSignal,
  ): Promise<WarpedPage>;
}
