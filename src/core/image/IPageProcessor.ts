import type { EnhanceMode, PageQuad, WarpedPage } from '../types';

export interface PageWarpOptions {
  readonly enhanceMode: EnhanceMode;
  readonly maxLongEdgePx?: number;
}

export interface IPageProcessor {
  readonly id: string;
  /** Suggest an editable boundary in oriented source coordinates. Null leaves the current crop intact. */
  detectPageBoundary?(image: ImageBitmap | Uint8Array, spreadHint?: boolean, signal?: AbortSignal): Promise<PageQuad | null>;
  warpAndNormalize(
    imageBytes: Uint8Array,
    quad: PageQuad,
    options: PageWarpOptions,
    signal?: AbortSignal,
  ): Promise<WarpedPage>;
}
