import type { IPdfRenderer } from '../../core/export/IPdfRenderer';
import type { ReviewDocument } from '../../core/types';
import { workerRequest } from '../workers/workerRequest';
import type { PdfWorkerRequest } from '../../workers/pdf.worker';

export class ReactPdfRenderer implements IPdfRenderer {
  render(document: ReviewDocument, scanPageNumbers: readonly number[] = []): Promise<Uint8Array> {
    const worker = new Worker(new URL('../../workers/pdf.worker.ts', import.meta.url), { type: 'module' });
    return workerRequest<Uint8Array>(worker, { document, scanPageNumbers } satisfies PdfWorkerRequest);
  }
}
