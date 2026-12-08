import MarkdownIt from 'markdown-it';
import { drawingName } from './drawingPaths';

interface RenderOptions {
  readonly drawingUrls: ReadonlyMap<string, string>;
  readonly preview: boolean;
}

const markdown = new MarkdownIt({ html: false });
const autoDirectionTags = new Set(['p', 'li', 'blockquote', 'table', 'th', 'td', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6']);
markdown.core.ruler.push('auto_direction', (state) => {
  for (const token of state.tokens) {
    if (token.nesting === 1 && autoDirectionTags.has(token.tag)) token.attrSet('dir', 'auto');
  }
});

const image = markdown.renderer.rules.image!;
markdown.renderer.rules.image = (tokens, index, options, env, self) => {
  const token = tokens[index]!;
  const name = drawingName(String(token.attrGet('src') ?? ''));
  const render = env?.machberet as RenderOptions | undefined;
  const url = name ? render?.drawingUrls.get(name) : undefined;
  if (!url) return markdown.utils.escapeHtml(self.renderInlineAsText(token.children ?? [], options, env));
  token.attrSet('src', url);
  return image(tokens, index, options, env, self);
};

markdown.renderer.rules.link_open = (tokens, index, options, env, self) => {
  const token = tokens[index]!;
  const render = env?.machberet as RenderOptions | undefined;
  if (render?.preview) token.attrs = token.attrs?.filter(([name]) => name !== 'href') ?? null;
  return self.renderToken(tokens, index, options);
};

export function renderBilingualMarkdown(text: string, drawingUrls: ReadonlyMap<string, string>, preview = true): string {
  return markdown.render(text, { machberet: { drawingUrls, preview } satisfies RenderOptions });
}

export function escapeHtml(text: string): string {
  return markdown.utils.escapeHtml(text);
}
