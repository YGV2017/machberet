export interface LineBand {
  readonly top: number;
  readonly bottom: number;
  readonly left: number;
  readonly right: number;
  readonly gapBefore: number;
}

interface Component {
  area: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

interface ProjectionCandidate {
  readonly top: number;
  readonly bottom: number;
  readonly left: number;
  readonly right: number;
  readonly rawIndex: number;
}

function bilinearBackground(gray: Uint8Array, width: number, height: number): Uint8Array {
  const blockSize = Math.max(12, Math.min(48, Math.round(Math.min(width, height) * 0.04)));
  const blocksX = Math.ceil(width / blockSize);
  const blocksY = Math.ceil(height / blockSize);
  const medians = new Uint8Array(blocksX * blocksY);
  const buffer = new Uint8Array(blockSize * blockSize);
  for (let by = 0; by < blocksY; by += 1) {
    for (let bx = 0; bx < blocksX; bx += 1) {
      const x0 = bx * blockSize;
      const x1 = Math.min(width, x0 + blockSize);
      const y0 = by * blockSize;
      const y1 = Math.min(height, y0 + blockSize);
      let count = 0;
      for (let y = y0; y < y1; y += 1) {
        const row = y * width;
        for (let x = x0; x < x1; x += 1) buffer[count++] = gray[row + x]!;
      }
      buffer.subarray(0, count).sort();
      medians[by * blocksX + bx] = buffer[count >> 1] ?? 0;
    }
  }
  const background = new Uint8Array(width * height);
  for (let y = 0; y < height; y += 1) {
    const fy = (y + 0.5) / blockSize - 0.5;
    const by0 = Math.max(0, Math.min(blocksY - 1, Math.floor(fy)));
    const by1 = Math.min(blocksY - 1, by0 + 1);
    const wy = Math.max(0, Math.min(1, fy - by0));
    for (let x = 0; x < width; x += 1) {
      const fx = (x + 0.5) / blockSize - 0.5;
      const bx0 = Math.max(0, Math.min(blocksX - 1, Math.floor(fx)));
      const bx1 = Math.min(blocksX - 1, bx0 + 1);
      const wx = Math.max(0, Math.min(1, fx - bx0));
      const top = (medians[by0 * blocksX + bx0] ?? 0) * (1 - wx) + (medians[by0 * blocksX + bx1] ?? 0) * wx;
      const bottom = (medians[by1 * blocksX + bx0] ?? 0) * (1 - wx) + (medians[by1 * blocksX + bx1] ?? 0) * wx;
      background[y * width + x] = Math.round(top * (1 - wy) + bottom * wy);
    }
  }
  return background;
}

function buildAdaptiveMask(gray: Uint8Array, width: number, height: number): Uint8Array {
  const radius = Math.max(8, Math.min(24, Math.round(Math.min(width, height) * 0.012)));
  const stride = width + 1;
  const integral = new Uint32Array(stride * (height + 1));
  for (let y = 0; y < height; y += 1) {
    let rowSum = 0;
    const row = y * width;
    const above = y * stride;
    const current = (y + 1) * stride;
    for (let x = 0; x < width; x += 1) {
      rowSum += gray[row + x]!;
      integral[current + x + 1] = (integral[above + x + 1] ?? 0) + rowSum;
    }
  }
  const mask = new Uint8Array(width * height);
  for (let y = 0; y < height; y += 1) {
    const y0 = Math.max(0, y - radius);
    const y1 = Math.min(height, y + radius + 1);
    const topRow = y0 * stride;
    const bottomRow = y1 * stride;
    for (let x = 0; x < width; x += 1) {
      const x0 = Math.max(0, x - radius);
      const x1 = Math.min(width, x + radius + 1);
      const sum = (integral[bottomRow + x1] ?? 0) - (integral[topRow + x1] ?? 0) -
        (integral[bottomRow + x0] ?? 0) + (integral[topRow + x0] ?? 0);
      const mean = sum / ((x1 - x0) * (y1 - y0));
      const delta = Math.max(18, mean * 0.09);
      if (gray[y * width + x]! < mean - delta) mask[y * width + x] = 1;
    }
  }
  return mask;
}

function detrend(profile: Float64Array, window: number): Float64Array {
  const length = profile.length;
  const prefix = new Float64Array(length + 1);
  for (let i = 0; i < length; i += 1) prefix[i + 1] = (prefix[i] ?? 0) + profile[i]!;
  const half = window >> 1;
  const result = new Float64Array(length);
  for (let i = 0; i < length; i += 1) {
    const left = Math.max(0, i - half);
    const right = Math.min(length, i + half + 1);
    const mean = ((prefix[right] ?? 0) - (prefix[left] ?? 0)) / (right - left);
    result[i] = profile[i]! - mean;
  }
  return result;
}

function periodicGate(profile: Float64Array, extent: number): { pass: boolean; lag: number } {
  if (extent < 20) return { pass: false, lag: 0 };
  const window = Math.max(8, Math.min(33, Math.round(extent * 0.02)));
  const signal = detrend(profile, window);
  const maxLag = Math.min(64, Math.floor(extent / 4));
  let bestValue = 0;
  let bestLag = 0;
  let energy = 0;
  for (let i = 0; i < signal.length; i += 1) energy += signal[i]! * signal[i]!;
  if (energy <= 0) return { pass: false, lag: 0 };
  for (let lag = 6; lag <= maxLag; lag += 1) {
    let sum = 0;
    for (let i = 0; i + lag < signal.length; i += 1) sum += signal[i]! * signal[i + lag]!;
    const value = sum / energy;
    if (value > bestValue) {
      bestValue = value;
      bestLag = lag;
    }
  }
  return { pass: bestValue >= 0.28 && bestLag >= 6, lag: bestLag };
}

function thinMaps(dark: Uint8Array, width: number, height: number): { vertical: Uint8Array; horizontal: Uint8Array } {
  const vertical = new Uint8Array(width * height);
  const horizontal = new Uint8Array(width * height);
  for (let x = 0; x < width; x += 1) {
    let y = 0;
    while (y < height) {
      if (!dark[y * width + x]) {
        y += 1;
        continue;
      }
      const start = y;
      while (y < height && dark[y * width + x]) y += 1;
      if (y - start <= 3) {
        for (let k = start; k < y; k += 1) vertical[k * width + x] = 1;
      }
    }
  }
  for (let y = 0; y < height; y += 1) {
    let x = 0;
    while (x < width) {
      if (!dark[y * width + x]) {
        x += 1;
        continue;
      }
      const start = x;
      while (x < width && dark[y * width + x]) x += 1;
      if (x - start <= 3) {
        for (let k = start; k < x; k += 1) horizontal[y * width + k] = 1;
      }
    }
  }
  return { vertical, horizontal };
}

function groupCenters(candidates: readonly number[]): readonly { start: number; end: number }[] {
  const groups: { start: number; end: number }[] = [];
  let start = -1;
  let end = -1;
  for (const index of candidates) {
    if (start < 0) {
      start = index;
      end = index;
    } else if (index - end <= 2) {
      end = index;
    } else {
      groups.push({ start, end });
      start = index;
      end = index;
    }
  }
  if (start >= 0) groups.push({ start, end });
  return groups;
}

function periodicGroups(groups: readonly { start: number; end: number }[], extent: number, minDim: number): boolean {
  if (groups.length < 4) return false;
  const centers = groups.map(({ start, end }) => (start + end) / 2);
  const gaps: number[] = [];
  for (let i = 1; i < centers.length; i += 1) gaps.push((centers[i] ?? 0) - (centers[i - 1] ?? 0));
  const sorted = [...gaps].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)] ?? 0;
  if (median < Math.max(5, minDim * 0.006) || median > minDim * 0.15) return false;
  const consistent = gaps.filter((gap) => gap >= median * 0.6 && gap <= median * 1.5).length;
  if (consistent < Math.ceil(gaps.length * 0.6)) return false;
  const span = (centers[centers.length - 1] ?? 0) - (centers[0] ?? 0);
  return span >= extent * 0.3;
}

