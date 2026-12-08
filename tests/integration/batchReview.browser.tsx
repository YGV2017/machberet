import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { page, userEvent } from 'vitest/browser';
import { expect, it, vi } from 'vitest';
import { App } from '../../src/App';
import { renderBilingualMarkdown } from '../../src/adapters/export/bilingualMarkdown';
import { HtmlExporter } from '../../src/adapters/export/HtmlExporter';
import { mountMarkdownEditor } from '../../src/adapters/export/mountMarkdownEditor';
import { ObsidianExporter } from '../../src/adapters/export/ObsidianExporter';
import { PdfAppendixExporter } from '../../src/adapters/export/PdfAppendixExporter';
import { HomographyProcessor } from '../../src/adapters/image/HomographyProcessor';
import { ImageLoader } from '../../src/adapters/ingest/ImageLoader';
import { PdfJsIngestor } from '../../src/adapters/ingest/PdfJsIngestor';
import { ManualBoxDetector } from '../../src/adapters/region/ManualBoxDetector';
import { resolveDrawingMarkers } from '../../src/adapters/vision/markdownMarkerResolver';
import type { ExportWriter } from '../../src/core/export/ExportWriter';
import type { IProviderRegistry, ProviderSelection } from '../../src/core/vision/IProviderRegistry';
import type { IVisionProvider } from '../../src/core/vision/IVisionProvider';
import '../../src/index.css';

async function scan(name: string, color: string) {
  const canvas = new OffscreenCanvas(640, 300);
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#fff';
  context.fillRect(0, 0, 640, 300);
  context.fillStyle = color;
  context.fillRect(200, 70, 120, 80);
  return new File([await canvas.convertToBlob({ type: 'image/png' })], name);
}

function workspace(transcribePage: IVisionProvider['transcribePage']) {
  const selection: ProviderSelection = {
    profile: { kind: 'local_ollama', baseUrl: 'http://localhost:11434' },
    config: { providerId: 'local_ollama', modelId: 'vision', spreadDirection: 'rtl_spread' },
  };
  const listModels: IVisionProvider['listModels'] = async () => [];
  const registry: IProviderRegistry = {
    getProfile: () => selection.profile, getSelection: () => selection,
    select: vi.fn(), hasKey: async () => false, saveKey: vi.fn(), removeKey: vi.fn(),
    listModels: async () => [], connect: async () => ({ id: 'local_ollama', kind: 'local_ollama', listModels, transcribePage }),
  };
  const write = vi.fn<ExportWriter>().mockImplementation(async ({ bundleName, files }) => ({
    directory: `test-output/${bundleName}`, files: files.map(({ relativePath }) => relativePath),
  }));
  const loadReviewServices = async () => ({
    mountEditor: mountMarkdownEditor, renderPreview: renderBilingualMarkdown,
    obsidian: new ObsidianExporter(write), html: new HtmlExporter(write),
    pdf: new PdfAppendixExporter(write, { async render() { throw new Error('PDF is exercised in the PDF browser suite.'); } }),
  });
  const result = render(<App services={{ imageLoader: new ImageLoader(), pdfIngestor: new PdfJsIngestor() }}
    pageProcessor={new HomographyProcessor()} regionDetector={new ManualBoxDetector()} providerRegistry={registry}
    resolveMarkers={resolveDrawingMarkers} loadReviewServices={loadReviewServices} />);
  return { ...result, write };
}

async function importAndCrop(files: readonly File[]) {
  fireEvent.change(screen.getByLabelText('Select files'), { target: { files } });
  for (let index = 0; index < files.length; index += 1) {
    const crop = await screen.findByRole('button', { name: `Crop page ${index + 1}` });
    await waitFor(() => expect(crop).toBeEnabled());
    await userEvent.click(crop);
    if (index === 1) await userEvent.click(screen.getByLabelText('Two-page spread'));
    await userEvent.click(screen.getByRole('button', { name: 'Apply crop' }));
    await screen.findByRole('button', { name: `Mark drawings on page ${index + 1}` });
  }
}

