import { describe, expect, it } from 'vitest';
import { canTransitionPageStatus, isSourceMimeType, isValidDrawingBox, isValidPageQuad } from '../../src/core/pageValidation';
import type { DrawingBox, PageQuad } from '../../src/core/types';

const spread: PageQuad = {
  topLeft: { x: 15, y: 10 },
  topRight: { x: 360, y: 20 },
  bottomRight: { x: 355, y: 200 },
  bottomLeft: { x: 28, y: 190 },
  isTwoPageSpread: true,
};

describe('page validation', () => {
  it('recognizes supported source MIME types', () => {
    expect(['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].every(isSourceMimeType)).toBe(true);
    expect(['image/gif', '', undefined, 1].some(isSourceMimeType)).toBe(false);
  });

  it('accepts a convex two-page spread and rejects crossing, concave and collapsed quads', () => {
    expect(isValidPageQuad(spread)).toBe(true);
    expect(isValidPageQuad({ ...spread, bottomRight: spread.bottomLeft, bottomLeft: spread.bottomRight })).toBe(false);
    expect(isValidPageQuad({ ...spread, bottomRight: { x: 70, y: 35 } })).toBe(false);
    expect(isValidPageQuad({ ...spread, bottomRight: spread.bottomLeft })).toBe(false);
    expect(isValidPageQuad({ ...spread, topRight: { x: Infinity, y: 20 } })).toBe(false);
  });

  it('accepts a positive drawing box with a bilingual label', () => {
    const box: DrawingBox = { id: 'box-1', index: 1, x: 0, y: 3, width: 20, height: 15, label: 'תרשים A' };

    expect(isValidDrawingBox(box)).toBe(true);
    expect(isValidDrawingBox({ ...box, height: 0 })).toBe(false);
    expect(isValidDrawingBox({ ...box, x: -1 })).toBe(false);
    expect(isValidDrawingBox({ ...box, y: NaN })).toBe(false);
    expect(isValidDrawingBox({ ...box, index: 1.5 })).toBe(false);
    expect(isValidDrawingBox({ ...box, id: ' ' })).toBe(false);
  });

  it('allows sequential processing and retries after transcription failure', () => {
    expect(canTransitionPageStatus('ingested', 'cropped')).toBe(true);
    expect(canTransitionPageStatus('cropped', 'masked')).toBe(true);
    expect(canTransitionPageStatus('masked', 'transcribing')).toBe(true);
    expect(canTransitionPageStatus('transcribing', 'transcribed')).toBe(true);
    expect(canTransitionPageStatus('transcribed', 'reviewed')).toBe(true);
    expect(canTransitionPageStatus('transcribing', 'failed')).toBe(true);
    expect(canTransitionPageStatus('failed', 'transcribing')).toBe(true);
    expect(canTransitionPageStatus('ingested', 'masked')).toBe(false);
    expect(canTransitionPageStatus('reviewed', 'transcribing')).toBe(false);
  });
});
