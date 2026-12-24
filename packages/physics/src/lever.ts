export const LEVER_LIMITS = {
  force: { min: 1, max: 10, step: 0.5 },
  arm: { min: 0.2, max: 1.6, step: 0.1 },
  tolerance: 1e-9,
} as const;

export interface LeverParams {
  leftForce: number;
  leftArm: number;
  rightForce: number;
  rightArm: number;
}

export type LeverTendency = "balanced" | "left-down" | "right-down";
export type LeverRelation = "equal" | "left-greater" | "right-greater";
export type LeverCounterexample =
  | "equal-force-unequal-arm"
  | "equal-arm-unequal-force"
  | null;

export type LeverPresetId =
  | "balanced"
  | "equal-force"
  | "equal-arm"
  | "inverse-balance";

export interface LeverPreset {
  id: LeverPresetId;
  label: string;
  verdict: "平衡" | "反例";
  params: LeverParams;
}

export interface LeverResult {
  leftTorque: number;
  rightTorque: number;
  netTorque: number;
  torqueDifference: number;
  balanced: boolean;
  tendency: LeverTendency;
  forceRelation: LeverRelation;
  armRelation: LeverRelation;
  counterexample: LeverCounterexample;
  summary: string;
}

export const LEVER_PRESETS = [
  {
    id: "balanced",
    label: "小力×长力臂",
    verdict: "平衡",
    params: { leftForce: 4, leftArm: 0.8, rightForce: 2, rightArm: 1.6 },
  },
  {
    id: "equal-force",
    label: "等力不等臂",
    verdict: "反例",
    params: { leftForce: 3, leftArm: 0.6, rightForce: 3, rightArm: 1.2 },
  },
  {
    id: "equal-arm",
    label: "等臂不等力",
    verdict: "反例",
    params: { leftForce: 2, leftArm: 1, rightForce: 5, rightArm: 1 },
  },
  {
    id: "inverse-balance",
    label: "大力×短力臂",
    verdict: "平衡",
    params: { leftForce: 6, leftArm: 0.4, rightForce: 2, rightArm: 1.2 },
  },
] as const satisfies readonly LeverPreset[];

const round4 = (value: number) => Number(value.toFixed(4));
const show = (value: number) => String(Number(value.toFixed(2)));

function assertRange(
  value: number,
  path: string,
  label: string,
  min: number,
  max: number,
) {
  if (!Number.isFinite(value) || value < min || value > max) {
    throw new RangeError(`${label} ${path} 须在 ${min}–${max} 之间`);
  }
}

function relation(left: number, right: number): LeverRelation {
  if (Math.abs(left - right) <= LEVER_LIMITS.tolerance) return "equal";
  return left > right ? "left-greater" : "right-greater";
}

/**
 * 理想水平杠杆的力矩平衡内核。只接受支点两侧竖直向下的作用力，
 * 以 F·l 比较两侧力矩，输出平衡状态与两类高频前概念反例。
 */
export function evaluateLever(params: LeverParams): LeverResult {
  const { leftForce, leftArm, rightForce, rightArm } = params;
  assertRange(
    leftForce,
    "leftForce",
    "左侧力",
    LEVER_LIMITS.force.min,
    LEVER_LIMITS.force.max,
  );
  assertRange(
    leftArm,
    "leftArm",
    "左侧力臂",
    LEVER_LIMITS.arm.min,
    LEVER_LIMITS.arm.max,
  );
  assertRange(
    rightForce,
    "rightForce",
    "右侧力",
    LEVER_LIMITS.force.min,
    LEVER_LIMITS.force.max,
  );
  assertRange(
    rightArm,
    "rightArm",
    "右侧力臂",
    LEVER_LIMITS.arm.min,
    LEVER_LIMITS.arm.max,
  );

  const rawLeftTorque = leftForce * leftArm;
  const rawRightTorque = rightForce * rightArm;
  const rawNetTorque = rawLeftTorque - rawRightTorque;
  const balanced = Math.abs(rawNetTorque) <= LEVER_LIMITS.tolerance;
  const forceRelation = relation(leftForce, rightForce);
  const armRelation = relation(leftArm, rightArm);

  let counterexample: LeverCounterexample = null;
  if (forceRelation === "equal" && armRelation !== "equal" && !balanced) {
    counterexample = "equal-force-unequal-arm";
  } else if (armRelation === "equal" && forceRelation !== "equal" && !balanced) {
    counterexample = "equal-arm-unequal-force";
  }

  const tendency: LeverTendency = balanced
    ? "balanced"
    : rawNetTorque > 0
      ? "left-down"
      : "right-down";
  const leftTorque = round4(rawLeftTorque);
  const rightTorque = round4(rawRightTorque);
  const netTorque = round4(rawNetTorque);
  const torqueDifference = round4(Math.abs(rawNetTorque));

  let summary: string;
  if (balanced) {
    summary =
      forceRelation === "equal" && armRelation === "equal"
        ? `平衡：两侧力与力臂都相等，M=${show(leftTorque)} N·m。`
        : `平衡：${show(leftForce)} N × ${show(leftArm)} m = ${show(rightForce)} N × ${show(rightArm)} m = ${show(leftTorque)} N·m。力与力臂可以不同，但乘积相等。`;
  } else {
    const comparison =
      tendency === "left-down"
        ? `左力矩 ${show(leftTorque)} N·m 大于右力矩 ${show(rightTorque)} N·m，左端有下沉趋势`
        : `右力矩 ${show(rightTorque)} N·m 大于左力矩 ${show(leftTorque)} N·m，右端有下沉趋势`;
    if (counterexample === "equal-force-unequal-arm") {
      summary = `反例：两侧力相等，但力臂不同。${comparison}。`;
    } else if (counterexample === "equal-arm-unequal-force") {
      summary = `反例：两侧力臂相等，但力不同。${comparison}。`;
    } else {
      summary = `比较 F·l：${comparison}。`;
    }
  }

  return {
    leftTorque,
    rightTorque,
    netTorque,
    torqueDifference,
    balanced,
    tendency,
    forceRelation,
    armRelation,
    counterexample,
    summary,
  };
}
