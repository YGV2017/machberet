import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { App } from '../../src/App';
import { HomographyProcessor } from '../../src/adapters/image/HomographyProcessor';
import { ImageLoader } from '../../src/adapters/ingest/ImageLoader';
import { PdfJsIngestor } from '../../src/adapters/ingest/PdfJsIngestor';
import { AutoLayoutDetector } from '../../src/adapters/region/AutoLayoutDetector';
import { validateDrawingBoxes } from '../../src/core/region/drawingBoxes';
import type { DrawingBox } from '../../src/core/types';
import { layoutPage } from '../fixtures/layoutPages';
import '../../src/index.css';

const checkpointUrl = import.meta.env.VITE_MACHBERET_LAYOUT_TEST_MODEL;
const detector = new AutoLayoutDetector();

async function checkpoint() {
  const response = await fetch(checkpointUrl);
  if (!response.ok) throw new Error(`Could not read the local layout test checkpoint (${response.status}).`);
  return new File([await response.blob()], 'pp_doclayout_s.onnx');
}

function area([left, top, right, bottom]: readonly number[]) {
  return (right! - left!) * (bottom! - top!);
}

function intersection([left, top, right, bottom]: readonly number[], box: DrawingBox) {
  return Math.max(0, Math.min(right!, box.x + box.width) - Math.max(left!, box.x)) *
    Math.max(0, Math.min(bottom!, box.y + box.height) - Math.max(top!, box.y));
}

async function openDrawings(kind: 'spread' | 'text') {
  const { png } = await layoutPage(kind);
  const rendered = render(<App services={{ imageLoader: new ImageLoader(), pdfIngestor: new PdfJsIngestor() }}
    pageProcessor={new HomographyProcessor()} regionDetector={detector} />);
  fireEvent.change(screen.getByLabelText('Select files'), { target: { files: [new File([png], 'notebook.png')] } });
  await userEvent.click(await screen.findByRole('button', { name: 'Crop page 1' }, { timeout: 6000 }));
  if (kind === 'spread') {
    await userEvent.click(screen.getByLabelText('Two-page spread'));
    await click('Apply crop');
  } else {
    await click('Cancel');
  }
  await userEvent.click(await screen.findByRole('button', { name: 'Mark drawings on page 1' }));
  return rendered;
}

const button = (name: string) => screen.getByRole('button', { name });
const click = (name: string) => userEvent.click(button(name));
async function selectModel(file: File) {
  await click('Model settings');
  fireEvent.change(screen.getByLabelText(/PP-DocLayout-S model/), { target: { files: [file] } });
  await click('Close');
}

it('keeps the drawing editor available after a rejected layout model', async () => {
  const { unmount } = await openDrawings('text');
  try {
    expect(button('Suggest drawing boxes')).toBeDisabled();
    await selectModel(new File(['invalid model'], 'invalid.onnx'));
    await click('Suggest drawing boxes');
    expect((await screen.findByRole('alert', {}, { timeout: 6000 })).textContent)
      .toBe('Choose the PP-DocLayout-S ONNX checkpoint listed in the workspace guide.');
    expect(button('Preview mask')).toBeEnabled();
    await click('Preview mask');
    const preview = await screen.findByRole<HTMLImageElement>('img', { name: 'Page with drawing placeholders' });
    await preview.decode();
    expect(preview.naturalWidth).toBeGreaterThan(0);
  } finally {
    unmount();
  }
});

it.skipIf(!checkpointUrl)('runs the pinned ONNX model on single pages, a bilingual spread, and a negative page', async () => {
  const model = await checkpoint();
  const terminate = vi.spyOn(Worker.prototype, 'terminate');
  try {
    for (const kind of ['spread', 'printed', 'sketch', 'text'] as const) {
      const { page, drawings, text } = await layoutPage(kind);
      const boxes = await detector.suggestDrawingBoxes(page, model, kind === 'spread');
      validateDrawingBoxes(boxes, page.width, page.height);
      expect(boxes, kind).toHaveLength(drawings.length);
      for (const drawing of drawings) {
        const bestIou = Math.max(...boxes.map((box) => {
          const overlap = intersection(drawing, box);
          return overlap / (area(drawing) + box.width * box.height - overlap);
        }));
        expect(bestIou, kind).toBeGreaterThanOrEqual(0.75);
      }
      for (const box of boxes) {
        expect(text.some((line) => intersection(line, box) / area(line) >= 0.1), kind).toBe(false);
      }
    }
    const { page } = await layoutPage('text');
    const controller = new AbortController();
    const pending = detector.suggestDrawingBoxes(page, model, false, controller.signal);
    controller.abort();
    await expect(pending).rejects.toHaveProperty('name', 'AbortError');
    expect(terminate).toHaveBeenCalledTimes(5);
  } finally {
    terminate.mockRestore();
  }
}, 30000);

