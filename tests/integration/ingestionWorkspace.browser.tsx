import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { page, userEvent } from 'vitest/browser';
import { expect, it } from 'vitest';
import { App } from '../../src/App';
import { HomographyProcessor } from '../../src/adapters/image/HomographyProcessor';
import { ImageLoader } from '../../src/adapters/ingest/ImageLoader';
import { PdfJsIngestor } from '../../src/adapters/ingest/PdfJsIngestor';
import { ManualBoxDetector } from '../../src/adapters/region/ManualBoxDetector';
import fixtureUrl from '../fixtures/rotated-exif.jpg?url';
import '../../src/index.css';

it('renders an imported bilingual filename and reorder controls at desktop and narrow widths', async () => {
  const blob = await (await fetch(fixtureUrl)).blob();
  const files = [new File([blob], 'Notebook 1.jpg'), new File([blob, Uint8Array.of(0)], 'דף 2.jpg')];
  const { unmount } = render(<App services={{ imageLoader: new ImageLoader(), pdfIngestor: new PdfJsIngestor() }} />);
  try {
    fireEvent.change(screen.getByLabelText('Select files'), { target: { files } });
    await screen.findByText('דף 2.jpg');
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());

    const [first, second] = screen.getAllByRole('listitem');
    const drag = screen.getByRole('button', { name: 'Drag page 1 to reorder' });
    for (const [width, height] of [[390, 844], [768, 1024], [1280, 800]] as const) {
      await page.viewport(width, height);
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
      expect(drag.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
      if (width === 390) expect(second?.getBoundingClientRect().top).toBeGreaterThan(first!.getBoundingClientRect().top);
      if (width === 1280) expect(second?.getBoundingClientRect().top).toBe(first?.getBoundingClientRect().top);
    }
    await userEvent.dragAndDrop(drag, second!);
    expect(screen.getAllByRole('listitem')).toEqual([second, first]);
  } finally {
    unmount();
  }
});

