import { markdownLanguage } from '@codemirror/lang-markdown';
import type { MarkdownLinkStyle, ReviewDocument } from '../../core/types';
import { BundleExporter } from './BundleExporter';
import { drawingName, validateExportNames } from './drawingPaths';

function useWikilinks({ markdown, assets }: ReviewDocument): string {
  const names = new Set(assets.map(({ assetFileName }) => assetFileName));
  const parts: string[] = [];
  let cursor = 0;
  markdownLanguage.parser.parse(markdown).iterate({
    enter(node) {
      if (node.name !== 'Image') return;
      const url = node.node.getChild('URL');
      if (!url) return false;
      const name = drawingName(markdown.slice(url.from, url.to).replace(/^<|>$/g, ''));
      if (name && names.has(name)) {
        parts.push(markdown.slice(cursor, node.from), `![[${name}]]`);
        cursor = node.to;
      }
      return false;
    },
  });
  return parts.join('') + markdown.slice(cursor);
}

export class ObsidianExporter extends BundleExporter {
  protected readonly extension = 'md';

  protected async prepare(document: ReviewDocument, { linkStyle }: { linkStyle?: MarkdownLinkStyle }) {
    validateExportNames(document);
    const markdown = linkStyle === 'obsidian_wikilink' ? useWikilinks(document) : document.markdown;
    return [
        { relativePath: `${document.slug}.md`, bytes: new TextEncoder().encode(markdown) },
        ...document.assets.map(({ assetFileName, pngBytes }) => ({ relativePath: `assets/${assetFileName}`, bytes: pngBytes })),
    ];
  }
}
