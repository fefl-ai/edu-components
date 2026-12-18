export type LogicGateKind = "AND" | "OR" | "NOT" | "XOR" | "HALF_ADDER";

export interface GateTruthRow {
  a: 0 | 1;
  b: 0 | 1;
  out: 0 | 1;
  carry?: 0 | 1;
}

export interface CpuStep {
  step: number;
  phase: "fetch" | "decode" | "execute";
  pc: number;
  ir: string;
  r1: number;
  r2: number;
  label: string;
}

export function evaluateLogicGate(
  gate: LogicGateKind,
  a: 0 | 1,
  b: 0 | 1,
): { out: 0 | 1; carry: 0 | 1; table: GateTruthRow[] } {
  const calc = (x: 0 | 1, y: 0 | 1): { out: 0 | 1; carry: 0 | 1 } => {
    if (gate === "AND") return { out: x && y ? 1 : 0, carry: 0 };
    if (gate === "OR") return { out: x || y ? 1 : 0, carry: 0 };
    if (gate === "NOT") return { out: x ? 0 : 1, carry: 0 };
    if (gate === "XOR") return { out: x !== y ? 1 : 0, carry: 0 };
    return { out: x !== y ? 1 : 0, carry: x && y ? 1 : 0 };
  };
  const inputs: [0 | 1, 0 | 1][] =
    gate === "NOT"
      ? [
          [0, 0],
          [1, 0],
        ]
      : [
          [0, 0],
          [0, 1],
          [1, 0],
          [1, 1],
        ];
  const table: GateTruthRow[] = inputs.map(([x, y]) => {
    const r = calc(x, y);
    return gate === "HALF_ADDER" ? { a: x, b: y, out: r.out, carry: r.carry } : { a: x, b: y, out: r.out };
  });
  const cur = calc(a, b);
  return { out: cur.out, carry: cur.carry, table };
}

export function cpuCycleTrace(r1Init = 3, r2Init = 5): CpuStep[] {
  return [
    {
      step: 0,
      phase: "fetch",
      pc: 1,
      ir: "ADD R1, R2",
      r1: r1Init,
      r2: r2Init,
      label: "取指 (Fetch)：按 PC=0 从内存读取指令 ADD R1, R2 放入 IR，PC 递增为 1",
    },
    {
      step: 1,
      phase: "decode",
      pc: 1,
      ir: "ADD R1, R2",
      r1: r1Init,
      r2: r2Init,
      label: `译码 (Decode)：控制器解析操作码 ADD 与操作数 R1(${r1Init})、R2(${r2Init})`,
    },
    {
      step: 2,
      phase: "execute",
      pc: 1,
      ir: "ADD R1, R2",
      r1: r1Init + r2Init,
      r2: r2Init,
      label: `执行 (Execute)：ALU 计算 ${r1Init} + ${r2Init} = ${r1Init + r2Init} 并写回 R1`,
    },
  ];
}
