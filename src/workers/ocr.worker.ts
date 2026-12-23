import { env, InferenceSession, Tensor } from 'onnxruntime-web/wasm';
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import { decodeCtcLogits, parseCharset } from '../core/ocr/ctcDecoding';
import { findTextLineBands } from '../core/ocr/lineBands';
import { orderOcrLines, type RecognizedLineBand } from '../core/ocr/readingOrder';
import { visualToLogical } from '../core/ocr/visualOrder';
import type { OnnxModelFamily } from '../core/types';

export interface OcrRequest {
  readonly kind: 'ocr';
  readonly modelBytes: Uint8Array;
  readonly vocabBytes: Uint8Array | undefined;
  readonly pngBytes: Uint8Array;
  readonly inputSize: number;
  readonly mean: readonly number[];
  readonly std: readonly number[];
  readonly lineMode: boolean;
  readonly modelFamily?: OnnxModelFamily;
}

interface CropRect {
  readonly sx: number;
  readonly sy: number;
  readonly sw: number;
  readonly sh: number;
}

const worker = self as unknown as DedicatedWorkerGlobalScope;

function copyBytes(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  const copy = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i += 1) copy[i] = bytes[i]!;
  return copy;
}

function readPageGray(bitmap: ImageBitmap): { gray: Uint8Array; width: number; height: number } {
  const width = bitmap.width;
  const height = bitmap.height;
  const canvas = new OffscreenCanvas(width, height);
  try {
    const context = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
    if (!context) throw new Error('The browser could not open a canvas for OCR preprocessing.');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, width, height);
    context.drawImage(bitmap, 0, 0);
    const { data } = context.getImageData(0, 0, width, height);
    const gray = new Uint8Array(width * height);
    for (let i = 0; i < gray.length; i += 1) {
      gray[i] = Math.round(0.299 * data[4 * i]! + 0.587 * data[4 * i + 1]! + 0.114 * data[4 * i + 2]!);
    }
    return { gray, width, height };
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

function fillBgrPlanes(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  mean: readonly number[],
  std: readonly number[],
  output: Float32Array,
): void {
  const plane = width * height;
  const meanB = mean[0] ?? 0.5;
  const meanG = mean[1] ?? 0.5;
  const meanR = mean[2] ?? 0.5;
  const stdB = std[0] ?? 0.5;
  const stdG = std[1] ?? 0.5;
  const stdR = std[2] ?? 0.5;
  for (let i = 0; i < plane; i += 1) {
    output[i] = (data[4 * i + 2]! / 255 - meanB) / stdB;
    output[plane + i] = (data[4 * i + 1]! / 255 - meanG) / stdG;
    output[2 * plane + i] = (data[4 * i]! / 255 - meanR) / stdR;
  }
}

function fillInkPlane(data: Uint8ClampedArray, plane: number, output: Float32Array): void {
  for (let i = 0; i < plane; i += 1) {
    const gray = 0.299 * data[4 * i]! + 0.587 * data[4 * i + 1]! + 0.114 * data[4 * i + 2]!;
    output[i] = 1 - gray / 255;
  }
}

function decodeCtcTensor(result: Tensor, charset: readonly string[], family: OnnxModelFamily): string {
  if (!(result.data instanceof Float32Array)) throw new Error('The ONNX model output is not a float tensor.');
  const dims = result.dims;
  const rank = dims.length;
  let timeSteps: number;
  let numClasses: number;
  if (rank === 3) {
    timeSteps = dims[1]!;
    numClasses = dims[2]!;
  } else if (rank === 2) {
    timeSteps = dims[0]!;
    numClasses = dims[1]!;
  } else {
    throw new Error(`The ONNX model output has an unsupported rank ${rank}.`);
  }
  const decoded = decodeCtcLogits(result.data, timeSteps, numClasses, charset);
  return family === 'heocr_handwriting' ? visualToLogical(decoded) : decoded;
}

async function recognizeCrop(
  session: InferenceSession,
  inputName: string,
  bitmap: ImageBitmap,
  rect: CropRect,
  height: number,
  mean: readonly number[],
  std: readonly number[],
  charset: readonly string[],
  family: OnnxModelFamily,
): Promise<string> {
  if (family === 'heocr_handwriting') {
    const scaledWidth = Math.max(1, Math.round((rect.sw * height) / Math.max(1, rect.sh)));
    const contentWidth = Math.min(scaledWidth, 2048);
    const width = Math.min(2048, Math.max(4, Math.ceil(contentWidth / 4) * 4));
    const canvas = new OffscreenCanvas(width, height);
    let tensor: Tensor | undefined;
    try {
      const context = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
      if (!context) throw new Error('The browser could not open a canvas for OCR preprocessing.');
      context.fillStyle = '#fff';
      context.fillRect(0, 0, width, height);
      context.drawImage(bitmap, rect.sx, rect.sy, rect.sw, rect.sh, 0, 0, contentWidth, height);
      const { data } = context.getImageData(0, 0, width, height);
      const plane = new Float32Array(width * height);
      fillInkPlane(data, width * height, plane);
      tensor = new Tensor('float32', plane, [1, 1, height, width]);
      try {
        const outputs = await session.run({ [inputName]: tensor });
        const outputName = Object.keys(outputs)[0];
        if (!outputName) throw new Error('The ONNX model produced no outputs.');
        return decodeCtcTensor(outputs[outputName]!, charset, family);
      } finally {
        tensor?.dispose();
      }
    } finally {
      canvas.width = 0;
      canvas.height = 0;
    }
  }

  const scaledWidth = Math.max(8, Math.round((height * rect.sw) / Math.max(1, rect.sh)));
  const contentWidth = Math.min(scaledWidth, 3600);
  const width = Math.ceil(contentWidth / 16) * 16;
  const canvas = new OffscreenCanvas(width, height);
  let tensor: Tensor | undefined;
  try {
    const context = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
    if (!context) throw new Error('The browser could not open a canvas for OCR preprocessing.');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, width, height);
    context.drawImage(bitmap, rect.sx, rect.sy, rect.sw, rect.sh, 0, 0, contentWidth, height);
    const { data } = context.getImageData(0, 0, width, height);
    const planes = new Float32Array(3 * width * height);
    fillBgrPlanes(data, width, height, mean, std, planes);
    tensor = new Tensor('float32', planes, [1, 3, height, width]);
    try {
      const outputs = await session.run({ [inputName]: tensor });
      const outputName = Object.keys(outputs)[0];
      if (!outputName) throw new Error('The ONNX model produced no outputs.');
      return decodeCtcTensor(outputs[outputName]!, charset, family);
    } finally {
      tensor?.dispose();
    }
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

async function transcribeLines(
  session: InferenceSession,
  inputName: string,
  bitmap: ImageBitmap,
  data: OcrRequest,
  charset: readonly string[],
  family: OnnxModelFamily,
): Promise<string> {
  const { gray, width, height } = readPageGray(bitmap);
  const bands = findTextLineBands(gray, width, height);
  if (bands.length === 0) return '';
  const recognized: RecognizedLineBand[] = [];
  for (const band of bands) {
    const lineHeight = band.bottom - band.top;
    const padY = Math.max(1, Math.round(lineHeight * 0.12));
    const padX = Math.max(2, Math.round(lineHeight * 0.25));
    const top = Math.max(0, band.top - padY);
    const bottom = Math.min(height, band.bottom + padY);
    const left = Math.max(0, band.left - padX);
    const right = Math.min(width, band.right + padX);
    const text = (await recognizeCrop(
      session,
      inputName,
      bitmap,
      { sx: left, sy: top, sw: right - left, sh: bottom - top },
      data.inputSize,
      data.mean,
      data.std,
      charset,
      family,
    )).trim();
    if (!text) continue;
    recognized.push({
      text,
      top: band.top,
      bottom: band.bottom,
      left: band.left,
      right: band.right,
      gapBefore: band.gapBefore,
    });
  }
  return orderOcrLines(recognized, width);
}

worker.addEventListener('message', async ({ data }: MessageEvent<OcrRequest>) => {
  let session: InferenceSession | undefined;
  try {
    env.wasm.numThreads = 1;
    env.wasm.wasmPaths = { wasm: new URL(wasmUrl, self.location.href) };
    session = await InferenceSession.create(data.modelBytes, { executionProviders: ['wasm'], logSeverityLevel: 3 });
    try {
      const family = data.modelFamily ?? 'paddle_ctc';
      const preferredInput = family === 'heocr_handwriting' ? 'pixels' : undefined;
      const inputName = preferredInput && session.inputNames.includes(preferredInput)
        ? preferredInput
        : session.inputNames[0];
      if (!inputName) throw new Error('The ONNX model has no inputs.');
      const charset = data.vocabBytes ? parseCharset(new TextDecoder().decode(data.vocabBytes)) : [];
      const bitmap = await createImageBitmap(new Blob([copyBytes(data.pngBytes)], { type: 'image/png' }));
      try {
        const text = data.lineMode
          ? await transcribeLines(session, inputName, bitmap, data, charset, family)
          : await recognizeCrop(
            session,
            inputName,
            bitmap,
            { sx: 0, sy: 0, sw: bitmap.width, sh: bitmap.height },
            data.inputSize,
            data.mean,
            data.std,
            charset,
            family,
          );
        worker.postMessage({ result: { type: 'text', value: text } });
      } finally {
        bitmap.close();
      }
    } finally {
      session.release();
    }
  } catch (error) {
    worker.postMessage({
      error: error instanceof Error ? error.message : 'ONNX OCR could not process the page.',
    });
  }
});
