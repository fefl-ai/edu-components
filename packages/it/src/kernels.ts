import { evaluateExpression } from "./expression.ts";
export { evaluateExpression } from "./expression.ts";
export {
  DEFAULT_LINKED_RECORDS,
  createAxisScale,
  normalizeBrush,
  inBrush,
  clearSelection,
  analyzeRecords,
} from "./analysis.ts";
export type {
  ScaleMode,
  LinkedRecord,
  BrushBox,
  LinkedSelection,
  AxisScale,
  CategoryBin,
  LinkedAnalysisResult,
} from "./analysis.ts";
export {
  DEFAULT_CLUSTER_POINTS,
  DEFAULT_CLUSTER_CENTERS,
  assignClusters,
  recomputeCenters,
  clusterStep,
  clusterTrace,
} from "./clustering.ts";
export type {
  ClusterPoint,
  ClusterCenter,
  ClusterFrame,
} from "./clustering.ts";
export {
  DEFAULT_BASKET_RECORDS,
  collectItems,
  analyzeAssociation,
} from "./association.ts";
export type {
  BasketRecord,
  AssociationScope,
  AssociationResult,
} from "./association.ts";
export {
  DEFAULT_KNN_SAMPLES,
  DEFAULT_KNN_QUERY,
  classifyKnn,
  knnDecisionGrid,
} from "./knn.ts";
export type {
  KnnSample,
  KnnNeighbor,
  KnnPrediction,
  KnnGridCell,
} from "./knn.ts";
export {
  DEFAULT_CLEAN_RECORDS,
  cleanRecords,
} from "./cleaning.ts";
export type {
  RawCleanRecord,
  CleanOptions,
  CleanedRow,
  CleanResult,
} from "./cleaning.ts";
export {
  DEFAULT_STREAM_EVENTS,
  simulateStream,
} from "./stream.ts";
export type {
  StreamPolicy,
  StreamEvent,
  StreamBin,
  StreamFrame,
} from "./stream.ts";
export {
  DEFAULT_PATH_NODES,
  DEFAULT_PATH_EDGES,
  dijkstraTrace,
} from "./pathfinding.ts";
export type {
  PathNode,
  PathEdge,
  PathStep,
} from "./pathfinding.ts";
export { sequenceTrace } from "./sequence.ts";
export type { SequenceFrame } from "./sequence.ts";
export {
  DEFAULT_FLOW_NODES,
  DEFAULT_FLOW_EDGES,
  validateFlowchart,
  flowchartTrace,
} from "./flowchart.ts";
export type { FlowNode, FlowEdge, FlowStep } from "./flowchart.ts";
export { inspectUtf8, inspectBitmap } from "./encoding.ts";
export type { Utf8Inspection, BitmapInspection } from "./encoding.ts";
export { inspectBinary8421 } from "./binary.ts";
export type { BinaryStateResult } from "./binary.ts";
export {
  DEFAULT_SORT_ARRAY,
  SORTED_SEARCH_ARRAY,
  sortSearchTrace,
} from "./sort-search.ts";
export type { SortSearchAlgo, SortSearchFrame } from "./sort-search.ts";
export {
  stackOp,
  queueOp,
  linkedListInsert,
  treeTraversal,
} from "./structures.ts";
export type { StructureKind, TreeOrder } from "./structures.ts";
export {
  NET_NODES,
  NET_EDGES,
  isSameSubnet,
  simulateNetwork,
} from "./network.ts";
export type { NetworkStep, NetworkResult } from "./network.ts";
export { simulateControlLoop } from "./control-loop.ts";
export type {
  ControlMode,
  ControlPoint,
  ControlLoopResult,
} from "./control-loop.ts";
export {
  fnv1aHex,
  caesarCipher,
  evaluatePasswordStrength,
  inspectSecurity,
} from "./security.ts";
export type { SecurityResult } from "./security.ts";
export { DEFAULT_QA_RULES, evaluateQaRules } from "./qa-rules.ts";
export type { QaRule, QaRuleResult } from "./qa-rules.ts";
export { evaluateLogicGate, cpuCycleTrace } from "./logic-cpu.ts";
export type { LogicGateKind, GateTruthRow, CpuStep } from "./logic-cpu.ts";
export function waveform(cycles: number, shape: number) {
  const phase = cycles - Math.floor(cycles);
  if (shape === 1) return 1 - 4 * Math.abs(((phase + 0.25) % 1) - 0.5);
  if (shape === 2) return phase < 0.5 ? 1 : -1;
  if (shape !== 0) throw RangeError("未知波形");
  return Math.sin(2 * Math.PI * phase);
}
export function folded(hz: number, rate: number) {
  return Math.abs(hz - rate * Math.round(hz / rate));
}
// One real Fourier series for a one-second period. DC and Nyquist occur once.
export function periodic(values: number[]) {
  const n = values.length;
  if (!n || !values.every(Number.isFinite)) throw RangeError("无效的样点序列");
  const harmonics = Array.from({ length: Math.floor(n / 2) + 1 }, (_, k) => {
    const w = 2 * Math.PI * k;
    const weight = (k === 0 || 2 * k === n ? 1 : 2) / n;
    let a = 0,
      b = 0;
    values.forEach((v, i) => {
      a += v * Math.cos((w * i) / n);
      b += v * Math.sin((w * i) / n);
    });
    return (t: number) => weight * (a * Math.cos(w * t) + b * Math.sin(w * t));
  });
  return (t: number) => harmonics.reduce((sum, f) => sum + f(t), 0);
}
export function sample(rate: number, bits: number, hz: number, shape = 0) {
  if (
    ![rate, bits, hz].every(Number.isInteger) ||
    rate < 1 ||
    rate > 128 ||
    bits < 1 ||
    bits > 12 ||
    hz < 1 ||
    hz > 32
  )
    throw RangeError("信号参数越界");
  const max = 2 ** bits - 1;
  return Array.from({ length: rate }, (_, i) => {
    const t = i / rate,
      value = waveform((hz * i) / rate, shape);
    const code = Math.round(((value + 1) * max) / 2 + 1e-10);
    return {
      t,
      value,
      quantized: (2 * code) / max - 1,
      binary: code.toString(2).padStart(bits, "0"),
    };
  });
}
export type Frame = {
  line: number;
  label: string;
  values: Record<string, number | string>;
  out: string[];
};
export function expression(a: number, b: number, group: number): Frame[] {
  const result = evaluateExpression(group ? "(a + b) * 4" : "a + b * 4", {
    a,
    b,
  });
  return result.steps.map((step, index) => {
    const done = index === result.steps.length - 1;
    const values: Frame["values"] = { a, b };
    const v = step.values[step.node.at];
    values[done ? "c" : "中间值"] = typeof v === "boolean" ? String(v) : v;
    return {
      line: done ? 3 : 2,
      label: step.label,
      values,
      out: done ? [String(result.value)] : [],
    };
  });
}
export const scenarios = [
  {
    name: "阈值判断",
    conditions: ["x > threshold", "x == threshold"],
    outputs: ["高于", "等于", "低于"],
  },
  {
    name: "and 短路",
    conditions: ["x != 0 and 10 / x > 2"],
    outputs: ["满足", "不满足"],
  },
  {
    name: "or 短路",
    conditions: ["x == 0 or 10 / x > 2"],
    outputs: ["满足", "不满足"],
  },
];
type BranchFrame = Frame & { paths: string[]; at?: number; skipped: number[] };
export function branch(
  x: number,
  threshold: number,
  scenario = 0,
): BranchFrame[] {
  const { conditions, outputs } = scenarios[scenario];
  const paths: string[] = outputs.map(() => "待判断");
  const frames: BranchFrame[] = [];
  let skipped: number[] = [];
  const record = (
    line: number,
    label: string,
    at?: number,
    out: string[] = [],
  ) => {
    frames.push({
      line,
      label,
      at,
      out,
      values: { x, threshold },
      paths: [...paths],
      skipped: [...skipped],
    });
  };
  record(0, "读取输入");
  let chosen = 0;
  for (const condition of conditions) {
    const r = evaluateExpression(condition, { x, threshold });
    if (r.error) throw new Error(r.error.message);
    for (const step of r.steps) {
      skipped = step.skipped;
      paths[chosen] =
        step.node === r.root ? (r.value ? "命中" : "未命中") : "判断中";
      if (paths[chosen] === "命中") paths.fill("跳过", chosen + 1);
      record(1 + chosen * 2, step.label, step.node.at);
    }
    if (r.value) break;
    chosen++;
  }
  if (chosen === conditions.length) {
    paths[chosen] = "命中";
    record(1 + chosen * 2, "前面的条件均未命中，进入 else");
  }
  record(2 + chosen * 2, "仅执行命中的分支", undefined, [outputs[chosen]]);
  return frames;
}
export type Cell = "pending" | "printed" | "break" | "continue" | "blocked";
export type LoopFrame = Frame & {
  cell?: number;
  cells: Cell[];
  status: "running" | "done" | "limited";
};

