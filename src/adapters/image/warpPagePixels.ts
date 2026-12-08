import { Matrix, solve } from 'ml-matrix';
import type { EnhanceMode, PageQuad } from '../../core/types';

function inverseHomography(quad: PageQuad) {
  const pairs = [
    [quad.topLeft, 0, 0], [quad.topRight, 1, 0],
    [quad.bottomRight, 1, 1], [quad.bottomLeft, 0, 1],
  ] as const;
  const rows: number[][] = [];
  const coordinates: number[] = [];
  // Solve from the unit output rectangle to the source. Sampling this way
  // gives each output pixel a source coordinate, even in enlarged regions.
  for (const [point, u, v] of pairs) {
    rows.push(
      [u, v, 1, 0, 0, 0, -u * point.x, -v * point.x],
      [0, 0, 0, u, v, 1, -u * point.y, -v * point.y],
    );
    coordinates.push(point.x, point.y);
  }
  const coefficients = solve(new Matrix(rows), Matrix.columnVector(coordinates));
  return {
    a: coefficients.get(0, 0), b: coefficients.get(1, 0), c: coefficients.get(2, 0),
    d: coefficients.get(3, 0), e: coefficients.get(4, 0), f: coefficients.get(5, 0),
    g: coefficients.get(6, 0), h: coefficients.get(7, 0),
  };
}

export function warpPagePixels(source: ImageData, quad: PageQuad, width: number, height: number): ImageData {
  const { a, b, c, d, e, f, g, h } = inverseHomography(quad);
  const output = new ImageData(width, height);
  const pixels = source.data;
  const result = output.data;

  for (let row = 0; row < height; row += 1) {
    const v = (row + 0.5) / height;
    for (let column = 0; column < width; column += 1) {
      const u = (column + 0.5) / width;
      const divisor = g * u + h * v + 1;
      const x = Math.min(source.width - 1, Math.max(0, (a * u + b * v + c) / divisor - 0.5));
      const y = Math.min(source.height - 1, Math.max(0, (d * u + e * v + f) / divisor - 0.5));
      const left = Math.floor(x);
      const top = Math.floor(y);
      const right = Math.min(left + 1, source.width - 1);
      const bottom = Math.min(top + 1, source.height - 1);
      const dx = x - left;
      const dy = y - top;
      const tl = 4 * (top * source.width + left);
      const tr = 4 * (top * source.width + right);
      const bl = 4 * (bottom * source.width + left);
      const br = 4 * (bottom * source.width + right);
      const offset = 4 * (row * width + column);
      for (let channel = 0; channel < 3; channel += 1) {
        const upper = pixels[tl + channel]! * (1 - dx) + pixels[tr + channel]! * dx;
        const lower = pixels[bl + channel]! * (1 - dx) + pixels[br + channel]! * dx;
        result[offset + channel] = upper * (1 - dy) + lower * dy;
      }
      result[offset + 3] = 255;
    }
  }
  return output;
}

function luminance(pixels: Uint8ClampedArray, offset: number): number {
  return Math.round((77 * pixels[offset]! + 150 * pixels[offset + 1]! + 29 * pixels[offset + 2]!) / 256);
}

export function enhancePagePixels({ data }: ImageData, mode: EnhanceMode): void {
  if (mode === 'original') return;
  const histogram = new Uint32Array(256);
  let samples = 0;
  for (let offset = 0; offset < data.length; offset += 16) {
    const value = luminance(data, offset);
    histogram[value] = histogram[value]! + 1;
    samples += 1;
  }

  function percentile(fraction: number) {
    let count = 0;
    for (const [value, frequency] of histogram.entries()) {
      count += frequency;
      if (count >= samples * fraction) return value;
    }
    return 255;
  }

  const black = Math.min(55, percentile(0.02));
  const white = Math.max(130, percentile(0.98));
  const contrast = 255 / (white - black);
  const threshold = black + 0.62 * (white - black);
  for (let offset = 0; offset < data.length; offset += 4) {
    if (mode === 'bw_doc') {
      const value = luminance(data, offset) < threshold ? 0 : 255;
      data[offset] = data[offset + 1] = data[offset + 2] = value;
    } else {
      for (let channel = 0; channel < 3; channel += 1) {
        data[offset + channel] = (data[offset + channel]! - black) * contrast;
      }
    }
  }
}
