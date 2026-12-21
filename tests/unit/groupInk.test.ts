import { expect, it } from 'vitest';
import { groupInk } from '../../src/core/region/groupInk';
import type { InkRegion } from '../../src/core/region/IRegionDetector';

const drawing: InkRegion = { x: 40, y: 20, width: 120, height: 100, kind: 'drawing' };

it('keeps nested writing and duplicate geometry reversible', () => {
  const label = { ...drawing, kind: 'writing' as const, x: 55, width: 30, height: 12 };
  const duplicate = { ...drawing, x: 42 };
  const [group] = groupInk([label, drawing, duplicate], 800, 900);
  expect(group?.members).toEqual([drawing, duplicate, label]);
  expect(group?.links.map(link => link.type)).toEqual(['duplicate', 'contains']);
  expect(group?.width).toBe(122);
  expect(drawing.width).toBe(120);
});

it('joins aligned fragments without bridging partial overlaps or unrelated handwriting', () => {
  const base = { ...drawing, y: 130, height: 20 };
  const crossing = { ...drawing, x: 130, y: 50 };
  const writing = { ...base, kind: 'writing' as const, y: 155 };
  const groups = groupInk([drawing, base, crossing, writing], 800, 900);
  expect(groups).toHaveLength(3);
  expect(groups[0]?.members).toEqual([drawing, base]);
  expect(groupInk([], 800, 900)).toEqual([]);
});

it('groups aligned writing and prevents large drawing chains', () => {
  const word = { ...drawing, kind: 'writing' as const, height: 14 };
  expect(groupInk([word, { ...word, x: 165 }], 800, 900)).toHaveLength(1);
  expect(groupInk([drawing, { ...drawing, y: 122 }], 300, 300)).toHaveLength(2);
});

it('keeps a label inside the combined drawing outline', () => {
  const base = { ...drawing, y: 130, width: 210, height: 20 };
  const label = { ...drawing, x: 180, width: 20, height: 12, kind: 'writing' as const };
  const groups = groupInk([label, base, drawing], 800, 900);
  expect(groups).toHaveLength(1);
  expect(groups[0]?.members).toContain(label);
});

it('keeps faint notebook paragraph fragments out of a neighboring sketch envelope', () => {
  // Real geometry from sample_scans/20261216_142651.jpg after auto-crop
  // (794x1103): the lower-left paragraph fragments sat above and beside the
  // small sketch, and grouping widened the drawing envelope over them.
  const sketch: InkRegion = { x: 145, y: 896, width: 124, height: 90, kind: 'drawing' };
  const paragraph: InkRegion[] = [
    { x: 145, y: 813, width: 83, height: 69, kind: 'uncertain' },
    { x: 62, y: 896, width: 69, height: 62, kind: 'uncertain' },
    { x: 117, y: 827, width: 35, height: 35, kind: 'uncertain' },
    { x: 145, y: 862, width: 27, height: 27, kind: 'uncertain' },
    { x: 234, y: 834, width: 35, height: 14, kind: 'writing' },
  ];
  // The triangle must keep grouping across its diagonal, with the vertex
  // label inside the combined outline.
  const square: InkRegion = { x: 427, y: 83, width: 138, height: 138, kind: 'drawing' };
  const diagonal: InkRegion = { x: 427, y: 227, width: 235, height: 76, kind: 'drawing' };
  const vertex: InkRegion = { x: 427, y: 227, width: 21, height: 28, kind: 'uncertain' };
  const groups = groupInk([vertex, ...paragraph, sketch, diagonal, square], 794, 1103);
  const drawings = groups.filter((group) => group.kind === 'drawing');
  expect(drawings.map(({ x, y, width, height }) => [x, y, width, height]).sort((a, b) => a[0]! - b[0]!))
    .toEqual([[145, 896, 124, 90], [427, 83, 235, 220]]);
  for (const fragment of paragraph) {
    expect(drawings.some((group) => fragment.x >= group.x && fragment.x + fragment.width <= group.x + group.width &&
      fragment.y >= group.y && fragment.y + fragment.height <= group.y + group.height)).toBe(false);
  }
  expect(drawings[0]?.members).toContain(vertex);
});

it('keeps side-by-side sketches as separate drawing envelopes', () => {
  // Real geometry from the same notebook page: two adjacent sketches merged
  // into one 621px-wide envelope whose lower edge covered a caption line.
  const screen: InkRegion = { x: 55, y: 510, width: 379, height: 159, kind: 'drawing' };
  const television: InkRegion = { x: 448, y: 503, width: 228, height: 242, kind: 'drawing' };
  const caption: InkRegion = { x: 331, y: 682, width: 69, height: 21, kind: 'writing' };
  const corner: InkRegion = { x: 407, y: 648, width: 27, height: 28, kind: 'uncertain' };
  const remote: InkRegion = { x: 614, y: 676, width: 20, height: 41, kind: 'uncertain' };
  const base: InkRegion = { x: 545, y: 689, width: 41, height: 42, kind: 'uncertain' };
  const groups = groupInk([corner, caption, base, remote, television, screen], 794, 1103);
  const drawings = groups.filter((group) => group.kind === 'drawing');
  expect(drawings.map(({ x, y, width, height }) => [x, y, width, height]).sort((a, b) => a[0]! - b[0]!))
    .toEqual([[55, 510, 379, 159], [448, 503, 228, 242]]);
  expect(drawings.some((group) => caption.x >= group.x && caption.x + caption.width <= group.x + group.width &&
    caption.y >= group.y && caption.y + caption.height <= group.y + group.height)).toBe(false);
  expect(drawings[1]?.members).toContain(remote);
});

it('keeps partially overlapping writing out of the triangle envelope', () => {
  // Accepted 2026-12-20 notebook case: the squiggle above the square's top
  // edge is writing. Its box crosses the drawing envelope, and only a partial
  // overlap must never absorb it into the drawing group or its mask.
  const square: InkRegion = { x: 427, y: 83, width: 138, height: 138, kind: 'drawing' };
  const diagonal: InkRegion = { x: 427, y: 227, width: 235, height: 76, kind: 'drawing' };
  const squiggle: InkRegion = { x: 552, y: 76, width: 103, height: 62, kind: 'writing' };
  const groups = groupInk([squiggle, diagonal, square], 794, 1103);
  const triangle = groups.find((group) => group.kind === 'drawing');
  expect(triangle?.members).not.toContain(squiggle);
  expect(triangle?.x).toBe(427);
  expect(triangle?.width).toBe(235);
  expect(groups.some((group) => group.kind === 'writing' && group.members.includes(squiggle))).toBe(true);
});
