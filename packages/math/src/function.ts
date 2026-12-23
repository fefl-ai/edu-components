export type FunctionKind = "quadratic" | "sine";

export interface FunctionOptions {
  kind: FunctionKind;
  a: number;
  b: number;
  c: number;
  x0: number;
  xMin?: number;
  xMax?: number;
  samples?: number;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface FunctionResult {
  kind: FunctionKind;
  x0: number;
  y0: number;
  slope: number;
  tangentPoints: [Point2D, Point2D];
  curve: Point2D[];
  minPoint: Point2D;
  maxPoint: Point2D;
  isConstant: boolean;
  trendLabel: string;
}

function evalAt(kind: FunctionKind, a: number, b: number, c: number, x: number): number {
  return kind === "quadratic" ? a * x * x + b * x + c : a * Math.sin(b * x + c);
}

function derivAt(kind: FunctionKind, a: number, b: number, c: number, x: number): number {
  return kind === "quadratic" ? 2 * a * x + b : a * b * Math.cos(b * x + c);
}

/**
 * 计算函数采样曲线、切点函数值、解析导数斜率与区间采样极值。
 */
export function evaluateFunction(opts: FunctionOptions): FunctionResult {
  const { kind, a, b, c, x0 } = opts;
  const xMin = opts.xMin ?? -5;
  const xMax = opts.xMax ?? 5;
  const samples = opts.samples ?? 101;

  if (kind !== "quadratic" && kind !== "sine") {
    throw new RangeError("函数类型仅支持 quadratic 或 sine");
  }
  for (const [name, val] of [
    ["a", a],
    ["b", b],
    ["c", c],
    ["x0", x0],
    ["xMin", xMin],
    ["xMax", xMax],
  ] as const) {
    if (!Number.isFinite(val)) {
      throw new RangeError(`参数 ${name} 须为有限实数`);
    }
  }
  if (xMin >= xMax) {
    throw new RangeError("区间须满足 xMin < xMax");
  }
  if (x0 < xMin || x0 > xMax) {
    throw new RangeError("切点 x0 须位于观察区间内");
  }
  if (!Number.isInteger(samples) || samples < 21 || samples > 201) {
    throw new RangeError("采样点数须为 21–201 的整数");
  }

  const curve: Point2D[] = [];
  let minPoint: Point2D = { x: xMin, y: evalAt(kind, a, b, c, xMin) };
  let maxPoint: Point2D = { ...minPoint };

  for (let i = 0; i < samples; i++) {
    const x = xMin + ((xMax - xMin) * i) / (samples - 1);
    const y = evalAt(kind, a, b, c, x);
    const pt = { x: Number(x.toFixed(4)), y: Number(y.toFixed(6)) };
    curve.push(pt);
    if (pt.y < minPoint.y) minPoint = pt;
    if (pt.y > maxPoint.y) maxPoint = pt;
  }

  const y0 = Number(evalAt(kind, a, b, c, x0).toFixed(6));
  const slope = Number(derivAt(kind, a, b, c, x0).toFixed(6));
  const span = (xMax - xMin) * 0.25;
  const xL = x0 - span;
  const xR = x0 + span;
  const tangentPoints: [Point2D, Point2D] = [
    { x: Number(xL.toFixed(4)), y: Number((y0 + slope * (xL - x0)).toFixed(6)) },
    { x: Number(xR.toFixed(4)), y: Number((y0 + slope * (xR - x0)).toFixed(6)) },
  ];

  const isConstant =
    kind === "quadratic" ? a === 0 && b === 0 : a === 0 || b === 0;
  const trendLabel =
    isConstant
      ? "常函数：斜率恒为 0，无极值点"
      : Math.abs(slope) < 1e-6
        ? "驻点（切线水平）"
        : slope > 0
          ? "当前点切线斜率为正（局部递增）"
          : "当前点切线斜率为负（局部递减）";

  return {
    kind,
    x0,
    y0,
    slope,
    tangentPoints,
    curve,
    minPoint,
    maxPoint,
    isConstant,
    trendLabel,
  };
}
