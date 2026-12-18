export type ScaleMode = "linear" | "log";

export interface LinkedRecord {
  id: string;
  category: string;
  x: number;
  y: number;
  label?: string;
}

export interface BrushBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface LinkedSelection {
  scale: ScaleMode;
  categories: string[];
  brush: BrushBox | null;
  activeId: string | null;
}

export interface AxisScale {
  mode: ScaleMode;
  min: number;
  max: number;
  toUnit(value: number): number;
  fromUnit(unit: number): number;
}

export interface CategoryBin {
  category: string;
  count: number;
  total: number;
}

export interface LinkedAnalysisResult {
  records: LinkedRecord[];
  filtered: LinkedRecord[];
  brushed: LinkedRecord[];
  bins: CategoryBin[];
  xScale: AxisScale;
  yScale: AxisScale;
  activeId: string | null;
  selection: LinkedSelection;
}

export const DEFAULT_LINKED_RECORDS: LinkedRecord[] = [
  { id: "R01", category: "图书文具", x: 8, y: 420, label: "中性笔套装" },
  { id: "R02", category: "图书文具", x: 15, y: 310, label: "活页笔记本" },
  { id: "R03", category: "生活日用", x: 18, y: 480, label: "便携水杯" },
  { id: "R04", category: "图书文具", x: 24, y: 195, label: "错题整理夹" },
  { id: "R05", category: "数码配件", x: 29, y: 260, label: "编织数据线" },
  { id: "R06", category: "生活日用", x: 35, y: 240, label: "桌面收纳盒" },
  { id: "R07", category: "图书文具", x: 42, y: 150, label: "算法入门读本" },
  { id: "R08", category: "数码配件", x: 48, y: 210, label: "铝合金支架" },
  { id: "R09", category: "运动户外", x: 56, y: 180, label: "计数跳绳" },
  { id: "R10", category: "生活日用", x: 64, y: 140, label: "护眼台灯夹" },
  { id: "R11", category: "数码配件", x: 79, y: 165, label: "无线鼠标" },
  { id: "R12", category: "图书文具", x: 88, y: 92, label: "编程题集" },
  { id: "R13", category: "运动户外", x: 95, y: 118, label: "防滑瑜伽垫" },
  { id: "R14", category: "生活日用", x: 120, y: 85, label: "恒温杯垫" },
  { id: "R15", category: "数码配件", x: 149, y: 110, label: "扩展坞" },
  { id: "R16", category: "运动户外", x: 180, y: 64, label: "轻量双肩包" },
  { id: "R17", category: "生活日用", x: 220, y: 48, label: "折叠小桌" },
  { id: "R18", category: "数码配件", x: 280, y: 52, label: "机械键盘" },
  { id: "R19", category: "运动户外", x: 360, y: 31, label: "速干冲锋衣" },
  { id: "R20", category: "数码配件", x: 499, y: 24, label: "降噪耳机" },
  { id: "R21", category: "运动户外", x: 620, y: 16, label: "山地头盔" },
  { id: "R22", category: "生活日用", x: 780, y: 12, label: "人体工学枕" },
  { id: "R23", category: "数码配件", x: 960, y: 7, label: "便携显示器" },
  { id: "R24", category: "运动户外", x: 1200, y: 2, label: "露营帐篷" },
];

