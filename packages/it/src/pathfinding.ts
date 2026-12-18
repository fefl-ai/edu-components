export interface PathNode {
  id: string;
  label: string;
  x: number;
  y: number;
}

export interface PathEdge {
  id: string;
  from: string;
  to: string;
  weight: number | null;
}

export interface PathStep {
  step: number;
  label: string;
  currentNode: string | null;
  activeEdgeId: string | null;
  visited: string[];
  dist: Record<string, number | null>;
  prev: Record<string, string | null>;
  done: boolean;
  reachable: boolean;
  totalCost: number | null;
  pathNodes: string[];
  pathEdges: string[];
}

export const DEFAULT_PATH_NODES: PathNode[] = [
  { id: "A", label: "A 起点", x: 90, y: 150 },
  { id: "B", label: "B 中转", x: 280, y: 65 },
  { id: "D", label: "D 绕行", x: 280, y: 235 },
  { id: "C", label: "C 终点", x: 470, y: 150 },
];

export const DEFAULT_PATH_EDGES: PathEdge[] = [
  { id: "E_AC", from: "A", to: "C", weight: 9 },
  { id: "E_AB", from: "A", to: "B", weight: 3 },
  { id: "E_BC", from: "B", to: "C", weight: 4 },
  { id: "E_AD", from: "A", to: "D", weight: 2 },
  { id: "E_DC", from: "D", to: "C", weight: 6 },
];

export function dijkstraTrace(
  nodes: PathNode[],
  edges: PathEdge[],
  startId: string,
  goalId: string,
): PathStep[] {
  if (!nodes.length) throw RangeError("节点不能为空");
  const nodeIds = new Set<string>();
  for (const n of nodes) {
    if (!n.id.trim() || nodeIds.has(n.id)) {
      throw RangeError(`节点 ID 无效或重复: ${n.id}`);
    }
    nodeIds.add(n.id);
  }
  if (!nodeIds.has(startId) || !nodeIds.has(goalId)) {
    throw RangeError("起点或终点不存在");
  }
  const edgeIds = new Set<string>();
  for (const e of edges) {
    if (!e.id.trim() || edgeIds.has(e.id)) {
      throw RangeError(`边 ID 无效或重复: ${e.id}`);
    }
    if (!nodeIds.has(e.from) || !nodeIds.has(e.to)) {
      throw RangeError(`边端点不存在: ${e.id}`);
    }
    if (e.weight !== null && (!Number.isFinite(e.weight) || e.weight < 0)) {
      throw RangeError(`边权必须为非负数或断路: ${e.id}`);
    }
    edgeIds.add(e.id);
  }

  const dist: Record<string, number | null> = {};
  const prev: Record<string, string | null> = {};
  const prevEdge: Record<string, string | null> = {};
  for (const n of nodes) {
    dist[n.id] = n.id === startId ? 0 : null;
    prev[n.id] = null;
    prevEdge[n.id] = null;
  }

  const visited = new Set<string>();
  const frames: PathStep[] = [
    {
      step: 0,
      label: `初始化：起点 ${startId} 代价为 0`,
      currentNode: startId,
      activeEdgeId: null,
      visited: [],
      dist: { ...dist },
      prev: { ...prev },
      done: false,
      reachable: false,
      totalCost: null,
      pathNodes: [],
      pathEdges: [],
    },
  ];

  while (visited.size < nodes.length) {
    let u: string | null = null;
    let best = Infinity;
    for (const n of nodes) {
      if (!visited.has(n.id) && dist[n.id] !== null && dist[n.id]! < best) {
        best = dist[n.id]!;
        u = n.id;
      }
    }
    if (u === null) break;
    visited.add(u);

    for (const e of edges) {
      if (e.from !== u || e.weight === null) continue;
      const alt = dist[u]! + e.weight;
      const cur = dist[e.to];
      if (cur === null || alt < cur) {
        dist[e.to] = alt;
        prev[e.to] = u;
        prevEdge[e.to] = e.id;
        frames.push({
          step: frames.length,
          label: `松弛 ${e.from} → ${e.to}（+${e.weight}），更新 ${e.to} = ${alt}`,
          currentNode: u,
          activeEdgeId: e.id,
          visited: [...visited],
          dist: { ...dist },
          prev: { ...prev },
          done: false,
          reachable: false,
          totalCost: null,
          pathNodes: [],
          pathEdges: [],
        });
      }
    }
    if (u === goalId) break;
  }

  const totalCost = dist[goalId];
  const reachable = totalCost !== null;
  const pathNodes: string[] = [];
  const pathEdges: string[] = [];
  if (reachable) {
    let cur: string | null = goalId;
    while (cur !== null) {
      pathNodes.unshift(cur);
      const pe = prevEdge[cur];
      if (pe) pathEdges.unshift(pe);
      cur = prev[cur];
    }
  }

  frames.push({
    step: frames.length,
    label: reachable
      ? `完成：最短路径 ${pathNodes.join(" → ")}，总代价 ${totalCost}`
      : `结束：终点 ${goalId} 不可达`,
    currentNode: reachable ? goalId : null,
    activeEdgeId: null,
    visited: [...visited],
    dist: { ...dist },
    prev: { ...prev },
    done: true,
    reachable,
    totalCost,
    pathNodes,
    pathEdges,
  });

  return frames;
}
