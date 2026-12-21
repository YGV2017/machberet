import { afterEach, expect, it, vi } from 'vitest';
import { detectDocument, type Quad } from '@quannqit/doc-scanner';
import { detectPageBoundary } from '../../src/adapters/image/detectPageBoundary';
import { HomographyProcessor } from '../../src/adapters/image/HomographyProcessor';

vi.mock('@quannqit/doc-scanner', { spy: true });

const corners: Quad = [{ x: 50, y: 20 }, { x: 945, y: 50 }, { x: 950, y: 480 }, { x: 25, y: 470 }];

function source() {
  const bitmap = { width: 4000, height: 2000, close: vi.fn() };
  const read = vi.fn(() => ({ width: 1000, height: 500 }));
  const canvas = {
    width: 1000, height: 500,
    getContext: () => ({ fillRect: vi.fn(), drawImage: vi.fn(), getImageData: read }),
  };
  vi.stubGlobal('OffscreenCanvas', vi.fn(function () { return canvas; }));
  vi.stubGlobal('createImageBitmap', vi.fn(async () => bitmap));
  const detect = () => detectPageBoundary({ kind: 'detect', bytes: Uint8Array.of(1), spreadHint: true });
  return { bitmap, canvas, read, detect };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it('bounds readback, releases the decoded page and restores original spread coordinates', async () => {
  const { bitmap, canvas, read, detect } = source();
  vi.mocked(detectDocument).mockReturnValueOnce({ corners, confidence: 0.98 });
  expect(await detect()).toEqual({
    topLeft: { x: 200, y: 80 }, topRight: { x: 3780, y: 200 },
    bottomRight: { x: 3800, y: 1920 }, bottomLeft: { x: 100, y: 1880 },
    isTwoPageSpread: true,
  });
  expect(read).toHaveBeenCalledWith(0, 0, 1000, 500);
  expect(bitmap.close).toHaveBeenCalledOnce();
  expect([canvas.width, canvas.height]).toEqual([0, 0]);
});

it('declines weak edges, off-page points and crossed corners', async () => {
  const { detect } = source();
  vi.mocked(detectDocument)
    .mockReturnValueOnce({ corners, confidence: 0.47 })
    .mockReturnValueOnce({ corners: [{ x: -1, y: 20 }, corners[1], corners[2], corners[3]], confidence: 1 })
    .mockReturnValueOnce({ corners: [corners[1], corners[0], corners[2], corners[3]], confidence: 1 });
  expect(await detect()).toBeNull();
  expect(await detect()).toBeNull();
  expect(await detect()).toBeNull();
});

it('releases buffers even when canvas readback fails', async () => {
  const { bitmap, canvas, read, detect } = source();
  read.mockImplementationOnce(() => { throw new Error('readback failed'); });
  await expect(detect()).rejects.toThrow('readback failed');
  expect(bitmap.close).toHaveBeenCalledOnce();
  expect([canvas.width, canvas.height]).toEqual([0, 0]);
});

it('rejects empty and already cancelled inputs before starting a worker', async () => {
  const processor = new HomographyProcessor();
  await expect(processor.detectPageBoundary(new Uint8Array())).rejects.toThrow('empty');
  await expect(processor.detectPageBoundary(Uint8Array.of(1), false, AbortSignal.abort()))
    .rejects.toHaveProperty('name', 'AbortError');
});
