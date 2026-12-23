export function parseCharset(text: string): readonly string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith('[')) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (Array.isArray(parsed) && parsed.every((entry) => typeof entry === 'string')) {
        return parsed as string[];
      }
    } catch {
      // Fall through to line splitting when the file is not valid JSON.
    }
  }
  if (trimmed.startsWith('{')) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (parsed && typeof parsed === 'object') {
        const record = parsed as Record<string, unknown>;
        for (const key of ['alphabet', 'characters', 'chars', 'vocab']) {
          const value = record[key];
          if (Array.isArray(value) && value.every((entry) => typeof entry === 'string')) return value as string[];
        }
      }
    } catch {
      // Fall through to line splitting when the file is not valid JSON.
    }
  }
  return trimmed
    .split(/\r?\n/)
    .map((line) => line.replace(/\r$/, ''))
    .filter((line) => line.length > 0);
}

function classChar(index: number, charset: readonly string[]): string {
  if (index <= charset.length) return charset[index - 1] ?? '';
  if (index === charset.length + 1) return ' ';
  return '';
}

export function decodeCtcLogits(
  logits: Float32Array,
  timeSteps: number,
  numClasses: number,
  charset: readonly string[],
): string {
  const chars: string[] = [];
  let previous = -1;
  for (let timeStep = 0; timeStep < timeSteps; timeStep += 1) {
    const offset = timeStep * numClasses;
    let best = 0;
    let bestScore = logits[offset]!;
    for (let classIndex = 1; classIndex < numClasses; classIndex += 1) {
      const score = logits[offset + classIndex]!;
      if (score > bestScore) {
        bestScore = score;
        best = classIndex;
      }
    }
    if (best !== previous && best !== 0) chars.push(classChar(best, charset));
    previous = best;
  }
  return chars.join('');
}
