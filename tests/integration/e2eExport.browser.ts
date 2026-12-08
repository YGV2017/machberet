import { getDocument, type PDFPageProxy } from 'pdfjs-dist';
import { expect, it, vi } from 'vitest';
import { HtmlExporter } from '../../src/adapters/export/HtmlExporter';
import { ObsidianExporter } from '../../src/adapters/export/ObsidianExporter';
import { PdfAppendixExporter } from '../../src/adapters/export/PdfAppendixExporter';
import { ReactPdfRenderer } from '../../src/adapters/export/ReactPdfRenderer';
import { scanDpi, scanPageLayout } from '../../src/adapters/export/scanPageLayout';
import type { EncodedAppendixScan } from '../../src/adapters/image/encodeAppendixScan';
import { runImageWorker } from '../../src/adapters/image/runImageWorker';
import { PdfJsIngestor } from '../../src/adapters/ingest/PdfJsIngestor';
import { resolveDrawingMarkers } from '../../src/adapters/vision/markdownMarkerResolver';
import type { ExportWriter, ExportWriteRequest } from '../../src/core/export/ExportWriter';
import type { BatchExportMode, PageItem } from '../../src/core/types';
import { transcribeBatch } from '../../src/core/vision/transcriptionPipeline';

const fixtureText = [
  '# שלום עולם\n\nהרעיון של Caching במערכת 4729\n\n- סעיף ראשון\n\n[[DRAWING_1]]',
  '## English heading\n\nEnglish with שלום עולם and 4730.\n\n> Check the spread.\n\n[[DRAWING_1]]',
  '## מִבְחָן תצוגה עברית\n\n| פריט | Value |\n| --- | --- |\n| סך הכול | 4731 |\n\n```\nconst value = 4731;\n```',
];

async function fixtureImage(width: number, height: number): Promise<Uint8Array<ArrayBuffer>> {
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#147f83';
  ctx.lineWidth = Math.max(2, width / 150);
  ctx.strokeRect(width * .1, height * .15, width * .7, height * .65);
  ctx.beginPath();
  ctx.moveTo(width * .15, height * .65);
  ctx.lineTo(width * .7, height * .25);
  ctx.stroke();
  return new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer());
}

function openPdf(bytes: Uint8Array) {
  return getDocument({ data: Uint8Array.from(bytes), useSystemFonts: false });
}

async function textOn(page: PDFPageProxy) {
  const text = await page.getTextContent();
  return text.items.flatMap((item) => 'str' in item ? [item.str] : []).join(' ').replace(/\s+/g, ' ');
}

async function checkPdf(bytes: Uint8Array, sourcePages: readonly number[], appendix: boolean) {
  const task = openPdf(bytes);
  try {
    const pdf = await task.promise;
    const frontCount = pdf.numPages - (appendix ? sourcePages.length : 0);
    expect(frontCount).toBeGreaterThan(0);
    expect(frontCount).toBeLessThanOrEqual(sourcePages.length);
    const clean = await Promise.all(Array.from({ length: frontCount }, (_, index) => pdf.getPage(index + 1)));
    const text = (await Promise.all(clean.map(textOn))).join(' ');
    if (sourcePages.includes(1)) {
      expect(text).toContain('שלום עולם');
      expect(text).toContain('הרעיון של Caching במערכת 4729');
      expect(text).toContain('סעיף ראשון');
    }
    if (sourcePages.includes(2)) expect(text).toContain('English with שלום עולם and 4730.');
    if (sourcePages.includes(3)) {
      expect(text).toContain('מִבְחָן תצוגה עברית');
      expect(text).toContain('סך הכול');
      expect(text).toContain('const value = 4731;');
    }
    const annotations = (await Promise.all(clean.map((page) => page.getAnnotations()))).flat();
    if (!appendix) {
      expect(text).not.toContain('Verification scans');
      expect(annotations).toHaveLength(0);
      return;
    }
    const linkedPages = new Set(await Promise.all(annotations.map((annotation) => pdf.getPageIndex(annotation.dest[0]))));
    expect([...linkedPages]).toEqual(sourcePages.map((_, index) => frontCount + index));
    for (const [index, source] of sourcePages.entries()) {
      const scan = await pdf.getPage(frontCount + index + 1);
      expect(await textOn(scan)).toContain(`Source page ${source}`);
      expect(scan.view[2]! > scan.view[3]!).toBe(source === 2);
      expect(await pdf.getPageIndex((await scan.getAnnotations())[0].dest[0])).toBe(0);
    }
    expect(bytes.length).toBeLessThan(350_000);
  } finally {
    await task.destroy();
  }
}

