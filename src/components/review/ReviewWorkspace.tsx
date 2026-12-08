import { useCallback, useEffect, useRef, useState } from 'react';
import type { ExportOptions } from '../../core/export/IExporter';
import type { ReviewServices } from '../../core/export/ReviewServices';
import type { BatchExportMode, ExportBundle } from '../../core/types';
import type { BatchReview } from '../../core/vision/transcriptionPipeline';
import { MarkdownReviewPane } from './MarkdownReviewPane';

interface Props {
  readonly batch: BatchReview;
  readonly exportMode: BatchExportMode;
  readonly skipReview: boolean;
  readonly services: ReviewServices;
  readonly onChange: (index: number, text: string) => void;
  readonly readScan: (pageId: string, original: boolean) => Promise<{ bytes: Uint8Array; pageNumber: number }>;
  readonly onOpenReview: () => void;
  readonly onBack: () => void;
  readonly onExported: () => void;
}

const button = 'min-h-11 rounded-lg border border-slate-300 px-4 text-sm font-medium enabled:hover:bg-slate-100 disabled:opacity-50';

export function ReviewWorkspace({ batch, exportMode, skipReview, services, onChange, readScan, onOpenReview, onBack, onExported }: Props) {
  const { pages, documents } = batch;
  const [active, setActive] = useState(0);
  const document = documents[active]!;
  const separate = exportMode === 'per_page_note';
  const [format, setFormat] = useState<'obsidian' | 'html' | 'pdf'>('obsidian');
  const [wikilinks, setWikilinks] = useState(false);
  const [appendScans, setAppendScans] = useState(false);
  const [originalScans, setOriginalScans] = useState(false);
  const [exporting, setExporting] = useState(false);
  const pending = useRef(false);
  const [receipt, setReceipt] = useState<ExportBundle>();
  const [notice, setNotice] = useState<string>();
  const [error, setError] = useState<string>();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const changeNote = useCallback((text: string) => onChange(active, text), [active, onChange]);

  async function exportNote() {
    if (pending.current) return;
    pending.current = true;
    setExporting(true);
    setReceipt(undefined);
    setError(undefined);
    setNotice(undefined);
    try {
      const options: ExportOptions = {
        linkStyle: wikilinks ? 'obsidian_wikilink' : 'relative_markdown',
        includeScanAppendix: format === 'pdf' && appendScans,
        readScan: (pageId) => readScan(pageId, originalScans),
      };
      const exporter = services[format];
      const result = separate ? await exporter.exportBatch(batch.slug, documents, options) : await exporter.export(document, options);
      if (result) {
        setReceipt(result);
        onExported();
      } else {
        setNotice('Export cancelled.');
      }
    } catch (cause) {
      const detail = cause as { code?: string; backup?: string } | undefined;
      if (detail?.code === 'recoveryRequired' && detail.backup) {
        setError(`Export failed. The original bundle can be recovered from ${detail.backup}.`);
      } else if (detail?.code === 'unsafeDestination' || detail?.code === 'destinationChanged') {
        setError('The export folder could not be safely replaced. Choose a different parent folder.');
      } else {
        setError(cause instanceof Error ? cause.message : 'Could not write the export. Check the destination and try again.');
      }
    } finally {
      pending.current = false;
      setExporting(false);
    }
  }

  return (
    <section aria-labelledby="review-title" className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 ref={heading} id="review-title" tabIndex={-1} className="text-2xl font-semibold">
            {skipReview ? 'Export note' : 'Review note'}
          </h2>
          <p dir="auto" className="break-words text-sm text-slate-600">{batch.title} · {pages.length} {pages.length === 1 ? 'page' : 'pages'}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {skipReview && <button type="button" className={button} disabled={exporting} onClick={onOpenReview}>Review note</button>}
          <button type="button" className={button} disabled={exporting} onClick={onBack}>Back to pages</button>
        </div>
      </div>
      {pages.some(({ warnings }) => warnings?.length) && (
        <ul className="space-y-1 rounded-lg bg-amber-50 p-3 text-sm text-amber-950">
          {pages.flatMap(({ pageId, warnings }, index) => warnings?.map((warning) => <li key={`${pageId}-${warning}`}>Page {index + 1} · {warning}</li>) ?? [])}
        </ul>
      )}
      {!skipReview && <div inert={exporting} className="space-y-3">
        {separate && <label className="flex flex-wrap items-center gap-2 text-sm font-medium">
          Page to review
          <select className="min-h-11 rounded-lg border border-slate-300 bg-white px-3"
            value={active} onChange={(event) => setActive(Number(event.target.value))}>
            {documents.map((note, index) => <option value={index} key={note.slug}>Page {index + 1}</option>)}
          </select>
        </label>}
        <MarkdownReviewPane key={document.slug} document={document} services={services} onChange={changeNote} />
      </div>}
      <fieldset disabled={exporting} className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
        <label className="space-y-1 text-sm font-medium">
          <span className="block">Export format</span>
          <select value={format} className="min-h-11 rounded-lg border border-slate-300 bg-white px-3"
            onChange={(event) => setFormat(event.target.value as typeof format)}>
            <option value="obsidian">Obsidian Markdown</option>
            <option value="html">Self-contained HTML</option>
            <option value="pdf">Clean PDF</option>
          </select>
        </label>
        {format === 'obsidian' && <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={wikilinks} onChange={(event) => setWikilinks(event.target.checked)} />
          Use Obsidian wikilinks for drawings
        </label>}
        {format === 'pdf' && <>
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" checked={appendScans} onChange={(event) => setAppendScans(event.target.checked)} />
            Include verification scans
          </label>
          {appendScans && <label className="space-y-1 text-sm font-medium">
            <span className="block">Scan images</span>
            <select className="min-h-11 rounded-lg border border-slate-300 bg-white px-3"
              value={originalScans ? 'original' : 'corrected'} onChange={(event) => setOriginalScans(event.target.value === 'original')}>
              <option value="corrected">Corrected pages</option>
              <option value="original">Original pages</option>
            </select>
          </label>}
        </>}
        <button type="button" className="min-h-11 rounded-lg bg-teal-800 px-4 text-sm font-medium text-white enabled:hover:bg-teal-900 disabled:opacity-50"
          onClick={() => { void exportNote(); }}>{separate ? 'Export notes' : 'Export note'}</button>
      </fieldset>
      {exporting && <p role="status" className="text-sm text-slate-600">Preparing export. Choose a folder when prompted.</p>}
      {receipt && <p role="status" className="break-all text-sm text-teal-800">Saved in {receipt.targetDir}</p>}
      {receipt?.cleanupPending && <p role="alert" className="break-all text-sm text-amber-900">The previous bundle backup remains at {receipt.cleanupPending}.</p>}
      {notice && <p role="status" className="text-sm text-slate-600">{notice}</p>}
      {error && <p role="alert" className="break-words text-sm text-red-800">{error}</p>}
    </section>
  );
}
