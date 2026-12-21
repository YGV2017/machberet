import { clampPagePoint } from '../image/pageGeometry';
import { isValidDrawingBox } from '../pageValidation';
import type { DrawingBox, Point2D } from '../types';
import type { InkRegion } from './IRegionDetector';

export function drawingBoxFromPoints(box: DrawingBox, from: Point2D, to: Point2D, width: number, height: number): DrawingBox {
  const first = clampPagePoint(from, width, height);
  const second = clampPagePoint(to, width, height);
  const x = Math.round(Math.min(first.x, second.x));
  const y = Math.round(Math.min(first.y, second.y));
  return { ...box, x, y, width: Math.round(Math.max(first.x, second.x)) - x, height: Math.round(Math.max(first.y, second.y)) - y };
}

export function drawingBoxFromInkRegion(region: InkRegion, index: number, width: number, height: number): DrawingBox | undefined {
  const candidate = drawingBoxFromPoints(
    { id: crypto.randomUUID(), index, x: region.x, y: region.y, width: region.width, height: region.height },
    { x: region.x, y: region.y },
    { x: region.x + region.width, y: region.y + region.height },
    width,
    height,
  );
  return candidate.width > 0 && candidate.height > 0 ? candidate : undefined;
}

export function appendInkRegions(
  boxes: readonly DrawingBox[],
  regions: readonly InkRegion[],
  width: number,
  height: number,
): DrawingBox[] {
  let draft = [...boxes];
  for (const region of regions) {
    const box = drawingBoxFromInkRegion(region, draft.length + 1, width, height);
    if (box) draft = appendDrawingSuggestions(draft, [box]);
  }
  return draft;
}

export function boxesOverlap(a: DrawingBox, b: DrawingBox): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

export function validateDrawingBoxes(boxes: readonly DrawingBox[], width: number, height: number): void {
  const ids = new Set<string>();
  for (const [position, box] of boxes.entries()) {
    const { x, y, width: boxWidth, height: boxHeight } = box;
    if (!isValidDrawingBox(box) || ![x, y, boxWidth, boxHeight].every(Number.isSafeInteger) ||
        x + boxWidth > width || y + boxHeight > height) {
      throw new Error('Each drawing box must enclose pixels inside the corrected page.');
    }
    if (ids.has(box.id) || box.index !== position + 1) {
      throw new Error('Drawing boxes require unique IDs and consecutive indices.');
    }
    if (boxes.slice(0, position).some((previous) => boxesOverlap(previous, box))) {
      throw new Error('Drawing boxes can touch edges but must not overlap.');
    }
    ids.add(box.id);
  }
}

export function reindexDrawingBoxes(boxes: readonly DrawingBox[]): DrawingBox[] {
  return boxes.map((box, i) => box.index === i + 1 ? box : { ...box, index: i + 1 });
}

/** Append suggestions only where they fit beside existing boxes. */
export function appendDrawingSuggestions(boxes: readonly DrawingBox[], suggestions: readonly DrawingBox[]): DrawingBox[] {
  const draft = [...boxes];
  for (const box of suggestions) {
    if (!draft.some((existing) => existing.id === box.id || boxesOverlap(existing, box))) {
      draft.push({ ...box, index: draft.length + 1 });
    }
  }
  return draft;
}
