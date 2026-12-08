import { useEffect, useState } from 'react';
import type { ReviewServices } from '../../core/export/ReviewServices';
import type { DrawingAsset } from '../../core/types';

interface Props {
  readonly markdown: string;
  readonly assets: readonly DrawingAsset[];
  readonly render: ReviewServices['renderPreview'];
}

export function BilingualPreview({ markdown, assets, render }: Props) {
  const [urls, setUrls] = useState<ReadonlyMap<string, string>>(() => new Map());
  useEffect(() => {
    const next = new Map<string, string>();
    for (const { assetFileName, pngBytes } of assets) {
      next.set(assetFileName, URL.createObjectURL(new Blob([Uint8Array.from(pngBytes)], { type: 'image/png' })));
    }
    setUrls(next);
    return () => {
      for (const url of next.values()) URL.revokeObjectURL(url);
    };
  }, [assets]);

  return <div className="bilingual-preview p-4" dangerouslySetInnerHTML={{ __html: render(markdown, urls) }} />;
}
