import { expect, it, vi } from 'vitest';
import { resolveDrawingMarkers } from '../../src/adapters/vision/markdownMarkerResolver';
import { createBatchStore } from '../../src/core/session/batchStore';
import type { DrawingBox } from '../../src/core/types';
import { transcribeBatch, type CompletedPage } from '../../src/core/vision/transcriptionPipeline';
import type { IVisionProvider } from '../../src/core/vision/IVisionProvider';

function fixture() {
  const { getState } = createBatchStore('batch');
  const box: DrawingBox = { id: 'box', index: 1, x: 1, y: 2, width: 3, height: 4 };
  for (const id of ['page-a', 'page-b']) {
    getState().addPage({ id, sourceInputId: id, isTwoPageSpread: id === 'page-b' });
    getState().transitionPage(id, 'cropped');
    getState().setDrawingBoxes(id, [{ ...box, id }]);
  }
  const completed = new Map<string, CompletedPage>();
  const transcribePage = vi.fn<IVisionProvider['transcribePage']>();
  const prepare = vi.fn<Parameters<typeof transcribeBatch>[0]['prepare']>(async (page) => ({
    maskedPage: { drawingRefs: ['DRAWING_1'], pngBytes: Uint8Array.of(page.orderIndex + 1) },
    drawingAssets: [{ boxId: page.id, pngBytes: Uint8Array.of(1), width: 3, height: 4, assetFileName: 'drawing_1.png' }],
  }));
  const run = (signal = new AbortController().signal) => transcribeBatch({
    pages: [...getState().pages].reverse(), title: 'Hebrew עברית',
    provider: { id: 'local_ollama', kind: 'local_ollama', listModels: async () => [], transcribePage },
    config: { providerId: 'local_ollama', modelId: 'fixture', spreadDirection: 'rtl_spread' }, completed, signal,
    prepare, resolveMarkers: resolveDrawingMarkers, onPageStatus: getState().transitionPage,
  });
  return { completed, getState, prepare, run, transcribePage };
}

it('resumes from the failed page with bounded prior text and unique drawing names across pages', async () => {
  const { run, getState, transcribePage, prepare } = fixture();
  const previous = `# ${'א\u05b7'.repeat(320)} English\n\n[[DRAWING_1]]`;
  transcribePage
    .mockResolvedValueOnce({ markdown: previous })
    .mockRejectedValueOnce('RateLimited')
    .mockResolvedValueOnce({ markdown: '    code\n\nשלום and English\n\n[[DRAWING_1]]', usage: { promptTokens: 9, completionTokens: 4 } });
  await expect(run()).rejects.toMatchObject({ pageNumber: 2, cause: 'RateLimited' });
  expect(getState().pages.map(({ status }) => status)).toEqual(['transcribed', 'failed']);
  const { documents: [document], pages } = await run();
  if (!document) throw new Error('Expected the combined note.');
  expect(prepare.mock.calls.map(([page]) => page.id)).toEqual(['page-a', 'page-b', 'page-b']);
  expect(transcribePage.mock.calls.map(([bytes]) => bytes[0])).toEqual([1, 2, 2]);
  const options = transcribePage.mock.calls[2]?.[1];
  expect(options).toMatchObject({ isTwoPageSpread: true, spreadDirection: 'rtl_spread', drawingRefs: ['DRAWING_1'] });
  const tail = options?.previousPageTailMarkdown ?? '';
  expect(Array.from(new Intl.Segmenter().segment(tail))).toHaveLength(300);
  expect(previous.endsWith(tail)).toBe(true);
  expect(document.sourcePageIds).toEqual(['page-a', 'page-b']);
  expect(document.assets.map(({ assetFileName }) => assetFileName)).toEqual(['hebrew-עברית-drawing-1.png', 'hebrew-עברית-drawing-2.png']);
  expect(document.markdown).toContain('    code\n\nשלום and English');
  expect(document.markdown.match(/!\[Drawing 1\]\(assets\//g)).toHaveLength(2);
  expect(pages[1]?.usage).toEqual({ promptTokens: 9, completionTokens: 4 });
  expect(getState().pages.map(({ status }) => status)).toEqual(['transcribed', 'transcribed']);
  getState().resetTranscriptions();
  expect(getState().pages.map(({ status }) => status)).toEqual(['masked', 'masked']);
});

it('does not prepare later pages or cache a page when cancellation arrives during inference', async () => {
  const { run, getState, completed, transcribePage, prepare } = fixture();
  const stop = new AbortController();
  transcribePage.mockImplementationOnce(async () => {
    stop.abort();
    return { markdown: 'Late response' };
  });
  await expect(run(stop.signal)).rejects.toMatchObject({ name: 'AbortError' });
  expect(completed.size).toBe(0);
  expect(prepare).toHaveBeenCalledTimes(1);
  expect(getState().pages.map(({ status }) => status)).toEqual(['failed', 'cropped']);
});
