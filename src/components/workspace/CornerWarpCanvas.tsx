import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { clampPagePoint, movePageCorner, pageCorners, type PageCorner } from '../../core/image/pageGeometry';
import type { ImagePreview } from '../../core/ingest/IImageLoader';
import type { PageQuad, Point2D } from '../../core/types';

interface Props {
  readonly source: ImagePreview;
  readonly width: number;
  readonly height: number;
  readonly quad: PageQuad;
  readonly disabled: boolean;
  readonly onChange: (quad: PageQuad) => void;
}

const cornerLabels: Record<PageCorner, string> = {
  topLeft: 'Top left corner', topRight: 'Top right corner',
  bottomRight: 'Bottom right corner', bottomLeft: 'Bottom left corner',
};
const arrows: Partial<Record<string, Point2D>> = {
  ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 },
};

export function CornerWarpCanvas({ source, width, height, quad, disabled, onChange }: Props) {
  const image = useRef<HTMLDivElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ id: number; corner: PageCorner; origin: Point2D; initial: PageQuad }>(null);
  const [loupe, setLoupe] = useState<{ point: Point2D; width: number; height: number }>();

  useEffect(() => {
    const canvas = overlay.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.beginPath();
    for (const corner of pageCorners) {
      const { x, y } = quad[corner];
      context.lineTo(x * canvas.width / width, y * canvas.height / height);
    }
    context.closePath();
    context.strokeStyle = '#0f766e';
    context.lineWidth = Math.max(2, Math.max(canvas.width, canvas.height) / 180);
    context.stroke();
  }, [height, quad, width]);

  function updateCorner(corner: PageCorner, point: Point2D) {
    const next = movePageCorner(quad, corner, clampPagePoint(point, width, height));
    if (next !== quad) onChange(next);
    return next[corner];
  }

  function showLoupe(pointerType: string, point: Point2D) {
    if (pointerType !== 'touch' && pointerType !== 'pen') return;
    const rect = image.current?.getBoundingClientRect();
    if (rect) setLoupe({ point, width: rect.width, height: rect.height });
  }

  function movePointer(event: PointerEvent<HTMLButtonElement>) {
    const active = drag.current;
    const rect = image.current?.getBoundingClientRect();
    if (disabled || !active || active.id !== event.pointerId || !rect?.width || !rect.height) return;
    const { x, y } = active.initial[active.corner];
    const point = updateCorner(active.corner, {
      x: x + (event.clientX - active.origin.x) * width / rect.width,
      y: y + (event.clientY - active.origin.y) * height / rect.height,
    });
    showLoupe(event.pointerType, point);
  }

  function finishPointer(event: PointerEvent<HTMLButtonElement>, cancelled = false) {
    const active = drag.current;
    if (active?.id !== event.pointerId) return;
    drag.current = null;
    setLoupe(undefined);
    if (cancelled && active.initial !== quad) onChange(active.initial);
  }

  const loupeX = loupe ? loupe.point.x * loupe.width / width : 0;
  const loupeY = loupe ? loupe.point.y * loupe.height / height : 0;

  return (
    <div className="rounded-xl bg-slate-100 p-6">
      <div
        ref={image}
        className="relative mx-auto"
        style={{ aspectRatio: `${width} / ${height}`, width: `min(100%, ${Math.round(520 * width / height)}px)` }}
      >
        <img
          alt="Original page"
          src={source.url}
          className="absolute inset-0 h-full w-full select-none"
          draggable={false}
        />
        <canvas
          ref={overlay}
          aria-hidden="true"
          width={source.width}
          height={source.height}
          className="pointer-events-none absolute inset-0 h-full w-full"
        />
        {pageCorners.map((corner) => (
          <button
            key={corner}
            type="button"
            aria-label={cornerLabels[corner]}
            className="group absolute flex size-11 -translate-x-1/2 -translate-y-1/2 touch-none select-none items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-slate-950 enabled:cursor-grab enabled:active:cursor-grabbing"
            style={{ left: `${quad[corner].x / width * 100}%`, top: `${quad[corner].y / height * 100}%` }}
            disabled={disabled}
            onPointerDown={(event) => {
              if (!event.isPrimary || event.button !== 0 || drag.current) return;
              event.currentTarget.setPointerCapture(event.pointerId);
              drag.current = {
                id: event.pointerId, corner, initial: quad, origin: { x: event.clientX, y: event.clientY },
              };
              showLoupe(event.pointerType, quad[corner]);
            }}
            onPointerMove={movePointer}
            onPointerUp={(event) => { movePointer(event); finishPointer(event); }}
            onPointerCancel={(event) => finishPointer(event, true)}
            onLostPointerCapture={(event) => finishPointer(event)}
            onKeyDown={(event) => {
              const delta = arrows[event.key];
              if (!delta) return;
              event.preventDefault();
              const step = Math.max(1, Math.round(Math.max(width, height) / 240)) * (event.shiftKey ? 10 : 1);
              updateCorner(corner, { x: quad[corner].x + delta.x * step, y: quad[corner].y + delta.y * step });
            }}
          >
            <span className="size-4 rounded-full border-2 border-white bg-teal-700 shadow ring-1 ring-teal-900 group-active:scale-125" />
          </button>
        ))}
        {loupe && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute z-10 flex size-24 items-center justify-center rounded-full bg-slate-100 shadow-lg ring-2 ring-teal-700"
            style={{
              left: Math.max(0, Math.min(loupe.width - 96, loupeX - 48)),
              top: loupeY >= 132 ? loupeY - 128 : loupeY + 28,
              backgroundImage: `url("${source.url}")`,
              backgroundSize: `${loupe.width * 2.5}px ${loupe.height * 2.5}px`,
              backgroundPosition: `${48 - 2.5 * loupeX}px ${48 - 2.5 * loupeY}px`,
              backgroundRepeat: 'no-repeat',
            }}
          >
            <span className="size-3 rounded-full border-2 border-teal-700 bg-white/50" />
          </div>
        )}
      </div>
    </div>
  );
}
