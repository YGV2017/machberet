import { Document, Font, Image, Link, Page, StyleSheet, Text, View, pdf } from '@react-pdf/renderer';
import MarkdownIt from 'markdown-it';
import type { ReactNode } from 'react';
import regular from '../../assets/fonts/NotoSansHebrew-Regular.ttf?url';
import bold from '../../assets/fonts/NotoSansHebrew-Bold.ttf?url';
import type { ReviewDocument } from '../../core/types';
import { drawingName, validateExportNames } from './drawingPaths';
import { pngDataUrl } from './imageDataUrl';
import { scanDestination } from './scanPageLayout';

const family = 'Noto Sans Hebrew';
Font.register({ family, fonts: [{ src: regular, fontWeight: 400 }, { src: bold, fontWeight: 700 }] });

const styles = StyleSheet.create({
  page: { paddingTop: 47, paddingHorizontal: 47, paddingBottom: 53, fontFamily: family, fontSize: 11, color: '#172832' },
  title: { fontSize: 24, fontWeight: 700, marginBottom: 19, lineHeight: 1.25 },
  paragraph: { marginBottom: 8, lineHeight: 1.45 },
  image: { width: '100%', height: '100%', objectFit: 'contain' },
  caption: { fontSize: 8.5, color: '#445d69', marginTop: 4 },
  quote: { borderLeftWidth: 1, borderLeftColor: '#9bb1bb', paddingHorizontal: 10, marginBottom: 5 },
  listItem: { alignItems: 'flex-start', gap: 7 },
  listLabel: { width: 25, lineHeight: 1.45 },
  listBody: { flex: 1 },
  table: { marginBottom: 10, borderTopWidth: 0.5, borderLeftWidth: 0.5, borderColor: '#aac1c8' },
  cell: { flex: 1, padding: 5, borderRightWidth: 0.5, borderBottomWidth: 0.5, borderColor: '#aac1c8' },
  code: { backgroundColor: '#eef4f6', color: '#254754' },
  footer: { position: 'absolute', bottom: 24, right: 47, left: 47, fontSize: 9, textAlign: 'center', color: '#526973' },
  links: { marginTop: 12, marginBottom: 6, fontSize: 13, fontWeight: 700 },
  scanLink: { marginBottom: 4, fontSize: 10, lineHeight: 1.2 },
  link: { color: '#155c67', textDecoration: 'underline' },
});

const parser = new MarkdownIt({ html: false });
type Token = ReturnType<typeof parser.parse>[number];
interface Node {
  readonly token: Token;
  readonly children: Node[];
}

function tree(tokens: readonly Token[]): Node[] {
  const root: Node[] = [];
  const levels = [root];
  for (const token of tokens) {
    if (token.nesting < 0) {
      levels.pop();
      continue;
    }
    const node: Node = { token, children: token.children ? tree(token.children) : [] };
    levels.at(-1)!.push(node);
    if (token.nesting > 0) levels.push(node.children);
  }
  return root;
}

function plain(nodes: readonly Node[]): string {
  return nodes.map(({ token, children }) => children.length ? plain(children) : token.content).join('');
}

function direction(text: string) {
  const first = text.match(/\p{L}/u)?.[0] ?? '';
  const rtl = /\p{Script=Hebrew}|\p{Script=Arabic}/u.test(first);
  return { direction: rtl ? 'rtl' : 'ltr', textAlign: rtl ? 'right' : 'left' } as const;
}

function rich(nodes: readonly Node[]): ReactNode[] {
  return nodes.map(({ token, children }, key) => {
    const content = children.length ? rich(children) : token.content;
    switch (token.type) {
      case 'softbreak': return ' ';
      case 'hardbreak': return '\n';
      case 'strong_open': return <Text key={key} style={{ fontWeight: 700 }}>{content}</Text>;
      case 'em_open': return <Text key={key} style={{ textDecoration: 'underline' }}>{content}</Text>;
      case 's_open': return <Text key={key} style={{ textDecoration: 'line-through' }}>{content}</Text>;
      case 'code_inline': return <Text key={key} style={styles.code}>{content}</Text>;
      case 'link_open': {
        const href = String(token.attrGet('href') ?? '');
        return /^(https?:\/\/|mailto:)/i.test(href) ? <Link key={key} src={href} style={styles.link}>{content}</Link> : content;
      }
      default: return content;
    }
  });
}

interface Figure { readonly src: string; readonly width: number; readonly height: number }

