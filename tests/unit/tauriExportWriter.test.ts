import { invoke } from '@tauri-apps/api/core';
import { expect, it, vi } from 'vitest';
import { writeExportBundle } from '../../src/adapters/export/TauriExportWriter';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));

it('passes prepared bytes to the native writer and preserves its receipt or cancellation', async () => {
  const request = { bundleName: 'מחברת', files: [{ relativePath: 'מחברת.md', bytes: Uint8Array.of(0, 255) }] };
  const receipt = { directory: '/exports/מחברת', files: ['מחברת.md'] };
  vi.mocked(invoke).mockResolvedValueOnce(receipt).mockResolvedValueOnce(null);

  await expect(writeExportBundle(request)).resolves.toEqual(receipt);
  expect(invoke).toHaveBeenCalledWith('write_export_bundle', {
    request: { bundleName: 'מחברת', files: [{ relativePath: 'מחברת.md', bytes: [0, 255] }] },
  });
  await expect(writeExportBundle(request)).resolves.toBeNull();
});
