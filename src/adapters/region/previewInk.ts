import { fitImageSize } from '../../core/image/pageGeometry';
import { groupInk } from '../../core/region/groupInk';
import type { InkRegion } from '../../core/region/IRegionDetector';

export interface InkRequest {
  kind: 'ink';
  bytes: Uint8Array<ArrayBuffer>;
  spread: boolean;
}

// Use a bounded grid instead of a full pixel label map (image-js). The horizontal
// gap bridges letters while the vertical gap keeps adjacent writing lines apart.
function segment({ data, width, height }: ImageData, left: number, w: number, h: number): InkRegion[] {
  const step = 6;
  const cols = Math.ceil(width / step);
  const cells = new Uint8Array(cols * Math.ceil(height / step));
  for (let y = 2; y < height - 2; y++) {
    for (let x = 2; x < width - 2; x++) {
      const i = (y * width + x) * 4 + 1;
      const dy = width * 8;
      const background = (data[i - dy]! + data[i + dy]! + data[i - 8]! + data[i + 8]!) / 4;
      if (background - data[i]! > 30) {
        const cell = Math.floor(y / step) * cols + Math.floor(x / step);
        cells[cell] = cells[cell]! + 1;
      }
    }
  }
  const regions: InkRegion[] = [];
  for (let start = 0; start < cells.length; start++) {
    if (cells[start]! < 3) continue;
    const queue = [start];
    cells[start] = 0;
    let l = cols, r = 0, t = height, b = 0;
    for (const index of queue) {
      const x = index % cols, y = Math.floor(index / cols);
      l = Math.min(l, x); r = Math.max(r, x + 1);
      t = Math.min(t, y); b = Math.max(b, y + 1);
      for (let row = y - 1; row <= y + 1; row++) {
        for (let col = Math.max(0, x - 2); col <= Math.min(cols - 1, x + 2); col++) {
          const next = row * cols + col;
          if (cells[next]! >= 3) { cells[next] = 0; queue.push(next); }
        }
      }
    }
    if (queue.length < 6) continue;
    const x = Math.round(l * step * w / width), y = Math.round(t * step * h / height);
    const dx = Math.min(w, Math.round(r * step * w / width)) - x;
    const dy = Math.min(h, Math.round(b * step * h / height)) - y;
    const kind = dy > h * .45 || dx * dy > w * h * .25 ? 'uncertain'
      : dy > h * .065 && dx > w * .055 ? 'drawing' : dx > dy * 1.6 ? 'writing' : 'uncertain';
    regions.push({ kind, x: left + x, y, width: dx, height: dy });
  }
  return regions.sort((a, b) => b.width * b.height - a.width * a.height).slice(0, 100);
}

export async function previewInk({ bytes, spread }: InkRequest) {
  const bitmap = await createImageBitmap(new Blob([bytes]));
  try {
    const { width, height } = bitmap;
    const middle = spread && width > 1 ? Math.floor(width / 2) : width;
    return (middle === width ? [0] : [0, middle]).flatMap(left => {
      const w = left ? width - left : middle;
      const size = fitImageSize(w, height, 960);
      const canvas = new OffscreenCanvas(size.width, size.height);
      try {
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) throw new Error('Cannot preview page regions.');
        ctx.fillStyle = 'white';
        ctx.fillRect(0, 0, size.width, size.height);
        ctx.drawImage(bitmap, left, 0, w, height, 0, 0, size.width, size.height);
        const regions = segment(ctx.getImageData(0, 0, size.width, size.height), left, w, height);
        return groupInk(regions, w, height);
      } finally {
        canvas.width = canvas.height = 0;
      }
    });
  } finally {
    bitmap.close();
  }
}
