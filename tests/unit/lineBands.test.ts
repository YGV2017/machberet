import { describe, expect, it } from 'vitest';
import { findTextLineBands } from '../../src/core/ocr/lineBands';

function blankGray(width: number, height: number): Uint8Array {
  return new Uint8Array(width * height).fill(255);
}

function inkRect(gray: Uint8Array, width: number, x0: number, y0: number, w: number, h: number): void {
  for (let y = y0; y < y0 + h; y += 1) {
    for (let x = x0; x < x0 + w; x += 1) gray[y * width + x] = 0;
  }
}

describe('findTextLineBands', () => {
  it('finds separated horizontal text lines with their ink extents and gaps', () => {
    const width = 120;
    const height = 80;
    const gray = blankGray(width, height);
    inkRect(gray, width, 20, 10, 60, 8);
    inkRect(gray, width, 10, 40, 80, 10);
    expect(findTextLineBands(gray, width, height)).toEqual([
      { top: 10, bottom: 18, left: 20, right: 80, gapBefore: 0 },
      { top: 40, bottom: 50, left: 10, right: 90, gapBefore: 22 },
    ]);
  });

  it('merges small gaps within one line and ignores blank pages', () => {
    const width = 100;
    const height = 60;
    const gray = blankGray(width, height);
    inkRect(gray, width, 10, 20, 30, 3);
    inkRect(gray, width, 10, 24, 30, 3);
    const bands = findTextLineBands(gray, width, height);
    expect(bands).toHaveLength(1);
    expect(bands[0]).toMatchObject({ top: 20, bottom: 27 });
    expect(findTextLineBands(blankGray(50, 40), 50, 40)).toEqual([]);
    expect(findTextLineBands(new Uint8Array(0), 0, 0)).toEqual([]);
  });

  it('removes a periodic grid while keeping the text lines between grid rows', () => {
    const width = 360;
    const height = 240;
    const gray = new Uint8Array(width * height).fill(240);
    for (let y = 20; y <= 220; y += 15) {
      for (let x = 20; x < 340; x += 1) gray[y * width + x] = 170;
    }
    inkRect(gray, width, 40, 24, 120, 6);
    inkRect(gray, width, 60, 69, 180, 6);
    expect(findTextLineBands(gray, width, height)).toEqual([
      { top: 24, bottom: 30, left: 40, right: 160, gapBefore: 0 },
      { top: 69, bottom: 75, left: 60, right: 240, gapBefore: 39 },
    ]);
  });

  it('finds text over a smooth illumination gradient without treating the shadow as ink', () => {
    const width = 300;
    const height = 160;
    const gray = new Uint8Array(width * height);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) gray[y * width + x] = Math.round(120 + (x * 135) / width);
    }
    inkRect(gray, width, 30, 30, 170, 6);
    inkRect(gray, width, 50, 90, 140, 6);
    const bands = findTextLineBands(gray, width, height);
    expect(bands).toHaveLength(2);
    expect(bands[0]).toMatchObject({ top: 30, bottom: 36, left: 30, right: 200 });
    expect(bands[1]).toMatchObject({ top: 90, bottom: 96, left: 50, right: 190 });
  });

  it('estimates skew and separates two tilted lines', () => {
    const width = 260;
    const height = 160;
    const gray = blankGray(width, height);
    const slope = 0.06;
    for (const baseline of [30, 90]) {
      for (let x = 30; x < 220; x += 1) {
        const y = Math.round(baseline + slope * x);
        for (let dy = -1; dy <= 1; dy += 1) gray[(y + dy) * width + x] = 0;
      }
    }
    const bands = findTextLineBands(gray, width, height);
    expect(bands).toHaveLength(2);
    expect(bands[0]!.top).toBeLessThan(bands[1]!.top);
    expect(bands[0]!.bottom).toBeLessThan(bands[1]!.top);
    expect(bands[0]!.left).toBeLessThan(40);
    expect(bands[0]!.right).toBeGreaterThan(210);
  });

  it('splits wide horizontal gaps into separate column segments', () => {
    const width = 400;
    const height = 100;
    const gray = blankGray(width, height);
    inkRect(gray, width, 20, 30, 100, 6);
    inkRect(gray, width, 270, 30, 110, 6);
    inkRect(gray, width, 20, 60, 100, 6);
    inkRect(gray, width, 270, 60, 110, 6);
    expect(findTextLineBands(gray, width, height)).toEqual([
      { top: 30, bottom: 36, left: 20, right: 120, gapBefore: 0 },
      { top: 30, bottom: 36, left: 270, right: 380, gapBefore: 0 },
      { top: 60, bottom: 66, left: 20, right: 120, gapBefore: 24 },
      { top: 60, bottom: 66, left: 270, right: 380, gapBefore: 0 },
    ]);
  });

  it('rejects a tall sparse drawing band while keeping nearby text lines', () => {
    const width = 300;
    const height = 300;
    const gray = blankGray(width, height);
    inkRect(gray, width, 20, 20, 120, 6);
    inkRect(gray, width, 20, 42, 120, 6);
    inkRect(gray, width, 20, 64, 120, 6);
    inkRect(gray, width, 20, 86, 120, 6);
    for (let x = 40; x < 260; x += 20) inkRect(gray, width, x, 130, 2, 110);
    const bands = findTextLineBands(gray, width, height);
    expect(bands.map(({ top, bottom }) => [top, bottom])).toEqual([
      [20, 26], [42, 48], [64, 70], [86, 92],
    ]);
  });
});
