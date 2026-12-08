import { clampPagePoint } from '../image/pageGeometry';
import { isValidDrawingBox } from '../pageValidation';
import type { DrawingBox, Point2D } from '../types';

export function drawingBoxFromPoints(box: DrawingBox, from: Point2D, to: Point2D, width: number, height: number): DrawingBox {
  const first = clampPagePoint(from, width, height);
  const second = clampPagePoint(to, width, height);
  const x = Math.round(Math.min(first.x, second.x));
  const y = Math.round(Math.min(first.y, second.y));
  return { ...box, x, y, width: Math.round(Math.max(first.x, second.x)) - x, height: Math.round(Math.max(first.y, second.y)) - y };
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
