import { describe, expect, it } from 'vitest';
import {
  appendDrawingSuggestions, appendInkRegions, boxesOverlap, drawingBoxFromInkRegion, drawingBoxFromPoints,
  reindexDrawingBoxes, validateDrawingBoxes,
} from '../../src/core/region/drawingBoxes';
import type { DrawingBox } from '../../src/core/types';

const first: DrawingBox = { id: 'a', index: 1, x: 0, y: 0, width: 15, height: 20 };
const second: DrawingBox = { id: 'b', index: 2, x: 15, y: 0, width: 20, height: 20 };

describe('drawing box geometry', () => {
  it('normalizes reverse drags, rounds edges, and clamps to the corrected image', () => {
    expect(drawingBoxFromPoints(first, { x: 35.6, y: 24 }, { x: -8, y: 2.7 }, 30, 25)).toEqual({
      ...first, x: 0, y: 3, width: 30, height: 21,
    });
    const empty = drawingBoxFromPoints(first, { x: 1.1, y: 1 }, { x: 1.2, y: 10 }, 30, 25);
    expect(() => validateDrawingBoxes([empty], 30, 25)).toThrow('enclose pixels');
    expect(() => validateDrawingBoxes([{ ...first, x: 0.1 }], 30, 25)).toThrow('enclose pixels');
    expect(() => validateDrawingBoxes([first, second], 34, 20)).toThrow('inside the corrected page');
  });

  it('allows shared edges and rejects intersecting or contained boxes', () => {
    expect(boxesOverlap(first, second)).toBe(false);
    expect(boxesOverlap(first, { ...second, x: 14 })).toBe(true);
    expect(boxesOverlap(first, { ...second, x: 1, y: 1, width: 2, height: 2 })).toBe(true);
    expect(() => validateDrawingBoxes([first, second], 35, 20)).not.toThrow();
    expect(() => validateDrawingBoxes([first, { ...second, x: 14 }], 35, 20)).toThrow('must not overlap');
  });

  it('requires unique IDs and closes numbering gaps without changing box identity', () => {
    expect(() => validateDrawingBoxes([first, { ...second, id: first.id }], 35, 20)).toThrow('unique IDs');
    expect(() => validateDrawingBoxes([second], 35, 20)).toThrow('consecutive indices');
    const reindexed = reindexDrawingBoxes([second]);
    expect(reindexed).toEqual([{ ...second, index: 1 }]);
    expect(() => validateDrawingBoxes(reindexed, 35, 20)).not.toThrow();
    expect(second.index).toBe(2);
  });

  it('keeps manual boxes and appends only disjoint suggestions with new indices', () => {
    const duplicate = { ...first, id: 'duplicate' };
    const third = { ...second, id: 'third', x: 35 };
    const draft = appendDrawingSuggestions([first], [duplicate, { ...second, index: 1 }, third]);
    expect(draft).toEqual([first, second, { ...third, index: 3 }]);
    expect(draft[0]).toBe(first);
  });

  it('converts non-overlapping ink regions into clamped drawing boxes', () => {
    const clamped = drawingBoxFromInkRegion({ kind: 'drawing', x: -2.4, y: 1.2, width: 10.8, height: 12.2 }, 1, 20, 20);
    expect(clamped).toMatchObject({ index: 1, x: 0, y: 1, width: 8, height: 12 });
    expect(drawingBoxFromInkRegion({ kind: 'drawing', x: 1, y: 1, width: 0.2, height: 5 }, 1, 20, 20)).toBeUndefined();

    const merged = appendInkRegions([first], [
      { kind: 'drawing', x: 5, y: 5, width: 20, height: 10 },
      { kind: 'drawing', x: 16, y: 2, width: 8, height: 8 },
      { kind: 'drawing', x: 18, y: 4, width: 4, height: 4 },
    ], 40, 40);
    expect(merged).toHaveLength(2);
    expect(merged[0]).toBe(first);
    expect(merged[1]).toMatchObject({ index: 2, x: 16, y: 2, width: 8, height: 8 });
  });
});
