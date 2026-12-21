import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { IngestDropzone } from './components/ingest/IngestDropzone';
import { PageThumbnailStrip } from './components/ingest/PageThumbnailStrip';
import { CropWorkspace } from './components/workspace/CropWorkspace';
import { DrawingWorkspace } from './components/workspace/DrawingWorkspace';
import { ProviderSettingsModal } from './components/settings/ProviderSettingsModal';
import { ReviewWorkspace } from './components/review/ReviewWorkspace';
import type { ReviewServices } from './core/export/ReviewServices';
import { autoCropImportedPage, type CropKind } from './core/image/autoCropPage';
import type { IPageProcessor } from './core/image/IPageProcessor';
import type { ImagePreview } from './core/ingest/IImageLoader';
import { compareImportedPages, ingestSource, readSourceFile, type ImportedPage, type IngestionServices } from './core/ingest/ingestSource';
import type { IRegionDetector, PreparedRegions } from './core/region/IRegionDetector';
import { createBatchStore } from './core/session/batchStore';
import type { DrawingBox, PageQuad, WarpedPage } from './core/types';
import {
  providerErrorMessage, providerNames, type IProviderRegistry, type ProviderSelection,
} from './core/vision/IProviderRegistry';
import {
  PageTranscriptionError, transcribeBatch, type BatchReview, type CompletedPage, type DrawingMarkerResolver,
} from './core/vision/transcriptionPipeline';

interface Props {
  readonly services: IngestionServices;
  readonly pickFiles?: () => AsyncIterable<File>;
  readonly pageProcessor?: IPageProcessor;
  readonly regionDetector?: IRegionDetector;
  readonly providerRegistry?: IProviderRegistry;
  readonly resolveMarkers?: DrawingMarkerResolver;
  readonly loadReviewServices?: () => Promise<ReviewServices>;
}

interface SourceImport {
  readonly id: string;
  readonly fileName: string;
  readonly pageNumbers: Set<number>;
  complete: boolean;
}

