import { useEffect, useRef, useState } from 'react';
import type { ReviewServices } from '../../core/export/ReviewServices';
import type { ReviewDocument } from '../../core/types';
import { BilingualPreview } from './BilingualPreview';

interface Props {
  readonly document: ReviewDocument;
  readonly services: ReviewServices;
  readonly onChange: (text: string) => void;
}

export function MarkdownReviewPane({ document, services, onChange }: Props) {
  const [visible, setVisible] = useState<'markdown' | 'preview'>('markdown');
  const host = useRef<HTMLDivElement>(null);
  const initialText = useRef(document.markdown);
  const { mountEditor, renderPreview } = services;
  useEffect(() => {
    if (host.current) return mountEditor(host.current, initialText.current, onChange);
  }, [mountEditor, onChange]);
  return (
    <div className="space-y-2">
      <div role="group" aria-label="Review view" className="flex gap-2 lg:hidden">
        <button type="button" aria-pressed={visible === 'markdown'} onClick={() => setVisible('markdown')}
          className="min-h-11 rounded-lg border border-slate-300 px-3 aria-pressed:bg-teal-50">Markdown</button>
        <button type="button" aria-pressed={visible === 'preview'} onClick={() => setVisible('preview')}
          className="min-h-11 rounded-lg border border-slate-300 px-3 aria-pressed:bg-teal-50">Preview</button>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <section aria-label="Markdown" className={`${visible === 'markdown' ? '' : 'hidden'} min-w-0 overflow-hidden rounded-xl border border-slate-200 lg:block`}>
          <h3 className="border-b border-slate-200 bg-slate-50 px-4 py-2 text-sm font-semibold">Markdown</h3>
          <div ref={host} />
        </section>
        <section aria-label="Preview" className={`${visible === 'preview' ? '' : 'hidden'} max-h-[70vh] min-w-0 overflow-auto rounded-xl border border-slate-200 lg:block`}>
          <h3 className="border-b border-slate-200 bg-slate-50 px-4 py-2 text-sm font-semibold">Preview</h3>
          <BilingualPreview markdown={document.markdown} assets={document.assets} render={renderPreview} />
        </section>
      </div>
    </div>
  );
}