interface ColumnStrip {
  readonly y0: number;
  readonly y1: number;
  readonly marks: Uint8Array;
}

function detectGrid(
  gray: Uint8Array,
  width: number,
  height: number,
  background: Uint8Array,
): { rowMarks: Uint8Array; columnStrips: readonly ColumnStrip[]; dark: Uint8Array; thin: { vertical: Uint8Array; horizontal: Uint8Array } } {
  const dark = new Uint8Array(width * height);
  const rowProfile = new Float64Array(height);
  const colProfile = new Float64Array(width);
  for (let y = 0; y < height; y += 1) {
    const row = y * width;
    let sum = 0;
    for (let x = 0; x < width; x += 1) {
      const index = row + x;
      const difference = (background[index] ?? 0) - (gray[index] ?? 0);
      if (difference >= 6) {
        dark[index] = 1;
        const weight = Math.min(difference, 30);
        sum += weight;
        colProfile[x] = (colProfile[x] ?? 0) + weight;
      }
    }
    rowProfile[y] = sum / width;
  }
  for (let x = 0; x < width; x += 1) colProfile[x] = (colProfile[x] ?? 0) / height;

  const rowGate = periodicGate(rowProfile, height);
  const colGate = periodicGate(colProfile, width);
  const rowMarks = new Uint8Array(height);
  const columnStrips: ColumnStrip[] = [];
  const rowMarksNeeded = rowGate.pass;
  const colMarksNeeded = colGate.pass;
  if (!rowMarksNeeded && !colMarksNeeded) {
    return {
      rowMarks,
      columnStrips,
      dark,
      thin: { vertical: new Uint8Array(0), horizontal: new Uint8Array(0) },
    };
  }

  const thin = thinMaps(dark, width, height);
  const gapTolerance = Math.max(2, Math.round(Math.min(width, height) * 0.007));
  const minDim = Math.min(width, height);

  if (rowMarksNeeded) {
    const candidates: number[] = [];
    const minSpan = Math.max(20, Math.round(width * 0.22));
    for (let y = 0; y < height; y += 1) {
      const row = y * width;
      let best = 0;
      let first = -1;
      let last = -1;
      let darkOnRow = 0;
      let thinOnRow = 0;
      for (let x = 0; x < width; x += 1) {
        const index = row + x;
        const isDark = Boolean(dark[index]);
        if (isDark) {
          darkOnRow += 1;
          if (thin.vertical[index]) thinOnRow += 1;
        }
        const dilated = isDark ||
          (y > 0 && Boolean(dark[index - width])) ||
          (y + 1 < height && Boolean(dark[index + width]));
        if (!dilated) continue;
        if (first < 0) {
          first = x;
          last = x;
        } else if (x - last - 1 > gapTolerance) {
          best = Math.max(best, last - first + 1);
          first = x;
          last = x;
        } else {
          last = x;
        }
      }
      if (first >= 0) best = Math.max(best, last - first + 1);
      if (best >= minSpan && darkOnRow > 0 && thinOnRow / darkOnRow >= 0.45) candidates.push(y);
    }
    const groups = groupCenters(candidates);
    if (periodicGroups(groups, height, minDim)) {
      for (const { start, end } of groups) {
        for (let y = start; y <= end; y += 1) rowMarks[y] = 1;
      }
    }
  }

  if (colMarksNeeded) {
    const stripHeight = Math.max(24, Math.round(minDim * 0.04));
    for (let y0 = 0; y0 < height; y0 += stripHeight) {
      const y1 = Math.min(height, y0 + stripHeight);
      const counts = new Uint16Array(width);
      for (let y = y0; y < y1; y += 1) {
        const row = y * width;
        for (let x = 0; x < width; x += 1) {
          const index = row + x;
          if (!dark[index] || !thin.horizontal[index]) continue;
          if (x > 0) counts[x - 1] = (counts[x - 1] ?? 0) + 1;
          counts[x] = (counts[x] ?? 0) + 1;
          if (x + 1 < width) counts[x + 1] = (counts[x + 1] ?? 0) + 1;
        }
      }
      const candidates: number[] = [];
      const stripLength = y1 - y0;
      for (let x = 0; x < width; x += 1) {
        if ((counts[x] ?? 0) / stripLength >= 0.5) candidates.push(x);
      }
      const groups = groupCenters(candidates);
      if (!periodicGroups(groups, width, minDim)) continue;
      const marks = new Uint8Array(width);
      for (const { start, end } of groups) {
        for (let x = Math.max(0, start - 1); x <= Math.min(width - 1, end + 1); x += 1) marks[x] = 1;
      }
      columnStrips.push({ y0, y1, marks });
    }
  }

  return { rowMarks, columnStrips, dark, thin };
}

