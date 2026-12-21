import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { App } from '../../src/App';
import { HomographyProcessor } from '../../src/adapters/image/HomographyProcessor';
import { ImageLoader } from '../../src/adapters/ingest/ImageLoader';
import { PdfJsIngestor } from '../../src/adapters/ingest/PdfJsIngestor';
import '../../src/index.css';

async function makeNotebookBatch() {
  const canvas = new OffscreenCanvas(800, 500);
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#444';
  context.fillRect(0, 0, 800, 500);
  const blank = await canvas.convertToBlob();
  context.fillStyle = '#fffbe8';
  context.fill(new Path2D('M80 40 L740 70 L720 470 L60 440 Z'));
  context.strokeStyle = '#777';
  context.lineWidth = 5;
  context.stroke(new Path2D('M410 55 L390 455'));
  context.fillStyle = 'black';
  context.font = '24px sans-serif';
  context.fillText('Notes', 135, 120);
  context.fillText('מחברת', 580, 140);
  const files = [new File([await canvas.convertToBlob()], '1.png'), new File([blank], '2.png')];
  for (let n = 3; n <= 11; n++) {
    context.fillText(String(n), 170, 35 + n * 30);
    files.push(new File([await canvas.convertToBlob()], n + '.png'));
  }
  return files;
}

it('edits suggestions, keeps both leaves, preserves the draft on a miss and releases the batch', async () => {
  const files = await makeNotebookBatch();
  const create = vi.spyOn(URL, 'createObjectURL');
  const revoke = vi.spyOn(URL, 'revokeObjectURL');
  const terminate = vi.spyOn(Worker.prototype, 'terminate');
  const { unmount } = render(<App services={{ imageLoader: new ImageLoader(), pdfIngestor: new PdfJsIngestor() }}
    pageProcessor={new HomographyProcessor()} />);
  const button = (name: string) => screen.getByRole('button', { name });
  const click = (name: string) => userEvent.click(button(name));
  const left = () => button('Top left corner').style.left;
  try {
    fireEvent.change(screen.getByLabelText('Select files'), { target: { files } });
    await waitFor(() => expect(button('Crop page 11')).toBeEnabled(), { timeout: 15000 });
    expect(screen.getAllByText('Auto-cropped').length).toBeGreaterThanOrEqual(10);
    expect(screen.getByText('Full page (no border found)')).toBeVisible();
    await click('Crop page 1');
    for (const [width, height] of [[1280, 800], [768, 1024], [390, 844]] as const) {
      await page.viewport(width, height);
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
      expect(button('Auto-detect corners').getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    }
    await userEvent.click(screen.getByLabelText('Two-page spread'));
    await click('Preview crop');
    const preview = await screen.findByRole('img', { name: 'Corrected page' });
    await click('Auto-detect corners');
    await screen.findByText(/Corners suggested/);
    expect(terminate).toHaveBeenCalled();
    expect(preview).not.toBeInTheDocument();
    expect(parseFloat(left())).toBeCloseTo(10, 0);
    expect(parseFloat(button('Top right corner').style.left)).toBeCloseTo(92.5, 0);
    button('Top left corner').focus();
    await userEvent.keyboard('{Shift>}{ArrowRight}{/Shift}');
    const edited = left();
    expect(parseFloat(edited)).toBeGreaterThan(11);
    await click('Apply crop');
    await userEvent.click(await screen.findByRole('button', { name: 'Crop page 1' }));
    expect(left()).toBe(edited);
    expect(screen.getByLabelText('Two-page spread')).toBeChecked();
    await click('Auto-detect corners');
    await screen.findByText(/Corners suggested/);
    await click('Cancel');
    await click('Crop page 1');
    expect(left()).toBe(edited);
    await click('Cancel');

    await click('Crop page 2');
    button('Top left corner').focus();
    await userEvent.keyboard('{ArrowRight}');
    const draft = left();
    await click('Auto-detect corners');
    expect((await screen.findByRole('alert')).textContent).toContain('Could not find a clear boundary');
    expect(left()).toBe(draft);
    await click('Reset corners');
    expect(left()).toBe('0%');
  } finally {
    unmount();
    const created = create.mock.results.map(({ value }) => value);
    const released = revoke.mock.calls.map(([url]) => url);
    create.mockRestore();
    revoke.mockRestore();
    terminate.mockRestore();
    expect(created.length).toBeGreaterThanOrEqual(11);
    expect(released.sort()).toEqual(created.sort());
  }
}, 15000);
