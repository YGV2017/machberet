import { useEffect, useRef, useState } from 'react';
import type { IPageProcessor } from '../../core/image/IPageProcessor';
import { fullImageQuad, pageCorners } from '../../core/image/pageGeometry';
import type { IImageLoader, ImagePreview } from '../../core/ingest/IImageLoader';
import type { ImportedPage } from '../../core/ingest/ingestSource';
import { createImagePreview } from '../../core/ingest/memoryManager';
import type { EnhanceMode, PageQuad, WarpedPage } from '../../core/types';
import { CornerWarpCanvas } from './CornerWarpCanvas';

interface Props {
  readonly page: ImportedPage;
  readonly savedQuad?: PageQuad;
  readonly savedMode?: EnhanceMode;
  readonly hasDrawingBoxes: boolean;
  readonly processor: IPageProcessor;
  readonly imageLoader: IImageLoader;
  readonly onCancel: () => void;
  readonly onApply: (quad: PageQuad, warped: WarpedPage, preview: ImagePreview) => void;
}

const buttonStyle = 'min-h-11 rounded-lg px-4 text-sm font-medium disabled:opacity-50';
const outline = `${buttonStyle} border border-slate-300 enabled:hover:bg-slate-100`;

export function CropWorkspace({ page, savedQuad, savedMode, hasDrawingBoxes, processor, imageLoader, onCancel, onApply }: Props) {
  const [quad, setQuad] = useState(() => savedQuad ?? fullImageQuad(page.width, page.height));
  const [mode, setMode] = useState<EnhanceMode>(savedMode ?? 'original');
  const [preview, setPreview] = useState<ImagePreview>();
  const [busy, setBusy] = useState<'preview' | 'apply' | 'detect'>();
  const [suggested, setSuggested] = useState(false);
  const [error, setError] = useState<string>();
  const previewResource = useRef<ImagePreview>(undefined);
  const request = useRef<AbortController>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const matchesSavedCrop = savedQuad && mode === savedMode && quad.isTwoPageSpread === savedQuad.isTwoPageSpread &&
    pageCorners.every((corner) => quad[corner].x === savedQuad[corner].x && quad[corner].y === savedQuad[corner].y);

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

  function changeQuad(next: PageQuad) {
    setQuad(next);
    setSuggested(false);
    replacePreview();
    setError(undefined);
  }

  async function runCrop(action: 'preview' | 'apply' | 'detect') {
    if (request.current) return;
    if (action === 'apply' && matchesSavedCrop) {
      onCancel();
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    request.current = controller;
    setBusy(action);
    setSuggested(false);
    setError(undefined);
    try {
      const bytes = new Uint8Array(await page.image.arrayBuffer());
      signal.throwIfAborted();
      if (action === 'detect') {
        const next = await processor.detectPageBoundary?.(bytes, quad.isTwoPageSpread, signal);
        signal.throwIfAborted();
        if (next) {
          changeQuad(next);
          setSuggested(true);
        } else {
          setError('Could not find a clear boundary. Drag the corners to the paper edges.');
        }
        return;
      }
      const warped = await processor.warpAndNormalize(bytes, quad, {
        enhanceMode: mode, maxLongEdgePx: action === 'preview' ? 512 : undefined,
      }, signal);
      signal.throwIfAborted();
      const file = new File([Uint8Array.from(warped.imageBytes)], 'crop.png', { type: 'image/png' });
      if (action === 'preview') {
        replacePreview(createImagePreview(file, warped.width, warped.height));
      } else {
        const { preview: thumbnail } = await imageLoader.load(page.id, file, signal);
        try {
          signal.throwIfAborted();
          onApply(quad, warped, thumbnail);
        } catch (error) {
          thumbnail.release();
          throw error;
        }
      }
    } catch (error) {
      if (!signal.aborted) setError(action === 'detect'
        ? 'Corner detection failed. You can still drag the corners manually.'
        : error instanceof Error ? error.message : 'Could not correct this page.');
    } finally {
      request.current = null;
      if (!signal.aborted) setBusy(undefined);
    }
  }

  return (
    <section aria-labelledby="crop-title" className="space-y-4">
      <div>
        <h2 ref={heading} id="crop-title" tabIndex={-1} className="text-xl font-semibold text-slate-950">Crop page</h2>
        <p dir="auto" className="break-words text-sm text-slate-600">{page.sourceInput.fileName}</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-2">
          <p className="text-sm text-slate-700">Drag the corners to the paper edges. Arrow keys move a focused corner.</p>
          <CornerWarpCanvas source={page.preview} width={page.width} height={page.height}
            quad={quad} disabled={Boolean(busy)} onChange={changeQuad} />
        </div>
        {preview && (
          <figure className="space-y-2">
            <figcaption className="text-sm font-medium text-slate-700">Corrected preview</figcaption>
            <img src={preview.url} alt="Corrected page" className="mx-auto max-h-[32rem] rounded-md object-contain" />
          </figure>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {processor.detectPageBoundary && (
          <button type="button" className={outline} disabled={Boolean(busy)} onClick={() => { void runCrop('detect'); }}>
            Auto-detect corners
          </button>
        )}
        <button type="button" className={outline} disabled={Boolean(busy)}
          onClick={() => changeQuad(fullImageQuad(page.width, page.height, quad.isTwoPageSpread))}>
          Reset corners
        </button>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={quad.isTwoPageSpread} disabled={Boolean(busy)}
            onChange={(event) => changeQuad({ ...quad, isTwoPageSpread: event.currentTarget.checked })} />
          Two-page spread
        </label>
        <label className="flex min-h-11 flex-wrap items-center gap-2 text-sm">
          Appearance
          <select value={mode} disabled={Boolean(busy)} className="min-h-11 rounded-lg border border-slate-300 px-2"
            onChange={(event) => {
              const value = event.currentTarget.value;
              if (value === 'original' || value === 'clean_color' || value === 'bw_doc') {
                setMode(value);
                replacePreview();
                setError(undefined);
              }
            }}>
            <option value="original">Original color</option>
            <option value="clean_color">Clean color</option>
            <option value="bw_doc">Black and white</option>
          </select>
        </label>
      </div>
      {busy && <p role="status" className="text-sm text-slate-600">
        {{ detect: 'Finding corners…', preview: 'Preparing preview…', apply: 'Applying crop…' }[busy]}
      </p>}
      {suggested && <p role="status" className="text-sm text-slate-700">Corners suggested. Check the edges before applying.</p>}
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-900">{error}</p>}
      {hasDrawingBoxes && !matchesSavedCrop && <p className="text-sm text-slate-700">Applying this crop clears the saved drawing boxes.</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={outline} onClick={onCancel}>Cancel</button>
        <button type="button" className={outline} disabled={Boolean(busy)} onClick={() => { void runCrop('preview'); }}>Preview crop</button>
        <button type="button" className={`${buttonStyle} bg-teal-700 text-white enabled:hover:bg-teal-800`} disabled={Boolean(busy)}
          onClick={() => { void runCrop('apply'); }}>Apply crop</button>
      </div>
    </section>
  );
}