// Copy every mutable collection at the instruction boundary so seeking never replays side effects.
function recorder(size: number) {
  const frames: LoopFrame[] = [];
  const values: Frame["values"] = {};
  const out: string[] = [];
  const cells: Cell[] = Array(size).fill("pending");
  function add(
    line: number,
    label: string,
    cell?: number,
    status: LoopFrame["status"] = "running",
  ) {
    frames.push({
      line,
      label,
      cell,
      status,
      values: { ...values },
      out: [...out],
      cells: [...cells],
    });
  }
  return { frames, values, out, cells, add };
}
export function loop(
  rows: number,
  cols: number,
  stop: number,
  skip: number,
): LoopFrame[] {
  if (
    ![rows, cols, stop, skip].every(Number.isInteger) ||
    rows < 1 ||
    cols < 1 ||
    rows > 8 ||
    cols > 8 ||
    stop < 0 ||
    stop > 8 ||
    ![0, 1].includes(skip)
  )
    throw RangeError("循环参数越界");
  const { frames, values, out, cells, add } = recorder(rows * cols);
  for (let i = 0; i < rows; i++) {
    values.i = i;
    add(0, i === 0 ? "进入外层，j 尚未赋值" : "外层更新 i，j 暂时保留上轮的值");
    for (let j = 0; j < cols; j++) {
      const cell = i * cols + j;
      values.j = j;
      add(1, "内层赋值 j = " + j, cell);
      const hit = evaluateExpression("j == stop", { j, stop }).value;
      add(2, `${j} == ${stop} → ${hit ? "True" : "False"}`, cell);
      if (hit) {
        cells[cell] = skip ? "continue" : "break";
        if (!skip) cells.fill("blocked", cell + 1, (i + 1) * cols);
        add(
          3,
          skip ? "continue 跳过本次输出" : "break 只退出当前内层循环",
          cell,
        );
        if (skip) continue;
        break;
      }
      cells[cell] = "printed";
      out.push(i + " " + j);
      add(4, `输出 ${i} ${j}`, cell);
    }
  }
  add(0, "外层循环结束，保留最后一次赋值", undefined, "done");
  return frames;
}
export function whileLoop(
  limit: number,
  increment: number,
  budget: number,
): LoopFrame[] {
  if (
    ![limit, increment, budget].every(Number.isInteger) ||
    limit < 0 ||
    limit > 20 ||
    increment < 0 ||
    increment > 5 ||
    budget < 1 ||
    budget > 20
  )
    throw RangeError("while 参数越界");
  const { frames, values, out, cells, add } = recorder(budget);
  let i = 0;
  values.i = i;
  add(0, "初始化 i = 0");
  for (let k = 0; k <= budget; k++) {
    const hit = evaluateExpression("i < limit", { i, limit }).value;
    if (!hit) {
      add(1, `${i} < ${limit} → False，循环结束`, undefined, "done");
      break;
    }
    if (k === budget) {
      add(
        1,
        `${i} < ${limit} 仍成立，已达 ${budget} 次上限，停止模拟`,
        undefined,
        "limited",
      );
      break;
    }
    add(1, `${i} < ${limit} → True，进入第 ${k + 1} 轮`, k);
    cells[k] = "printed";
    out.push(String(i));
    add(2, "输出 " + i, k);
    i += increment;
    values.i = i;
    add(3, increment ? `计数器更新为 ${i}` : "步长为 0，计数器未改变", k);
  }
  return frames;
}
export function transport(speed: number, delay: number, time: number) {
  if (
    ![speed, delay, time].every(Number.isFinite) ||
    Math.min(speed, delay, time) < 0
  )
    throw RangeError("输送参数无效");
  const captured =
    speed > 0 && speed * delay >= 1 - 1e-9 && speed * delay <= 1.1 + 1e-9;
  const hit = time >= delay && captured;
  const lift = hit ? Math.min(1, (time - delay) * 2) : 0;
  return {
    x: speed * (hit ? delay : time),
    lift,
    status:
      speed === 0 ? "停带" : time < delay ? "输送中" : hit ? "已捕获" : "漏抓",
  };
}