export function createAxisScale(values: number[], mode: ScaleMode): AxisScale {
  if (!values.length || !values.every(Number.isFinite)) {
    throw RangeError("坐标序列必须非空且为有限数值");
  }
  if (mode === "log" && values.some((v) => v <= 0)) {
    throw RangeError("对数坐标要求所有数值严格大于 0");
  }
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);

  if (mode === "linear") {
    const min = rawMin === rawMax ? rawMin - 1 : rawMin;
    const max = rawMin === rawMax ? rawMax + 1 : rawMax;
    const span = max - min;
    return {
      mode,
      min,
      max,
      toUnit: (value: number) => {
        if (!Number.isFinite(value)) throw RangeError("坐标值必须为有限数值");
        return (value - min) / span;
      },
      fromUnit: (unit: number) => {
        if (!Number.isFinite(unit)) throw RangeError("单位坐标必须为有限数值");
        return min + unit * span;
      },
    };
  }

  const min = rawMin === rawMax ? rawMin / 10 : rawMin;
  const max = rawMin === rawMax ? rawMax * 10 : rawMax;
  const logMin = Math.log10(min);
  const logMax = Math.log10(max);
  const span = logMax - logMin;
  return {
    mode,
    min,
    max,
    toUnit: (value: number) => {
      if (!Number.isFinite(value) || value <= 0) {
        throw RangeError("对数坐标要求数值严格大于 0");
      }
      return (Math.log10(value) - logMin) / span;
    },
    fromUnit: (unit: number) => {
      if (!Number.isFinite(unit)) throw RangeError("单位坐标必须为有限数值");
      return 10 ** (logMin + unit * span);
    },
  };
}

export function normalizeBrush(box: BrushBox): BrushBox {
  if (![box.x0, box.y0, box.x1, box.y1].every(Number.isFinite)) {
    throw RangeError("刷选框坐标必须为有限数值");
  }
  return {
    x0: Math.min(box.x0, box.x1),
    y0: Math.min(box.y0, box.y1),
    x1: Math.max(box.x0, box.x1),
    y1: Math.max(box.y0, box.y1),
  };
}

export function inBrush(
  point: { x: number; y: number },
  box: BrushBox,
): boolean {
  const b = normalizeBrush(box);
  return (
    point.x >= b.x0 &&
    point.x <= b.x1 &&
    point.y >= b.y0 &&
    point.y <= b.y1
  );
}

export function clearSelection(scale: ScaleMode = "linear"): LinkedSelection {
  return { scale, categories: [], brush: null, activeId: null };
}

export function analyzeRecords(
  records: LinkedRecord[],
  selection: LinkedSelection,
): LinkedAnalysisResult {
  if (!records.length) {
    throw RangeError("记录集不能为空");
  }
  const seenIds = new Set<string>();
  const totals = new Map<string, number>();
  for (const r of records) {
    if (!r.id.trim() || seenIds.has(r.id)) {
      throw RangeError(`记录 ID 无效或重复: ${r.id}`);
    }
    if (!r.category.trim()) {
      throw RangeError(`记录分类不能为空: ${r.id}`);
    }
    if (!Number.isFinite(r.x) || !Number.isFinite(r.y)) {
      throw RangeError(`记录坐标必须为有限数值: ${r.id}`);
    }
    seenIds.add(r.id);
    totals.set(r.category, (totals.get(r.category) ?? 0) + 1);
  }

  const xScale = createAxisScale(
    records.map((r) => r.x),
    selection.scale,
  );
  const yScale = createAxisScale(
    records.map((r) => r.y),
    selection.scale,
  );

  const selectedCats = new Set(selection.categories);
  const filtered = selectedCats.size
    ? records.filter((r) => selectedCats.has(r.category))
    : records.slice();

  const normalizedBrush = selection.brush
    ? normalizeBrush(selection.brush)
    : null;
  const brushed = normalizedBrush
    ? filtered.filter((r) => inBrush(r, normalizedBrush))
    : filtered.slice();

  const matchedIds = new Set(brushed.map((r) => r.id));
  const activeId =
    selection.activeId && matchedIds.has(selection.activeId)
      ? selection.activeId
      : null;

  const matchedCounts = new Map<string, number>();
  for (const r of brushed) {
    matchedCounts.set(r.category, (matchedCounts.get(r.category) ?? 0) + 1);
  }

  const bins: CategoryBin[] = Array.from(totals.entries(), ([category, total]) => ({
    category,
    count: matchedCounts.get(category) ?? 0,
    total,
  }));

  return {
    records: records.slice(),
    filtered,
    brushed,
    bins,
    xScale,
    yScale,
    activeId,
    selection: {
      scale: selection.scale,
      categories: selection.categories.slice(),
      brush: normalizedBrush,
      activeId,
    },
  };
}