function clearGridPixels(
  mask: Uint8Array,
  grid: {
    rowMarks: Uint8Array;
    columnStrips: readonly ColumnStrip[];
    dark: Uint8Array;
    thin: { vertical: Uint8Array; horizontal: Uint8Array };
  },
  width: number,
  height: number,
): void {
  const hasRows = grid.rowMarks.some((value) => value === 1);
  if (!hasRows && grid.columnStrips.length === 0) return;
  const stripByRow: (Uint8Array | undefined)[] = new Array(height).fill(undefined);
  for (const strip of grid.columnStrips) {
    for (let y = strip.y0; y < strip.y1; y += 1) stripByRow[y] = strip.marks;
  }
  for (let y = 0; y < height; y += 1) {
    const row = y * width;
    const nearRow = hasRows && Boolean(
      grid.rowMarks[y] ||
      (y > 0 && grid.rowMarks[y - 1]) ||
      (y + 1 < height && grid.rowMarks[y + 1]),
    );
    const colMarks = stripByRow[y];
    if (!nearRow && !colMarks) continue;
    for (let x = 0; x < width; x += 1) {
      const index = row + x;
      if (!mask[index]) continue;
      const nearCol = colMarks
        ? Boolean(colMarks[x] || (x > 0 && colMarks[x - 1]) || (x + 1 < width && colMarks[x + 1]))
        : false;
      if (!nearRow && !nearCol) continue;
      const horizontalHit = nearRow && Boolean(grid.dark[index]) && Boolean(grid.thin.vertical[index]);
      const verticalHit = nearCol && Boolean(grid.dark[index]) && Boolean(grid.thin.horizontal[index]);
      if (horizontalHit || verticalHit || (nearRow && nearCol)) mask[index] = 0;
    }
  }
}

