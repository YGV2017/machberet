import type { OcrRequest } from '../../workers/ocr.worker';
import { workerRequest } from '../workers/workerRequest';

export async function runOcrWorker(request: OcrRequest, signal?: AbortSignal): Promise<{ type: 'text'; value: string }> {
  signal?.throwIfAborted();
  const worker = new Worker(new URL('../../workers/ocr.worker.ts', import.meta.url), { type: 'module' });
  const transfer: Transferable[] = [];
  if (request.modelBytes) transfer.push(request.modelBytes.buffer);
  if (request.vocabBytes) transfer.push(request.vocabBytes.buffer);
  transfer.push(request.pngBytes.buffer);
  return workerRequest<{ type: 'text'; value: string }>(worker, request, transfer, signal);
}
