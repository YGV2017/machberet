import type { SourceInput } from '../types';

export interface ImagePreview {
  readonly url: string;
  readonly width: number;
  readonly height: number;
  release(): void;
}

export interface LoadedImage {
  readonly sourceInput: SourceInput;
  readonly width: number;
  readonly height: number;
  readonly preview: ImagePreview;
}

export interface IImageLoader {
  load(sourceId: string, file: File, signal?: AbortSignal): Promise<LoadedImage>;
}
