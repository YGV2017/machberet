import type { ReviewServices } from '../../core/export/ReviewServices';
import { renderBilingualMarkdown } from './bilingualMarkdown';
import { HtmlExporter } from './HtmlExporter';
import { mountMarkdownEditor } from './mountMarkdownEditor';
import { ObsidianExporter } from './ObsidianExporter';
import { PdfAppendixExporter } from './PdfAppendixExporter';
import { writeExportBundle } from './TauriExportWriter';

export const reviewServices: ReviewServices = {
  mountEditor: mountMarkdownEditor,
  renderPreview: renderBilingualMarkdown,
  obsidian: new ObsidianExporter(writeExportBundle),
  html: new HtmlExporter(writeExportBundle),
  pdf: new PdfAppendixExporter(writeExportBundle, {
    async render(...args) {
      const { ReactPdfRenderer } = await import('./ReactPdfRenderer');
      return new ReactPdfRenderer().render(...args);
    },
  }),
};
