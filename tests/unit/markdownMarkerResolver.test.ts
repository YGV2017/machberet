import { describe, expect, it } from 'vitest';
import { resolveDrawingMarkers } from '../../src/adapters/vision/markdownMarkerResolver';

const assets = new Map([
  ['DRAWING_1', { assetFileName: 'drawing_1.png' }],
  ['DRAWING_2', { assetFileName: 'drawing_2.png' }],
]);

describe('resolveDrawingMarkers', () => {
  it('keeps the order of the transcript and matches out-of-order markers by reference', () => {
    const raw = '# הערות\r\n\r\n- [[DRAWING_2]]\r\n- Caching בעברית [[DRAWING_1]]\r\n';
    expect(resolveDrawingMarkers(raw, assets)).toEqual({
      resolvedMarkdown: '# הערות\r\n\r\n- ![Drawing 2](assets/drawing_2.png)\r\n- Caching בעברית ![Drawing 1](assets/drawing_1.png)\r\n',
      warnings: [],
    });
  });

  it('recovers missing and repeated markers while retaining unknown labels as literal text', () => {
    const raw = 'Start [[DRAWING_1]]\n\n[[DRAWING_9]]\n\n[[DRAWING_1]]';
    const { resolvedMarkdown, warnings } = resolveDrawingMarkers(raw, assets);
    expect(resolvedMarkdown).toBe('Start ![Drawing 1](assets/drawing_1.png)\n\n\\[\\[DRAWING_9]]\n\n![Drawing 2](assets/drawing_2.png)');
    expect(warnings).toEqual([
      'DRAWING_9 has no drawing asset.',
      'Removed a repeated DRAWING_1 marker.',
      'DRAWING_2 was missing from the transcription. Its image was added separately.',
    ]);
  });

  it('preserves Markdown code, escapes, comments, and link destinations', () => {
    const protectedMarkdown = [
      '`[[DRAWING_1]]` and \\[[DRAWING_1]]',
      '',
      '<!-- [[DRAWING_1]] -->',
      '',
      '[See example](https://example.test/[[DRAWING_1]])',
      '',
      '```txt',
      '[[DRAWING_2]]',
      '```',
    ].join('\n');
    const result = resolveDrawingMarkers(`${protectedMarkdown}\n\n[[DRAWING_1]]\n\n[[DRAWING_2]]`, assets);
    expect(result.resolvedMarkdown).toBe(`${protectedMarkdown}\n\n![Drawing 1](assets/drawing_1.png)\n\n![Drawing 2](assets/drawing_2.png)`);
    expect(result.warnings).toEqual([]);
  });

  it('places missing figures outside an unclosed code fence', () => {
    const raw = '```md\nIgnore [[DRAWING_1]] as code';
    expect(resolveDrawingMarkers(raw, assets).resolvedMarkdown).toBe(
      `![Drawing 1](assets/drawing_1.png)\n\n![Drawing 2](assets/drawing_2.png)\n\n${raw}`,
    );
  });

  it('supports Obsidian wikilinks and encodes portable destinations', () => {
    const files = new Map([['DRAWING_1', { assetFileName: 'מחברת (1).png' }]]);
    expect(resolveDrawingMarkers('[[DRAWING_1]]', files, 'obsidian_wikilink').resolvedMarkdown).toBe('![[מחברת (1).png]]');
    expect(resolveDrawingMarkers('[[DRAWING_1]]', files).resolvedMarkdown).toBe(
      '![Drawing 1](assets/%D7%9E%D7%97%D7%91%D7%A8%D7%AA%20%281%29.png)',
    );
    const withPunctuation = new Map([['DRAWING_1', { assetFileName: 'notes#drawing.png' }]]);
    expect(resolveDrawingMarkers('[[DRAWING_1]]', withPunctuation, 'obsidian_wikilink').resolvedMarkdown).toBe(
      '![Drawing 1](assets/notes%23drawing.png)',
    );
    expect(() => resolveDrawingMarkers('[[DRAWING_1]]', new Map([['DRAWING_1', { assetFileName: '../drawing.png' }]]))).toThrow('PNG filename');
  });
});
