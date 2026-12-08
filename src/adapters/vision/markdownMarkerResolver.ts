import { markdown as markdownSupport, markdownLanguage } from '@codemirror/lang-markdown';
import type { DrawingAsset, MarkdownLinkStyle } from '../../core/types';

const drawingTag = /^\[\[(DRAWING_[1-9]\d*)\]\]/;
const parser = markdownSupport({
  base: markdownLanguage,
  addKeymap: false,
  completeHTMLTags: false,
  pasteURLAsLink: false,
  extensions: {
    defineNodes: ['DrawingMarker'],
    parseInline: [{
      name: 'DrawingMarker',
      before: 'Link',
      parse(context, next, position) {
        if (next !== 91 /* '[' */) return -1;
        const match = drawingTag.exec(context.slice(position, context.end));
        if (!match) return -1;
        return context.addElement(context.elt('DrawingMarker', position, position + match[0].length));
      },
    }],
  },
}).language.parser;

export function resolveDrawingMarkers(
  markdown: string,
  assets: ReadonlyMap<string, Pick<DrawingAsset, 'assetFileName'>>,
  linkStyle: MarkdownLinkStyle = 'relative_markdown',
): { resolvedMarkdown: string; warnings: readonly string[] } {
  const warnings = new Set<string>();
  const links = new Map<string, string>();
  for (const [ref, { assetFileName }] of assets) {
    const index = /^DRAWING_([1-9]\d*)$/.exec(ref)?.[1];
    if (!index || !/\.png$/i.test(assetFileName) || [...assetFileName].some((char) => '/\\:*?"<>|'.includes(char) || char < ' ')) {
      throw new Error('Drawing assets require a valid reference and a PNG filename.');
    }
    const path = encodeURIComponent(assetFileName).replaceAll('(', '%28').replaceAll(')', '%29');
    const portableLink = `![Drawing ${index}](assets/${path})`;
    if (linkStyle === 'obsidian_wikilink' && /[[\]#^]/.test(assetFileName)) {
      warnings.add(`${ref} uses a relative image link because its filename contains wikilink punctuation.`);
    } else if (linkStyle === 'obsidian_wikilink') {
      links.set(ref, `![[${assetFileName}]]`);
      continue;
    }
    links.set(ref, portableLink);
  }

  let cursor = 0;
  const seen = new Set<string>();
  const parts: string[] = [];
  parser.parse(markdown).iterate({
    enter(node) {
      if (node.name === 'Link' || node.name === 'Image') return false;
      if (node.name !== 'DrawingMarker') return;
      const ref = markdown.slice(node.from + 2, node.to - 2);
      const link = links.get(ref);
      parts.push(markdown.slice(cursor, node.from));
      cursor = node.to;
      if (!link) {
        warnings.add(`${ref} has no drawing asset.`);
        parts.push(`\\[\\[${ref}]]`);
      } else if (seen.has(ref)) {
        warnings.add(`Removed a repeated ${ref} marker.`);
      } else {
        seen.add(ref);
        parts.push(link);
      }
    },
  });
  parts.push(markdown.slice(cursor));

  let resolvedMarkdown = parts.join('');
  const missing = [...links].filter(([ref]) => !seen.has(ref));
  if (missing.length) {
    const additions = missing.map(([, link]) => link).join('\n\n');
    const body = resolvedMarkdown.trimEnd();
    const trailing = `${body}\n\n`;
    // A truncated code fence or HTML block can swallow links appended at the end.
    const canAppend = parser.parse(`${trailing}[[DRAWING_1]]`).resolveInner(trailing.length + 1).name === 'DrawingMarker';
    resolvedMarkdown = body === '' ? additions : canAppend ? `${trailing}${additions}` : `${additions}\n\n${body}`;
    for (const [ref] of missing) warnings.add(`${ref} was missing from the transcription. Its image was added separately.`);
  }
  return { resolvedMarkdown, warnings: [...warnings] };
}
