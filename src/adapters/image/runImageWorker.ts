import type { ImageRequest } from '../../workers/image.worker';
import { workerRequest } from '../workers/workerRequest';

export async function runImageWorker<Result>(request: ImageRequest, signal?: AbortSignal): Promise<Result> {
  signal?.throwIfAborted();
  const worker = new Worker(new URL('../../workers/image.worker.ts', import.meta.url), { type: 'module' });
  return workerRequest<Result>(worker, request, [request.bytes.buffer], signal);
}
