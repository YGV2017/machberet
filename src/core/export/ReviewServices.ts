import type { IExporter } from './IExporter';

export interface ReviewServices {
  readonly mountEditor: (host: HTMLElement, markdown: string, onChange: (markdown: string) => void) => () => void;
  readonly renderPreview: (markdown: string, drawingUrls: ReadonlyMap<string, string>) => string;
  readonly obsidian: IExporter;
  readonly html: IExporter;
  readonly pdf: IExporter;
}
