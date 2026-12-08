import { markdown } from '@codemirror/lang-markdown';
import { Decoration, EditorView } from '@codemirror/view';
import { basicSetup } from 'codemirror';

const autoDirectionLine = Decoration.line({ attributes: { dir: 'auto' } });

export function mountMarkdownEditor(host: HTMLElement, text: string, onChange: (text: string) => void) {
  const editor = new EditorView({
    parent: host,
    doc: text,
    extensions: [
      basicSetup,
      markdown({ completeHTMLTags: false, pasteURLAsLink: false }),
      EditorView.lineWrapping,
      EditorView.perLineTextDirection.of(true),
      EditorView.decorations.of(({ state, viewport }) => {
        const first = state.doc.lineAt(viewport.from).number;
        const last = state.doc.lineAt(viewport.to).number;
        return Decoration.set(Array.from({ length: last - first + 1 }, (_, index) =>
          autoDirectionLine.range(state.doc.line(first + index).from)));
      }),
      EditorView.contentAttributes.of({ 'aria-label': 'Markdown editor', spellcheck: 'false' }),
      EditorView.theme({
        '&': { minHeight: '18rem', maxHeight: '65vh' },
        '.cm-line': { unicodeBidi: 'plaintext' },
        '.cm-content': { fontFamily: 'system-ui, sans-serif' },
      }),
      EditorView.updateListener.of((update) => {
        if (update.docChanged) onChange(update.state.doc.toString());
      }),
    ],
  });
  return () => editor.destroy();
}
