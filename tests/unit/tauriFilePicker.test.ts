import { afterEach, describe, expect, it, vi } from 'vitest';
import { isTauri } from '@tauri-apps/api/core';
import { basename } from '@tauri-apps/api/path';
import { open } from '@tauri-apps/plugin-dialog';
import { readFile } from '@tauri-apps/plugin-fs';
import { nativeFilePicker } from '../../src/adapters/ingest/TauriFilePicker';

vi.mock('@tauri-apps/api/core', () => ({ isTauri: vi.fn() }));
vi.mock('@tauri-apps/api/path', () => ({ basename: vi.fn() }));
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }));
vi.mock('@tauri-apps/plugin-fs', () => ({ readFile: vi.fn() }));

afterEach(() => vi.resetAllMocks());

describe('nativeFilePicker', () => {
  it('uses the browser picker path outside Tauri', () => {
    vi.mocked(isTauri).mockReturnValue(false);
    expect(nativeFilePicker()).toBeUndefined();
  });

  it('loads selected files one at a time and keeps their display names', async () => {
    vi.mocked(isTauri).mockReturnValue(true);
    vi.mocked(open).mockResolvedValue(['one-path', 'two-path']);
    vi.mocked(basename).mockResolvedValueOnce('דף.jpg').mockResolvedValueOnce('scan.pdf');
    vi.mocked(readFile).mockResolvedValue(new Uint8Array([1, 2]));
    const picker = nativeFilePicker()!;
    const files = picker()[Symbol.asyncIterator]();

    expect((await files.next()).value).toMatchObject({ name: 'דף.jpg', size: 2 });
    expect(readFile).toHaveBeenCalledTimes(1);
    expect((await files.next()).value).toMatchObject({ name: 'scan.pdf', size: 2 });
    expect((await files.next()).done).toBe(true);
  });

  it('yields no files if the picker is cancelled', async () => {
    vi.mocked(isTauri).mockReturnValue(true);
    vi.mocked(open).mockResolvedValue(null);
    const picker = nativeFilePicker()!;
    expect((await picker()[Symbol.asyncIterator]().next()).done).toBe(true);
    expect(readFile).not.toHaveBeenCalled();
  });
});
