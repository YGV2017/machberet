import { detectDocument, quadSize } from '@quannqit/doc-scanner';
import { fitImageSize } from '../../core/image/pageGeometry';
import { isValidPageQuad } from '../../core/pageValidation';
import type { PageQuad, Point2D } from '../../core/types';

export type BoundaryRequest = {
  readonly kind: 'detect';
  readonly spreadHint: boolean;
} & ({ readonly bytes: Uint8Array<ArrayBuffer> } | { readonly bitmap: ImageBitmap });

async function readBoundarySource(request: BoundaryRequest) {
  const bitmap = 'bitmap' in request ? request.bitmap
    : await createImageBitmap(new Blob([request.bytes]), { imageOrientation: 'from-image' });
  try {
    const { width, height } = bitmap;
    const size = fitImageSize(width, height, 1000);
    const canvas = new OffscreenCanvas(size.width, size.height);
    try {
      const context = canvas.getContext('2d', { alpha: false });
      if (!context) throw new Error('Could not prepare the page for detection.');
      context.fillStyle = '#fff';
      context.fillRect(0, 0, size.width, size.height);
      context.drawImage(bitmap, 0, 0, size.width, size.height);
      return { pixels: context.getImageData(0, 0, size.width, size.height), width, height };
    } finally {
      canvas.width = canvas.height = 0;
    }
  } finally {
    bitmap.close();
  }
}

export async function detectPageBoundary(request: BoundaryRequest): Promise<PageQuad | null> {
  const { pixels, width, height } = await readBoundarySource(request);
  const found = detectDocument(pixels);
  if (!found || found.confidence < 0.6) return null;
  const [tl, tr, br, bl] = found.corners;
  if (found.corners.some(({ x, y }) => x < 0 || y < 0 || x > pixels.width || y > pixels.height)) return null;
  // Reject a lone portrait leaf when the user asked for the complete open notebook.
  const size = quadSize(found.corners);
  if (request.spreadHint && size.width < size.height) return null;
  const sourcePoint = ({ x, y }: Point2D) => ({ x: x * width / pixels.width, y: y * height / pixels.height });
  const quad = {
    topLeft: sourcePoint(tl), topRight: sourcePoint(tr),
    bottomRight: sourcePoint(br), bottomLeft: sourcePoint(bl),
    isTwoPageSpread: request.spreadHint,
  };
  return isValidPageQuad(quad) ? quad : null;
}
