import type { PageWarpOptions } from '../core/image/IPageProcessor';
import { clampPagePoint, fitImageSize, pageCorners, pageWarpSize } from '../core/image/pageGeometry';
import type { DrawingBox, PageQuad, Point2D, WarpedPage } from '../core/types';
import { enhancePagePixels, warpPagePixels } from '../adapters/image/warpPagePixels';
import { encodeVisionImage, type VisionImageRequest } from '../adapters/image/encodeVisionImage';
import { prepareDrawingRegions, type RegionRequest } from '../adapters/region/prepareDrawingRegions';
import { encodeAppendixScan, type ScanImageRequest } from '../adapters/image/encodeAppendixScan';
import type { WorkerResponse } from '../adapters/workers/workerRequest';
import type { BoundaryRequest } from '../adapters/image/detectPageBoundary';
import { previewInk, type InkRequest } from '../adapters/region/previewInk';
import type { LayoutRequest } from '../adapters/region/detectLayout';

interface WarpRequest {
  readonly kind: 'warp';
  readonly bytes: Uint8Array<ArrayBuffer>;
  readonly quad: PageQuad;
  readonly options: PageWarpOptions;
}

export type ImageRequest = WarpRequest | RegionRequest | VisionImageRequest | ScanImageRequest | BoundaryRequest | LayoutRequest | InkRequest;
type ImageResponse<T> = WorkerResponse<T>;

const worker = self as unknown as DedicatedWorkerGlobalScope;
const maxWorkingSide = 3600;
const maxOutputSide = 3200;

function mappedQuad(quad: PageQuad, map: (point: Point2D) => Point2D): PageQuad {
  return {
    topLeft: map(quad.topLeft), topRight: map(quad.topRight),
    bottomRight: map(quad.bottomRight), bottomLeft: map(quad.bottomLeft),
    isTwoPageSpread: quad.isTwoPageSpread,
  };
}

async function readCropSource({ bytes, quad, options }: WarpRequest) {
  const bitmap = await createImageBitmap(new Blob([bytes]), { imageOrientation: 'from-image' });
  try {
    const bounded = mappedQuad(quad, (point) => clampPagePoint(point, bitmap.width, bitmap.height));
    const limit = options.maxLongEdgePx ?? (quad.isTwoPageSpread ? 3200 : 2400);
    const output = pageWarpSize(bounded, Number.isSafeInteger(limit) ? Math.min(limit, maxOutputSide) : limit);
    const points = pageCorners.map((corner) => bounded[corner]);
    const left = Math.floor(Math.min(...points.map(({ x }) => x)));
    const top = Math.floor(Math.min(...points.map(({ y }) => y)));
    const sourceWidth = Math.ceil(Math.max(...points.map(({ x }) => x))) - left;
    const sourceHeight = Math.ceil(Math.max(...points.map(({ y }) => y))) - top;
    const { width, height } = fitImageSize(sourceWidth, sourceHeight, maxWorkingSide);
    const canvas = new OffscreenCanvas(width, height);
    try {
      const context = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
      if (!context) throw new Error('The browser could not open a canvas for this crop.');
      context.fillStyle = '#fff';
      context.fillRect(0, 0, width, height);
      context.imageSmoothingQuality = 'high';
      context.drawImage(bitmap, left, top, sourceWidth, sourceHeight, 0, 0, width, height);
      const workingQuad = mappedQuad(bounded, ({ x, y }) => ({
        x: (x - left) * width / sourceWidth,
        y: (y - top) * height / sourceHeight,
      }));
      return { pixels: context.getImageData(0, 0, width, height), workingQuad, output };
    } finally {
      canvas.width = canvas.height = 0;
    }
  } finally {
    bitmap.close();
  }
}

async function processCrop(request: WarpRequest) {
  const { pixels, workingQuad, output: { width, height } } = await readCropSource(request);
  const { enhanceMode } = request.options;
  const cropped = warpPagePixels(pixels, workingQuad, width, height);
  enhancePagePixels(cropped, enhanceMode);
  const canvas = new OffscreenCanvas(width, height);
  try {
    const context = canvas.getContext('2d');
    if (!context) throw new Error('The browser could not open a canvas for the corrected page.');
    context.putImageData(cropped, 0, 0);
    const blob = await canvas.convertToBlob({ type: 'image/png' });
    const imageBytes = new Uint8Array(await blob.arrayBuffer());
    return { imageBytes, width, height, enhanceMode };
  } finally {
    canvas.width = canvas.height = 0;
  }
}

worker.addEventListener('message', async ({ data }: MessageEvent<ImageRequest>) => {
  try {
    if (data.kind === 'detect') {
      const { detectPageBoundary } = await import('../adapters/image/detectPageBoundary');
      worker.postMessage({ result: await detectPageBoundary(data) } satisfies ImageResponse<PageQuad | null>);
    } else if (data.kind === 'ink') {
      worker.postMessage({ result: await previewInk(data) });
    } else if (data.kind === 'layout') {
      const { detectDrawingLayout } = await import('../adapters/region/detectLayout');
      worker.postMessage({ result: await detectDrawingLayout(data) } satisfies ImageResponse<DrawingBox[]>);
    } else if (data.kind === 'regions') {
      const { result, buffers } = await prepareDrawingRegions(data);
      worker.postMessage({ result }, buffers);
    } else if (data.kind === 'visionImage') {
      worker.postMessage({ result: await encodeVisionImage(data) } satisfies ImageResponse<string>);
    } else if (data.kind === 'appendixScan') {
      const result = await encodeAppendixScan(data);
      worker.postMessage({ result }, [result.jpeg.buffer]);
    } else {
      const result = await processCrop(data);
      worker.postMessage({ result } satisfies ImageResponse<WarpedPage>, [result.imageBytes.buffer]);
    }
  } catch (error) {
    worker.postMessage({
      error: error instanceof Error ? error.message : 'The page image could not be processed.',
    } satisfies ImageResponse<never>);
  }
});
