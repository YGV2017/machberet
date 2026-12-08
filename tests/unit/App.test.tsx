import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { App } from '../../src/App';
import type { IImageLoader } from '../../src/core/ingest/IImageLoader';
import type { IngestionServices } from '../../src/core/ingest/ingestSource';

function createServices(release = vi.fn()): IngestionServices {
  const load: IImageLoader['load'] = async (id, file) => ({
    sourceInput: { id, fileName: file.name, mimeType: 'image/png' },
    width: 2,
    height: 2,
    preview: { url: 'blob:preview', width: 2, height: 2, release },
  });
  return { imageLoader: { load }, pdfIngestor: { ingest() { throw new Error('Unexpected PDF'); } } };
}

function photo(name: string, contents = name): File {
  return new File([contents], name);
}

describe('Machberet shell', () => {
  it('renders the application heading in the main landmark', () => {
    render(<App services={createServices()} />);

    expect(screen.getByRole('main')).toContainElement(
      screen.getByRole('heading', { level: 1, name: 'Machberet' }),
    );
  });

  it('imports dropped and selected files, sorts each import and keeps manual order', async () => {
    const release = vi.fn();
    const { unmount } = render(<App services={createServices(release)} />);
    fireEvent.drop(screen.getByRole('region', { name: 'Import pages' }), {
      dataTransfer: { items: [], files: [photo('scan 10.png'), photo('scan 2.png')] },
    });
    const strip = await screen.findByRole('list', { name: 'Pages in order' });
    const names = () => within(strip).getAllByRole('listitem').map((page) => page.querySelector('p')?.textContent);
    await waitFor(() => expect(names()).toEqual(['scan 2.png', 'scan 10.png']));

    fireEvent.click(screen.getByRole('button', { name: 'Move page 1 later' }));
    expect(names()).toEqual(['scan 10.png', 'scan 2.png']);
    fireEvent.change(screen.getByLabelText('Select folder'), {
      target: { files: [photo('ignore.txt'), photo('scan 1.png')] },
    });
    await waitFor(() => expect(names()).toEqual(['scan 10.png', 'scan 2.png', 'scan 1.png']));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Remove page 2' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Remove page 2' }));
    expect(names()).toEqual(['scan 10.png', 'scan 1.png']);
    expect(release).toHaveBeenCalledTimes(1);
    unmount();
    expect(release).toHaveBeenCalledTimes(3);
  });

  it('reports a failed file and continues the import', async () => {
    const services = createServices();
    const load = vi.spyOn(services.imageLoader, 'load').mockRejectedValueOnce(new Error('Cannot decode'));
    render(<App services={services} />);
    fireEvent.change(screen.getByLabelText('Select files'), {
      target: { files: [photo('broken.jpg'), photo('valid.png')] },
    });

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not import broken.jpg.');
    expect(await screen.findByText('valid.png')).toBeVisible();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('ignores repeated picker results while keeping distinct files with the same name', async () => {
    const release = vi.fn();
    const services = createServices(release);
    const load = vi.spyOn(services.imageLoader, 'load');
    const pickFiles = async function* () {
      yield photo('scan.png', 'scan A');
      yield photo('scan copy.png', 'scan A');
      yield photo('scan.png', 'scan B');
    };
    render(<App services={services} pickFiles={pickFiles} />);
    const choose = screen.getByRole('button', { name: 'Choose files' });
    fireEvent.click(choose);
    await waitFor(() => expect(choose).toBeEnabled());
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(load).toHaveBeenCalledTimes(2);

    fireEvent.click(choose);
    await waitFor(() => expect(choose).toBeEnabled());
    expect(load).toHaveBeenCalledTimes(2);

    fireEvent.click(screen.getByRole('button', { name: 'Remove page 1' }));
    expect(release).toHaveBeenCalledTimes(1);
    fireEvent.click(choose);
    await waitFor(() => expect(choose).toBeEnabled());
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(load).toHaveBeenCalledTimes(3);
  });
});
