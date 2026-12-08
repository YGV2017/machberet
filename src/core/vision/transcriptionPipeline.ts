import { noteSlug } from '../export/noteSlug';
import type { PreparedRegions } from '../region/IRegionDetector';
import type {
  BatchExportMode, DrawingAsset, PageItem, PageStatus, ProviderConfig, ReviewDocument, TranscribedPage, VisionUsage,
} from '../types';
import type { IVisionProvider } from './IVisionProvider';
import { previousPageExcerpt } from './transcriptionContext';

export type DrawingMarkerResolver = (
  markdown: string,
  assets: ReadonlyMap<string, Pick<DrawingAsset, 'assetFileName'>>,
) => { resolvedMarkdown: string; warnings: readonly string[] };

export interface CompletedPage {
  readonly markdown: string;
  readonly usage?: VisionUsage;
  readonly assets: readonly DrawingAsset[];
}

export interface BatchReview {
  readonly slug: string;
  readonly title: string;
  readonly documents: readonly ReviewDocument[];
  readonly pages: readonly TranscribedPage[];
}

interface TranscriptionBatch {
  readonly pages: readonly PageItem[];
  readonly title: string;
  readonly exportMode?: BatchExportMode;
  readonly provider: IVisionProvider;
  readonly config: ProviderConfig;
  readonly completed: Map<string, CompletedPage>;
  readonly prepare: (page: PageItem, signal: AbortSignal) => Promise<PreparedRegions>;
  readonly resolveMarkers: DrawingMarkerResolver;
  readonly onPageStatus: (pageId: string, status: PageStatus) => void;
  readonly signal: AbortSignal;
}

export class PageTranscriptionError extends Error {
  constructor(readonly pageNumber: number, cause: unknown) {
    super(`Could not transcribe page ${pageNumber}.`, { cause });
  }
}

export async function transcribeBatch({
  pages, title, exportMode = 'single_note', provider, config, completed, prepare, resolveMarkers, onPageStatus, signal,
}: TranscriptionBatch): Promise<BatchReview> {
  if (pages.length === 0 || pages.some(({ status }) => status === 'ingested')) {
    throw new Error('Crop every page before transcribing.');
  }
  const slug = noteSlug(title);
  const separate = exportMode === 'per_page_note';
  const documents: ReviewDocument[] = [];
  const assets: DrawingAsset[] = [];
  const transcripts: TranscribedPage[] = [];
  let previous = '';
  const ordered = [...pages].sort((a, b) => a.orderIndex - b.orderIndex);
  for (const page of ordered) {
    signal.throwIfAborted();
    let result = completed.get(page.id);
    if (!result) {
      let transcribing = false;
      try {
        const { maskedPage, drawingAssets } = await prepare(page, signal);
        signal.throwIfAborted();
        const { drawingRefs } = maskedPage;
        if (new Set(drawingRefs).size !== drawingAssets.length || drawingRefs.length !== drawingAssets.length
          || drawingAssets.length !== page.drawingBoxes.length
          || drawingAssets.some((asset, index) => asset.boxId !== page.drawingBoxes[index]?.id || drawingRefs[index] !== `DRAWING_${index + 1}`)) {
          throw new Error('The drawing placeholders do not match the saved drawing boxes.');
        }
        if (page.status === 'cropped') onPageStatus(page.id, 'masked');
        onPageStatus(page.id, 'transcribing');
        transcribing = true;
        const { modelId, temperature, thinkingLevel, spreadDirection } = config;
        const { markdown, usage } = await provider.transcribePage(maskedPage.pngBytes, {
          modelId, temperature, thinkingLevel, spreadDirection, isTwoPageSpread: page.isTwoPageSpread,
          drawingRefs: maskedPage.drawingRefs, previousPageTailMarkdown: previousPageExcerpt(previous),
        }, signal);
        signal.throwIfAborted();
        result = { markdown, usage, assets: drawingAssets };
        completed.set(page.id, result);
        onPageStatus(page.id, 'transcribed');
      } catch (cause) {
        if (transcribing) onPageStatus(page.id, 'failed');
        signal.throwIfAborted();
        throw new PageTranscriptionError(page.orderIndex + 1, cause);
      }
    }
    const pageNumber = documents.length + 1;
    const pageSlug = separate ? noteSlug(`${Array.from(slug).slice(0, 60).join('')}-page-${pageNumber}`) : slug;
    const pageAssets = result.assets.map((asset, index) => ({
      ...asset, assetFileName: `${pageSlug}-drawing-${(separate ? 0 : assets.length) + index + 1}.png`,
    }));
    const drawingMap = new Map(pageAssets.map((asset, index) => [`DRAWING_${index + 1}`, asset]));
    const { resolvedMarkdown, warnings } = resolveMarkers(result.markdown, drawingMap);
    previous = result.markdown;
    transcripts.push({ pageId: page.id, rawMarkdown: result.markdown, resolvedMarkdown, warnings, usage: result.usage });
    if (separate) {
      documents.push({ slug: pageSlug, title: `${title} · Page ${pageNumber}`, markdown: resolvedMarkdown,
        assets: pageAssets, sourcePageIds: [page.id] });
    } else {
      assets.push(...pageAssets);
    }
  }
  if (!separate) {
    documents.push({ slug, title, markdown: transcripts.map(({ resolvedMarkdown }) => resolvedMarkdown.replace(/^(?:\r?\n)+|(?:\r?\n)+$/g, ''))
      .filter(Boolean).join('\n\n'), assets, sourcePageIds: ordered.map(({ id }) => id) });
  }
  return { slug, title, documents, pages: transcripts };
}
