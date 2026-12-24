export type FrameType = "quad" | "truss";

export interface StructureOptions {
  frameType: FrameType;
  lateralForce: number;
  baseWidth: number;
  cgHeight: number;
  tiltDeg: number;
}

export interface StructureResult {
  frameType: FrameType;
  criticalAngleDeg: number;
  marginDeg: number;
  tipped: boolean;
  rigid: boolean;
  shearDeg: number;
  summary: string;
}

/** 结构自重 G，单位 N。侧推力 F 水平作用于重心高度 cgH。 */
export const STRUCTURE_SELF_WEIGHT_N = 20;

/**
 * 计算结构稳定性及框架抗侧推刚度。
 * 倾覆力矩模型：
 * 驱动矩 = G * sin(θ) * cgH + F * cos(θ) * cgH
 * 恢复矩 = G * cos(θ) * (baseWidth / 2)
 * 临界角满足 tan(θc) = (G * baseWidth / 2 - F * cgH) / (G * cgH)。
 * 当 F * cgH >= G * baseWidth / 2 时，临界角取 0°，任意倾角均判为倾倒。
 */
export function evaluateStructure(opts: StructureOptions): StructureResult {
  const { frameType, lateralForce, baseWidth, cgHeight, tiltDeg } = opts;
  if (frameType !== "quad" && frameType !== "truss") {
    throw new RangeError("结构类型仅支持 quad 或 truss");
  }
  if (!Number.isFinite(lateralForce) || lateralForce < 0 || lateralForce > 100) {
    throw new RangeError("水平推力须在 0–100 N 之间");
  }
  if (!Number.isFinite(baseWidth) || baseWidth < 20 || baseWidth > 120) {
    throw new RangeError("支撑面宽度须在 20–120 cm 之间");
  }
  if (!Number.isFinite(cgHeight) || cgHeight < 10 || cgHeight > 120) {
    throw new RangeError("重心高度须在 10–120 cm 之间");
  }
  if (!Number.isFinite(tiltDeg) || tiltDeg < 0 || tiltDeg > 45) {
    throw new RangeError("倾斜角须在 0–45° 之间");
  }

  const restoringMoment = STRUCTURE_SELF_WEIGHT_N * (baseWidth / 2);
  const forceMoment = lateralForce * cgHeight;
  const forceDominant = forceMoment >= restoringMoment;
  const criticalAngleDeg = forceDominant
    ? 0
    : Number(
        (
          (Math.atan(
            (restoringMoment - forceMoment) /
              (STRUCTURE_SELF_WEIGHT_N * cgHeight),
          ) *
            180) /
          Math.PI
        ).toFixed(2),
      );
  const marginDeg = Number((criticalAngleDeg - tiltDeg).toFixed(2));
  const tipped = forceDominant || tiltDeg > criticalAngleDeg;
  const rigid = frameType === "truss";
  const shearDeg =
    frameType === "quad" && lateralForce > 0
      ? Number((lateralForce * 0.25).toFixed(2))
      : 0;

  let summary: string;
  if (tipped && forceDominant) {
    summary = `失稳倾倒：侧推力 ${lateralForce.toFixed(1)} N 作用于重心高度，推力倾覆矩已不小于自重恢复矩，临界角为 0°，任意倾角均倾倒。`;
  } else if (tipped) {
    summary = `失稳倾倒：倾角 ${tiltDeg.toFixed(1)}° 超过含侧推力的临界角 ${criticalAngleDeg.toFixed(1)}°，推力与重力驱动矩大于自重恢复矩。`;
  } else if (!rigid && shearDeg > 0) {
    summary = `未倾倒但发生剪切变形（${shearDeg.toFixed(1)}°）：四边形框架受侧推不稳定，增加斜拉杆构成三角形可消除变形；含侧推力的临界角 ${criticalAngleDeg.toFixed(1)}°（裕度 +${marginDeg.toFixed(1)}°）。`;
  } else {
    const criticalBasis =
      lateralForce > 0
        ? `含侧推力 ${lateralForce.toFixed(1)} N 的临界角`
        : "临界角（侧推力 0）";
    summary = `结构稳定：${criticalBasis} ${criticalAngleDeg.toFixed(1)}°（裕度 +${marginDeg.toFixed(1)}°），${rigid ? "三角形桁架无剪切变形" : "当前无侧向推力"}。`;
  }

  return {
    frameType,
    criticalAngleDeg,
    marginDeg,
    tipped,
    rigid,
    shearDeg,
    summary,
  };
}

/** Fit the swept diagonal once so changing tilt never changes the apparent scale. */
export function frameScale(width: number, cgHeight: number) {
  return Math.min(3.9 / Math.hypot(width, cgHeight * 1.25),
    3.55 / Math.hypot(width, cgHeight));
}
