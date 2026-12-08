import type { ExportWriter, ExportWriteRequest } from '../../core/export/ExportWriter';
import type { ExportOptions, IExporter } from '../../core/export/IExporter';
import { noteSlug } from '../../core/export/noteSlug';
import type { ExportBundle, ReviewDocument } from '../../core/types';

export abstract class BundleExporter implements IExporter {
  protected abstract readonly extension: 'md' | 'html' | 'pdf';

  constructor(private readonly write: ExportWriter) {}

  protected abstract prepare(document: ReviewDocument, options: ExportOptions): Promise<ExportWriteRequest['files']>;

  async export(document: ReviewDocument, options: ExportOptions = {}) {
    const bundleName = this.extension === 'md' ? document.slug : `${document.slug}-${this.extension}`;
    return this.publish({ bundleName, files: await this.prepare(document, options) });
  }

  async exportBatch(slug: string, documents: readonly ReviewDocument[], options: ExportOptions = {}) {
    if (noteSlug(slug) !== slug || documents.length === 0) throw new Error('A named batch with at least one note is required.');
    const files: ExportWriteRequest['files'][number][] = [];
    for (const [index, document] of documents.entries()) {
      for (const file of await this.prepare(document, options)) {
        files.push({ ...file, relativePath: `page-${index + 1}/${file.relativePath}` });
      }
    }
    return this.publish({ bundleName: `${slug}-${this.extension}-pages`, files });
  }

  private async publish(request: ExportWriteRequest): Promise<ExportBundle | null> {
    const receipt = await this.write(request);
    if (!receipt) return null;
    const { directory: targetDir, files, cleanupPending } = receipt;
    return {
      targetDir, cleanupPending,
      ...(this.extension === 'md' && { obsidianFiles: files }),
      ...(this.extension === 'html' && { htmlFiles: files, htmlFile: files.length === 1 ? files[0] : undefined }),
      ...(this.extension === 'pdf' && { pdfFiles: files, pdfFile: files.length === 1 ? files[0] : undefined }),
    };
  }
}
