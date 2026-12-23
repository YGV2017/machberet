export interface RecognizedLineBand {
  readonly text: string;
  readonly top: number;
  readonly bottom: number;
  readonly left: number;
  readonly right: number;
  readonly gapBefore: number;
}

export function detectReadingDirection(text: string): 'rtl' | 'ltr' {
  let hebrew = 0;
  let latin = 0;
  for (const character of text) {
    const code = character.codePointAt(0) ?? 0;
    if (code >= 0x0590 && code <= 0x05ff) hebrew += 1;
    else if ((code >= 0x0041 && code <= 0x005a) || (code >= 0x0061 && code <= 0x007a)) latin += 1;
  }
  return hebrew > latin ? 'rtl' : 'ltr';
}

interface Column {
  readonly segments: number[];
  readonly cx: number;
  flowId: number;
}

export function orderOcrLines(lines: readonly RecognizedLineBand[], pageWidth: number): string {
  const present = lines.filter((line) => line.text.trim().length > 0);
  if (present.length === 0) return '';
  if (present.length === 1) return present[0]!.text.trim();
  const rtl = detectReadingDirection(present.map((line) => line.text).join(' ')) === 'rtl';
  const heights = present.map((line) => Math.max(1, line.bottom - line.top)).sort((a, b) => a - b);
  const medianHeight = heights[Math.floor(heights.length / 2)] ?? 1;
  const wideThreshold = pageWidth * 0.62;
  const widths = present.map((line) => line.right - line.left);
  const isWide = present.map((_, index) => widths[index]! >= wideThreshold);

  const narrowIndices: number[] = [];
  const wideIndices: number[] = [];
  for (let index = 0; index < present.length; index += 1) {
    if (isWide[index]) wideIndices.push(index);
    else narrowIndices.push(index);
  }

  const parent = narrowIndices.map((_, position) => position);
  const find = (position: number): number => {
    let root = position;
    while ((parent[root] ?? root) !== root) root = parent[root] ?? root;
    let current = position;
    while ((parent[current] ?? current) !== root) {
      const next = parent[current] ?? root;
      parent[current] = root;
      current = next;
    }
    return root;
  };
  const union = (a: number, b: number): void => {
    const rootA = find(a);
    const rootB = find(b);
    if (rootA !== rootB) parent[rootB] = rootA;
  };
  for (let a = 0; a < narrowIndices.length; a += 1) {
    const leftA = present[narrowIndices[a]!]!;
    const widthA = leftA.right - leftA.left;
    for (let b = a + 1; b < narrowIndices.length; b += 1) {
      const leftB = present[narrowIndices[b]!]!;
      const widthB = leftB.right - leftB.left;
      const overlap = Math.min(leftA.right, leftB.right) - Math.max(leftA.left, leftB.left);
      if (overlap > 0.25 * Math.min(widthA, widthB)) union(a, b);
    }
  }

  const groups = new Map<number, number[]>();
  for (let position = 0; position < narrowIndices.length; position += 1) {
    const root = find(position);
    const group = groups.get(root);
    const lineIndex = narrowIndices[position]!;
    if (group) group.push(lineIndex);
    else groups.set(root, [lineIndex]);
  }
  const columns: Column[] = [...groups.values()].map((segments) => {
    let minLeft = Number.POSITIVE_INFINITY;
    let maxRight = Number.NEGATIVE_INFINITY;
    for (const lineIndex of segments) {
      const line = present[lineIndex]!;
      if (line.left < minLeft) minLeft = line.left;
      if (line.right > maxRight) maxRight = line.right;
    }
    return { segments, cx: (minLeft + maxRight) / 2, flowId: 0 };
  });
  columns.sort((a, b) => (rtl ? b.cx - a.cx : a.cx - b.cx));
  columns.forEach((column, position) => {
    column.flowId = position;
  });

  const wideSorted = [...wideIndices].sort((a, b) => {
    const lineA = present[a]!;
    const lineB = present[b]!;
    return lineA.top - lineB.top || lineA.left - lineB.left;
  });
  const used = new Uint8Array(present.length);
  const ordered: { index: number; flowId: number }[] = [];
  const pushColumnBatch = (limitTop: number): void => {
    for (const column of columns) {
      const batch = column.segments
        .filter((index) => !used[index] && present[index]!.top < limitTop)
        .sort((a, b) => present[a]!.top - present[b]!.top || present[a]!.left - present[b]!.left);
      for (const index of batch) {
        used[index] = 1;
        ordered.push({ index, flowId: column.flowId });
      }
    }
  };
  for (const wideIndex of wideSorted) {
    pushColumnBatch(present[wideIndex]!.top);
    used[wideIndex] = 1;
    ordered.push({ index: wideIndex, flowId: -1 });
  }
  pushColumnBatch(Number.POSITIVE_INFINITY);

  const output: string[] = [];
  let previousIndex = -1;
  let previousFlow = -2;
  for (const entry of ordered) {
    const line = present[entry.index]!;
    if (previousIndex >= 0 && previousFlow === entry.flowId) {
      const previous = present[previousIndex]!;
      if (line.top - previous.bottom > medianHeight * 1.6) output.push('');
    }
    output.push(line.text.trim());
    previousIndex = entry.index;
    previousFlow = entry.flowId;
  }
  return output.join('\n');
}
