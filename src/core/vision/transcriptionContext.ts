const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

export function previousPageExcerpt(markdown: string): string {
  const text = markdown.trimEnd();
  const segments = segmenter.segment(text);
  let offset = text.length;
  for (let count = 0; count < 300 && offset > 0; count += 1) {
    offset = segments.containing(offset - 1)?.index ?? 0;
  }
  return text.slice(offset).trimStart();
}
