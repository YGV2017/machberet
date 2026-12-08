import type { DrawingBox, PageQuad, PageStatus, SourceMimeType } from './types';

const sourceMimeTypes = new Set<string>(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

export function isSourceMimeType(value: unknown): value is SourceMimeType {
  return typeof value === 'string' && sourceMimeTypes.has(value);
}

export function isValidPageQuad(quad: PageQuad): boolean {
  const { topLeft, topRight, bottomRight, bottomLeft } = quad;
  const turns = [
    [topLeft, topRight, bottomRight],
    [topRight, bottomRight, bottomLeft],
    [bottomRight, bottomLeft, topLeft],
    [bottomLeft, topLeft, topRight],
  ] as const;

  // Clockwise corners in image coordinates must define a strictly convex quad.
  return turns.every(([a, b, c]) => {
    const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
    return Number.isFinite(cross) && cross > 0;
  });
}

export function isValidDrawingBox(box: DrawingBox): boolean {
  const { id, index, x, y, width, height } = box;

  return id.trim().length > 0 && Number.isSafeInteger(index) && index > 0 &&
    [x, y, width, height].every(Number.isFinite) && x >= 0 && y >= 0 && width > 0 && height > 0;
}

const nextPageStatuses: Record<PageStatus, readonly PageStatus[]> = {
  ingested: ['cropped'],
  cropped: ['masked'],
  masked: ['transcribing'],
  transcribing: ['transcribed', 'failed'],
  transcribed: ['reviewed'],
  reviewed: [],
  failed: ['transcribing'],
};

export function canTransitionPageStatus(from: PageStatus, to: PageStatus): boolean {
  return nextPageStatuses[from].includes(to);
}
