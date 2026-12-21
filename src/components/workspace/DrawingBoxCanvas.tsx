import { useRef, useState, type PointerEvent } from 'react';
import type { InkRegion } from '../../core/region/IRegionDetector';
import type { ImagePreview } from '../../core/ingest/IImageLoader';
import { drawingBoxFromPoints } from '../../core/region/drawingBoxes';
import type { DrawingBox, Point2D } from '../../core/types';

interface Props {
  readonly ink?: readonly InkRegion[];
  readonly source: ImagePreview;
  readonly width: number;
  readonly height: number;
  readonly boxes: readonly DrawingBox[];
  readonly selectedId?: string;
  readonly disabled: boolean;
  readonly onSelect: (id: string) => void;
  readonly onSelectInk?: (region: InkRegion) => void;
  readonly onEdit: (box: DrawingBox) => void;
}

type Corner = 'top left' | 'bottom right';
interface Gesture {
  readonly pointerId: number;
  readonly start: Point2D;
  readonly anchor: Point2D;
  readonly box: DrawingBox;
  readonly moving?: Point2D;
}

const corners = ['top left', 'bottom right'] as const;
const arrows: Partial<Record<string, Point2D>> = {
  ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 }, ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 },
};

function cornerPoint(box: DrawingBox, corner: Corner): Point2D {
  if (corner === 'top left') return { x: box.x, y: box.y };
  return { x: box.x + box.width, y: box.y + box.height };
}

export function DrawingBoxCanvas({ ink, source, width, height, boxes, selectedId, disabled, onSelect, onSelectInk, onEdit }: Props) {
  const surface = useRef<HTMLDivElement>(null);
  const gesture = useRef<Gesture>(null);
  const [draft, setDraft] = useState<DrawingBox>();

  function pointerPoint(event: PointerEvent) {
    const rect = surface.current?.getBoundingClientRect();
    if (!rect?.width || !rect.height) return undefined;
    return { x: (event.clientX - rect.left) * width / rect.width, y: (event.clientY - rect.top) * height / rect.height };
  }

  function start(event: PointerEvent, box?: DrawingBox, corner?: Corner) {
    if (disabled || !event.isPrimary || event.button !== 0 || gesture.current) return;
    const point = pointerPoint(event);
    if (!point) return;
    surface.current?.setPointerCapture(event.pointerId);
    const anchor = box && corner ? cornerPoint(box, corner === 'top left' ? 'bottom right' : 'top left') : point;
    gesture.current = {
      pointerId: event.pointerId, start: point, anchor,
      box: box ?? { id: crypto.randomUUID(), index: boxes.length + 1, x: point.x, y: point.y, width: 0, height: 0 },
      moving: box && corner ? cornerPoint(box, corner) : undefined,
    };
  }

  function update(event: PointerEvent, finish: boolean) {
    const active = gesture.current;
    if (!active || active.pointerId !== event.pointerId) return;
    const current = pointerPoint(event);
    const { anchor, box, moving, start } = active;
    const point = current && moving ? { x: moving.x + current.x - start.x, y: moving.y + current.y - start.y } : current;
    const edited = point && drawingBoxFromPoints(box, anchor, point, width, height);
    if (!finish) {
      if (edited) setDraft(edited);
      return;
    }
    gesture.current = null;
    setDraft(undefined);
    if (!edited || disabled || moving && point?.x === moving.x && point.y === moving.y) return;
    if (moving || edited.width > 0 && edited.height > 0) onEdit(edited);
  }

  function cancel(event: PointerEvent) {
    if (gesture.current?.pointerId !== event.pointerId) return;
    gesture.current = null;
    setDraft(undefined);
  }

  function position(box: Pick<DrawingBox, 'x' | 'y' | 'width' | 'height'>) {
    return { left: `${box.x / width * 100}%`, top: `${box.y / height * 100}%`,
      width: `${box.width / width * 100}%`, height: `${box.height / height * 100}%` };
  }

  return (
    <div className="rounded-xl bg-slate-100 p-6">
      <div ref={surface} className="relative mx-auto cursor-crosshair touch-none select-none"
        style={{ aspectRatio: `${width} / ${height}`, width: `min(100%, ${Math.round(520 * width / height)}px)` }}
        onPointerDown={(event) => start(event)} onPointerMove={(event) => update(event, false)}
        onPointerUp={(event) => update(event, true)} onPointerCancel={cancel} onLostPointerCapture={cancel}>
        <img src={source.url} alt="Corrected page for drawing boxes" draggable={false} className="absolute inset-0 h-full w-full" />
        {ink?.map((region, index) => {
          const style = region.kind === 'writing' ? 'border-blue-600 bg-blue-500/10 hover:bg-blue-500/20'
            : region.kind === 'drawing' ? 'border-green-700 bg-green-500/10 hover:bg-green-500/25'
              : 'border-dashed border-orange-600 bg-orange-400/10 hover:bg-orange-400/20';
          return onSelectInk ? (
            <button key={index} type="button" disabled={disabled}
              aria-label={`Add possible ${region.kind} ${index + 1} as drawing box`} style={position(region)}
              className={`absolute cursor-pointer border-2 ${style}`}
              onPointerDown={(event) => event.stopPropagation()} onClick={() => onSelectInk(region)} />
          ) : (
            <span key={index} role="img" aria-label={`Possible ${region.kind}`} style={position(region)}
              className={`pointer-events-none absolute border-2 ${style}`} />
          );
        })}
        {boxes.map((box) => (
          <button key={box.id} type="button" aria-label={`Select Drawing ${box.index} on page`}
            aria-pressed={selectedId === box.id} disabled={disabled} style={position(box)}
            className="absolute cursor-pointer overflow-hidden border-2 border-teal-700 bg-teal-700/20 text-left align-top aria-pressed:border-teal-950 aria-pressed:bg-teal-700/35"
            onPointerDown={(event) => event.stopPropagation()} onClick={() => onSelect(box.id)}>
            <span className="absolute top-0 left-0 rounded-br-sm bg-teal-900 px-1 text-xs text-white">{box.index}</span>
          </button>
        ))}
        {boxes.filter((box) => box.id === selectedId).map((box) => corners.map((corner) => {
          const { x, y } = cornerPoint(box, corner);
          return (
            <button key={corner} type="button" aria-label={`Resize Drawing ${box.index} from ${corner}`}
              disabled={disabled} style={{ left: `${x / width * 100}%`, top: `${y / height * 100}%` }}
              className="absolute flex size-11 -translate-x-1/2 -translate-y-1/2 cursor-nwse-resize items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-teal-950"
              onPointerDown={(event) => { event.stopPropagation(); start(event, box, corner); }}
              onKeyDown={(event) => {
                const delta = arrows[event.key];
                if (!delta) return;
                event.preventDefault();
                const step = Math.max(1, Math.round(Math.max(width, height) / 240)) * (event.shiftKey ? 10 : 1);
                const anchor = cornerPoint(box, corner === 'top left' ? 'bottom right' : 'top left');
                onEdit(drawingBoxFromPoints(box, anchor, { x: x + delta.x * step, y: y + delta.y * step }, width, height));
              }}>
              <span className="size-3 rounded-sm border border-white bg-teal-800 ring-1 ring-teal-950" />
            </button>
          );
        }))}
        {draft && <div aria-hidden="true" style={position(draft)} className="pointer-events-none absolute border-2 border-dashed border-teal-950 bg-teal-700/20" />}
      </div>
    </div>
  );
}
