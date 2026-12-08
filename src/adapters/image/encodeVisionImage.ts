import { fitImageSize } from '../../core/image/pageGeometry';

export interface VisionImageRequest {
  readonly kind: 'visionImage';
  readonly bytes: Uint8Array<ArrayBuffer>;
  readonly maxRecommendedImagePx: number;
}

export async function encodeVisionImage({ bytes, maxRecommendedImagePx }: VisionImageRequest): Promise<string> {
  if (!Number.isSafeInteger(maxRecommendedImagePx) || maxRecommendedImagePx < 2) {
    throw new RangeError('The vision image size limit must be an integer of at least 2 pixels.');
  }
  if (!pngSignature.every((value, index) => bytes[index] === value)) {
    throw new Error('The vision provider requires a masked PNG page.');
  }
  const source = new Blob([bytes], { type: 'image/png' });
  const bitmap = await createImageBitmap(source);
  try {
    const reader = new FileReaderSync();
    const { width, height } = fitImageSize(bitmap.width, bitmap.height, maxRecommendedImagePx);
    if (width === bitmap.width && height === bitmap.height) return reader.readAsDataURL(source);

    const canvas = new OffscreenCanvas(width, height);
    try {
      const context = canvas.getContext('2d');
      if (!context) throw new Error('The browser could not open a canvas for the vision image.');
      context.imageSmoothingQuality = 'high';
      context.drawImage(bitmap, 0, 0, width, height);
      return reader.readAsDataURL(await canvas.convertToBlob({ type: 'image/png' }));
    } finally {
      canvas.width = canvas.height = 0;
    }
  } finally {
    bitmap.close();
  }
}

const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10];
