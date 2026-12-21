import type { InkGroup, InkRegion } from './IRegionDetector';

type Link = InkGroup['links'][number];
const area = (r: InkRegion) => r.width * r.height;

// Domain rules for the capped (100 nodes per leaf) preview graph. Bounding
// rectangles alone cannot prove stroke continuity, so partial overlap is neutral.
function relation(a: InkRegion, b: InkRegion, gap: number): Link['type'] | undefined {
  const dx = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const dy = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  const shared = Math.max(0, dx) * Math.max(0, dy);
  if (shared >= .8 * Math.max(area(a), area(b))) return 'duplicate';
  if (shared === area(b) && a.kind === 'drawing') return 'contains';
  if (a.kind === 'writing' && b.kind === 'writing' && dx <= 0 && dx >= -gap &&
      dy >= .7 * Math.max(a.height, b.height)) return 'line';
  // Only two drawing strokes join across a short gap. Faint writing beside a
  // sketch keeps its own uncertain label instead of widening the drawing
  // envelope over a paragraph (2026-12-20 notebook regression). A label fully
  // inside a stroke still joins through 'contains' above or the nested pass.
  if (a.kind !== 'drawing' || b.kind !== 'drawing') return;
  const vertical = dy <= 0 && dy >= -gap && dx >= .6 * Math.min(a.width, b.width);
  const horizontal = dx <= 0 && dx >= -gap && dy >= .6 * Math.min(a.height, b.height);
  if (vertical || horizontal) return 'fragment';
}

export function groupInk(input: readonly InkRegion[], width: number, height: number): InkGroup[] {
  const nodes = [...input].sort((a, b) => area(b) - area(a));
  const gap = Math.max(1, Math.min(width, height) * .018);
  const groups: InkGroup[] = [];
  const assigned = new Set<InkRegion>();
  for (const root of nodes) {
    if (assigned.has(root)) continue;
    const members = [root], links: Link[] = [];
    assigned.add(root);
    let { x, y } = root;
    let right = x + root.width, bottom = y + root.height;
    for (const candidate of nodes) {
      if (assigned.has(candidate)) continue;
      const type = relation(root, candidate, gap);
      if (!type) continue;
      const l = Math.min(x, candidate.x), t = Math.min(y, candidate.y);
      const r = Math.max(right, candidate.x + candidate.width), b = Math.max(bottom, candidate.y + candidate.height);
      // Only link to the anchor. Chaining through labels can swallow a paragraph,
      // and two separate sketches side by side must not become one page-wide
      // envelope whose edge covers a caption (2026-12-20 notebook regression).
      if (type === 'fragment' && ((r - l) * (b - t) > width * height * .2 ||
        b - t > height * .4 || r - l > width * .7)) continue;
      links.push({ type, from: root, to: candidate });
      members.push(candidate);
      assigned.add(candidate);
      x = l; y = t; right = r; bottom = b;
    }
    const kind = members.some(m => m.kind === 'drawing') ? 'drawing' : root.kind;
    groups.push({ x, y, width: right - x, height: bottom - y, kind, members, links });
  }
  // A label can fall inside the combined outline but outside both strokes.
  const nested = new Set<InkGroup>();
  const ordered = groups.reverse().sort((a, b) => area(a) - area(b));
  const combined = ordered.map(parent => {
    if (parent.kind !== 'drawing' || parent.members.length === 1) return parent;
    const children = ordered.filter(child => !nested.has(child) && child.kind !== 'drawing' &&
      relation(parent, child, gap) === 'contains');
    for (const child of children) nested.add(child);
    return {
      ...parent,
      members: [...parent.members, ...children.flatMap(child => child.members)],
      links: [...parent.links, ...children.flatMap(child => [
        ...child.links, { type: 'contains' as const, from: parent.members[0]!, to: child.members[0]! },
      ])],
    };
  });
  return combined.filter((_, index) => !nested.has(ordered[index]!)).reverse();
}
