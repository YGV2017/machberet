import { scanDpi, scanPageLayout } from '../export/scanPageLayout';

export interface ScanImageRequest {
  readonly kind: 'appendixScan';
  readonly bytes: Uint8Array<ArrayBuffer>;
}

export interface EncodedAppendixScan {
  readonly jpeg: Uint8Array<ArrayBuffer>;
  readonly landscape: boolean;
}

export async function encodeAppendixScan({ bytes }: ScanImageRequest): Promise<EncodedAppendixScan> {
  const bitmap = await createImageBitmap(new Blob([bytes]), { imageOrientation: 'from-image' });
  try {
    const landscape = bitmap.width > bitmap.height;
    const { imageWidth, imageHeight } = scanPageLayout(landscape);
    const scale = Math.min(1, imageWidth * scanDpi / (72 * bitmap.width), imageHeight * scanDpi / (72 * bitmap.height));
    const canvas = new OffscreenCanvas(Math.max(1, Math.floor(bitmap.width * scale)), Math.max(1, Math.floor(bitmap.height * scale)));
    try {
      const context = canvas.getContext('2d', { alpha: false });
      if (!context) throw new Error('Could not prepare the scan image.');
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.imageSmoothingQuality = 'high';
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.8 });
      if (blob.type !== 'image/jpeg') throw new Error('This WebView could not encode a JPEG scan.');
      return { landscape, jpeg: new Uint8Array(await blob.arrayBuffer()) };
    } finally {
      canvas.width = canvas.height = 0;
    }
  } finally {
    bitmap.close();
  }
}
