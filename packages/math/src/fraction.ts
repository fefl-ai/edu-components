export const FRACTION_DENOMINATOR_MIN = 1;
export const FRACTION_DENOMINATOR_MAX = 12;

export type FractionSide = "left" | "right";
export type FractionRelation = "left-greater" | "left-less" | "equal";

export interface FractionValueInput {
  numerator: number;
  denominator: number;
}

export interface FractionCompareInput {
  left: FractionValueInput;
  right: FractionValueInput;
}

export interface FractionSegment {
  index: number;
  shaded: boolean;
}

export interface FractionBarResult extends FractionValueInput {
  simplified: FractionValueInput;
  value: number;
  unitLabel: string;
  shadedCount: number;
  segments: FractionSegment[];
}

export interface FractionComparisonResult {
  left: FractionBarResult;
  right: FractionBarResult;
  relation: FractionRelation;
  winner: FractionSide | "tie";
  equal: boolean;
  equivalentFractions: boolean;
  difference: number;
  commonDenominator: number;
  alignedUnits: {
    left: number;
    right: number;
    difference: number;
  };
  denominatorOrder: "left-greater" | "left-less" | "same";
  largerDenominatorSide: FractionSide | null;
  sameNumerator: boolean;
  denominatorCounterexample: boolean;
  summary: string;
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    [x, y] = [y, x % y];
  }
  return x;
}

function lcm(a: number, b: number): number {
  return (a / gcd(a, b)) * b;
}

function fractionLabel(part: FractionValueInput): string {
  return `${part.numerator}/${part.denominator}`;
}

function unitLabel(denominator: number): string {
  return denominator === 1 ? "1" : `1/${denominator}`;
}

function validatePart(part: FractionValueInput, side: FractionSide): void {
  if (!part || typeof part !== "object" || Array.isArray(part)) {
    throw new RangeError(`${side} 分数须包含 numerator 与 denominator`);
  }
  const label = side === "left" ? "左侧" : "右侧";
  if (
    !Number.isInteger(part.denominator) ||
    part.denominator < FRACTION_DENOMINATOR_MIN ||
    part.denominator > FRACTION_DENOMINATOR_MAX
  ) {
    throw new RangeError(
      `${label}分母须为 ${FRACTION_DENOMINATOR_MIN}–${FRACTION_DENOMINATOR_MAX} 的整数`,
    );
  }
  if (
    !Number.isInteger(part.numerator) ||
    part.numerator < 0 ||
    part.numerator > part.denominator
  ) {
    throw new RangeError(
      `${label}分子须为 0–${part.denominator} 的整数`,
    );
  }
}

function toBar(part: FractionValueInput): FractionBarResult {
  const common = gcd(part.numerator, part.denominator);
  return {
    numerator: part.numerator,
    denominator: part.denominator,
    simplified: {
      numerator: part.numerator / common,
      denominator: part.denominator / common,
    },
    value: part.numerator / part.denominator,
    unitLabel: unitLabel(part.denominator),
    shadedCount: part.numerator,
    segments: Array.from({ length: part.denominator }, (_, index) => ({
      index,
      shaded: index < part.numerator,
    })),
  };
}

/**
 * 在同一整体长度上比较两条分数条，输出精确通分结果、等值对齐信息与分母反例。
 */
export function evaluateFraction(
  opts: FractionCompareInput,
): FractionComparisonResult {
  if (!opts || typeof opts !== "object") {
    throw new RangeError("分数比较须提供 left 与 right 两个分数");
  }
  validatePart(opts.left, "left");
  validatePart(opts.right, "right");

  const left = toBar(opts.left);
  const right = toBar(opts.right);
  const commonDenominator = lcm(left.denominator, right.denominator);
  const leftScale = commonDenominator / left.denominator;
  const rightScale = commonDenominator / right.denominator;
  const alignedUnits = {
    left: left.numerator * leftScale,
    right: right.numerator * rightScale,
    difference: 0,
  };
  alignedUnits.difference = Math.abs(alignedUnits.left - alignedUnits.right);

  const relation: FractionRelation =
    alignedUnits.left === alignedUnits.right
      ? "equal"
      : alignedUnits.left > alignedUnits.right
        ? "left-greater"
        : "left-less";
  const equal = relation === "equal";
  const winner: FractionSide | "tie" = equal
    ? "tie"
    : relation === "left-greater"
      ? "left"
      : "right";
  const denominatorOrder =
    left.denominator === right.denominator
      ? "same"
      : left.denominator > right.denominator
        ? "left-greater"
        : "left-less";
  const largerDenominatorSide: FractionSide | null =
    denominatorOrder === "same"
      ? null
      : denominatorOrder === "left-greater"
        ? "left"
        : "right";
  const sameNumerator = left.numerator === right.numerator;
  const largerDenominatorBar =
    largerDenominatorSide === "left"
      ? left
      : largerDenominatorSide === "right"
        ? right
        : null;
  const denominatorCounterexample =
    sameNumerator &&
    largerDenominatorSide !== null &&
    !equal &&
    (largerDenominatorSide === "left"
      ? relation === "left-less"
      : relation === "left-greater");
  const equivalentFractions = equal && left.denominator !== right.denominator;

  let summary: string;
  if (equivalentFractions) {
    summary = `等值对齐，${fractionLabel(left)} 与 ${fractionLabel(right)} 涂到同一位置，表示同一整体上的相同长度。`;
  } else if (equal) {
    summary = `长度相等，${fractionLabel(left)} 与 ${fractionLabel(right)} 都占同一整体上的 ${fractionLabel(left.simplified)}。`;
  } else if (denominatorCounterexample && largerDenominatorBar) {
    const otherBar = largerDenominatorSide === "left" ? right : left;
    const sideLabel = largerDenominatorSide === "left" ? "左侧" : "右侧";
    summary = `分母大反而小，${sideLabel}分母 ${largerDenominatorBar.denominator} 大于另一侧分母 ${otherBar.denominator}，但 ${fractionLabel(largerDenominatorBar)} 小于 ${fractionLabel(otherBar)}。分母越大，单个分数单位 ${unitLabel(largerDenominatorBar.denominator)} 越小。`;
  } else {
    const larger = relation === "left-greater" ? "左侧" : "右侧";
    summary = `${larger}更大，${fractionLabel(left)} 与 ${fractionLabel(right)} 通分后是 ${alignedUnits.left}/${commonDenominator} 和 ${alignedUnits.right}/${commonDenominator}，涂色长度相差 ${alignedUnits.difference}/${commonDenominator}。`;
  }

  return {
    left,
    right,
    relation,
    winner,
    equal,
    equivalentFractions,
    difference: alignedUnits.difference / commonDenominator,
    commonDenominator,
    alignedUnits,
    denominatorOrder,
    largerDenominatorSide,
    sameNumerator,
    denominatorCounterexample,
    summary,
  };
}
