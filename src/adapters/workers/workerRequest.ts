export type WorkerResponse<T> = { readonly result: T } | { readonly error: string };

export async function workerRequest<T>(
  worker: Worker, request: object, transfer: Transferable[] = [], signal?: AbortSignal,
): Promise<T> {
  let cancel = () => {};
  try {
    signal?.throwIfAborted();
    return await new Promise<T>((resolve, reject) => {
      cancel = () => reject(signal?.reason);
      signal?.addEventListener('abort', cancel, { once: true });
      worker.addEventListener('message', ({ data }: MessageEvent<WorkerResponse<T>>) => {
        if ('result' in data) resolve(data.result);
        else reject(new Error(data.error));
      }, { once: true });
      worker.addEventListener('error', (event) => {
        event.preventDefault();
        reject(new Error(event.message || 'Could not start the background worker.'));
      }, { once: true });
      worker.addEventListener('messageerror', () => {
        reject(new Error('Could not read the result from the background worker.'));
      }, { once: true });
      worker.postMessage(request, transfer);
    });
  } finally {
    signal?.removeEventListener('abort', cancel);
    worker.terminate();
  }
}
