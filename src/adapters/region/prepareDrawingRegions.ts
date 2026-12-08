import type { PreparedRegions } from '../../core/region/IRegionDetector';
import type { DrawingBox } from '../../core/types';

export interface RegionRequest {
  readonly kind: 'regions';
  readonly bytes: Uint8Array<ArrayBuffer>;
  readonly width: number;
  readonly height: number;
  readonly boxes: readonly DrawingBox[];
  readonly noteSlug?: string;
}

async function encodePng(canvas: OffscreenCanvas) {
  const blob = await canvas.convertToBlob({ type: 'image/png' });
  return new Uint8Array(await blob.arrayBuffer());
}

function frameDrawing(context: OffscreenCanvasRenderingContext2D, box: DrawingBox, ref: string) {
  const { x, y, width, height } = box;
  const text = `[${ref}]`;
  const stroke = Math.max(2, Math.min(6, Math.floor(height / 14)));
  const padding = stroke * 2;
  context.font = 'bold 10px monospace';
  const fontSize = Math.floor(Math.min(80, (height - 2 * padding) / 1.2,
    10 * (width - 2 * padding) / context.measureText(text).width));
  if (fontSize < 10) throw new Error(`Enlarge Drawing ${box.index} to fit its placeholder.`);

  context.fillStyle = '#fff';
  context.fillRect(x, y, width, height);
  context.strokeStyle = '#111';
  context.lineWidth = stroke;
  context.strokeRect(x + stroke / 2, y + stroke / 2, width - stroke, height - stroke);
  context.font = `bold ${fontSize}px monospace`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = '#111';
  context.fillText(text, x + width / 2, y + height / 2, width - 2 * padding);
}

export async function prepareDrawingRegions({ bytes, width, height, boxes, noteSlug }: RegionRequest): Promise<{
  result: PreparedRegions;
  buffers: ArrayBuffer[];
}> {
  const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
  const mask = new OffscreenCanvas(0, 0);
  const crop = new OffscreenCanvas(0, 0);
  try {
    if (bitmap.width !== width || bitmap.height !== height) throw new Error('Corrected page dimensions do not match its PNG.');
    const drawingRefs: string[] = [];
    const drawingAssets = [];
    const buffers: ArrayBuffer[] = [];
    mask.width = width;
    mask.height = height;
    const maskContext = mask.getContext('2d');
    const cropContext = crop.getContext('2d');
    if (!maskContext || !cropContext) throw new Error('The browser could not open a canvas for drawing regions.');
    maskContext.drawImage(bitmap, 0, 0);

    for (const box of boxes) {
      const ref = `DRAWING_${box.index}`;
      frameDrawing(maskContext, box, ref);
      crop.width = box.width;
      crop.height = box.height;
      cropContext.drawImage(bitmap, box.x, box.y, box.width, box.height, 0, 0, box.width, box.height);
      const pngBytes = await encodePng(crop);
      const assetFileName = noteSlug ? `${noteSlug}-drawing-${box.index}.png` : `drawing_${box.index}.png`;
      drawingAssets.push({ boxId: box.id, assetFileName, width: box.width, height: box.height, pngBytes });
      drawingRefs.push(ref);
      buffers.push(pngBytes.buffer);
    }
    const pngBytes = await encodePng(mask);
    buffers.push(pngBytes.buffer);
    return { result: { maskedPage: { pngBytes, drawingRefs }, drawingAssets }, buffers };
  } finally {
    bitmap.close();
    mask.width = mask.height = crop.width = crop.height = 0;
  }
}
