import { useEffect, useRef, useState } from 'react';
import type { IImageLoader, ImagePreview } from '../../core/ingest/IImageLoader';
import type { IRegionDetector, InkGroup, InkRegion, PreparedRegions } from '../../core/region/IRegionDetector';
import {
  appendDrawingSuggestions, appendInkRegions, reindexDrawingBoxes, validateDrawingBoxes,
} from '../../core/region/drawingBoxes';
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
  readonly layoutModel?: File;
  readonly onOpenModelSettings?: () => void;
  readonly isTwoPageSpread: boolean;
  readonly onCancel: () => void;
  readonly onApply: (boxes: readonly DrawingBox[], preparedRegions: PreparedRegions) => void;
}

const buttonStyle = 'min-h-11 rounded-lg px-4 text-sm font-medium disabled:opacity-50';
const outline = `${buttonStyle} border border-slate-300 enabled:hover:bg-slate-100`;

export function DrawingWorkspace({ page, source, fileName, savedBoxes, savedRegions, detector, imageLoader,
  layoutModel, onOpenModelSettings, isTwoPageSpread, onCancel, onApply }: Props) {
  const [boxes, setBoxes] = useState(savedBoxes);
  const [selectedId, setSelectedId] = useState<string>();
  const [preview, setPreview] = useState<ImagePreview>();
  const [fragments, setFragments] = useState(false);
  const [ink, setInk] = useState<readonly InkGroup[]>();
  const [busy, setBusy] = useState<'prepare' | 'suggest' | 'ink'>();
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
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
      setNotice(undefined);
      prepared.current = undefined;
      replacePreview();
      return true;
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not edit the drawing box.');
      return false;
    }
  }

  function editBox(box: DrawingBox) {
    const next = boxes.some(({ id }) => id === box.id)
      ? boxes.map((previous) => previous.id === box.id ? box : previous)
      : [...boxes, box];
    changeBoxes(next, box.id);
  }

  const visibleInk = fragments ? ink?.flatMap((group) => group.members) : ink;
  const visibleDrawings = visibleInk?.filter((region) => region.kind === 'drawing') ?? [];

  function addInkRegions(regions: readonly InkRegion[]) {
    const next = appendInkRegions(boxes, regions, width, height);
    if (next.length === boxes.length) {
      setNotice(regions.length === 1 ? 'This region overlaps an existing drawing box.' : 'No new non-overlapping drawing regions to add.');
      return;
    }
    if (changeBoxes(next, next[boxes.length]?.id)) {
      const added = next.length - boxes.length;
      setNotice(`Added ${added} drawing ${added === 1 ? 'box' : 'boxes'}. Adjust if needed, then click Save drawing boxes.`);
    }
  }

  async function run(action: 'preview' | 'save' | 'suggest' | 'ink') {
    if (request.current) return;
    const controller = new AbortController();
    const { signal } = controller;
    request.current = controller;
    setBusy(action === 'ink' ? 'ink' : action === 'suggest' ? 'suggest' : 'prepare');
    setError(undefined);
    setNotice(undefined);
    try {
      if (action === 'ink') {
        const result = await detector.previewInk?.(page, isTwoPageSpread, signal);
        signal.throwIfAborted();
        setFragments(false);
        setInk(result);
        return;
      }
      if (action === 'suggest') {
        if (!layoutModel || !detector.suggestDrawingBoxes) return;
        const suggestions = await detector.suggestDrawingBoxes(page, layoutModel, isTwoPageSpread, signal);
        signal.throwIfAborted();
        const next = appendDrawingSuggestions(boxes, suggestions);
        if (next.length === boxes.length) setNotice('No additional drawing boxes found.');
        else if (changeBoxes(next, next[boxes.length]?.id)) {
          setNotice('Review the suggested boxes and check for nearby writing before saving.');
        }
        return;
      }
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
      if (!signal.aborted) setError(error instanceof Error ? error.message : action === 'suggest'
        ? 'Could not suggest drawing boxes.' : 'Could not prepare these drawings.');
    } finally {
      request.current = null;
      if (!signal.aborted) setBusy(undefined);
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
          <p className="text-sm text-slate-700">Drag over a drawing to box it, or preview regions to click and add them as masks.</p>
          <div className="flex flex-wrap gap-2">
            {detector.previewInk && (
              <button type="button" className={outline} disabled={Boolean(busy)} aria-pressed={Boolean(ink)}
                onClick={() => ink ? setInk(undefined) : void run('ink')}>
                {ink ? 'Hide regions' : 'Preview regions'}
              </button>
            )}
            {ink && ink.some(group => group.members.length > 1) && (
              <button type="button" className={outline} aria-pressed={fragments} onClick={() => setFragments(!fragments)}>
                {fragments ? 'Show groups' : 'Show fragments'}
              </button>
            )}
            {visibleDrawings.length > 0 && (
              <button type="button" className={outline} disabled={Boolean(busy)} onClick={() => addInkRegions(visibleDrawings)}>
                Select detected drawings
              </button>
            )}
          </div>
          {ink && <p role="status" className="text-sm">
            {ink.length ? 'Blue = writing, green = drawing, orange = uncertain. Click any region to add it as a mask.'
              : 'No distinct regions found. Mark drawings manually.'}
          </p>}
          <DrawingBoxCanvas ink={visibleInk} source={source} width={width} height={height} boxes={boxes} selectedId={selectedId}
            disabled={Boolean(busy)} onSelect={setSelectedId} onSelectInk={(region) => addInkRegions([region])} onEdit={editBox} />
        </div>
        <div className="min-w-0 space-y-3">
          {boxes.length > 0 && (
            <ol aria-label="Drawing boxes" className="space-y-2">
              {boxes.map((box) => (
                <li key={box.id} className="flex flex-wrap items-center gap-2">
                  <button type="button" className={`${outline} aria-pressed:border-teal-700 aria-pressed:bg-teal-50`}
                    aria-pressed={selectedId === box.id} disabled={Boolean(busy)} onClick={() => setSelectedId(box.id)}>
                    Drawing {box.index}
                  </button>
                  <button type="button" className={outline} aria-label={`Remove Drawing ${box.index}`} disabled={Boolean(busy)}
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
      {detector.suggestDrawingBoxes && (
        <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={outline} disabled={Boolean(busy) || !layoutModel}
              onClick={() => { void run('suggest'); }}>Suggest drawing boxes</button>
            {onOpenModelSettings && (
              <button type="button" className={outline} disabled={Boolean(busy)} onClick={onOpenModelSettings}>
                Model settings
              </button>
            )}
          </div>
          <p dir="auto" className="break-all text-sm text-slate-600">
            {layoutModel ? `Drawing model: ${layoutModel.name}` : 'No drawing model selected. Choose a local PP-DocLayout-S .onnx file in Model settings, or use Preview regions.'}
          </p>
        </div>
      )}
      {busy && <p role="status" className="text-sm text-slate-600">{busy === 'ink' ? 'Finding regions…' : busy === 'suggest' ? 'Finding drawings…' : 'Preparing drawing regions…'}</p>}
      {notice && <p role="status" className="text-sm text-slate-600">{notice}</p>}
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-900">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={outline} onClick={() => { request.current?.abort(); onCancel(); }}>Cancel</button>
        <button type="button" className={outline} disabled={Boolean(busy)}
          onClick={() => { void run('preview'); }}>Preview mask</button>
        <button type="button" disabled={Boolean(busy)} className={`${buttonStyle} bg-teal-700 text-white enabled:hover:bg-teal-800`}
          onClick={() => { void run('save'); }}>Save drawing boxes</button>
      </div>
    </section>
  );
}
