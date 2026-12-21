import { env, InferenceSession, Tensor } from 'onnxruntime-web/wasm';
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import { isValidDrawingBox } from '../../core/pageValidation';
import { appendDrawingSuggestions, drawingBoxFromPoints } from '../../core/region/drawingBoxes';
import type { DrawingBox } from '../../core/types';

export interface LayoutRequest {
  readonly kind: 'layout';
  readonly bytes: Uint8Array<ArrayBuffer>;
  readonly width: number;
  readonly height: number;
  readonly model: Blob;
  readonly isTwoPageSpread: boolean;
}

const inputSize = 480;
const mean = [0.485, 0.456, 0.406] as const;
const std = [0.229, 0.224, 0.225] as const;
const modelLength = 4_917_852;
const modelSha256 = '33688dbee1c23e34b81777e97cb428eb40f24b242c02b5f623484959e830aec8';

async function readLayoutModel(model: Blob): Promise<ArrayBuffer> {
  const message = 'Choose the PP-DocLayout-S ONNX checkpoint listed in the workspace guide.';
  if (model.size !== modelLength) throw new Error(message);
  const modelBytes = await model.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', modelBytes);
  const hex = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
  if (hex !== modelSha256) throw new Error(message);
  return modelBytes;
}

function readLayoutPixels(bitmap: ImageBitmap, left: number, width: number): Float32Array<ArrayBuffer> {
  const canvas = new OffscreenCanvas(inputSize, inputSize);
  try {
    const context = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
    if (!context) throw new Error('Could not open a canvas for drawing detection.');
    context.fillStyle = 'white';
    context.fillRect(0, 0, inputSize, inputSize);
    context.imageSmoothingQuality = 'high';
    context.drawImage(bitmap, left, 0, width, bitmap.height, 0, 0, inputSize, inputSize);
    const { data } = context.getImageData(0, 0, inputSize, inputSize);
    const planeSize = inputSize * inputSize;
    const pixels = new Float32Array(3 * planeSize);
    for (const [channel, offset] of mean.entries()) {
      const scale = std[channel]!;
      for (let i = 0; i < planeSize; i++) {
        pixels[channel * planeSize + i] = (data[4 * i + channel]! / 255 - offset) / scale;
      }
    }
    return pixels;
  } finally {
    canvas.width = canvas.height = 0;
  }
}

// The pinned Paddle export emits [class, score, left, top, right, bottom] in original tile pixels.
export function layoutDrawingBoxes(rows: Float32Array, left: number, width: number, height: number): DrawingBox[] {
  const candidates: { score: number; box: DrawingBox }[] = [];
  for (let i = 0; i < rows.length; i += 6) {
    const [label, score, x1, y1, x2, y2] = rows.subarray(i, i + 6);
    if ((label !== 1 && label !== 18) || score === undefined || !Number.isFinite(score) || score < 0.5 ||
        x1 === undefined || y1 === undefined || x2 === undefined || y2 === undefined || x2 <= x1 || y2 <= y1 ||
        ![x1, y1, x2, y2].every(Number.isFinite)) continue;
    const box = drawingBoxFromPoints({ id: crypto.randomUUID(), index: 1, x: 0, y: 0, width: 0, height: 0 },
      { x: x1, y: y1 }, { x: x2, y: y2 }, width, height);
    if (isValidDrawingBox(box)) candidates.push({ score, box: { ...box, x: box.x + left } });
  }
  return appendDrawingSuggestions([], candidates.sort((a, b) => b.score - a.score).map(({ box }) => box));
}

async function detectTile(session: InferenceSession, bitmap: ImageBitmap, left: number, width: number): Promise<DrawingBox[]> {
  const pixels = readLayoutPixels(bitmap, left, width);
  const image = new Tensor('float32', pixels, [1, 3, inputSize, inputSize]);
  try {
    const scale = new Tensor('float32', [inputSize / bitmap.height, inputSize / width], [1, 2]);
    try {
      const { fetch_name_0: rows } = await session.run({ image, scale_factor: scale }, ['fetch_name_0']);
      try {
        if (!(rows?.data instanceof Float32Array) || rows.dims[1] !== 6) {
          throw new Error('The layout model returned an unexpected result.');
        }
        return layoutDrawingBoxes(rows.data, left, width, bitmap.height);
      } finally {
        rows?.dispose();
      }
    } finally {
      scale.dispose();
    }
  } finally {
    image.dispose();
  }
}

export async function detectDrawingLayout(request: LayoutRequest): Promise<DrawingBox[]> {
  const modelBytes = await readLayoutModel(request.model);
  env.wasm.numThreads = 1;
  env.wasm.wasmPaths = { wasm: new URL(wasmUrl, self.location.href) };
  const bitmap = await createImageBitmap(new Blob([request.bytes], { type: 'image/png' }));
  try {
    if (bitmap.width !== request.width || bitmap.height !== request.height) {
      throw new Error('Corrected page dimensions do not match its PNG.');
    }
    const session = await InferenceSession.create(modelBytes, { executionProviders: ['wasm'], logSeverityLevel: 3 });
    try {
      if (!request.isTwoPageSpread || bitmap.width < 2) return await detectTile(session, bitmap, 0, bitmap.width);
      const middle = Math.floor(bitmap.width / 2);
      const left = await detectTile(session, bitmap, 0, middle);
      const right = await detectTile(session, bitmap, middle, bitmap.width - middle);
      return appendDrawingSuggestions(left, right);
    } finally {
      await session.release();
    }
  } finally {
    bitmap.close();
  }
}
