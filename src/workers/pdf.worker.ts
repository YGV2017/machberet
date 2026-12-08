import { renderPdfNote } from '../adapters/export/renderPdfNote';
import type { WorkerResponse } from '../adapters/workers/workerRequest';
import type { ReviewDocument } from '../core/types';

export interface PdfWorkerRequest {
  readonly document: ReviewDocument;
  readonly scanPageNumbers: readonly number[];
}

const worker = self as unknown as DedicatedWorkerGlobalScope;
worker.addEventListener('message', async ({ data }: MessageEvent<PdfWorkerRequest>) => {
  try {
    const result = await renderPdfNote(data.document, data.scanPageNumbers);
    worker.postMessage({ result } satisfies WorkerResponse<Uint8Array>, [result.buffer]);
  } catch (error) {
    worker.postMessage({
      error: error instanceof Error ? error.message : 'The PDF could not be rendered.',
    } satisfies WorkerResponse<never>);
  }
});
