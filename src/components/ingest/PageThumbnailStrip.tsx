import { type PointerEvent } from 'react';
import type { CropKind } from '../../core/image/autoCropPage';
import type { ImportedPage } from '../../core/ingest/ingestSource';

interface Props {
  readonly pages: readonly (ImportedPage & { readonly cropped?: boolean; readonly cropKind?: CropKind; readonly masked?: boolean })[];
  readonly busy: boolean;
  readonly onMove: (id: string, index: number) => void;
  readonly onRemove: (id: string) => void;
  readonly onCrop?: (id: string) => void;
  readonly onDrawings?: (id: string) => void;
}

const actionStyle = 'min-h-11 min-w-11 rounded-md text-sm enabled:hover:bg-slate-100 disabled:opacity-35';

export function PageThumbnailStrip({ pages, busy, onMove, onRemove, onCrop, onDrawings }: Props) {
  const fileCount = new Set(pages.map(({ sourceInput }) => sourceInput.id)).size;

  function finishDrag(event: PointerEvent<HTMLButtonElement>, pageId: string) {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('li[data-page-id]');
    if (!target || target.parentElement !== event.currentTarget.closest('ol')) return;
    const toIndex = pages.findIndex((page) => page.id === target.getAttribute('data-page-id'));
    if (toIndex >= 0) onMove(pageId, toIndex);
  }

  return (
    <section aria-label="Imported batch" className="space-y-2">
      <p className="text-sm text-slate-600">
        {fileCount} {fileCount === 1 ? 'file' : 'files'} · {pages.length} {pages.length === 1 ? 'page' : 'pages'}
      </p>
      <ol aria-label="Pages in order" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {pages.map((page, index) => (
          <li key={page.id} data-page-id={page.id} className="min-w-0 rounded-xl border border-slate-200 bg-white p-2">
            <div className="flex h-36 items-center justify-center overflow-hidden rounded-md bg-slate-100">
              <img src={page.preview.url} alt="" className="max-h-full max-w-full object-contain" draggable={false} />
            </div>
            <p className="truncate px-1 pt-2 text-sm font-medium" dir="auto" title={page.sourceInput.fileName}>
              {page.sourceInput.fileName}
            </p>
            {page.pageNumber !== undefined && (
              <p className="px-1 text-xs font-medium text-slate-700">Page {page.pageNumber} of {page.pageCount}</p>
            )}
            {page.cropped && (
              <p className={`px-1 text-xs ${page.cropKind === 'full_fallback' && !page.masked ? 'text-amber-800' : 'text-teal-800'}`}>
                {page.masked ? 'Mask prepared' : page.cropKind === 'auto' ? 'Auto-cropped'
                  : page.cropKind === 'full_fallback' ? 'Full page (no border found)' : 'Cropped'}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                aria-label={`Drag page ${index + 1} to reorder`}
                className={`${actionStyle} cursor-grab touch-none select-none`}
                disabled={busy}
                onPointerDown={(event) => {
                  if (event.isPrimary && event.button === 0) event.currentTarget.setPointerCapture(event.pointerId);
                }}
                onPointerUp={(event) => finishDrag(event, page.id)}
              >
                ↕
              </button>
              <button type="button" className={actionStyle} disabled={busy || index === 0}
                aria-label={`Move page ${index + 1} earlier`} onClick={() => onMove(page.id, index - 1)}>
                ←
              </button>
              <button type="button" className={actionStyle} disabled={busy || index === pages.length - 1}
                aria-label={`Move page ${index + 1} later`} onClick={() => onMove(page.id, index + 1)}>
                →
              </button>
              <button type="button" className={`${actionStyle} px-2`} disabled={busy}
                aria-label={`Remove page ${index + 1}`} onClick={() => onRemove(page.id)}>
                Remove
              </button>
              {onCrop && (
                <button type="button" className={`${actionStyle} px-2`} disabled={busy}
                  aria-label={`Crop page ${index + 1}`} onClick={() => onCrop(page.id)}>
                  Crop
                </button>
              )}
              {page.cropped && onDrawings && (
                <button type="button" className={`${actionStyle} px-2`} disabled={busy}
                  aria-label={`Mark drawings on page ${index + 1}`} onClick={() => onDrawings(page.id)}>
                  Mark drawings
                </button>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
