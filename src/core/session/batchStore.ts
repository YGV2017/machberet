import { createStore, type StoreApi } from 'zustand/vanilla';
import { canTransitionPageStatus, isValidDrawingBox, isValidPageQuad } from '../pageValidation';
import type { BatchExportMode, BatchSession, DrawingBox, PageItem, PageQuad, PageStatus, ProviderConfig } from '../types';

type PageInput = Pick<PageItem, 'id' | 'sourceInputId' | 'isTwoPageSpread'>;

interface BatchStore extends BatchSession {
  addPage(input: PageInput, release?: () => void): void;
  movePage(pageId: string, toIndex: number): void;
  removePage(pageId: string): void;
  clearPages(): void;
  setExportMode(mode: BatchExportMode): void;
  setSkipReview(skipReview: boolean): void;
  setProviderConfig(providerConfig: ProviderConfig | undefined): void;
  resetTranscriptions(): void;
  setPageQuad(pageId: string, quad: PageQuad): void;
  setDrawingBoxes(pageId: string, boxes: readonly DrawingBox[]): void;
  transitionPage(pageId: string, status: PageStatus): void;
}

function inOrder(pages: readonly PageItem[]): PageItem[] {
  return pages.map((page, orderIndex) => page.orderIndex === orderIndex ? page : { ...page, orderIndex });
}

export function createBatchStore(id: string): Pick<StoreApi<BatchStore>, 'getState' | 'getInitialState' | 'subscribe'> {
  const releasePage = new Map<string, () => void>();

  return createStore<BatchStore>()((set, get) => {
    function updatePage(pageId: string, update: (page: PageItem) => PageItem) {
      const { pages } = get();
      const index = pages.findIndex((page) => page.id === pageId);
      const page = pages[index];
      if (!page) throw new Error(`Unknown page: ${pageId}`);

      const updated = [...pages];
      updated[index] = update(page);
      set({ pages: updated });
    }

    return {
      id,
      pages: [],
      exportMode: 'single_note',
      skipReview: false,
      addPage(input, release) {
        const { pages } = get();
        if (!input.id.trim() || !input.sourceInputId.trim()) throw new Error('Page and source IDs are required.');
        if (pages.some((page) => page.id === input.id)) throw new Error(`Duplicate page: ${input.id}`);

        if (release) releasePage.set(input.id, release);
        set({ pages: [...pages, { ...input, orderIndex: pages.length, status: 'ingested', drawingBoxes: [] }] });
      },
      movePage(pageId, toIndex) {
        const { pages } = get();
        if (!Number.isInteger(toIndex) || toIndex < 0 || toIndex >= pages.length) {
          throw new RangeError(`Invalid page position: ${toIndex}`);
        }

        const fromIndex = pages.findIndex((page) => page.id === pageId);
        const page = pages[fromIndex];
        if (!page) throw new Error(`Unknown page: ${pageId}`);
        if (fromIndex === toIndex) return;

        const ordered = [...pages];
        ordered.splice(fromIndex, 1);
        ordered.splice(toIndex, 0, page);
        set({ pages: inOrder(ordered) });
      },
      removePage(pageId) {
        const { pages } = get();
        const remaining = pages.filter((page) => page.id !== pageId);
        if (remaining.length === pages.length) return;

        const release = releasePage.get(pageId);
        releasePage.delete(pageId);
        try {
          set({ pages: inOrder(remaining) });
        } finally {
          release?.();
        }
      },
      clearPages() {
        const releases = [...releasePage.values()];
        releasePage.clear();

        const errors: unknown[] = [];
        try {
          set({ pages: [] });
        } finally {
          for (const release of releases) {
            try {
              release();
            } catch (error) {
              errors.push(error);
            }
          }
        }
        if (errors.length > 0) throw new AggregateError(errors, 'Page resource cleanup failed.');
      },
      setExportMode: (exportMode) => set({ exportMode }),
      setSkipReview: (skipReview) => set({ skipReview }),
      setProviderConfig: (providerConfig) => set({ providerConfig }),
      resetTranscriptions() {
        const { pages } = get();
        if (pages.some(({ status }) => status === 'transcribing')) throw new Error('Cancel transcription before resetting the batch.');
        set({ pages: pages.map((page) =>
          ['transcribed', 'reviewed', 'failed'].includes(page.status) ? { ...page, status: 'masked' } : page) });
      },
      setPageQuad(pageId, quad) {
        if (!isValidPageQuad(quad)) throw new Error('Invalid page quad.');

        updatePage(pageId, (page) => {
          if (page.status === 'transcribing') throw new Error('Wait for transcription before changing the crop.');

          return { ...page, quad, isTwoPageSpread: quad.isTwoPageSpread, status: 'ingested', drawingBoxes: [] };
        });
      },
      setDrawingBoxes(pageId, boxes) {
        const ids = new Set(boxes.map((box) => box.id));
        if (ids.size !== boxes.length || !boxes.every((box, index) => isValidDrawingBox(box) && box.index === index + 1)) {
          throw new Error('Drawing boxes require unique IDs and consecutive indices.');
        }

        updatePage(pageId, (page) => {
          if (page.status === 'ingested' || page.status === 'transcribing') {
            throw new Error('A cropped, idle page is required before editing drawing boxes.');
          }

          return { ...page, drawingBoxes: [...boxes], status: 'cropped' };
        });
      },
      transitionPage(pageId, status) {
        updatePage(pageId, (page) => {
          if (!canTransitionPageStatus(page.status, status)) {
            throw new Error(`Invalid page transition: ${page.status} → ${status}`);
          }

          return { ...page, status };
        });
      },
    };
  });
}
