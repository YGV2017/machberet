import { useEffect, useRef, useState } from 'react';
import type { IImageLoader, ImagePreview } from '../../core/ingest/IImageLoader';
import type { IRegionDetector, PreparedRegions } from '../../core/region/IRegionDetector';
import { reindexDrawingBoxes, validateDrawingBoxes } from '../../core/region/drawingBoxes';
import type { DrawingBox, WarpedPage } from '../../core/types';
import { DrawingBoxCanvas } from './DrawingBoxCanvas';

interface Props {
  readonly page: WarpedPage;
  readonly source: ImagePreview;
  readonly fileName: string;
  readonly savedBoxes: readonly DrawingBox[];
  readonly savedRegions?: PreparedRegions;
  readonly detector: IRegionDetector;
  readonly imageLoader: IImageLoader;
  readonly onCancel: () => void;
  readonly onApply: (boxes: readonly DrawingBox[], preparedRegions: PreparedRegions) => void;
}

const buttonStyle = 'min-h-11 rounded-lg px-4 text-sm font-medium disabled:opacity-50';
const outline = `${buttonStyle} border border-slate-300 enabled:hover:bg-slate-100`;

export function DrawingWorkspace({ page, source, fileName, savedBoxes, savedRegions, detector, imageLoader, onCancel, onApply }: Props) {
  const [boxes, setBoxes] = useState(savedBoxes);
  const [selectedId, setSelectedId] = useState<string>();
  const [preview, setPreview] = useState<ImagePreview>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const heading = useRef<HTMLHeadingElement>(null);
  const request = useRef<AbortController>(null);
  const previewResource = useRef<ImagePreview>(undefined);
  const prepared = useRef(savedRegions);
  const { width, height } = page;

  useEffect(() => {
    heading.current?.focus();
    return () => {
      request.current?.abort();
      previewResource.current?.release();
    };
  }, []);

  function replacePreview(next?: ImagePreview) {
    previewResource.current?.release();
    previewResource.current = next;
    setPreview(next);
  }

  function changeBoxes(next: readonly DrawingBox[], selection?: string) {
    try {
      validateDrawingBoxes(next, width, height);
      setBoxes(next);
      setSelectedId(selection);
      setError(undefined);
      prepared.current = undefined;
      replacePreview();
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not edit the drawing box.');
    }
  }

  function editBox(box: DrawingBox) {
    const next = boxes.some(({ id }) => id === box.id)
      ? boxes.map((previous) => previous.id === box.id ? box : previous)
      : [...boxes, box];
    changeBoxes(next, box.id);
  }

  async function prepare(action: 'preview' | 'save') {
    if (request.current) return;
    const controller = new AbortController();
    const { signal } = controller;
    request.current = controller;
    setBusy(true);
    setError(undefined);
    try {
      const regions = prepared.current ?? await detector.prepare(page, boxes, undefined, signal);
      signal.throwIfAborted();
      prepared.current = regions;
      if (action === 'save') {
        onApply(boxes, regions);
      } else {
        const file = new File([Uint8Array.from(regions.maskedPage.pngBytes)], 'masked.png', { type: 'image/png' });
        const { preview: thumbnail } = await imageLoader.load('masked-preview', file, signal);
        if (signal.aborted) thumbnail.release();
        else replacePreview(thumbnail);
      }
    } catch (error) {
      if (!signal.aborted) setError(error instanceof Error ? error.message : 'Could not prepare these drawings.');
    } finally {
      request.current = null;
      if (!signal.aborted) setBusy(false);
    }
  }

  return (
    <section aria-labelledby="drawing-title" className="space-y-4">
      <div>
        <h2 ref={heading} id="drawing-title" tabIndex={-1} className="text-xl font-semibold text-slate-950">Mark drawings</h2>
        <p dir="auto" className="break-words text-sm text-slate-600">{fileName}</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-2">
          <p className="text-sm text-slate-700">Drag over a drawing to box it. Select a box to resize it with its handles.</p>
          <DrawingBoxCanvas source={source} width={width} height={height} boxes={boxes} selectedId={selectedId}
            disabled={busy} onSelect={setSelectedId} onEdit={editBox} />
        </div>
        <div className="min-w-0 space-y-3">
          {boxes.length > 0 && (
            <ol aria-label="Drawing boxes" className="space-y-2">
              {boxes.map((box) => (
                <li key={box.id} className="flex flex-wrap items-center gap-2">
                  <button type="button" className={`${outline} aria-pressed:border-teal-700 aria-pressed:bg-teal-50`}
                    aria-pressed={selectedId === box.id} disabled={busy} onClick={() => setSelectedId(box.id)}>
                    Drawing {box.index}
                  </button>
                  <button type="button" className={outline} aria-label={`Remove Drawing ${box.index}`} disabled={busy}
                    onClick={() => changeBoxes(reindexDrawingBoxes(boxes.filter(({ id }) => id !== box.id)),
                      selectedId === box.id ? undefined : selectedId)}>
                    Remove
                  </button>
                </li>
              ))}
            </ol>
          )}
          {preview && (
            <figure className="space-y-2">
              <figcaption className="text-sm font-medium text-slate-700">Masked preview</figcaption>
              <img src={preview.url} alt="Page with drawing placeholders" className="mx-auto max-h-[32rem] max-w-full rounded-md object-contain" />
            </figure>
          )}
        </div>
      </div>
      {busy && <p role="status" className="text-sm text-slate-600">Preparing drawing regions…</p>}
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-900">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={outline} onClick={() => { request.current?.abort(); onCancel(); }}>Cancel</button>
        <button type="button" className={outline} disabled={busy}
          onClick={() => { void prepare('preview'); }}>Preview mask</button>
        <button type="button" disabled={busy} className={`${buttonStyle} bg-teal-700 text-white enabled:hover:bg-teal-800`}
          onClick={() => { void prepare('save'); }}>Save drawing boxes</button>
      </div>
    </section>
  );
}