function filterComponents(mask: Uint8Array, width: number, height: number): Uint8Array {
  const total = width * height;
  const areaMin = Math.max(2, Math.round(Math.min(width, height) * 0.02));
  const labels = new Int32Array(total);
  const stack = new Int32Array(total);
  const components: Component[] = [{
    area: 0, minX: width, maxX: -1, minY: height, maxY: -1,
  }];
  let nextLabel = 1;
  for (let start = 0; start < total; start += 1) {
    if (!mask[start] || labels[start]) continue;
    const label = nextLabel;
    nextLabel += 1;
    const component: Component = {
      area: 0, minX: width, maxX: -1, minY: height, maxY: -1,
    };
    labels[start] = label;
    let stackSize = 1;
    stack[0] = start;
    while (stackSize > 0) {
      stackSize -= 1;
      const index = stack[stackSize]!;
      const y = Math.floor(index / width);
      const x = index - y * width;
      component.area += 1;
      if (x < component.minX) component.minX = x;
      if (x > component.maxX) component.maxX = x;
      if (y < component.minY) component.minY = y;
      if (y > component.maxY) component.maxY = y;
      for (let dy = -1; dy <= 1; dy += 1) {
        const ny = y + dy;
        if (ny < 0 || ny >= height) continue;
        for (let dx = -1; dx <= 1; dx += 1) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          if (nx < 0 || nx >= width) continue;
          const neighbor = ny * width + nx;
          if (mask[neighbor] && !labels[neighbor]) {
            labels[neighbor] = label;
            stack[stackSize] = neighbor;
            stackSize += 1;
          }
        }
      }
    }
    components.push(component);
  }

  const keep = new Uint8Array(nextLabel);
  for (let label = 1; label < nextLabel; label += 1) {
    const component = components[label]!;
    const componentWidth = component.maxX - component.minX + 1;
    const componentHeight = component.maxY - component.minY + 1;
    if (component.area < areaMin) continue;
    const touchesBorder = component.minX <= 1 || component.minY <= 1 ||
      component.maxX >= width - 2 || component.maxY >= height - 2;
    if (touchesBorder && (
      componentWidth > Math.max(6, width * 0.08) ||
      componentHeight > Math.max(6, height * 0.08) ||
      component.area > Math.max(areaMin * 4, Math.round(total * 0.001))
    )) continue;
    if (component.area > total * 0.15) continue;
    if (componentWidth > width * 0.98) continue;
    if (componentHeight > height * 0.45) continue;
    if (componentWidth > width * 0.9 && componentHeight > height * 0.25) continue;
    keep[label] = 1;
  }

  const filtered = new Uint8Array(total);
  for (let index = 0; index < total; index += 1) {
    const label = labels[index]!;
    if (label !== 0 && keep[label]) filtered[index] = 1;
  }
  return filtered;
}

