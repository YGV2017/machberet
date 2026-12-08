import MarkdownIt from 'markdown-it';
import { expect, it } from 'vitest';
import { buildTranscriptionPrompt } from '../../src/adapters/vision/PromptBuilder';
import { resolveDrawingMarkers } from '../../src/adapters/vision/markdownMarkerResolver';

it('renders the drawing links from a bilingual spread in the model’s reading order', () => {
  const drawingRefs = ['DRAWING_1', 'DRAWING_2'];
  const prompt = buildTranscriptionPrompt({ isTwoPageSpread: true, spreadDirection: 'rtl_spread', drawingRefs });
  expect(prompt.user).toContain('right page first');
  expect(prompt.user).toContain('[[DRAWING_2]]');

  const transcription = '# הערות מחברת\n\nDiagram on the right\n\n[[DRAWING_2]]\n\n- Caching בעברית\n- [[DRAWING_1]]';
  const assets = new Map([
    ['DRAWING_1', { assetFileName: 'notes (left)-drawing-1.png' }],
    ['DRAWING_2', { assetFileName: 'notes-right-drawing-2.png' }],
  ]);
  const { resolvedMarkdown, warnings } = resolveDrawingMarkers(transcription, assets);
  const html = new MarkdownIt().render(resolvedMarkdown);
  const doc = new DOMParser().parseFromString(html, 'text/html');
  expect(doc.querySelector('h1')?.textContent).toBe('הערות מחברת');
  expect(doc.querySelector('li')?.textContent).toBe('Caching בעברית');
  expect([...doc.querySelectorAll('img')].map((img) => [img.alt, img.getAttribute('src')])).toEqual([
    ['Drawing 2', 'assets/notes-right-drawing-2.png'],
    ['Drawing 1', 'assets/notes%20%28left%29-drawing-1.png'],
  ]);
  expect(warnings).toEqual([]);
});