it('reviews a real masked two-page batch, edits mixed-direction Markdown, and prepares both export formats', async () => {
  await page.viewport(1280, 900);
  const transcribe = vi.fn<IVisionProvider['transcribePage']>()
    .mockResolvedValueOnce({ markdown: 'עברית בלבד\n\nEnglish only\n\n[[DRAWING_1]]' })
    .mockResolvedValueOnce({ markdown: 'הרעיון של Caching במערכת' });
  const { unmount, write } = workspace(transcribe);
  try {
    await importAndCrop([await scan('Notebook a.png', '#111'), await scan('Notebook b.png', '#662211')]);
    await userEvent.click(screen.getByRole('button', { name: 'Mark drawings on page 1' }));
    const surface = screen.getByRole('img', { name: 'Corrected page for drawing boxes' });
    const { width, height } = surface.getBoundingClientRect();
    await userEvent.dragAndDrop(surface, surface, {
      sourcePosition: { x: width * 0.26, y: height * 0.2 }, targetPosition: { x: width * 0.55, y: height * 0.54 },
    });
    await userEvent.click(screen.getByRole('button', { name: 'Save drawing boxes' }));
    await screen.findByText('Mask prepared');
    await userEvent.click(screen.getByRole('button', { name: 'Transcribe batch' }));
    await screen.findByRole('heading', { name: 'Review note' });
    expect(transcribe.mock.calls[0]?.[1].drawingRefs).toEqual(['DRAWING_1']);
    expect(transcribe.mock.calls[1]?.[1]).toMatchObject({
      isTwoPageSpread: true, spreadDirection: 'rtl_spread', previousPageTailMarkdown: expect.stringContaining('English only'),
    });

    const edit = within(screen.getByRole('region', { name: 'Markdown' })).getByRole('textbox', { name: 'Markdown editor' });
    const preview = screen.getByRole('region', { name: 'Preview' });
    const hebrew = Array.from(edit.querySelectorAll('.cm-line')).find((line) => line.textContent === 'עברית בלבד');
    const english = Array.from(edit.querySelectorAll('.cm-line')).find((line) => line.textContent === 'English only');
    expect(getComputedStyle(hebrew!).direction).toBe('rtl');
    expect(getComputedStyle(english!).direction).toBe('ltr');
    const drawing = await within(preview).findByRole<HTMLImageElement>('img', { name: 'Drawing 1' });
    await drawing.decode();
    expect(drawing.naturalWidth).toBeGreaterThan(20);
    expect(within(preview).getByText('הרעיון של Caching במערכת')).toHaveAttribute('dir', 'auto');
    edit.focus();
    await userEvent.keyboard('{Control>}{End}{/Control}{Enter}{Enter}Edited in review');
    await within(preview).findByText('Edited in review');

    await page.viewport(390, 844);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(390);
    await userEvent.click(screen.getByRole('button', { name: /^Preview$/ }));
    expect(within(screen.getByRole('region', { name: 'Preview' })).getByText('Edited in review')).toBeVisible();
    await userEvent.click(screen.getByLabelText('Use Obsidian wikilinks for drawings'));
    await userEvent.click(screen.getByRole('button', { name: 'Export note' }));
    await screen.findByText('Saved in test-output/notebook-a');
    const markdown = write.mock.calls[0]?.[0];
    expect(markdown?.files.map(({ relativePath }) => relativePath)).toEqual(['notebook-a.md', 'assets/notebook-a-drawing-1.png']);
    expect(new TextDecoder().decode(markdown?.files[0]?.bytes)).toContain('![[notebook-a-drawing-1.png]]');
    fireEvent.change(screen.getByLabelText('Export format'), { target: { value: 'html' } });
    await userEvent.click(screen.getByRole('button', { name: 'Export note' }));
    await screen.findByText('Saved in test-output/notebook-a-html');
    const [html] = write.mock.calls[1]?.[0].files ?? [];
    expect(html?.relativePath).toBe('notebook-a.html');
    expect(new TextDecoder().decode(html?.bytes)).toContain('Edited in review');
    expect(new TextDecoder().decode(html?.bytes)).toContain('data:image/png;base64,');
  } finally {
    unmount();
  }
}, 16000);

it('goes straight to export and retains the note when the folder picker is cancelled', async () => {
  await page.viewport(768, 900);
  const { unmount, write } = workspace(async () => ({ markdown: 'שלום and English' }));
  write.mockResolvedValueOnce(null);
  try {
    await importAndCrop([await scan('Direct.png', '#120')]);
    await userEvent.click(screen.getByLabelText('Skip review and go to export'));
    await userEvent.click(screen.getByRole('button', { name: 'Transcribe batch' }));
    await screen.findByRole('heading', { name: 'Export note' });
    expect(screen.queryByRole('textbox', { name: 'Markdown editor' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Export note' }));
    await screen.findByText('Export cancelled.');
    await userEvent.click(screen.getByRole('button', { name: 'Review note' }));
    const edit = await screen.findByRole('textbox', { name: 'Markdown editor' });
    expect(edit).toHaveTextContent('שלום and English');
  } finally {
    unmount();
  }
}, 12000);

it('keeps separate edits for each page and exports both notes in one operation', async () => {
  await page.viewport(768, 900);
  const transcribe = vi.fn<IVisionProvider['transcribePage']>()
    .mockResolvedValueOnce({ markdown: 'הערה ראשונה' })
    .mockResolvedValueOnce({ markdown: 'Second page' });
  const { unmount, write } = workspace(transcribe);
  try {
    await importAndCrop([await scan('Separate 1.png', '#110'), await scan('Separate 2.png', '#662')]);
    await userEvent.click(screen.getByLabelText('Separate note per page'));
    await userEvent.click(screen.getByRole('button', { name: 'Transcribe batch' }));
    const picker = await screen.findByLabelText('Page to review');
    const editor = () => screen.getByRole('textbox', { name: 'Markdown editor' });
    expect(editor()).toHaveTextContent('הערה ראשונה');
    editor().focus();
    await userEvent.keyboard('{Control>}{End}{/Control}{Enter}{Enter}First edit');
    await waitFor(() => expect(editor().textContent).toContain('First edit'));
    fireEvent.change(picker, { target: { value: '1' } });
    expect(editor()).toHaveTextContent('Second page');
    expect(editor().textContent).not.toContain('First edit');
    fireEvent.change(picker, { target: { value: '0' } });
    expect(editor().textContent).toContain('First edit');
    await userEvent.click(screen.getByRole('button', { name: 'Export notes' }));
    await screen.findByText('Saved in test-output/separate-1-md-pages');
    expect(write).toHaveBeenCalledTimes(1);
    const [first, second] = write.mock.calls[0]?.[0].files ?? [];
    expect(first?.relativePath).toBe('page-1/separate-1-page-1.md');
    expect(new TextDecoder().decode(first?.bytes)).toContain('First edit');
    expect(second?.relativePath).toBe('page-2/separate-1-page-2.md');
    expect(new TextDecoder().decode(second?.bytes)).toBe('Second page');
  } finally {
    unmount();
  }
}, 16000);