function paragraph(node: Node, figures: ReadonlyMap<string, Figure>, key: number): ReactNode {
  const content = node.children.flatMap((child) => child.token.type === 'inline' ? child.children : [child]);
  const heading = /^h[1-6]$/.test(node.token.tag) ? Number(node.token.tag.slice(1)) : 0;
  const style = [styles.paragraph, direction(plain(content)), ...(heading ? [{ fontWeight: 700, fontSize: Math.max(11, 19 - heading) } as const] : [])];
  const pieces: ReactNode[] = [];
  let text: Node[] = [];
  const flush = () => {
    if (!text.length) return;
    pieces.push(<Text key={pieces.length} style={style}>{rich(text)}</Text>);
    text = [];
  };
  for (const item of content) {
    const name = item.token.type === 'image' ? drawingName(String(item.token.attrGet('src') ?? '')) : undefined;
    const figure = name ? figures.get(name) : undefined;
    if (!figure) {
      text.push(item);
      continue;
    }
    flush();
    const scale = Math.min(500 / figure.width, 370 / figure.height, 1);
    const caption = plain(item.children) || item.token.content;
    pieces.push(<View key={pieces.length} wrap={false} style={{ marginBottom: 10, alignItems: 'center' }}>
      <View style={{ width: figure.width * scale, height: figure.height * scale }}><Image src={figure.src} style={styles.image} /></View>
      {caption && <Text style={[styles.caption, direction(caption)]}>{caption}</Text>}
    </View>);
  }
  flush();
  return <View key={key} minPresenceAhead={heading ? 22 : undefined}>{pieces}</View>;
}

function blocks(nodes: readonly Node[], figures: ReadonlyMap<string, Figure>): ReactNode[] {
  return nodes.map((node, key) => {
    const { token, children } = node;
    switch (token.type) {
      case 'heading_open':
      case 'paragraph_open': return paragraph(node, figures, key);
      case 'blockquote_open': return <View key={key} style={styles.quote}>{blocks(children, figures)}</View>;
      case 'bullet_list_open':
      case 'ordered_list_open': {
        const start = Number(token.attrGet('start') ?? 1);
        return <View key={key}>{children.map((item, index) => {
          const rtl = direction(plain(item.children)).direction === 'rtl';
          return <View key={index} style={[styles.listItem, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            <Text style={[styles.listLabel, { textAlign: rtl ? 'right' : 'left' }]}>{token.type === 'bullet_list_open' ? '•' : `${start + index}.`}</Text>
            <View style={styles.listBody}>{blocks(item.children, figures)}</View>
          </View>;
        })}</View>;
      }
      case 'table_open': {
        const rtl = direction(plain(children)).direction === 'rtl';
        const rows = children.flatMap((section) => section.children);
        return <View key={key} style={styles.table}>{rows.map((row, rowIndex) =>
          <View key={rowIndex} style={{ flexDirection: rtl ? 'row-reverse' : 'row' }}
            wrap={false} minPresenceAhead={rowIndex === 0 ? 24 : undefined}>
            {row.children.map(({ token: cell, children: content }, index) => (
              <View key={index} style={styles.cell}>
                <Text style={[direction(plain(content)), { fontWeight: cell.tag === 'th' ? 700 : 400 }]}>{rich(content)}</Text>
              </View>
            ))}
          </View>)}</View>;
      }
      case 'code_block':
      case 'fence': return <Text key={key} style={[styles.paragraph, styles.code, { padding: 7, direction: 'ltr' }]}>{token.content.trimEnd()}</Text>;
      case 'hr': return <View key={key} style={{ borderTopWidth: 0.5, borderTopColor: '#aac1c8', marginBottom: 10 }} />;
      default: return null;
    }
  });
}

export async function renderPdfNote(document: ReviewDocument, scanPageNumbers: readonly number[]): Promise<Uint8Array<ArrayBuffer>> {
  validateExportNames(document);
  const figures = new Map<string, Figure>();
  for (const asset of document.assets) {
    figures.set(asset.assetFileName, { src: await pngDataUrl(asset.pngBytes), width: asset.width, height: asset.height });
  }
  const content = blocks(tree(parser.parse(document.markdown, {})), figures);
  const blob = await pdf(<Document title={document.title} creator="Machberet">
    <Page size="A4" style={styles.page}>
      <Text style={[styles.title, direction(document.title)]}>{document.title}</Text>
      {content}
      {scanPageNumbers.length > 0 && <View>
        <Text style={styles.links} minPresenceAhead={18}>Verification scans</Text>
        {scanPageNumbers.map((number) => <Text key={number} wrap={false} style={styles.scanLink}>
          <Link src={`#${scanDestination(number)}`} style={styles.link}>Source page {number} · View scan</Link>
        </Text>)}
      </View>}
      <Text fixed style={styles.footer} render={({ pageNumber }) => String(pageNumber)} />
    </Page>
  </Document>).toBlob();
  return new Uint8Array(await blob.arrayBuffer());
}
