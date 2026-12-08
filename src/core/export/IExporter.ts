import type { ExportBundle, MarkdownLinkStyle, ReviewDocument } from '../types';

export interface ExportOptions {
  readonly linkStyle?: MarkdownLinkStyle;
  readonly includeScanAppendix?: boolean;
  readonly readScan?: (pageId: string) => Promise<{ readonly bytes: Uint8Array; readonly pageNumber: number }>;
}

export interface IExporter {
  export(document: ReviewDocument, options?: ExportOptions): Promise<ExportBundle | null>;
  exportBatch(slug: string, documents: readonly ReviewDocument[], options?: ExportOptions): Promise<ExportBundle | null>;
}
