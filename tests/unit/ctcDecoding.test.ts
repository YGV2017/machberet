import { describe, expect, it } from 'vitest';
import { decodeCtcLogits, parseCharset } from '../../src/core/ocr/ctcDecoding';

function logitsFrom(classes: number, steps: readonly number[]): Float32Array {
  const logits = new Float32Array(steps.length * classes);
  steps.forEach((step, index) => {
    logits[index * classes + step] = 1;
  });
  return logits;
}

describe('parseCharset', () => {
  it('reads one character per line like charset_v2f.txt', () => {
    expect(parseCharset('!\nא\nב\n')).toEqual(['!', 'א', 'ב']);
    expect(parseCharset('!\r\nא\r\nב\r\n')).toEqual(['!', 'א', 'ב']);
  });

  it('reads JSON character arrays and ignores empty input', () => {
    expect(parseCharset('[" ", "א", "b"]')).toEqual([' ', 'א', 'b']);
    expect(parseCharset('   \n')).toEqual([]);
  });
});

describe('decodeCtcLogits', () => {
  it('decodes repeats, blanks, charset order, and the trailing space class', () => {
    // charset of 3: classes are 0 blank, 1 A, 2 B, 3 C, 4 space.
    const logits = logitsFrom(5, [1, 1, 0, 2, 0, 4, 3]);
    expect(decodeCtcLogits(logits, 7, 5, ['A', 'B', 'C'])).toBe('AB C');
  });

  it('maps the final charset character and ignores out-of-range classes', () => {
    const logits = logitsFrom(3, [1, 2, 0]);
    expect(decodeCtcLogits(logits, 3, 3, ['א', 'ב'])).toBe('אב');
    const space = logitsFrom(3, [2, 0]);
    expect(decodeCtcLogits(space, 2, 3, ['א'])).toBe(' ');
    const outOfRange = logitsFrom(5, [4, 0]);
    expect(decodeCtcLogits(outOfRange, 2, 5, ['א'])).toBe('');
  });
});
