export interface IngestedPage {
  readonly pageNumber: number;
  readonly pageCount: number;
  readonly imageBytes: Uint8Array;
  readonly width: number;
  readonly height: number;
}

export interface IPdfIngestor {
  // Request the next page only after the current page's encoded bytes have been handled.
  ingest(pdfBytes: Uint8Array, signal?: AbortSignal): AsyncIterable<IngestedPage>;
}
