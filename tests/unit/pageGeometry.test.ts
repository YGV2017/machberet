import { describe, expect, it } from 'vitest';
import { clampPagePoint, fullImageQuad, movePageCorner, pageWarpSize } from '../../src/core/image/pageGeometry';

describe('page geometry', () => {
  it('uses pixel edges and clamps moves to the oriented image', () => {
    const quad = fullImageQuad(100, 60);
    expect(quad.bottomRight).toEqual({ x: 100, y: 60 });
    expect(clampPagePoint({ x: 108, y: -3 }, 100, 60)).toEqual({ x: 100, y: 0 });
  });

  it('keeps the previous boundary if a corner would make it concave or crossed', () => {
    const quad = fullImageQuad(100, 60);
    expect(movePageCorner(quad, 'topLeft', { x: 85, y: 50 })).toBe(quad);
    expect(movePageCorner(quad, 'topLeft', { x: 12, y: 9 }).topLeft).toEqual({ x: 12, y: 9 });
  });

  it('preserves the aspect ratio of a capped two-page spread and avoids upscaling', () => {
    const quad = fullImageQuad(3000, 1000, true);
    expect(pageWarpSize(quad, 900)).toEqual({ width: 900, height: 300 });
    expect(pageWarpSize(quad, 4000)).toEqual({ width: 3000, height: 1000 });
  });

  it('rejects collapsed boundaries and invalid pixel limits', () => {
    expect(() => pageWarpSize(fullImageQuad(0, 100), 200)).toThrow('convex');
    expect(() => pageWarpSize(fullImageQuad(100, 100), Number.POSITIVE_INFINITY)).toThrow('size limit');
  });
});
