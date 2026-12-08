import type { SourceInput } from '../types';
import type { IImageLoader, ImagePreview } from './IImageLoader';
import type { IPdfIngestor } from './IPdfIngestor';

export interface ImportedPage {
  readonly id: string;
  readonly sourceInput: SourceInput;
  readonly pageNumber?: number;
  readonly pageCount?: number;
  readonly image: Blob;
  readonly width: number;
  readonly height: number;
  readonly preview: ImagePreview;
}

export interface IngestionServices {
  readonly imageLoader: IImageLoader;
  readonly pdfIngestor: IPdfIngestor;
}

interface SourceFile {
  readonly file: File;
  readonly digest: string;
  readonly pdfBytes?: Uint8Array<ArrayBuffer>;
}

export async function readSourceFile(file: File, signal: AbortSignal): Promise<SourceFile> {
  signal.throwIfAborted();
  const bytes = new Uint8Array(await file.arrayBuffer());
  signal.throwIfAborted();
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  signal.throwIfAborted();
  const hash = Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('');
  const header = new TextDecoder().decode(bytes.subarray(0, 1024));
  const isPdf = header.startsWith('%PDF-') || file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
  return { file, digest: hash, pdfBytes: isPdf ? bytes : undefined };
}

export async function* ingestSource(
  { file, pdfBytes }: SourceFile,
  { id, fileName }: Pick<SourceInput, 'id' | 'fileName'>,
  existingPages: ReadonlySet<number>,
  services: IngestionServices,
  signal: AbortSignal,
): AsyncIterable<ImportedPage> {
  signal.throwIfAborted();
  if (!pdfBytes) {
    yield { ...await services.imageLoader.load(id, file, signal), id, image: file };
    return;
  }

  const sourceInput = { id, fileName, mimeType: 'application/pdf' } as const;
  for await (const page of services.pdfIngestor.ingest(pdfBytes, signal)) {
    if (existingPages.has(page.pageNumber)) continue;
    const image = new File([Uint8Array.from(page.imageBytes)], fileName, { type: 'image/png' });
    const { preview } = await services.imageLoader.load(id, image, signal);
    yield {
      id: crypto.randomUUID(), sourceInput, image, preview, width: page.width, height: page.height,
      pageNumber: page.pageNumber, pageCount: page.pageCount,
    };
  }
}

const filenameOrder = new Intl.Collator(undefined, { numeric: true });

export function compareImportedPages(a: ImportedPage, b: ImportedPage): number {
  const dateA = a.sourceInput.capturedAt;
  const dateB = b.sourceInput.capturedAt;
  if (dateA && dateB && dateA !== dateB) return dateA < dateB ? -1 : 1;
  if (dateA && !dateB) return -1;
  if (!dateA && dateB) return 1;
  // Stable sorting keeps the pages of a PDF in document order and together.
  return filenameOrder.compare(a.sourceInput.fileName, b.sourceInput.fileName);
}
