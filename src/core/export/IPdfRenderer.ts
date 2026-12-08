import type { ReviewDocument } from '../types';

export interface IPdfRenderer {
  render(document: ReviewDocument, scanPageNumbers?: readonly number[]): Promise<Uint8Array>;
}