function estimateSkew(mask: Uint8Array, width: number, height: number): { xs: Int32Array; ys: Int32Array; count: number; slope: number } {
  let count = 0;
  for (let index = 0; index < mask.length; index += 1) if (mask[index]) count += 1;
  if (count === 0) return { xs: new Int32Array(0), ys: new Int32Array(0), count: 0, slope: 0 };
  const xs = new Int32Array(count);
  const ys = new Int32Array(count);
  let cursor = 0;
  for (let y = 0; y < height; y += 1) {
    const row = y * width;
    for (let x = 0; x < width; x += 1) {
      if (!mask[row + x]) continue;
      xs[cursor] = x;
      ys[cursor] = y;
      cursor += 1;
    }
  }
  if (count < 24) return { xs, ys, count, slope: 0 };
  const maxShift = Math.ceil(width * Math.tan((10 * Math.PI) / 180)) + 2;
  const bins = new Float64Array(height + 2 * maxShift + 2);
  const offset = maxShift;
  const score = (slope: number): number => {
    bins.fill(0);
    for (let i = 0; i < count; i += 1) {
      let bin = Math.round(ys[i]! - xs[i]! * slope) + offset;
      if (bin < 0) bin = 0;
      else if (bin >= bins.length) bin = bins.length - 1;
      bins[bin] = (bins[bin] ?? 0) + 1;
    }
    let total = 0;
    for (let i = 0; i < bins.length; i += 1) {
      const value = bins[i]!;
      total += value * value;
    }
    return total;
  };
  let bestAngle = 0;
  let bestScore = score(0);
  for (let tenths = -100; tenths <= 100; tenths += 10) {
    if (tenths === 0) continue;
    const angle = tenths / 10;
    const candidate = score(Math.tan((angle * Math.PI) / 180));
    if (candidate > bestScore) {
      bestScore = candidate;
      bestAngle = angle;
    }
  }
  const coarse = bestAngle;
  for (let step = -10; step <= 10; step += 1) {
    if (step === 0) continue;
    const angle = coarse + step / 10;
    if (angle < -10 || angle > 10) continue;
    const candidate = score(Math.tan((angle * Math.PI) / 180));
    if (candidate > bestScore) {
      bestScore = candidate;
      bestAngle = angle;
    }
  }
  if (Math.abs(bestAngle) < 0.2) bestAngle = 0;
  return { xs, ys, count, slope: Math.tan((bestAngle * Math.PI) / 180) };
}

