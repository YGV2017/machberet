import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { PDFDocument } from 'pdf-lib';
import { expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { App } from '../../src/App';
import { ImageLoader } from '../../src/adapters/ingest/ImageLoader';
import { PdfJsIngestor } from '../../src/adapters/ingest/PdfJsIngestor';
import fixtureUrl from '../fixtures/rotated-exif.jpg?url';
import '../../src/index.css';

const waitForPdfWorker = { timeout: 6000 };

it('imports a repeated file only once across selections, drops, and folders', async () => {
  const scan = await (await fetch(fixtureUrl)).blob();
  const jpeg = (name = 'scan.jpg') => new File([scan], name, { type: 'image/jpeg' });
  const document = await PDFDocument.create();
  document.addPage([50, 50]);
  document.addPage([50, 50]);
  const bytes = Uint8Array.from(await document.save());
  const longName = `${'long scan filename '.repeat(12)}.pdf`;
  const pdf = (name = longName) => new File([bytes], name, { type: 'application/pdf' });
  const { unmount } = render(<App services={{ imageLoader: new ImageLoader(), pdfIngestor: new PdfJsIngestor() }} />);
  const pages = () => within(screen.getByRole('list', { name: 'Pages in order' })).getAllByRole('listitem');
  const finished = () => waitFor(() => expect(screen.queryByRole('status')).toBeNull(), waitForPdfWorker);
  const select = (files: File[]) => fireEvent.change(screen.getByLabelText('Select files'), { target: { files } });
  try {
    select([jpeg(), jpeg('scan (1).jpg'), pdf(), pdf('copy of notes.pdf')]);
    await screen.findByText('Page 2 of 2', {}, waitForPdfWorker);
    await finished();
    expect(pages()).toHaveLength(3);
    expect(screen.getByText('2 files · 3 pages')).toBeVisible();
    for (const [width, height] of [[390, 844], [768, 1024], [1280, 800]] as const) {
      await page.viewport(width, height);
      const pageLabel = screen.getByText('Page 2 of 2');
      const filename = screen.getAllByText(longName)[1]!;
      expect(filename.scrollWidth).toBeGreaterThan(filename.clientWidth);
      expect(pageLabel.scrollWidth).toBe(pageLabel.clientWidth);
      expect(pageLabel.getBoundingClientRect().top).toBeGreaterThan(filename.getBoundingClientRect().top);
    }

    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(jpeg('SCAN.JPG'));
    dataTransfer.items.add(pdf('NOTES.PDF'));
    fireEvent.drop(screen.getByRole('region', { name: 'Import pages' }), { dataTransfer });
    await finished();
    expect(pages()).toHaveLength(3);

    fireEvent.change(screen.getByLabelText('Select folder'), { target: { files: [jpeg(), pdf()] } });
    await finished();
    expect(pages()).toHaveLength(3);

    fireEvent.click(screen.getByRole('button', { name: 'Remove page 2' }));
    expect(screen.queryByText('Page 1 of 2')).toBeNull();
    select([pdf('restored.pdf')]);
    await finished();
    expect(pages()).toHaveLength(3);
    expect(screen.getAllByText(longName)).toHaveLength(2);
    expect(screen.getByText('Page 1 of 2')).toBeVisible();
    expect(screen.getByText('Page 2 of 2')).toBeVisible();
  } finally {
    unmount();
  }
}, 15000);

it('retries a partially imported PDF without appending its already imported pages', async () => {
  const document = await PDFDocument.create();
  document.addPage([30, 30]);
  document.addPage([30, 30]);
  const bytes = Uint8Array.from(await document.save());
  const realIngestor = new PdfJsIngestor();
  let failOnce = true;
  const { unmount } = render(<App services={{
    imageLoader: new ImageLoader(),
    pdfIngestor: {
      async *ingest(bytes, signal) {
        for await (const page of realIngestor.ingest(bytes, signal)) {
          if (page.pageNumber === 2 && failOnce) {
            failOnce = false;
            throw new Error('Simulated interruption after the first page');
          }
          yield page;
        }
      },
    },
  }} />);
  const select = () => fireEvent.change(screen.getByLabelText('Select files'), {
    target: { files: [new File([bytes], 'retry.pdf', { type: 'application/pdf' })] },
  });
  try {
    select();
    await screen.findByText('Could not import retry.pdf.', {}, waitForPdfWorker);
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull(), waitForPdfWorker);
    const first = screen.getByText('Page 1 of 2');
    select();
    await screen.findByText('Page 2 of 2', {}, waitForPdfWorker);
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull(), waitForPdfWorker);
    expect(screen.getByText('Page 1 of 2')).toBe(first);
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  } finally {
    unmount();
  }
}, 15000);
