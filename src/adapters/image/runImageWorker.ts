import type { ImageRequest } from '../../workers/image.worker';
import { workerRequest } from '../workers/workerRequest';

export async function runImageWorker<Result>(request: ImageRequest, signal?: AbortSignal): Promise<Result> {
  signal?.throwIfAborted();
  const worker = new Worker(new URL('../../workers/image.worker.ts', import.meta.url), { type: 'module' });
  // Structured-clone a borrowed bitmap so the caller keeps ownership of its original.
  return workerRequest<Result>(worker, request, 'bytes' in request ? [request.bytes.buffer] : [], signal);
}