it('creates, resizes, removes, saves and reopens drawing boxes on an imported page', async () => {
  await page.viewport(390, 844);
  const scan = new File([await (await fetch(fixtureUrl)).blob()], 'Drawing page.jpg');
  const { unmount } = render(<App services={{ imageLoader: new ImageLoader(), pdfIngestor: new PdfJsIngestor() }}
    pageProcessor={new HomographyProcessor()} regionDetector={new ManualBoxDetector()} />);
  const markButton = { name: 'Mark drawings on page 1' };
  try {
    fireEvent.change(screen.getByLabelText('Select files'), { target: { files: [scan] } });
    const crop = await screen.findByRole('button', { name: 'Crop page 1' });
    expect(screen.queryByRole('button', markButton)).toBeNull();
    await waitFor(() => expect(crop).toBeEnabled());
    await userEvent.click(crop);
    await userEvent.click(screen.getByRole('button', { name: 'Apply crop' }));
    await userEvent.click(await screen.findByRole('button', markButton));
    const surface = screen.getByRole('img', { name: 'Corrected page for drawing boxes' });
    const { width, height } = surface.getBoundingClientRect();
    const point = (x: number, y: number) => ({ x: Math.round(width * x), y: Math.round(height * y) });

    await userEvent.dragAndDrop(surface, surface, { sourcePosition: point(0.38, 0.35), targetPosition: point(0.10, 0.15) });
    const firstBox = screen.getByRole<HTMLButtonElement>('button', { name: 'Select Drawing 1 on page' });
    const originalWidth = Number.parseFloat(firstBox.style.width);
    const firstHandle = screen.getByRole('button', { name: 'Resize Drawing 1 from bottom right' });
    expect(firstHandle.getBoundingClientRect().width).toBeGreaterThanOrEqual(44);
    await userEvent.dragAndDrop(firstHandle, surface, { targetPosition: point(0.47, 0.39) });
    expect(Number.parseFloat(firstBox.style.width)).toBeGreaterThan(originalWidth);
    const resizedWidth = Number.parseFloat(firstBox.style.width);
    firstHandle.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(Number.parseFloat(firstBox.style.width)).toBeGreaterThan(resizedWidth);

    await userEvent.dragAndDrop(surface, surface, { sourcePosition: point(0.61, 0.14), targetPosition: point(0.86, 0.35) });
    const secondHandle = screen.getByRole('button', { name: 'Resize Drawing 2 from top left' });
    await userEvent.dragAndDrop(secondHandle, firstBox);
    expect(screen.getByRole('alert').textContent).toContain('must not overlap');

    for (const [viewportWidth, viewportHeight] of [[390, 844], [768, 1024], [1280, 800]] as const) {
      await page.viewport(viewportWidth, viewportHeight);
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(viewportWidth);
      expect(secondHandle.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    }

    await userEvent.click(screen.getByRole('button', { name: 'Preview mask' }));
    const image = await screen.findByRole<HTMLImageElement>('img', { name: 'Page with drawing placeholders' });
    await image.decode();
    expect(image.naturalHeight).toBe(512);
    const previewUrl = image.src;
    await userEvent.click(screen.getByRole('button', { name: 'Remove Drawing 1' }));
    expect(screen.queryByRole('button', { name: 'Remove Drawing 2' })).toBeNull();
    expect(Number.parseFloat(screen.getByRole<HTMLButtonElement>('button', { name: 'Select Drawing 1 on page' }).style.left)).toBeGreaterThan(60);
    await expect(fetch(previewUrl)).rejects.toThrow();

    await userEvent.click(screen.getByRole('button', { name: 'Save drawing boxes' }));
    expect(await screen.findByText('Mask prepared')).toBeVisible();
    await userEvent.click(screen.getByRole('button', markButton));
    expect(screen.getByRole('button', { name: /^Drawing 1$/ })).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Remove Drawing 1' }));
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await userEvent.click(screen.getByRole('button', markButton));
    expect(screen.getByRole('button', { name: /^Drawing 1$/ })).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    await userEvent.click(screen.getByRole('button', { name: 'Crop page 1' }));
    await userEvent.click(screen.getByRole('button', { name: 'Apply crop' }));
    await screen.findByText('Mask prepared');
    await userEvent.click(screen.getByRole('button', { name: 'Crop page 1' }));
    screen.getByRole('button', { name: 'Top left corner' }).focus();
    await userEvent.keyboard('{Shift>}{ArrowDown}{/Shift}');
    expect(screen.getByText('Applying this crop clears the saved drawing boxes.')).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Apply crop' }));
    await screen.findByText('Cropped', { exact: true });
    await userEvent.click(screen.getByRole('button', markButton));
    expect(screen.queryByRole('list', { name: 'Drawing boxes' })).toBeNull();
  } finally {
    unmount();
  }
});

it('previews, applies and reopens a crop without losing the original page', async () => {
  await page.viewport(390, 844);
  const scan = new File([await (await fetch(fixtureUrl)).blob()], 'דף.jpg');
  const { unmount } = render(<App
    services={{ imageLoader: new ImageLoader(), pdfIngestor: new PdfJsIngestor() }}
    pageProcessor={new HomographyProcessor()}
  />);
  try {
    fireEvent.change(screen.getByLabelText('Select files'), { target: { files: [scan] } });
    const openCrop = await screen.findByRole('button', { name: 'Crop page 1' });
    await waitFor(() => expect(openCrop).toBeEnabled());
    const originalUrl = screen.getByRole('listitem').querySelector('img')?.getAttribute('src');
    await userEvent.click(openCrop);
    const corner = screen.getByRole('button', { name: 'Top left corner' }) as HTMLButtonElement;
    expect(corner.getBoundingClientRect().width).toBeGreaterThanOrEqual(44);
    expect(corner.style.left).toBe('0%');
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(390);
    await userEvent.dragAndDrop(corner, screen.getByRole('img', { name: 'Original page' }), {
      targetPosition: { x: 26, y: 35 },
    });
    expect(Number.parseFloat(corner.style.left)).toBeGreaterThan(0);
    expect(Number.parseFloat(corner.style.top)).toBeGreaterThan(0);

    await userEvent.click(screen.getByRole('checkbox', { name: 'Two-page spread' }));
    await userEvent.selectOptions(screen.getByLabelText('Appearance'), 'clean_color');
    await userEvent.click(screen.getByRole('button', { name: 'Preview crop' }));
    const preview = await screen.findByRole('img', { name: 'Corrected page' }) as HTMLImageElement;
    await preview.decode();
    expect(preview.naturalHeight).toBe(512);
    const previewUrl = preview.src;

    await userEvent.click(screen.getByRole('button', { name: 'Apply crop' }));
    const reopen = await screen.findByRole('button', { name: 'Crop page 1' });
    expect(screen.getByText('Cropped')).toBeVisible();
    expect(screen.getByRole('listitem').querySelector('img')?.getAttribute('src')).not.toBe(originalUrl);
    await expect(fetch(previewUrl)).rejects.toThrow();

    await userEvent.click(reopen);
    const savedCorner = screen.getByRole('button', { name: 'Top left corner' }) as HTMLButtonElement;
    const savedLeft = savedCorner.style.left;
    expect(savedLeft).not.toBe('0%');
    expect((screen.getByRole('checkbox', { name: 'Two-page spread' }) as HTMLInputElement).checked).toBe(true);
    expect((screen.getByLabelText('Appearance') as HTMLSelectElement).value).toBe('clean_color');
    expect(screen.getByRole('img', { name: 'Original page' }).getAttribute('src')).toBe(originalUrl);
    savedCorner.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(Number.parseFloat(savedCorner.style.left)).toBeGreaterThan(Number.parseFloat(savedLeft));
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await userEvent.click(screen.getByRole('button', { name: 'Crop page 1' }));
    expect((screen.getByRole('button', { name: 'Top left corner' }) as HTMLButtonElement).style.left).toBe(savedLeft);
  } finally {
    unmount();
  }
});
