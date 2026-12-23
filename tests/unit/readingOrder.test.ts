import { describe, expect, it } from 'vitest';
import { detectReadingDirection, orderOcrLines, type RecognizedLineBand } from '../../src/core/ocr/readingOrder';
import { visualToLogical } from '../../src/core/ocr/visualOrder';

function line(
  text: string,
  top: number,
  bottom: number,
  left: number,
  right: number,
): RecognizedLineBand {
  return { text, top, bottom, left, right, gapBefore: 0 };
}

describe('visualToLogical', () => {
  it('keeps left-to-right text unchanged', () => {
    expect(visualToLogical('hello 123')).toBe('hello 123');
  });

  it('reverses Hebrew visual order into logical order', () => {
    expect(visualToLogical('םולש')).toBe('שלום');
    expect(visualToLogical('123 םולש')).toBe('שלום 123');
    expect(visualToLogical('hello םולש')).toBe('שלום hello');
  });
});

describe('detectReadingDirection', () => {
  it('detects Hebrew and Latin primary scripts', () => {
    expect(detectReadingDirection('שלום עולם')).toBe('rtl');
    expect(detectReadingDirection('Hello world')).toBe('ltr');
    expect(detectReadingDirection('שלום hello world')).toBe('ltr');
    expect(detectReadingDirection('123 !!!')).toBe('ltr');
  });
});

describe('orderOcrLines', () => {
  it('reads two English columns left to right', () => {
    const lines = [
      line('Right one', 20, 30, 250, 400),
      line('Left two', 40, 50, 20, 180),
      line('Right two', 40, 50, 250, 400),
      line('Left one', 20, 30, 20, 180),
    ];
    expect(orderOcrLines(lines, 420)).toBe('Left one\nLeft two\nRight one\nRight two');
  });

  it('reads two Hebrew columns right to left', () => {
    const lines = [
      line('שמאלית ראשונה', 20, 30, 20, 180),
      line('ימנית ראשונה', 20, 30, 250, 400),
      line('ימנית שנייה', 40, 50, 250, 400),
      line('שמאלית שנייה', 40, 50, 20, 180),
    ];
    expect(orderOcrLines(lines, 420)).toBe('ימנית ראשונה\nימנית שנייה\nשמאלית ראשונה\nשמאלית שנייה');
  });

  it('places full-width headings and footers around column content', () => {
    const lines = [
      line('Footer', 120, 130, 10, 410),
      line('Column B', 40, 50, 250, 400),
      line('Headline', 5, 15, 10, 410),
      line('Column A', 40, 50, 20, 180),
    ];
    expect(orderOcrLines(lines, 420)).toBe('Headline\nColumn A\nColumn B\nFooter');
  });

  it('inserts a blank line across a large paragraph gap in one column', () => {
    const lines = [
      line('First line', 10, 20, 20, 300),
      line('Second line', 25, 35, 20, 300),
      line('Third line', 70, 80, 20, 300),
    ];
    expect(orderOcrLines(lines, 320)).toBe('First line\nSecond line\n\nThird line');
  });
});
