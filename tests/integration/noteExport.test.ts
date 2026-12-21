import { mkdir, mkdtemp, readFile, rmdir, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { encode } from 'fast-png';
import { expect, it, vi } from 'vitest';
import { renderBilingualMarkdown } from '../../src/adapters/export/bilingualMarkdown';
import { HtmlExporter } from '../../src/adapters/export/HtmlExporter';
import { ObsidianExporter } from '../../src/adapters/export/ObsidianExporter';
import type { ExportWriter } from '../../src/core/export/ExportWriter';
import { noteSlug } from '../../src/core/export/noteSlug';
import type { ReviewDocument } from '../../src/core/types';

const png = encode({ width: 1, height: 1, data: Uint8Array.of(17, 30, 231, 255) });
const slug = 'מחברת';
const name = `${slug}-drawing-1.png`;
const link = `![Drawing 1](assets/${encodeURIComponent(name)})`;
const note: ReviewDocument = {
  slug, title: '<Notebook & מחברת>',
  markdown: `# רק עברית\n\nOnly English\n\nהרעיון של Caching במערכת\n\n- רשימה\n\n> quote\n\n| Item |\n| --- |\n| נתון |\n\n${link}\n\n![Second](assets/${slug}-drawing-2.png)\n\n![External image](https://example.test/no.png)\n\n\`frame: ${link}\`\n\n[click](https://example.test/link)\n\n<script>alert(1)</script>`,
  assets: [name, `${slug}-drawing-2.png`].map((assetFileName, index) => ({ boxId: `box-${index}`, assetFileName, pngBytes: png, width: 1, height: 1 })),
  sourcePageIds: ['page'],
};

it('writes portable Obsidian files and embeds both PNGs in a single offline HTML document', async () => {
  const parent = await mkdtemp(join(tmpdir(), 'machberet-note-'));
  const written: string[] = [];
  const directories = new Set<string>();
  const write: ExportWriter = async ({ bundleName, files }) => {
    const directory = join(parent, bundleName);
    for (const { relativePath, bytes } of files) {
      const path = join(directory, relativePath);
      const folder = dirname(path);
      await mkdir(folder, { recursive: true });
      directories.add(directory);
      directories.add(folder);
      await writeFile(path, bytes);
      written.push(path);
    }
    return { directory, files: files.map(({ relativePath }) => relativePath) };
  };
  try {
    const obsidian = new ObsidianExporter(write);
    const result = await obsidian.export(note);
    expect(result?.obsidianFiles).toEqual([`${slug}.md`, `assets/${name}`, `assets/${slug}-drawing-2.png`]);
    expect(await readFile(join(parent, slug, `${slug}.md`), 'utf8')).toBe(note.markdown);
    expect(Uint8Array.from(await readFile(join(parent, slug, 'assets', name)))).toEqual(png);
    await obsidian.export(note, { linkStyle: 'obsidian_wikilink' });
    const wiki = await readFile(join(parent, slug, `${slug}.md`), 'utf8');
    expect(wiki).toContain(`![[${name}]]`);
    expect(wiki).toContain(`\`frame: ${link}\``);
    expect(wiki).toContain('![External image](https://example.test/no.png)');
    const htmlExport = await new HtmlExporter(write).export(note);
    const html = await readFile(join(htmlExport!.targetDir, htmlExport!.htmlFile!), 'utf8');
    const parsed = new DOMParser().parseFromString(html, 'text/html');
    expect(parsed.title).toBe(note.title);
    expect(parsed.querySelector('html')?.hasAttribute('dir')).toBe(false);
    expect(parsed.querySelector('h1')?.getAttribute('dir')).toBe('rtl');
    expect(parsed.querySelector('li')?.getAttribute('dir')).toBe('rtl');
    expect(parsed.querySelector('td')?.getAttribute('dir')).toBe('rtl');
    expect(parsed.querySelector('table')?.getAttribute('dir')).toBe('auto');
    const paragraphDirections = [...parsed.querySelectorAll('p')].map((p) => p.getAttribute('dir'));
    expect(paragraphDirections).toContain('ltr');
    expect(paragraphDirections).toContain('auto');
    expect(paragraphDirections).not.toContain('rtl');
    expect(parsed.querySelector('td')?.textContent).toBe('נתון');
    expect(parsed.querySelectorAll('img')).toHaveLength(2);
    for (const img of parsed.querySelectorAll('img')) {
      expect(img.getAttribute('src')).toBe(`data:image/png;base64,${Buffer.from(png).toString('base64')}`);
    }
    expect(parsed.querySelector('script')).toBeNull();
    expect(parsed.querySelector('a')?.getAttribute('href')).toBe('https://example.test/link');
  } finally {
    for (const file of new Set(written)) await unlink(file);
    for (const directory of Array.from(directories).sort((a, b) => b.length - a.length)) await rmdir(directory);
    await rmdir(parent);
  }
});

it('validates names before opening the writer and keeps preview links inert', async () => {
  expect(noteSlug(' ../../CON ')).toBe('note-con');
  expect(noteSlug('רעיונות – Test')).toBe('רעיונות-test');
  expect(noteSlug('😊')).toBe('machberet-note');
  const write = vi.fn<ExportWriter>().mockResolvedValue(null);
  const obsidian = new ObsidianExporter(write);
  await expect(obsidian.export({ ...note, slug: '..' })).rejects.toThrow('not valid');
  await expect(new HtmlExporter(write).export({ ...note, assets: [{ ...note.assets[0]!, assetFileName: '../bad.png' }] })).rejects.toThrow('drawing names');
  expect(write).not.toHaveBeenCalled();
  await expect(obsidian.export(note)).resolves.toBeNull();
  const preview = renderBilingualMarkdown(note.markdown, new Map([[name, 'blob:fixture']]));
  expect(preview).toContain('src="blob:fixture"');
  expect(preview).not.toContain('href=');
  expect(preview).not.toContain('<script>');
});
