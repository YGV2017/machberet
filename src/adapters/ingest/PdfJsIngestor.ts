import { getDocument, GlobalWorkerOptions, type PDFPageProxy } from 'pdfjs-dist';
import type { IngestedPage, IPdfIngestor } from '../../core/ingest/IPdfIngestor';

const base = new URL(import.meta.env.BASE_URL, location.href);
const assetsUrl = new URL('pdfjs/', base);
GlobalWorkerOptions.workerSrc = new URL('pdf.worker.min.mjs', assetsUrl).href;
GlobalWorkerOptions.rendererSrc = new URL('pdf.renderer.min.mjs', assetsUrl).href;

const maxLongEdge = 2400;

async function renderPage(page: PDFPageProxy, pageCount: number, signal?: AbortSignal): Promise<IngestedPage> {
  const original = page.getViewport({ scale: 1 });
  const scale = Math.min(2, maxLongEdge / Math.max(original.width, original.height));
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.min(maxLongEdge, Math.ceil(viewport.width)));
  canvas.height = Math.max(1, Math.min(maxLongEdge, Math.ceil(viewport.height)));

  try {
    signal?.throwIfAborted();
    const render = page.render({ canvas, viewport, background: '#fff' });
    const cancel = () => render.cancel();
    signal?.addEventListener('abort', cancel, { once: true });
    try {
      await render.promise;
      if (!render.isWorkerRendering) throw new Error('PDF pages require a browser with worker canvas support.');
    } finally {
      signal?.removeEventListener('abort', cancel);
    }

    signal?.throwIfAborted();
    const png = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => blob ? resolve(blob) : reject(new Error('Could not encode the PDF page.')),
        'image/png',
      );
    });
    const imageBytes = new Uint8Array(await png.arrayBuffer());
    signal?.throwIfAborted();
    return { pageNumber: page.pageNumber, pageCount, imageBytes, width: canvas.width, height: canvas.height };
  } finally {
    canvas.width = canvas.height = 0;
    page.cleanup();
  }
}

export class PdfJsIngestor implements IPdfIngestor {
  async *ingest(pdfBytes: Uint8Array, signal?: AbortSignal): AsyncIterable<IngestedPage> {
    signal?.throwIfAborted();
    // PDF.js transfers its input buffer to its parser. Keep the caller's bytes usable.
    const loading = getDocument({
      data: pdfBytes.slice(),
      useWasm: false,
      wasmUrl: assetsUrl.href,
      stopAtErrors: true,
      canvasMaxAreaInBytes: 32 * 1024 * 1024,
    });
    let destroying: Promise<void> | undefined;
    const dispose = () => destroying ??= loading.destroy();
    const abort = () => { void dispose().catch(() => undefined); };
    signal?.addEventListener('abort', abort, { once: true });

    try {
      const document = await loading.promise;
      for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
        signal?.throwIfAborted();
        const page = await document.getPage(pageNumber);
        yield await renderPage(page, document.numPages, signal);
      }
    } catch (error) {
      signal?.throwIfAborted();
      throw error;
    } finally {
      signal?.removeEventListener('abort', abort);
      await dispose();
    }
  }
}
