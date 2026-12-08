import { isTauri } from '@tauri-apps/api/core';
import { basename } from '@tauri-apps/api/path';
import { open } from '@tauri-apps/plugin-dialog';
import { readFile } from '@tauri-apps/plugin-fs';

export function nativeFilePicker(): (() => AsyncIterable<File>) | undefined {
  return isTauri() ? pickFiles : undefined;
}

async function* pickFiles(): AsyncIterable<File> {
  const paths = await open({
    multiple: true,
    filters: [{ name: 'Scans and photos', extensions: ['jpg', 'jpeg', 'png', 'webp', 'pdf'] }],
  });
  for (const path of paths ?? []) {
    const fileName = await basename(path);
    const bytes = await readFile(path);
    yield new File([Uint8Array.from(bytes)], fileName);
  }
}
