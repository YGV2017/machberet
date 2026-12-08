import { isValidPageQuad } from '../pageValidation';
import type { PageQuad, Point2D } from '../types';

export const pageCorners = ['topLeft', 'topRight', 'bottomRight', 'bottomLeft'] as const;
export type PageCorner = typeof pageCorners[number];

export function fullImageQuad(width: number, height: number, isTwoPageSpread = false): PageQuad {
  return {
    topLeft: { x: 0, y: 0 },
    topRight: { x: width, y: 0 },
    bottomRight: { x: width, y: height },
    bottomLeft: { x: 0, y: height },
    isTwoPageSpread,
  };
}

export function clampPagePoint(point: Point2D, width: number, height: number): Point2D {
  return {
    x: Math.min(width, Math.max(0, point.x)),
    y: Math.min(height, Math.max(0, point.y)),
  };
}

export function movePageCorner(quad: PageQuad, corner: PageCorner, point: Point2D): PageQuad {
  const candidate = { ...quad, [corner]: point };
  return isValidPageQuad(candidate) ? candidate : quad;
}

export function fitImageSize(width: number, height: number, limit: number) {
  const scale = Math.min(1, limit / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export function pageWarpSize(quad: PageQuad, longEdgeLimit: number) {
  if (!isValidPageQuad(quad)) throw new Error('The four corners must enclose a convex page.');
  if (!Number.isSafeInteger(longEdgeLimit) || longEdgeLimit < 2) {
    throw new RangeError('The crop size limit must be an integer of at least 2 pixels.');
  }

  const { topLeft, topRight, bottomRight, bottomLeft } = quad;
  const distance = (a: Point2D, b: Point2D) => Math.hypot(a.x - b.x, a.y - b.y);
  return fitImageSize(
    Math.max(distance(topLeft, topRight), distance(bottomLeft, bottomRight)),
    Math.max(distance(topLeft, bottomLeft), distance(topRight, bottomRight)),
    longEdgeLimit,
  );
}