it.skipIf(!checkpointUrl)('edits real suggestions, saves them explicitly, and preserves edits on a repeated request', async () => {
  const { unmount } = await openDrawings('spread');
  try {
    await selectModel(await checkpoint());
    for (const [width, height] of [[1280, 800], [768, 1024], [390, 844]] as const) {
      await page.viewport(width, height);
      expect(button('Suggest drawing boxes').getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
    }
    await click('Suggest drawing boxes');
    await screen.findByText(/Review the suggested boxes/, {}, { timeout: 12000 });
    const geometry = () => button('Select Drawing 1 on page').style.left;
    const original = geometry();
    button('Resize Drawing 1 from top left').focus();
    await userEvent.keyboard('{Shift>}{ArrowLeft}{/Shift}');
    const adjusted = geometry();
    expect(parseFloat(adjusted)).toBeLessThan(parseFloat(original));
    await click('Suggest drawing boxes');
    await screen.findByText('No additional drawing boxes found.', {}, { timeout: 12000 });
    expect(geometry()).toBe(adjusted);
    await click('Preview mask');
    await screen.findByRole('img', { name: 'Page with drawing placeholders' });
    await click('Cancel');
    await click('Mark drawings on page 1');
    expect(screen.queryByRole('list', { name: 'Drawing boxes' })).not.toBeInTheDocument();
    await click('Suggest drawing boxes');
    await screen.findByText(/Review the suggested boxes/, {}, { timeout: 12000 });
    await click('Remove Drawing 2');
    await click('Save drawing boxes');
    await userEvent.click(await screen.findByRole('button', { name: 'Mark drawings on page 1' }));
    await waitFor(() => expect(button('Drawing 1')).toBeVisible());
    expect(screen.queryByRole('button', { name: 'Drawing 2' })).not.toBeInTheDocument();
  } finally {
    unmount();
  }
}, 45000);

it('previews local ink on mixed spreads and turns clicked regions into editable boxes without saving', async () => {
  const { unmount } = await openDrawings('spread');
  try {
    for (const [width, height] of [[390, 844], [768, 1024], [1280, 800]] as const) {
      await page.viewport(width, height);
      await click('Preview regions');
      await screen.findByRole('button', { name: 'Hide regions' });
      const regions = screen.getAllByRole('button', { name: /^Add possible / });
      expect(regions.length).toBeGreaterThan(0);
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
      expect(screen.queryByRole('list', { name: 'Drawing boxes' })).toBeNull();
      const toggle = screen.queryByRole('button', { name: 'Show fragments' });
      if (toggle) {
        const count = regions.length;
        await userEvent.click(toggle);
        expect(screen.getAllByRole('button', { name: /^Add possible / }).length).toBeGreaterThan(count);
        await click('Show groups');
      }
      await click('Hide regions');
      expect(screen.queryByRole('button', { name: /^Add possible / })).toBeNull();
    }
    await click('Preview regions');
    await screen.findByRole('button', { name: 'Hide regions' });
    const selectAll = screen.queryByRole('button', { name: 'Select detected drawings' });
    if (selectAll) {
      await userEvent.click(selectAll);
    } else {
      await userEvent.click(screen.getAllByRole('button', { name: /^Add possible / })[0]!);
    }
    await waitFor(() => expect(button('Drawing 1')).toBeVisible());
    await click('Cancel');
    await click('Mark drawings on page 1');
    expect(screen.queryByRole('list', { name: 'Drawing boxes' })).toBeNull();
  } finally {
    unmount();
  }
});

it('handles blank, invalid and cancelled ink previews', async () => {
  const { page } = await layoutPage('text');
  const canvas = new OffscreenCanvas(301, 400);
  canvas.getContext('2d');
  const blank = await canvas.convertToBlob();
  expect(await detector.previewInk({ ...page, imageBytes: new Uint8Array(await blank.arrayBuffer()) }, true)).toEqual([]);
  await expect(detector.previewInk({ ...page, imageBytes: new Uint8Array() }, false)).rejects.toThrow();
  await expect(detector.previewInk(page, false, AbortSignal.abort())).rejects.toThrow();
});

it.skipIf(!import.meta.env.VITE_INK_SAMPLES)('checks local sample region bounds sequentially', async () => {
  const files = import.meta.glob('../../sample_scans/*.{png,jpg}', { query: '?url', import: 'default' });
  expect(Object.keys(files).length).toBeGreaterThan(0);
  for (const [path, load] of Object.entries(files)) {
    const bytes = new Uint8Array(await (await fetch(String(await load()))).arrayBuffer());
    const bitmap = await createImageBitmap(new Blob([bytes]));
    const input = { width: bitmap.width, height: bitmap.height, imageBytes: bytes, enhanceMode: 'original' as const };
    bitmap.close();
    const processor = new HomographyProcessor();
    const quad = path.endsWith('.jpg') && await processor.detectPageBoundary(bytes);
    const corrected = quad ? await processor.warpAndNormalize(bytes, quad, { enhanceMode: 'original' }) : input;
    const regions = await detector.previewInk(corrected, false);
    const members = regions.flatMap(r => r.members);
    expect(new Set(members).size).toBe(members.length);
    expect(members.length).toBeLessThanOrEqual(100);
    for (const r of regions) {
      expect(r.x >= 0 && r.y >= 0 && r.x + r.width <= corrected.width && r.y + r.height <= corrected.height).toBe(true);
    }
    if (path.endsWith('/20261216_142651.jpg')) {
      expect(quad).toBeTruthy();
      // Corrected notebook: diagonal and base share a group, separate from the heading.
      expect(regions.some(r => r.kind === 'drawing' && r.members.length > 1 &&
        r.x <= 435 && r.x + r.width >= 635 && r.y >= 60 && r.y <= 105 &&
        r.y + r.height >= 270 && r.y + r.height < 335)).toBe(true);
      // Notebook regression: faint paragraph ink near the lower-left sketch keeps
      // its own labels instead of joining the sketch's drawing envelope.
      const paragraph = { x: 145, y: 813, width: 83, height: 69 };
      expect(regions.filter(r => r.kind === 'drawing').some(r => r.x <= paragraph.x &&
        r.x + r.width >= paragraph.x + paragraph.width && r.y <= paragraph.y &&
        r.y + r.height >= paragraph.y + paragraph.height)).toBe(false);
      // Notebook regression: the two middle sketches keep separate envelopes and
      // the caption line under the left sketch is not covered by either.
      const caption = { x: 331, y: 682, width: 69, height: 21 };
      expect(regions.filter(r => r.kind === 'drawing').some(r => r.x <= caption.x &&
        r.x + r.width >= caption.x + caption.width && r.y <= caption.y &&
        r.y + r.height >= caption.y + caption.height)).toBe(false);
      expect(regions.some(r => r.kind === 'drawing' && r.x >= 440 && r.x + r.width <= 684 &&
        r.y >= 495 && r.y + r.height <= 750)).toBe(true);
      // Accepted 2026-12-20: the squiggle above the square's top edge stays a
      // separate writing label although its box crosses the envelope edge.
      const squiggle = { x: 552, y: 76, width: 103, height: 62 };
      expect(regions.filter(r => r.kind === 'drawing').some(r => r.x <= squiggle.x &&
        r.x + r.width >= squiggle.x + squiggle.width && r.y <= squiggle.y &&
        r.y + r.height >= squiggle.y + squiggle.height)).toBe(false);
      expect(regions.some(r => r.kind === 'writing' && Math.abs(r.x - squiggle.x) <= 6 &&
        Math.abs(r.y - squiggle.y) <= 6)).toBe(true);
    }
    console.log(path, Boolean(quad), corrected.width, corrected.height, regions.length,
      path.endsWith('.jpg') ? JSON.stringify(regions.filter(r => r.y < 350).map(r => [r.kind[0], r.x, r.y, r.width, r.height])) : '');
  }
}, 30000);
