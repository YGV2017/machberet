import { PDFDict, PDFDocument, PDFHexString, PDFName, PDFString, StandardFonts, rgb } from 'pdf-lib';
import type { EncodedAppendixScan } from '../image/encodeAppendixScan';
import { scanDestination, scanHeader, scanMargin, scanPageLayout } from './scanPageLayout';

export type VerificationScan = EncodedAppendixScan & { readonly pageNumber: number };

export async function appendVerificationScans(front: Uint8Array, scans: readonly VerificationScan[]): Promise<Uint8Array> {
  const pdf = await PDFDocument.load(front, { updateMetadata: false });
  const cleanPages = pdf.getPages();
  const first = cleanPages[0];
  if (!first) throw new Error('The clean PDF has no pages.');
  const labelFont = await pdf.embedFont(StandardFonts.Helvetica);
  const headingFont = await pdf.embedFont(StandardFonts.HelveticaBold);
  const destinations = new Map<string, ReturnType<typeof pdf.addPage>['ref']>();
  const { context } = pdf;
  for (const [index, { pageNumber, jpeg, landscape }] of scans.entries()) {
    const layout = scanPageLayout(landscape);
    const page = pdf.addPage([layout.width, layout.height]);
    destinations.set(scanDestination(pageNumber), page.ref);
    page.drawText(`Verification scan ${index + 1} of ${scans.length} | Source page ${pageNumber}`, {
      x: scanMargin, y: layout.height - 40, size: 13, font: headingFont, color: rgb(0.09, 0.16, 0.20),
    });
    const back = 'Back to clean note';
    const backTop = layout.height - 57;
    page.drawText(back, { x: scanMargin, y: backTop, size: 9, font: labelFont, color: rgb(0.08, 0.36, 0.40) });
    page.node.addAnnot(context.register(context.obj({
      Type: 'Annot', Subtype: 'Link', Border: [0, 0, 0],
      Rect: [scanMargin, backTop - 3, scanMargin + labelFont.widthOfTextAtSize(back, 9), backTop + 10],
      A: { S: 'GoTo', D: [first.ref, 'Fit'] },
    })));
    const image = await pdf.embedJpg(jpeg);
    const fitted = image.scaleToFit(layout.imageWidth, layout.imageHeight);
    page.drawImage(image, {
      ...fitted, x: (layout.width - fitted.width) / 2, y: scanMargin + (layout.imageHeight - fitted.height) / 2,
    });
    page.drawText(String(cleanPages.length + index + 1), {
      x: layout.width / 2, y: scanHeader - 53, size: 9, font: labelFont, color: rgb(0.32, 0.41, 0.45),
    });
  }

  const linked = new Set<string>();
  for (const page of cleanPages) {
    for (const ref of page.node.Annots()?.asArray() ?? []) {
      const annotation = context.lookupMaybe(ref, PDFDict);
      const action = annotation?.lookupMaybe(PDFName.of('A'), PDFDict);
      if (action?.get(PDFName.of('S')) !== PDFName.of('GoTo')) continue;
      const name = action.get(PDFName.of('D'));
      if (!(name instanceof PDFString || name instanceof PDFHexString || name instanceof PDFName)) continue;
      const id = name.decodeText();
      const destination = destinations.get(id);
      if (!destination) continue;
      action.set(PDFName.of('D'), context.obj([destination, 'Fit']));
      linked.add(id);
    }
  }
  if (linked.size !== destinations.size) throw new Error('Could not link every scan to the clean PDF.');
  return pdf.save();
}