export function findTextLineBands(gray: Uint8Array, width: number, height: number): readonly LineBand[] {
  if (width <= 0 || height <= 0 || gray.length < width * height) return [];
  if (width < 8 || height < 8) return [];
  const mask = buildAdaptiveMask(gray, width, height);
  const background = bilinearBackground(gray, width, height);
  const grid = detectGrid(gray, width, height, background);
  clearGridPixels(mask, grid, width, height);
  const filtered = filterComponents(mask, width, height);
  const { xs, ys, count, slope } = estimateSkew(filtered, width, height);
  if (count === 0) return [];

  const maxShift = Math.ceil(width * Math.tan((10 * Math.PI) / 180)) + 2;
  const offset = maxShift;
  const binCount = height + 2 * maxShift + 2;
  const binOf = new Int32Array(count);
  const histogram = new Int32Array(binCount);
  for (let i = 0; i < count; i += 1) {
    let bin = Math.round(ys[i]! - xs[i]! * slope) + offset;
    if (bin < 0) bin = 0;
    else if (bin >= binCount) bin = binCount - 1;
    binOf[i] = bin;
    histogram[bin] = (histogram[bin] ?? 0) + 1;
  }

  const minRowInk = Math.max(2, Math.round(width * 0.025));
  const gapTolerance = Math.max(2, Math.round(height * 0.004));
  const raw: { start: number; end: number }[] = [];
  let start = -1;
  let last = -1;
  for (let bin = 0; bin < binCount; bin += 1) {
    if ((histogram[bin] ?? 0) < minRowInk) continue;
    if (start < 0) {
      start = bin;
    } else if (bin - last - 1 > gapTolerance) {
      raw.push({ start, end: last });
      start = bin;
    }
    last = bin;
  }
  if (start >= 0) raw.push({ start, end: last });
  if (raw.length === 0) return [];

  const binToRaw = new Int32Array(binCount).fill(-1);
  for (let index = 0; index < raw.length; index += 1) {
    const range = raw[index]!;
    for (let bin = range.start; bin <= range.end; bin += 1) binToRaw[bin] = index;
  }
  const bounds = raw.map(() => ({
    minX: width, maxX: -1, minY: height, maxY: -1,
  }));
  const xHistograms: (Int32Array | undefined)[] = new Array(raw.length).fill(undefined);
  for (let i = 0; i < count; i += 1) {
    const rawIndex = binToRaw[binOf[i]!] ?? -1;
    if (rawIndex < 0) continue;
    const bound = bounds[rawIndex]!;
    const x = xs[i]!;
    const y = ys[i]!;
    if (x < bound.minX) bound.minX = x;
    if (x > bound.maxX) bound.maxX = x;
    if (y < bound.minY) bound.minY = y;
    if (y > bound.maxY) bound.maxY = y;
    let xHistogram = xHistograms[rawIndex];
    if (!xHistogram) {
      xHistogram = new Int32Array(width);
      xHistograms[rawIndex] = xHistogram;
    }
    xHistogram[x] = (xHistogram[x] ?? 0) + 1;
  }

  const minBandHeight = Math.max(3, Math.round(height * 0.003));
  const rawHeights: number[] = [];
  for (let rawIndex = 0; rawIndex < raw.length; rawIndex += 1) {
    const bound = bounds[rawIndex]!;
    if (!xHistograms[rawIndex] || bound.maxX < 0) continue;
    const bandHeight = bound.maxY - bound.minY + 1;
    if (bandHeight >= minBandHeight) rawHeights.push(bandHeight);
  }
  rawHeights.sort((a, b) => a - b);
  const medianRawHeight = rawHeights[Math.floor(rawHeights.length / 2)] ?? 1;
  const candidates: ProjectionCandidate[] = [];
  for (let rawIndex = 0; rawIndex < raw.length; rawIndex += 1) {
    const bound = bounds[rawIndex]!;
    const xHistogram = xHistograms[rawIndex];
    if (!xHistogram || bound.maxX < 0) continue;
    const top = bound.minY;
    const bottom = bound.maxY + 1;
    const bandHeight = bottom - top;
    if (bandHeight < minBandHeight) continue;
    const horizontalGap = Math.max(8, Math.round(Math.max(medianRawHeight * 1.5, bandHeight * 2)));
    const segments: { left: number; right: number }[] = [];
    let segmentStart = -1;
    let lastX = -1;
    for (let x = 0; x < width; x += 1) {
      if ((xHistogram[x] ?? 0) === 0) continue;
      if (segmentStart < 0) {
        segmentStart = x;
        lastX = x;
      } else if (x - lastX - 1 > horizontalGap) {
        segments.push({ left: segmentStart, right: lastX + 1 });
        segmentStart = x;
        lastX = x;
      } else {
        lastX = x;
      }
    }
    if (segmentStart >= 0) segments.push({ left: segmentStart, right: lastX + 1 });
    for (const segment of segments) {
      const segmentWidth = segment.right - segment.left;
      if (segmentWidth < Math.max(2, Math.round(bandHeight * 0.15)) && segmentWidth < 12) continue;
      candidates.push({
        top, bottom, left: segment.left, right: segment.right, rawIndex,
      });
    }
  }
  if (candidates.length === 0) return [];

  const heights = candidates.map((candidate) => candidate.bottom - candidate.top).sort((a, b) => a - b);
  const medianHeight = heights[Math.floor(heights.length / 2)] ?? 1;
  const minKeptHeight = Math.max(minBandHeight, Math.round(medianHeight * 0.35));
  const bands: LineBand[] = [];
  let previousRawIndex = -1;
  let previousBottom = 0;
  for (const candidate of candidates) {
    const bandHeight = candidate.bottom - candidate.top;
    if (bandHeight < minKeptHeight) continue;
    if (bandHeight > medianHeight * 3.5 || bandHeight > height * 0.2) continue;
    const previous = bands[bands.length - 1];
    const gapBefore = previous
      ? (candidate.rawIndex === previousRawIndex ? 0 : candidate.top - previousBottom)
      : 0;
    bands.push({
      top: candidate.top,
      bottom: candidate.bottom,
      left: candidate.left,
      right: candidate.right,
      gapBefore: Math.max(0, gapBefore),
    });
    previousRawIndex = candidate.rawIndex;
    previousBottom = candidate.bottom;
  }
  return bands;
}
