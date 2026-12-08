import { invoke } from '@tauri-apps/api/core';
import type { ExportReceipt, ExportWriteRequest } from '../../core/export/ExportWriter';

export function writeExportBundle(request: ExportWriteRequest): Promise<ExportReceipt | null> {
  return invoke<ExportReceipt | null>('write_export_bundle', {
    request: {
      bundleName: request.bundleName,
      files: request.files.map(({ relativePath, bytes }) => ({ relativePath, bytes: Array.from(bytes) })),
    },
  });
}
