export type CircuitTopology = "series" | "parallel" | "closed";

export interface CircuitOptions {
  topology: CircuitTopology;
  emf: number;
  internalR: number;
  r1: number;
  r2: number;
}

export interface CircuitResult {
  topology: CircuitTopology;
  effectiveR: number;
  current: number;
  terminalVoltage: number;
  outputPower: number;
  efficiency: number;
  maxOutputPower: number | null;
  atMaxPower: boolean;
  summary: string;
}

/**
 * 受限拓扑电路与闭合电路欧姆定律计算：覆盖串/并联等效电阻与闭合电路最大输出功率极值（R=r）。
 */
export function evaluateCircuit(opts: CircuitOptions): CircuitResult {
  const { topology, emf, internalR, r1, r2 } = opts;
  if (topology !== "series" && topology !== "parallel" && topology !== "closed") {
    throw new RangeError("电路拓扑仅支持 series、parallel 或 closed");
  }
  if (!Number.isFinite(emf) || emf < 1 || emf > 24) {
    throw new RangeError("电动势 E 须在 1–24 V 之间");
  }
  if (!Number.isFinite(internalR) || internalR < 0 || internalR > 10) {
    throw new RangeError("电源内阻 r 须在 0–10 Ω 之间");
  }
  if (!Number.isFinite(r1) || r1 < 1 || r1 > 50) {
    throw new RangeError("外电阻 R1 须在 1–50 Ω 之间");
  }
  if (!Number.isFinite(r2) || r2 < 1 || r2 > 50) {
    throw new RangeError("外电阻 R2 须在 1–50 Ω 之间");
  }

  const rUsed = topology === "closed" ? internalR : 0;
  const effectiveR =
    topology === "series"
      ? r1 + r2
      : topology === "parallel"
        ? Number(((r1 * r2) / (r1 + r2)).toFixed(4))
        : r1;

  const totalR = effectiveR + rUsed;
  const current = Number((emf / totalR).toFixed(4));
  const terminalVoltage = Number((current * effectiveR).toFixed(4));
  const outputPower = Number((current * current * effectiveR).toFixed(4));
  const efficiency = Number((effectiveR / totalR).toFixed(4));

  const maxOutputPower =
    topology === "closed" && rUsed > 0
      ? Number(((emf * emf) / (4 * rUsed)).toFixed(4))
      : null;
  const atMaxPower =
    topology === "closed" && rUsed > 0 && Math.abs(effectiveR - rUsed) < 1e-4;

  let summary: string;
  if (topology === "closed") {
    summary = rUsed === 0
      ? `闭合电路（理想电源 r=0）：I=${current.toFixed(2)} A，U=${terminalVoltage.toFixed(2)} V，P_out=${outputPower.toFixed(2)} W；此时不存在随外电阻变化的有限最大功率点。`
      : atMaxPower
        ? `达到最大输出功率：外电阻 R1=${r1} Ω 等于内阻 r=${rUsed} Ω，P_out=${outputPower.toFixed(2)} W，效率 ${(efficiency * 100).toFixed(1)}%。`
        : `闭合电路：I=${current.toFixed(2)} A，U=${terminalVoltage.toFixed(2)} V，P_out=${outputPower.toFixed(2)} W（最大功率在 R1=r=${rUsed} Ω 时为 ${maxOutputPower?.toFixed(2)} W）。`;
  } else if (topology === "parallel") {
    summary = `并联电路：总电阻 R_并=${effectiveR.toFixed(2)} Ω（严格小于任一支路 ${Math.min(r1, r2)} Ω），总电流 ${current.toFixed(2)} A。`;
  } else {
    summary = `串联电路：总电阻 R_串=${effectiveR.toFixed(2)} Ω，电流 ${current.toFixed(2)} A，总功率 ${outputPower.toFixed(2)} W。`;
  }

  return {
    topology,
    effectiveR,
    current,
    terminalVoltage,
    outputPower,
    efficiency,
    maxOutputPower,
    atMaxPower,
    summary,
  };
}

/** 分别计算实际接入的负载，闭合电路模式只使用 R₁。 */
export function circuitLoads(result: CircuitResult, r1: number, r2: number) {
  return (result.topology === "closed" ? [r1] : [r1, r2]).map(resistance => {
    const current = result.topology === "parallel" ? result.terminalVoltage / resistance : result.current;
    return { resistance, current, power: current ** 2 * resistance };
  });
}
