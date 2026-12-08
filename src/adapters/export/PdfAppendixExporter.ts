import type { ExportWriter } from '../../core/export/ExportWriter';
import type { ExportOptions } from '../../core/export/IExporter';
import type { IPdfRenderer } from '../../core/export/IPdfRenderer';
import type { ReviewDocument } from '../../core/types';
import type { EncodedAppendixScan } from '../image/encodeAppendixScan';
import { runImageWorker } from '../image/runImageWorker';
import type { VerificationScan } from './appendVerificationScans';
import { BundleExporter } from './BundleExporter';
import { validateExportNames } from './drawingPaths';

export class PdfAppendixExporter extends BundleExporter {
  protected readonly extension = 'pdf';

  constructor(write: ExportWriter, private readonly renderer: IPdfRenderer) {
    super(write);
  }

  protected async prepare(document: ReviewDocument, { includeScanAppendix, readScan }: ExportOptions) {
    validateExportNames(document);
    const scans: VerificationScan[] = [];
    if (includeScanAppendix) {
      if (!readScan || document.sourcePageIds.length === 0) throw new Error('Source scans are unavailable for this note.');
      for (const id of document.sourcePageIds) {
        const { bytes, pageNumber } = await readScan(id);
        const scan = await runImageWorker<EncodedAppendixScan>({ kind: 'appendixScan', bytes: Uint8Array.from(bytes) });
        scans.push({ ...scan, pageNumber });
      }
    }
    const front = await this.renderer.render(document, scans.map(({ pageNumber }) => pageNumber));
    const bytes = scans.length === 0 ? front
      : await (await import('./appendVerificationScans')).appendVerificationScans(front, scans);
    return [{ relativePath: `${document.slug}.pdf`, bytes }];
  }
}
