export interface KnnSample {
  id: string;
  x: number;
  y: number;
  label: string;
}

export interface KnnNeighbor {
  sample: KnnSample;
  distance: number;
}

export interface KnnPrediction {
  query: { x: number; y: number };
  k: number;
  predicted: string;
  tied: boolean;
  tieRule: string;
  votes: Record<string, number>;
  neighbors: KnnNeighbor[];
}

export interface KnnGridCell {
  cx: number;
  cy: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  predicted: string;
  tied: boolean;
}

export const DEFAULT_KNN_SAMPLES: KnnSample[] = [
  { id: "A1", x: 18, y: 22, label: "甲" },
  { id: "A2", x: 26, y: 34, label: "甲" },
  { id: "A3", x: 38, y: 42, label: "甲" },
  { id: "A4", x: 42, y: 36, label: "甲" },
  { id: "A5", x: 22, y: 50, label: "甲" },
  { id: "B1", x: 52, y: 56, label: "乙" },
  { id: "B2", x: 64, y: 68, label: "乙" },
  { id: "B3", x: 74, y: 78, label: "乙" },
  { id: "B4", x: 82, y: 62, label: "乙" },
  { id: "B5", x: 70, y: 48, label: "乙" },
];

export const DEFAULT_KNN_QUERY = { x: 44, y: 46 };

export function classifyKnn(
  samples: KnnSample[],
  query: { x: number; y: number },
  k: number,
): KnnPrediction {
  if (!samples.length) throw RangeError("训练样本不能为空");
  if (!Number.isInteger(k) || k < 1 || k > samples.length) {
    throw RangeError(`k 必须为 1 到 ${samples.length} 的整数`);
  }
  if (!Number.isFinite(query.x) || !Number.isFinite(query.y)) {
    throw RangeError("待测点坐标必须为有限数值");
  }
  const seen = new Set<string>();
  const ranked = samples.map((sample, idx) => {
    if (!sample.id.trim() || seen.has(sample.id)) {
      throw RangeError(`样本 ID 无效或重复: ${sample.id}`);
    }
    if (!sample.label.trim()) throw RangeError(`样本标签不能为空: ${sample.id}`);
    if (!Number.isFinite(sample.x) || !Number.isFinite(sample.y)) {
      throw RangeError(`样本坐标必须为有限数值: ${sample.id}`);
    }
    seen.add(sample.id);
    const distance = Math.hypot(sample.x - query.x, sample.y - query.y);
    return { sample, distance, idx };
  });

  ranked.sort((a, b) => a.distance - b.distance || a.idx - b.idx);
  const neighbors: KnnNeighbor[] = ranked
    .slice(0, k)
    .map(({ sample, distance }) => ({ sample, distance }));

  const votes: Record<string, number> = {};
  for (const n of neighbors) {
    votes[n.sample.label] = (votes[n.sample.label] ?? 0) + 1;
  }

  const entries = Object.entries(votes).sort((a, b) => b[1] - a[1]);
  const topCount = entries[0][1];
  const topLabels = entries.filter(([, count]) => count === topCount).map(([l]) => l);
  const tied = topLabels.length > 1;
  const predicted = tied
    ? neighbors.find((n) => topLabels.includes(n.sample.label))!.sample.label
    : topLabels[0];
  const tieRule = tied
    ? `平票（${topLabels.join("、")} 各 ${topCount} 票）：取最近邻 ${neighbors[0].sample.id}（${predicted}）`
    : `多数投票（${predicted} 得 ${topCount} / ${k} 票）`;

  return {
    query: { ...query },
    k,
    predicted,
    tied,
    tieRule,
    votes,
    neighbors,
  };
}

export function knnDecisionGrid(
  samples: KnnSample[],
  k: number,
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
  cols = 18,
  rows = 12,
): KnnGridCell[] {
  const dx = (xMax - xMin) / cols;
  const dy = (yMax - yMin) / rows;
  const cells: KnnGridCell[] = [];
  for (let r = 0; r < rows; r++) {
    const y0 = yMin + r * dy;
    const y1 = y0 + dy;
    const cy = (y0 + y1) / 2;
    for (let c = 0; c < cols; c++) {
      const x0 = xMin + c * dx;
      const x1 = x0 + dx;
      const cx = (x0 + x1) / 2;
      const pred = classifyKnn(samples, { x: cx, y: cy }, k);
      cells.push({
        cx,
        cy,
        x0,
        y0,
        x1,
        y1,
        predicted: pred.predicted,
        tied: pred.tied,
      });
    }
  }
  return cells;
}
