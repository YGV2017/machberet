export function noteSlug(title: string): string {
  const cleaned = title.normalize('NFC').toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, '-').replace(/^-+|-+$/g, '');
  const slug = Array.from(cleaned).slice(0, 75).join('').replace(/-+$/, '') || 'machberet-note';
  return /^(?:con|prn|aux|nul|(?:com|lpt)[1-9¹²³])$/i.test(slug) ? `note-${slug}` : slug;
}
