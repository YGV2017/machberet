import { describe, expect, it } from 'vitest';
import { detectBlockDirection } from '../../src/core/bidi/blockDirection';

describe('detectBlockDirection', () => {
  it('detects pure Hebrew text as right-to-left', () => {
    expect(detectBlockDirection('רשימת קניות')).toBe('rtl');
    expect(detectBlockDirection('שָׁלוֹם עֲלֵיכֶם')).toBe('rtl');
    expect(detectBlockDirection('# הערות מחברת')).toBe('rtl');
  });

  it('detects pure English text as left-to-right', () => {
    expect(detectBlockDirection('Only English here')).toBe('ltr');
    expect(detectBlockDirection('Caching notes')).toBe('ltr');
  });

  it('keeps mixed Hebrew and English on automatic direction', () => {
    expect(detectBlockDirection('הרעיון של Caching במערכת')).toBe('auto');
    expect(detectBlockDirection('Caching בעברית')).toBe('auto');
  });

  it('treats numbers, punctuation, and empty text as automatic', () => {
    expect(detectBlockDirection('123 + 456 = 579')).toBe('auto');
    expect(detectBlockDirection('!!! ???')).toBe('auto');
    expect(detectBlockDirection('')).toBe('auto');
  });
});
