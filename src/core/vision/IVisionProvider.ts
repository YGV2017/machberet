import type { ProviderKind, VisionModel, VisionRequestOptions, VisionUsage } from '../types';

export interface IVisionProvider {
  readonly id: string;
  readonly kind: ProviderKind;
  listModels(signal?: AbortSignal): Promise<readonly VisionModel[]>;
  transcribePage(
    maskedPagePng: Uint8Array,
    options: VisionRequestOptions,
    signal?: AbortSignal,
  ): Promise<{ markdown: string; usage?: VisionUsage }>;
}
