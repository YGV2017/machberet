import { describe, expect, it, vi } from 'vitest';
import { createBatchStore } from '../../src/core/session/batchStore';
import type { DrawingBox, PageQuad } from '../../src/core/types';

const page = { id: 'page-1', sourceInputId: 'notebook.pdf', isTwoPageSpread: false };
const nextPage = { ...page, id: 'page-2' };
const box: DrawingBox = { id: 'diagram', index: 1, x: 5, y: 8, width: 30, height: 20, label: 'תרשים A' };
const spread: PageQuad = {
  topLeft: { x: 0, y: 0 },
  topRight: { x: 320, y: 0 },
  bottomRight: { x: 320, y: 170 },
  bottomLeft: { x: 0, y: 170 },
  isTwoPageSpread: true,
};

describe('BatchSession store', () => {
  it('updates session preferences and keeps sessions isolated', () => {
    const first = createBatchStore('batch-1');
    const second = createBatchStore('batch-2');
    expect(first.getState()).toMatchObject({ id: 'batch-1', exportMode: 'single_note', skipReview: false });

    first.getState().setExportMode('per_page_note');
    first.getState().setSkipReview(true);
    first.getState().setProviderConfig({ providerId: 'local', modelId: 'vision', spreadDirection: 'rtl_spread' });

    expect(first.getState()).toMatchObject({
      exportMode: 'per_page_note',
      skipReview: true,
      providerConfig: { providerId: 'local', modelId: 'vision', spreadDirection: 'rtl_spread' },
    });
    expect(second.getState()).toMatchObject({ exportMode: 'single_note', skipReview: false });
    expect(second.getState().providerConfig).toBeUndefined();
  });

  it('reorders pages, maintains their indices, and releases removed page resources once', () => {
    const store = createBatchStore('batch');
    const release = vi.fn();
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    const { addPage, movePage, removePage, clearPages } = store.getState();

    addPage(page, release);
    addPage(nextPage);
    movePage(nextPage.id, 0);

    expect(store.getState().pages.map(({ id, orderIndex }) => [id, orderIndex])).toEqual([
      [nextPage.id, 0], [page.id, 1],
    ]);
    expect(listener).toHaveBeenCalledTimes(3);
    expect(release).not.toHaveBeenCalled();

    removePage(nextPage.id);
    expect(store.getState().pages[0]?.orderIndex).toBe(0);
    removePage(page.id);
    removePage(page.id);
    clearPages();
    unsubscribe();

    expect(store.getState().pages).toEqual([]);
    expect(release).toHaveBeenCalledTimes(1);
  });

  it('rejects duplicate pages and out-of-range moves without taking ownership of failed additions', () => {
    const store = createBatchStore('batch');
    const keptRelease = vi.fn();
    const rejectedRelease = vi.fn();
    const { addPage, movePage, clearPages } = store.getState();

    addPage(page, keptRelease);
    expect(() => addPage(page, rejectedRelease)).toThrow('Duplicate page');
    expect(() => movePage(page.id, 1)).toThrow(RangeError);
    expect(() => movePage('unknown', 0)).toThrow('Unknown page');
    clearPages();

    expect(keptRelease).toHaveBeenCalledTimes(1);
    expect(rejectedRelease).not.toHaveBeenCalled();
  });

  it('releases remaining pages even if one cleanup fails', () => {
    const store = createBatchStore('batch');
    const failingRelease = vi.fn(() => { throw new Error('cleanup rejected'); });
    const remainingRelease = vi.fn();
    const { addPage, clearPages } = store.getState();
    addPage(page, failingRelease);
    addPage(nextPage, remainingRelease);

    expect(clearPages).toThrow(AggregateError);
    expect(store.getState().pages).toEqual([]);
    clearPages();
    expect(failingRelease).toHaveBeenCalledTimes(1);
    expect(remainingRelease).toHaveBeenCalledTimes(1);
  });

  it('requires forward transitions and invalidates processed data after edits', () => {
    const store = createBatchStore('batch');
    const { addPage, setPageQuad, setDrawingBoxes, transitionPage } = store.getState();
    addPage(page);
    expect(() => setDrawingBoxes(page.id, [box])).toThrow('cropped');
    expect(() => transitionPage(page.id, 'masked')).toThrow('Invalid page transition');
    expect(() => setPageQuad(page.id, { ...spread, bottomLeft: spread.topLeft })).toThrow('Invalid page quad');

    setPageQuad(page.id, spread);
    transitionPage(page.id, 'cropped');
    expect(() => setDrawingBoxes(page.id, [{ ...box, index: 2 }])).toThrow('consecutive indices');
    setDrawingBoxes(page.id, [box]);
    transitionPage(page.id, 'masked');
    setDrawingBoxes(page.id, [box]);
    expect(store.getState().pages[0]?.status).toBe('cropped');

    transitionPage(page.id, 'masked');
    transitionPage(page.id, 'transcribing');
    expect(() => setDrawingBoxes(page.id, [])).toThrow('idle page');
    expect(() => setPageQuad(page.id, spread)).toThrow('Wait for transcription');
    transitionPage(page.id, 'failed');
    transitionPage(page.id, 'transcribing');
    transitionPage(page.id, 'transcribed');
    setPageQuad(page.id, spread);

    expect(store.getState().pages[0]).toMatchObject({
      status: 'ingested', drawingBoxes: [], isTwoPageSpread: true, quad: spread,
    });
  });
});
