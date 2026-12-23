function isHebrewCode(code: number): boolean {
  return code >= 0x0590 && code <= 0x05ff;
}

function isCombiningMark(code: number): boolean {
  return (code >= 0x0591 && code <= 0x05c7) || (code >= 0x0610 && code <= 0x061a) || (code >= 0x064b && code <= 0x065f);
}

function isLatinOrDigit(code: number): boolean {
  return (code >= 0x0030 && code <= 0x0039) ||
    (code >= 0x0041 && code <= 0x005a) ||
    (code >= 0x0061 && code <= 0x007a);
}

function graphemeClusters(text: string): string[] {
  const clusters: string[] = [];
  for (const character of text) {
    const code = character.codePointAt(0) ?? 0;
    if (isCombiningMark(code) && clusters.length > 0) {
      clusters[clusters.length - 1] = `${clusters[clusters.length - 1]}${character}`;
    } else {
      clusters.push(character);
    }
  }
  return clusters;
}

export function visualToLogical(text: string): string {
  const clusters = graphemeClusters(text);
  let hasHebrew = false;
  for (const cluster of clusters) {
    const code = cluster.codePointAt(0) ?? 0;
    if (isHebrewCode(code)) {
      hasHebrew = true;
      break;
    }
  }
  if (!hasHebrew) return text;

  const runs: { kind: 'rtl' | 'ltr' | 'neutral'; clusters: string[] }[] = [];
  for (const cluster of clusters) {
    const code = cluster.codePointAt(0) ?? 0;
    const kind = isHebrewCode(code) ? 'rtl' : isLatinOrDigit(code) ? 'ltr' : 'neutral';
    const last = runs[runs.length - 1];
    if (last && last.kind === kind) last.clusters.push(cluster);
    else runs.push({ kind, clusters: [cluster] });
  }
  runs.reverse();
  const logical: string[] = [];
  for (const run of runs) {
    if (run.kind === 'rtl') logical.push(...[...run.clusters].reverse());
    else logical.push(...run.clusters);
  }
  return logical.join('');
}
