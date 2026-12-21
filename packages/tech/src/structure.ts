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

/**
 * 计算结构稳定性（重心垂线与支撑面关系）及框架抗侧推刚度。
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

  const criticalAngleDeg = Number(
    ((Math.atan(baseWidth / (2 * cgHeight)) * 180) / Math.PI).toFixed(2),
  );
  const marginDeg = Number((criticalAngleDeg - tiltDeg).toFixed(2));
  const tipped = tiltDeg > criticalAngleDeg;
  const rigid = frameType === "truss";
  const shearDeg =
    frameType === "quad" && lateralForce > 0
      ? Number((lateralForce * 0.25).toFixed(2))
      : 0;

  let summary: string;
  if (tipped) {
    summary = `失稳倾倒：倾角 ${tiltDeg.toFixed(1)}° 超过临界角 ${criticalAngleDeg.toFixed(1)}°，重心垂线已落出支撑面。`;
  } else if (!rigid && shearDeg > 0) {
    summary = `未倾倒但发生剪切变形（${shearDeg.toFixed(1)}°）：四边形框架受侧推不稳定，增加斜拉杆构成三角形可消除变形。`;
  } else {
    summary = `结构稳定：临界角 ${criticalAngleDeg.toFixed(1)}°（裕度 +${marginDeg.toFixed(1)}°），${rigid ? "三角形桁架无剪切变形" : "当前无侧向推力"}。`;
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