it('exports a three-page bilingual batch as combined or per-page Markdown, HTML, and linked PDF', async () => {
  const drawing = await fixtureImage(340, 190);
  const portrait = await fixtureImage(1300, 1820);
  const landscape = await fixtureImage(2400, 1500);
  const pages: PageItem[] = fixtureText.map((_, index) => ({
    id: `page-${index + 1}`, orderIndex: index, sourceInputId: 'synthetic', status: 'cropped', isTwoPageSpread: index === 1,
    drawingBoxes: index === 2 ? [] : [{ id: `box-${index + 1}`, index: 1, x: 100, y: 100, width: 340, height: 190 }],
  }));
  const renderer = new ReactPdfRenderer();
  const calls: ExportWriteRequest[] = [];
  const write: ExportWriter = async (request) => {
    calls.push(request);
    return { directory: request.bundleName, files: request.files.map(({ relativePath }) => relativePath) };
  };
  const exporters = [new ObsidianExporter(write), new HtmlExporter(write), new PdfAppendixExporter(write, renderer)];
  for (const mode of ['single_note', 'per_page_note'] satisfies BatchExportMode[]) {
    let current = 0;
    const statuses = vi.fn();
    const batch = await transcribeBatch({
      pages, title: 'מחברת', exportMode: mode, config: { providerId: 'test', modelId: 'fixture' },
      provider: { id: 'test', kind: 'local_ollama', async listModels() { return []; }, async transcribePage() {
        return { markdown: fixtureText[current++]! };
      } },
      completed: new Map(), resolveMarkers: resolveDrawingMarkers, onPageStatus: statuses,
      signal: new AbortController().signal,
      async prepare(page) {
        return {
          maskedPage: { pngBytes: drawing, drawingRefs: page.drawingBoxes.map(() => 'DRAWING_1') },
          drawingAssets: page.drawingBoxes.map(({ id }) => ({
            boxId: id, pngBytes: drawing, assetFileName: 'drawing_1.png', width: 340, height: 190,
          })),
        };
      },
    });
    const separate = mode === 'per_page_note';
    expect(batch.documents.map((document) => document.sourcePageIds)).toEqual(separate
      ? [['page-1'], ['page-2'], ['page-3']] : [['page-1', 'page-2', 'page-3']]);
    expect(batch.documents.flatMap((document) => document.assets.map((asset) => asset.assetFileName))).toEqual(separate
      ? ['מחברת-page-1-drawing-1.png', 'מחברת-page-2-drawing-1.png'] : ['מחברת-drawing-1.png', 'מחברת-drawing-2.png']);
    const options = { includeScanAppendix: true, async readScan(id: string) {
      const pageNumber = pages.findIndex((page) => page.id === id) + 1;
      return { bytes: pageNumber === 2 ? landscape : portrait, pageNumber };
    } };
    calls.length = 0;
    for (const exporter of exporters) {
      if (separate) await exporter.exportBatch(batch.slug, batch.documents, options);
      else await exporter.export(batch.documents[0]!, options);
    }
    expect(calls).toHaveLength(3);
    const [markdown, html, pdf] = calls;
    expect(markdown?.files).toHaveLength(separate ? 5 : 3);
    expect(html?.files).toHaveLength(separate ? 3 : 1);
    expect(pdf?.files).toHaveLength(separate ? 3 : 1);
    for (const [index, file] of pdf!.files.entries()) {
      if (separate) expect(file.relativePath).toBe(`page-${index + 1}/מחברת-page-${index + 1}.pdf`);
      await checkPdf(file.bytes, separate ? [index + 1] : [1, 2, 3], true);
    }
    for (const file of html!.files.filter(({ relativePath }) => !relativePath.startsWith('page-3'))) {
      expect(new TextDecoder().decode(file.bytes)).toContain('data:image/png;base64,');
    }
    if (!separate) {
      const clean = await renderer.render(batch.documents[0]!);
      await checkPdf(clean, [1, 2, 3], false);
      const rasterized = new PdfJsIngestor().ingest(pdf!.files[0]!.bytes)[Symbol.asyncIterator]();
      try {
        const first = await rasterized.next();
        expect(first.done).toBe(false);
        if (!first.done) expect(first.value.imageBytes.byteLength).toBeGreaterThan(1000);
      } finally {
        await rasterized.return?.();
      }
    }
  }
}, 40000);

it('encodes a large spread as a bounded JPEG and rejects an invalid source before writing a PDF', async () => {
  const png = await fixtureImage(2500, 1600);
  const result = await runImageWorker<EncodedAppendixScan>({ kind: 'appendixScan', bytes: png });
  const layout = scanPageLayout(true);
  expect(result.landscape).toBe(true);
  expect(Array.from(result.jpeg.slice(0, 2))).toEqual([255, 216]);
  const decoded = await createImageBitmap(new Blob([result.jpeg]));
  try {
    expect(decoded.width).toBeLessThanOrEqual(Math.floor(layout.imageWidth * scanDpi / 72));
    expect(decoded.height).toBeLessThanOrEqual(Math.floor(layout.imageHeight * scanDpi / 72));
    expect(decoded.width / decoded.height).toBeCloseTo(2500 / 1600, 2);
  } finally {
    decoded.close();
  }
  const write = vi.fn<ExportWriter>();
  const renderer = new ReactPdfRenderer();
  await expect(new PdfAppendixExporter(write, renderer).export({ slug: 'note', title: 'Note', assets: [],
    markdown: 'Hi', sourcePageIds: ['one'] }, {
    includeScanAppendix: true, async readScan() { return { pageNumber: 1, bytes: Uint8Array.of(1, 2) }; },
  })).rejects.toThrow();
  expect(write).not.toHaveBeenCalled();
}, 15000);
