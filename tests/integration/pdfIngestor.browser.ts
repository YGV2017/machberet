import {
  concatTransformationMatrix, degrees, drawObject, PDFDocument, popGraphicsState,
  pushGraphicsState, rgb, StandardFonts,
} from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { PdfJsIngestor } from '../../src/adapters/ingest/PdfJsIngestor';

async function makePdf(pageCount: number) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  for (let index = 0; index < pageCount; index += 1) {
    const page = pdf.addPage(index === 1 ? [2000, 400] : [300, 150]);
    if (index === 0) page.setRotation(degrees(90));
    page.drawRectangle({ x: 0, y: 0, width: page.getWidth(), height: page.getHeight(), color: rgb(1, 0, 0) });
    page.drawText('Notebook scan', { x: 35, y: 50, size: 12, font });
  }
  return pdf.save();
}

describe('PdfJsIngestor in the browser', () => {
  const ingestor = new PdfJsIngestor();

  it('rasterizes 11 pages in order with rotation and bounded dimensions', async () => {
    const pdfBytes = await makePdf(11);
    let lastPage = 0;
    for await (const page of ingestor.ingest(pdfBytes)) {
      expect(page.pageNumber).toBe(++lastPage);
      expect(page.pageCount).toBe(11);
      if (page.pageNumber === 1) expect([page.width, page.height]).toEqual([300, 600]);
      if (page.pageNumber === 2) expect([page.width, page.height]).toEqual([2400, 480]);

      const bitmap = await createImageBitmap(new Blob([Uint8Array.from(page.imageBytes)], { type: 'image/png' }));
      try {
        expect([bitmap.width, bitmap.height]).toEqual([page.width, page.height]);
        const context = new OffscreenCanvas(1, 1).getContext('2d')!;
        context.drawImage(bitmap, 0, 0);
        expect([...context.getImageData(0, 0, 1, 1).data]).toEqual([255, 0, 0, 255]);
      } finally {
        bitmap.close();
      }
    }
    expect(lastPage).toBe(11);
    expect(new TextDecoder().decode(pdfBytes.subarray(0, 5))).toBe('%PDF-');
  });

  it('closes the document on abort or when the consumer stops iterating', async () => {
    const pdfBytes = await makePdf(2);
    const controller = new AbortController();
    const pages = ingestor.ingest(pdfBytes, controller.signal)[Symbol.asyncIterator]();
    expect((await pages.next()).done).toBe(false);
    controller.abort();
    await expect(pages.next()).rejects.toHaveProperty('name', 'AbortError');
    expect((await pages.next()).done).toBe(true);

    for await (const page of ingestor.ingest(pdfBytes)) {
      expect(page.pageNumber).toBe(1);
      break;
    }
  });

  it('reports unreadable PDFs', async () => {
    const broken = Uint8Array.from([1, 2, 3]);
    const pages = ingestor.ingest(broken)[Symbol.asyncIterator]();
    await expect(pages.next()).rejects.toHaveProperty('name', 'InvalidPDFException');
  });

  it('rasterizes a CCITT Group 4 scan through the packaged JavaScript decoder', async () => {
    const pdf = await PDFDocument.create();
    const page = pdf.addPage([100, 100]);
    page.drawRectangle({ x: 0, y: 0, width: 100, height: 100, color: rgb(1, 0, 0) });
    // Eight white rows encoded as V(0) codes, followed by the Group 4 end-of-block marker.
    const stream = pdf.context.stream(Uint8Array.of(0xff, 0x00, 0x10, 0x01), {
      Type: 'XObject', Subtype: 'Image', Width: 8, Height: 8, ColorSpace: 'DeviceGray',
      BitsPerComponent: 1, Filter: 'CCITTFaxDecode', DecodeParms: { K: -1, Columns: 8, Rows: 8 },
    });
    const image = page.node.newXObject('Scan', pdf.context.register(stream));
    page.pushOperators(
      pushGraphicsState(), concatTransformationMatrix(80, 0, 0, 80, 10, 10),
      drawObject(image), popGraphicsState(),
    );
    for await (const rendered of ingestor.ingest(await pdf.save())) {
      const bitmap = await createImageBitmap(new Blob([Uint8Array.from(rendered.imageBytes)], { type: 'image/png' }));
      try {
        const context = new OffscreenCanvas(200, 200).getContext('2d')!;
        context.drawImage(bitmap, 0, 0);
        expect([...context.getImageData(0, 0, 1, 1).data]).toEqual([255, 0, 0, 255]);
        expect([...context.getImageData(100, 100, 1, 1).data]).toEqual([255, 255, 255, 255]);
      } finally {
        bitmap.close();
      }
    }
  });
});
