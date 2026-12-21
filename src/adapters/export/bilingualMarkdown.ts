import MarkdownIt from 'markdown-it';
import { drawingName } from './drawingPaths';
import { detectBlockDirection } from '../../core/bidi/blockDirection';

interface RenderOptions {
  readonly drawingUrls: ReadonlyMap<string, string>;
  readonly preview: boolean;
}

const markdown = new MarkdownIt({ html: false });
const directionTags = new Set(['p', 'li', 'blockquote', 'table', 'th', 'td', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6']);

interface TokenInfo {
  readonly nesting: number;
  readonly tag: string;
  readonly type: string;
  readonly content: string;
}

// Block-open tokens carry no text; the wording sits in the inline tokens that
// follow until the matching close at the same nesting depth.
function blockText(tokens: readonly TokenInfo[], open: number): string {
  const parts: string[] = [];
  let depth = 0;
  for (let index = open + 1; index < tokens.length; index += 1) {
    const token = tokens[index]!;
    if (token.nesting === 1) depth += 1;
    else if (token.nesting === -1) {
      if (depth === 0) break;
      depth -= 1;
    }
    if (token.type === 'inline') parts.push(token.content);
  }
  return parts.join('');
}

markdown.core.ruler.push('block_direction', (state) => {
  const tokens = state.tokens;
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index]!;
    if (token.nesting !== 1 || !directionTags.has(token.tag)) continue;
    token.attrSet('dir', detectBlockDirection(blockText(tokens, index)));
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
