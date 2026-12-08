import type { ImagePreview } from './IImageLoader';

export function createImagePreview(
  blob: Blob,
  width: number,
  height: number,
): ImagePreview {
  const url = URL.createObjectURL(blob);
  let released = false;

  return {
    url,
    width,
    height,
    release() {
      if (released) return;
      released = true;
      URL.revokeObjectURL(url);
    },
  };
}
