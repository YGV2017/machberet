import { noteSlug } from '../../core/export/noteSlug';
import type { ReviewDocument } from '../../core/types';

export function drawingName(path: string): string | undefined {
  if (!path.startsWith('assets/')) return undefined;
  try {
    const name = decodeURIComponent(path.slice('assets/'.length));
    return /^[^/\\]+\.png$/i.test(name) ? name : undefined;
  } catch {
    return undefined;
  }
}

export function validateExportNames({ slug, assets }: ReviewDocument): void {
  if (slug !== noteSlug(slug)) throw new Error('The note name is not valid for export.');
  for (const [index, asset] of assets.entries()) {
    if (asset.assetFileName !== `${slug}-drawing-${index + 1}.png`) {
      throw new Error('The drawing names do not match this note.');
    }
  }
}
