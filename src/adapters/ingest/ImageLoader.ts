import { createReader } from 'exifreader/core';
import { jpeg, png, webp } from 'exifreader/formats';
import {
  DateTimeDigitized, DateTimeOriginal, OffsetTimeDigitized, OffsetTimeOriginal,
} from 'exifreader/tags/exif';
import type { IImageLoader, LoadedImage } from '../../core/ingest/IImageLoader';
import { createImagePreview } from '../../core/ingest/memoryManager';
import type { SourceMimeType } from '../../core/types';

const previewLongEdge = 512;
const reader = createReader({
  formats: [jpeg, png, webp],
  tags: [DateTimeOriginal, OffsetTimeOriginal, DateTimeDigitized, OffsetTimeDigitized],
});

async function imageMimeType(file: Blob): Promise<Exclude<SourceMimeType, 'application/pdf'>> {
  // File.type can be empty or inaccurate, for example for files selected on Android.
  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) return 'image/jpeg';
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => header[index] === byte)) return 'image/png';

  const signature = new TextDecoder().decode(header);
  if (signature.startsWith('RIFF') && signature.slice(8) === 'WEBP') return 'image/webp';
  throw new Error('Choose a JPEG, PNG, or WebP image.');
}

function captureDate(timestamp?: string, offset?: string): string | undefined {
  if (!timestamp || !/^\d{4}:\d{2}:\d{2} \d{2}:\d{2}:\d{2}$/.test(timestamp)) return;
  const local = timestamp.slice(0, 10).replaceAll(':', '-') + 'T' + timestamp.slice(11);
  const check = new Date(local + 'Z');
  if (!Number.isFinite(check.getTime()) || check.toISOString().slice(0, 19) !== local) return;
  if (!offset || !/^[+-]\d{2}:\d{2}$/.test(offset)) return local;

  const instant = new Date(local + offset);
  return Number.isFinite(instant.getTime()) ? instant.toISOString() : local;
}

async function readCaptureDate(file: File): Promise<string | undefined> {
  try {
    const { exif } = await reader.load(file);
    return captureDate(exif?.DateTimeOriginal?.value[0], exif?.OffsetTimeOriginal?.value[0])
      ?? captureDate(exif?.DateTimeDigitized?.value[0], exif?.OffsetTimeDigitized?.value[0]);
  } catch {
    // Missing or damaged metadata is common and does not prevent decoding the image.
    return undefined;
  }
}

export class ImageLoader implements IImageLoader {
  async load(sourceId: string, file: File, signal?: AbortSignal): Promise<LoadedImage> {
    signal?.throwIfAborted();
    const mimeType = await imageMimeType(file);
    const capturedAt = await readCaptureDate(file);
    signal?.throwIfAborted();

    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const { width, height } = bitmap;
    const scale = Math.min(1, previewLongEdge / Math.max(width, height));
    const previewWidth = Math.max(1, Math.round(width * scale));
    const previewHeight = Math.max(1, Math.round(height * scale));
    let canvas: OffscreenCanvas | undefined;
    try {
      try {
        signal?.throwIfAborted();
        canvas = new OffscreenCanvas(previewWidth, previewHeight);
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Image previews require a 2D canvas.');
        context.imageSmoothingQuality = 'high';
        context.drawImage(bitmap, 0, 0, previewWidth, previewHeight);
      } finally {
        bitmap.close();
      }

      const previewBlob = await canvas.convertToBlob({ type: 'image/webp', quality: 0.85 });
      signal?.throwIfAborted();
      return {
        sourceInput: { id: sourceId, fileName: file.name, mimeType, capturedAt },
        width,
        height,
        preview: createImagePreview(previewBlob, previewWidth, previewHeight),
      };
    } finally {
      if (canvas) canvas.width = canvas.height = 0;
    }
  }
}
