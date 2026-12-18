import { evaluateExpression } from "./expression.ts";

export interface FlowNode {
  id: string;
  kind: "start" | "assign" | "decision" | "output" | "end";
  label: string;
  x: number;
  y: number;
  varName?: string;
  expr?: string;
}

export interface FlowEdge {
  id: string;
  from: string;
  to: string;
  branch?: "是" | "否";
}

export interface FlowStep {
  step: number;
  nodeId: string;
  edgeId: string | null;
  label: string;
  vars: Record<string, number>;
  out: string[];
  status: "running" | "done" | "limited" | "invalid";
  errorNodeId?: string;
}

export const DEFAULT_FLOW_NODES: FlowNode[] = [
  { id: "N1", kind: "start", label: "开始", x: 90, y: 70 },
  {
    id: "N2",
    kind: "assign",
    label: "i=1, s=0",
    x: 230,
    y: 70,
    varName: "i",
    expr: "1",
  },
  {
    id: "N3",
    kind: "decision",
    label: "i <= limit",
    x: 230,
    y: 165,
    expr: "i <= limit",
  },
  {
    id: "N4",
    kind: "assign",
    label: "s=s+i; i=i+1",
    x: 410,
    y: 165,
    varName: "s",
    expr: "s + i",
  },
  { id: "N5", kind: "output", label: "输出 s", x: 230, y: 255, expr: "s" },
  { id: "N6", kind: "end", label: "结束", x: 410, y: 255 },
];

export const DEFAULT_FLOW_EDGES: FlowEdge[] = [
  { id: "FE1", from: "N1", to: "N2" },
  { id: "FE2", from: "N2", to: "N3" },
  { id: "FE3", from: "N3", to: "N4", branch: "是" },
  { id: "FE4", from: "N4", to: "N3" },
  { id: "FE5", from: "N3", to: "N5", branch: "否" },
  { id: "FE6", from: "N5", to: "N6" },
];

export function validateFlowchart(
  nodes: FlowNode[],
  edges: FlowEdge[],
): { ok: true } | { ok: false; errorNodeId: string; message: string } {
  for (const n of nodes) {
    if (n.kind === "decision") {
      const outs = edges.filter((e) => e.from === n.id);
      if (!outs.some((e) => e.branch === "是")) {
        return {
          ok: false,
          errorNodeId: n.id,
          message: `判断节点 ${n.id}（${n.label}）缺少「是」出口`,
        };
      }
      if (!outs.some((e) => e.branch === "否")) {
        return {
          ok: false,
          errorNodeId: n.id,
          message: `判断节点 ${n.id}（${n.label}）缺少「否」出口`,
        };
      }
    }
  }
  return { ok: true };
}

export function flowchartTrace(
  limit: number,
  budget: number,
  missingFalseBranch = false,
): FlowStep[] {
  if (!Number.isInteger(limit) || limit < 0 || limit > 10) {
    throw RangeError("limit 必须为 0–10 的整数");
  }
  if (!Number.isInteger(budget) || budget < 1 || budget > 30) {
    throw RangeError("步数上限 budget 必须为 1–30 的整数");
  }

  const edges = missingFalseBranch
    ? DEFAULT_FLOW_EDGES.filter((e) => e.id !== "FE5")
    : DEFAULT_FLOW_EDGES;
  const check = validateFlowchart(DEFAULT_FLOW_NODES, edges);
  if (!check.ok) {
    return [
      {
        step: 0,
        nodeId: check.errorNodeId,
        edgeId: null,
        label: check.message,
        vars: { limit },
        out: [],
        status: "invalid",
        errorNodeId: check.errorNodeId,
      },
    ];
  }

  const byId = new Map(DEFAULT_FLOW_NODES.map((n) => [n.id, n]));
  const vars: Record<string, number> = { limit, i: 0, s: 0 };
  const out: string[] = [];
  const frames: FlowStep[] = [];
  let curId = "N1";
  let lastEdgeId: string | null = null;
  let step = 0;

  while (step <= budget) {
    const node = byId.get(curId)!;
    if (node.kind === "end") {
      frames.push({
        step,
        nodeId: node.id,
        edgeId: lastEdgeId,
        label: "到达结束节点",
        vars: { ...vars },
        out: [...out],
        status: "done",
      });
      break;
    }

    if (step === budget) {
      frames.push({
        step,
        nodeId: node.id,
        edgeId: lastEdgeId,
        label: `达到步数上限 (${budget})，停止防止死循环`,
        vars: { ...vars },
        out: [...out],
        status: "limited",
      });
      break;
    }

    if (node.kind === "start") {
      frames.push({
        step,
        nodeId: node.id,
        edgeId: lastEdgeId,
        label: "开始执行流程图",
        vars: { ...vars },
        out: [...out],
        status: "running",
      });
      const edge = edges.find((e) => e.from === node.id)!;
      lastEdgeId = edge.id;
      curId = edge.to;
    } else if (node.kind === "assign") {
      if (node.id === "N2") {
        vars.i = 1;
        vars.s = 0;
      } else {
        const res = evaluateExpression("s + i", vars);
        if (!res.error && typeof res.value === "number") vars.s = res.value;
        const inc = evaluateExpression("i + 1", vars);
        if (!inc.error && typeof inc.value === "number") vars.i = inc.value;
      }
      frames.push({
        step,
        nodeId: node.id,
        edgeId: lastEdgeId,
        label: `执行 ${node.label} → i=${vars.i}, s=${vars.s}`,
        vars: { ...vars },
        out: [...out],
        status: "running",
      });
      const edge = edges.find((e) => e.from === node.id)!;
      lastEdgeId = edge.id;
      curId = edge.to;
    } else if (node.kind === "decision") {
      const res = evaluateExpression(node.expr!, vars);
      const cond = Boolean(res.value);
      const branch = cond ? "是" : "否";
      frames.push({
        step,
        nodeId: node.id,
        edgeId: lastEdgeId,
        label: `判断 ${node.expr} → ${branch}`,
        vars: { ...vars },
        out: [...out],
        status: "running",
      });
      const edge = edges.find((e) => e.from === node.id && e.branch === branch)!;
      lastEdgeId = edge.id;
      curId = edge.to;
    } else if (node.kind === "output") {
      out.push(String(vars.s));
      frames.push({
        step,
        nodeId: node.id,
        edgeId: lastEdgeId,
        label: `输出累加和 s = ${vars.s}`,
        vars: { ...vars },
        out: [...out],
        status: "running",
      });
      const edge = edges.find((e) => e.from === node.id)!;
      lastEdgeId = edge.id;
      curId = edge.to;
    }
    step++;
  }

  return frames;
}
