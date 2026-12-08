import type { ReviewDocument } from '../../core/types';
import { escapeHtml, renderBilingualMarkdown } from './bilingualMarkdown';
import { BundleExporter } from './BundleExporter';
import { validateExportNames } from './drawingPaths';
import { pngDataUrl } from './imageDataUrl';

export class HtmlExporter extends BundleExporter {
  protected readonly extension = 'html';

  protected async prepare(document: ReviewDocument) {
    validateExportNames(document);
    const urls = new Map<string, string>();
    for (const { assetFileName, pngBytes } of document.assets) {
      urls.set(assetFileName, await pngDataUrl(pngBytes));
    }
    const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>${escapeHtml(document.title)}</title>
<style>
body { max-width: 72ch; margin: 3rem auto; padding: 0 1.25rem; font: 1rem/1.65 system-ui, sans-serif; color: #16232c; }
main { overflow-wrap: anywhere; }
img { max-width: 100%; height: auto; }
table { border-collapse: collapse; max-width: 100%; }
th, td { padding: .35em .65em; border: 1px solid #83949c; text-align: start; }
pre { direction: ltr; white-space: pre-wrap; }
blockquote { margin-inline: 0; padding-inline-start: 1em; border-inline-start: .2em solid #83949c; }
@media print { body { max-width: none; margin: 0; } img { break-inside: avoid; } }
</style>
</head>
<body><main>
${renderBilingualMarkdown(document.markdown, urls, false)}</main></body>
</html>
`;
    return [{ relativePath: `${document.slug}.html`, bytes: new TextEncoder().encode(html) }];
  }
}