export function App({ services, pickFiles, pageProcessor, regionDetector, providerRegistry, resolveMarkers, loadReviewServices }: Props) {
  const [selection, setSelection] = useState(() => providerRegistry?.getSelection());
  const [store] = useState(() => {
    const batchStore = createBatchStore(crypto.randomUUID());
    if (selection) batchStore.getState().setProviderConfig(selection.config);
    return batchStore;
  });
  const [importedPages] = useState(() => new Map<string, ImportedPage>());
  const [sourceImports] = useState(() => new Map<string, SourceImport>());
  const [warpedPages] = useState(() => new Map<string, { page: WarpedPage; preview: ImagePreview; cropKind?: CropKind; regions?: PreparedRegions }>());
  const [editor, setEditor] = useState<{ id: string; mode: 'crop' | 'drawings' }>();
  const [layoutModel, setLayoutModel] = useState<File>();
  const { pages, skipReview, exportMode } = useSyncExternalStore(store.subscribe, store.getState);
  const ongoing = useRef<AbortController>(null);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<string>();
  const [transcriptionIssue, setTranscriptionIssue] = useState<{ message: string; cancelled?: boolean }>();
  const [review, setReview] = useState<BatchReview>();
  const [reviewServices, setReviewServices] = useState<ReviewServices>();
  const [reviewOpen, setReviewOpen] = useState(false);
  const completed = useRef(new Map<string, CompletedPage>());

  function invalidateTranscription() {
    completed.current.clear();
    store.getState().resetTranscriptions();
    setReview(undefined);
    setReviewOpen(false);
    setTranscriptionIssue(undefined);
  }

  const updateMarkdown = useCallback((index: number, markdown: string) => {
    setReview((value) => value && { ...value, documents: value.documents.map((document, position) =>
      position === index ? { ...document, markdown } : document) });
  }, []);

  useEffect(() => () => {
    ongoing.current?.abort();
    store.getState().clearPages();
  }, [store]);

  async function importFiles(files: Iterable<File> | AsyncIterable<File>) {
    if (ongoing.current) return;
    const controller = new AbortController();
    const { signal } = controller;
    ongoing.current = controller;
    setBusy(true);
    setErrors([]);
    const imported: ImportedPage[] = [];
    const firstIndex = store.getState().pages.length;

    try {
      for await (const file of files) {
        signal.throwIfAborted();
        try {
          const sourceFile = await readSourceFile(file, signal);
          const { digest } = sourceFile;
          const source = sourceImports.get(digest) ?? {
            id: crypto.randomUUID(), fileName: file.name, pageNumbers: new Set<number>(), complete: false,
          };
          if (source.complete) continue;

          for await (const page of ingestSource(sourceFile, source, source.pageNumbers, services, signal)) {
            if (signal.aborted) {
              page.preview.release();
              signal.throwIfAborted();
            }
            const pageNumber = page.pageNumber ?? 1;
            importedPages.set(page.id, page);
            store.getState().addPage({ id: page.id, sourceInputId: page.sourceInput.id, isTwoPageSpread: false }, () => {
              source.pageNumbers.delete(pageNumber);
              source.complete = false;
              if (source.pageNumbers.size === 0) sourceImports.delete(digest);
              importedPages.delete(page.id);
              page.preview.release();
              warpedPages.get(page.id)?.preview.release();
              warpedPages.delete(page.id);
            });
            source.pageNumbers.add(pageNumber);
            sourceImports.set(digest, source);
            imported.push(page);
            if (pageProcessor) {
              try {
                const autoCrop = await autoCropImportedPage(page, pageProcessor, services.imageLoader, signal);
                if (signal.aborted) {
                  autoCrop.preview.release();
                  signal.throwIfAborted();
                }
                const batch = store.getState();
                if (batch.pages.some((item) => item.id === page.id)) {
                  batch.setPageQuad(page.id, autoCrop.quad);
                  const previous = warpedPages.get(page.id);
                  warpedPages.set(page.id, { page: autoCrop.page, preview: autoCrop.preview, cropKind: autoCrop.cropKind });
                  batch.transitionPage(page.id, 'cropped');
                  previous?.preview.release();
                } else {
                  autoCrop.preview.release();
                }
              } catch {
                signal.throwIfAborted();
              }
            }
          }
          source.complete = true;
        } catch {
          if (!signal.aborted) setErrors((current) => [...current, `Could not import ${file.name}.`]);
        }
      }
    } catch {
      if (!signal.aborted) setErrors((current) => [...current, 'Could not open the selected files.']);
    } finally {
      if (!signal.aborted) {
        imported.sort(compareImportedPages).forEach((page, index) => store.getState().movePage(page.id, firstIndex + index));
        if (imported.length > 0) invalidateTranscription();
        setBusy(false);
      }
      ongoing.current = null;
    }
  }

  const thumbnails = pages.flatMap(({ id, status }) => {
    const page = importedPages.get(id);
    const corrected = warpedPages.get(id);
    return page ? [{
      ...page, preview: corrected?.preview ?? page.preview,
      cropped: Boolean(corrected), cropKind: corrected?.cropKind, masked: status === 'masked',
    }] : [];
  });
  const editing = pages.find(({ id }) => id === editor?.id);
  const source = editing && importedPages.get(editing.id);
  const corrected = editing && warpedPages.get(editing.id);

  function applyCrop(id: string, quad: PageQuad, page: WarpedPage, preview: ImagePreview) {
    const batch = store.getState();
    batch.setPageQuad(id, quad);
    const previous = warpedPages.get(id);
    warpedPages.set(id, { page, preview, cropKind: 'manual' });
    batch.transitionPage(id, 'cropped');
    previous?.preview.release();
    invalidateTranscription();
    setEditor(undefined);
  }

  function saveDrawingBoxes(id: string, boxes: readonly DrawingBox[], regions: PreparedRegions) {
    const warped = warpedPages.get(id);
    if (!warped) throw new Error('Apply a crop before saving drawing boxes.');
    const batch = store.getState();
    batch.setDrawingBoxes(id, boxes);
    warpedPages.set(id, { ...warped, regions });
    batch.transitionPage(id, 'masked');
    invalidateTranscription();
    setEditor(undefined);
  }

  function selectProvider(value: ProviderSelection) {
    if (!providerRegistry) return;
    providerRegistry.select(value);
    const selected = providerRegistry.getSelection();
    if (JSON.stringify(selected) !== JSON.stringify(selection)) invalidateTranscription();
    setSelection(selected);
    store.getState().setProviderConfig(selected?.config);
    setSettingsOpen(false);
  }

  const defaultTitle = thumbnails[0]?.sourceInput.fileName.replace(/\.[^.]+$/, '') || 'Machberet note';
  const allCropped = pages.length > 0 && pages.every(({ status }) => status !== 'ingested');

  async function transcribe() {
    if (ongoing.current || !providerRegistry || !selection || !resolveMarkers || !regionDetector || !loadReviewServices || !allCropped) return;
    const controller = new AbortController();
    const { signal } = controller;
    ongoing.current = controller;
    setRunning(true);
    setProgress('Connecting to the provider…');
    setTranscriptionIssue(undefined);
    const batch = store.getState();
    try {
      const provider = await providerRegistry.connect(selection.profile);
      signal.throwIfAborted();
      const result = await transcribeBatch({
        pages: batch.pages, title: title.trim() || defaultTitle, exportMode: batch.exportMode,
        provider, config: selection.config, completed: completed.current,
        signal, resolveMarkers,
        prepare: async (item) => {
          const warped = warpedPages.get(item.id);
          if (!warped) throw new Error('The page needs a crop.');
          return warped.regions ?? regionDetector.prepare(warped.page, item.drawingBoxes, undefined, signal);
        },
        onPageStatus: (id, status) => {
          if (status === 'transcribing') {
            const index = batch.pages.findIndex((page) => page.id === id);
            setProgress(`Transcribing page ${index + 1} of ${batch.pages.length}…`);
          }
          if (store.getState().pages.some((page) => page.id === id)) store.getState().transitionPage(id, status);
        },
      });
      const loadedReview = reviewServices ?? await loadReviewServices();
      signal.throwIfAborted();
      setReviewServices(loadedReview);
      setReview(result);
      setReviewOpen(true);
    } catch (cause) {
      const message = signal.aborted ? 'Transcription cancelled. Completed pages are ready to resume.'
        : cause instanceof PageTranscriptionError ? `${cause.message} ${providerErrorMessage(cause.cause)}`
          : providerErrorMessage(cause);
      setTranscriptionIssue({ message, cancelled: signal.aborted });
    } finally {
      if (ongoing.current === controller) ongoing.current = null;
      setRunning(false);
      setProgress(undefined);
    }
  }

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8 sm:px-10 sm:py-10">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-tight text-slate-950">Machberet</h1>
        {(providerRegistry || regionDetector?.suggestDrawingBoxes) && !editor && !reviewOpen && <button type="button" disabled={busy || running}
          className="min-h-11 rounded-lg border border-slate-300 px-4 text-sm font-medium enabled:hover:bg-slate-100 disabled:opacity-50"
          onClick={() => setSettingsOpen(true)}>Model settings</button>}
      </header>
      {settingsOpen && (providerRegistry || regionDetector?.suggestDrawingBoxes) && (
        <ProviderSettingsModal registry={providerRegistry} selection={selection}
          layoutModel={regionDetector?.suggestDrawingBoxes ? layoutModel : undefined}
          onSelectLayoutModel={regionDetector?.suggestDrawingBoxes ? setLayoutModel : undefined}
          onClearLayoutModel={regionDetector?.suggestDrawingBoxes ? () => setLayoutModel(undefined) : undefined}
          onClose={() => setSettingsOpen(false)} onSelect={selectProvider} />
      )}
      {reviewOpen && review && reviewServices ? (
        <ReviewWorkspace batch={review} exportMode={exportMode} services={reviewServices} skipReview={skipReview}
          readScan={async (pageId, original) => {
            const pageNumber = review.pages.findIndex((page) => page.pageId === pageId) + 1;
            const source = importedPages.get(pageId);
            const corrected = warpedPages.get(pageId);
            if (!source || !corrected || pageNumber === 0) throw new Error('A source scan is unavailable.');
            const bytes = original ? new Uint8Array(await source.image.arrayBuffer()) : corrected.page.imageBytes;
            return { bytes, pageNumber };
          }}
          onChange={updateMarkdown} onBack={() => setReviewOpen(false)} onOpenReview={() => store.getState().setSkipReview(false)}
          onExported={() => {
            if (skipReview) return;
            for (const page of store.getState().pages) {
              if (page.status === 'transcribed') store.getState().transitionPage(page.id, 'reviewed');
            }
          }} />
      ) : editor?.mode === 'crop' && editing && source && pageProcessor ? (
        <CropWorkspace key={editing.id} page={source} savedQuad={editing.quad}
          savedMode={corrected?.page.enhanceMode} hasDrawingBoxes={editing.drawingBoxes.length > 0}
          processor={pageProcessor} imageLoader={services.imageLoader}
          onCancel={() => setEditor(undefined)}
          onApply={(quad, warped, preview) => applyCrop(editing.id, quad, warped, preview)} />
      ) : editor?.mode === 'drawings' && editing && source && corrected && regionDetector ? (
        <DrawingWorkspace key={editing.id} page={corrected.page} source={corrected.preview} fileName={source.sourceInput.fileName}
          savedBoxes={editing.drawingBoxes} savedRegions={corrected.regions} detector={regionDetector} imageLoader={services.imageLoader}
          layoutModel={layoutModel} onOpenModelSettings={regionDetector.suggestDrawingBoxes ? () => setSettingsOpen(true) : undefined}
          isTwoPageSpread={editing.isTwoPageSpread}
          onCancel={() => setEditor(undefined)} onApply={(boxes, regions) => saveDrawingBoxes(editing.id, boxes, regions)} />
      ) : (
        <>
          <IngestDropzone busy={busy || running} pickFiles={pickFiles} onImport={(files) => { void importFiles(files); }} />
          {busy && <p role="status" className="text-sm text-slate-600">{pageProcessor ? 'Importing and cropping pages…' : 'Importing pages…'}</p>}
          {errors.length > 0 && (
            <ul role="alert" className="space-y-1 rounded-lg bg-red-50 p-3 text-sm text-red-900">
              {errors.map((error, index) => <li key={index} dir="auto">{error}</li>)}
            </ul>
          )}
          {thumbnails.length > 0 && (
            <PageThumbnailStrip
              pages={thumbnails}
              busy={busy || running}
              onMove={(id, index) => {
                if (pages[index]?.id === id) return;
                store.getState().movePage(id, index);
                invalidateTranscription();
              }}
              onRemove={(id) => {
                store.getState().removePage(id);
                invalidateTranscription();
              }}
              onCrop={pageProcessor ? (id) => setEditor({ id, mode: 'crop' }) : undefined}
              onDrawings={regionDetector ? (id) => setEditor({ id, mode: 'drawings' }) : undefined}
            />
          )}
          {providerRegistry && pages.length > 0 && resolveMarkers && loadReviewServices && (
            <section aria-labelledby="transcription-title" className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <h2 id="transcription-title" className="text-lg font-semibold">Transcription</h2>
              {selection
                ? <p className="break-words text-sm text-slate-700" dir="auto">{providerNames[selection.profile.kind]} · {selection.config.modelId} · {selection.profile.baseUrl}</p>
                : <p className="text-sm text-slate-600">Choose a vision model in Model settings.</p>}
              {!allCropped && <p className="text-sm text-slate-600">Apply a crop to each page before transcribing. Mark drawings to keep them as images.</p>}
              {!review && (
                <div className="flex flex-wrap items-end gap-3">
                  <label className="space-y-1 text-sm font-medium">
                    <span className="block">Note title</span>
                    <input value={title} placeholder={defaultTitle} maxLength={180} dir="auto" disabled={busy || running}
                      className="min-h-11 rounded-lg border border-slate-300 bg-white px-3"
                      onChange={(event) => { setTitle(event.target.value); invalidateTranscription(); }} />
                  </label>
                  <label className="flex min-h-11 items-center gap-2 text-sm">
                    <input type="checkbox" checked={skipReview} disabled={busy || running}
                      onChange={(event) => store.getState().setSkipReview(event.target.checked)} />
                    Skip review and go to export
                  </label>
                </div>
              )}
              {!review && <fieldset disabled={busy || running} className="flex flex-wrap gap-x-5 text-sm">
                <legend className="font-medium">Note organization</legend>
                <label className="flex min-h-11 items-center gap-2">
                  <input type="radio" name="export-mode" checked={exportMode === 'single_note'}
                    onChange={() => store.getState().setExportMode('single_note')} />
                  Single combined note
                </label>
                <label className="flex min-h-11 items-center gap-2">
                  <input type="radio" name="export-mode" checked={exportMode === 'per_page_note'}
                    onChange={() => store.getState().setExportMode('per_page_note')} />
                  Separate note per page
                </label>
              </fieldset>}
              <div className="flex flex-wrap items-center gap-3">
                {review ? <button type="button" disabled={busy} className="min-h-11 rounded-lg bg-teal-800 px-4 text-sm font-medium text-white enabled:hover:bg-teal-900 disabled:opacity-50"
                  onClick={() => setReviewOpen(true)}>{skipReview ? 'Open export' : 'Open review'}</button> :
                  <button type="button" disabled={!selection || !allCropped || busy || running || !regionDetector}
                    className="min-h-11 rounded-lg bg-teal-800 px-4 text-sm font-medium text-white enabled:hover:bg-teal-900 disabled:opacity-50"
                    onClick={() => { void transcribe(); }}>
                    {transcriptionIssue ? 'Resume transcription' : 'Transcribe batch'}
                  </button>}
                {running && <button type="button" className="min-h-11 rounded-lg border border-slate-300 px-4 text-sm font-medium hover:bg-white"
                  onClick={() => ongoing.current?.abort()}>Cancel transcription</button>}
              </div>
              {progress && <p role="status" className="text-sm text-slate-700">{progress}</p>}
              {transcriptionIssue && <p role={transcriptionIssue.cancelled ? 'status' : 'alert'}
                className={`text-sm ${transcriptionIssue.cancelled ? 'text-slate-700' : 'text-red-800'}`}>{transcriptionIssue.message}</p>}
            </section>
          )}
        </>
      )}
    </main>
  );
}
