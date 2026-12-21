export interface SimpsonGroupInput {
  label: string;
  aSuccess: number;
  aTotal: number;
  bSuccess: number;
  bTotal: number;
}

export interface SimpsonGroupResult extends SimpsonGroupInput {
  aRate: number;
  bRate: number;
  winner: "A" | "B" | "tie";
}

export interface SimpsonResult {
  groups: [SimpsonGroupResult, SimpsonGroupResult];
  combined: {
    aSuccess: number;
    aTotal: number;
    bSuccess: number;
    bTotal: number;
    aRate: number;
    bRate: number;
    winner: "A" | "B" | "tie";
  };
  paradox: boolean;
  summary: string;
}

function validateGroup(g: SimpsonGroupInput, idx: number): SimpsonGroupResult {
  if (!g.label.trim()) {
    throw new RangeError(`第 ${idx + 1} 组名称不能为空`);
  }
  for (const [name, val] of [
    ["aTotal", g.aTotal],
    ["bTotal", g.bTotal],
  ] as const) {
    if (!Number.isInteger(val) || val < 1) {
      throw new RangeError(`${g.label} 的 ${name} 须为正整数`);
    }
  }
  if (!Number.isInteger(g.aSuccess) || g.aSuccess < 0 || g.aSuccess > g.aTotal) {
    throw new RangeError(`${g.label} 的 aSuccess 须在 0–${g.aTotal} 之间`);
  }
  if (!Number.isInteger(g.bSuccess) || g.bSuccess < 0 || g.bSuccess > g.bTotal) {
    throw new RangeError(`${g.label} 的 bSuccess 须在 0–${g.bTotal} 之间`);
  }
  const aRate = g.aSuccess / g.aTotal;
  const bRate = g.bSuccess / g.bTotal;
  const winner =
    Math.abs(aRate - bRate) < 1e-12 ? "tie" : aRate > bRate ? "A" : "B";
  return { ...g, aRate, bRate, winner };
}

/**
 * 计算辛普森悖论分组与合并成功率，并检测是否存在方向反转。
 */
export function evaluateSimpson(opts: {
  groups: [SimpsonGroupInput, SimpsonGroupInput];
}): SimpsonResult {
  if (!Array.isArray(opts.groups) || opts.groups.length !== 2) {
    throw new RangeError("辛普森悖论实验须提供恰好 2 个分组");
  }
  const g1 = validateGroup(opts.groups[0], 0);
  const g2 = validateGroup(opts.groups[1], 1);

  const aSuccess = g1.aSuccess + g2.aSuccess;
  const aTotal = g1.aTotal + g2.aTotal;
  const bSuccess = g1.bSuccess + g2.bSuccess;
  const bTotal = g1.bTotal + g2.bTotal;
  const aRate = aSuccess / aTotal;
  const bRate = bSuccess / bTotal;
  const combinedWinner =
    Math.abs(aRate - bRate) < 1e-12 ? "tie" : aRate > bRate ? "A" : "B";

  const bothA = g1.winner === "A" && g2.winner === "A";
  const bothB = g1.winner === "B" && g2.winner === "B";
  const paradox =
    (bothA && combinedWinner === "B") || (bothB && combinedWinner === "A");

  const pct = (r: number) => `${(r * 100).toFixed(1)}%`;
  const summary = paradox
    ? `触发辛普森悖论：两组内均为方案 ${g1.winner} 胜出（${pct(g1.aRate)} vs ${pct(g1.bRate)}，${pct(g2.aRate)} vs ${pct(g2.bRate)}），但因样本权重倒挂，合并后变为方案 ${combinedWinner} 胜出（${pct(aRate)} vs ${pct(bRate)}）。`
    : `未触发反转：合并后方案 ${combinedWinner} 占优（A ${pct(aRate)} vs B ${pct(bRate)}）。`;

  return {
    groups: [g1, g2],
    combined: {
      aSuccess,
      aTotal,
      bSuccess,
      bTotal,
      aRate,
      bRate,
      winner: combinedWinner,
    },
    paradox,
    summary,
  };
}
