export interface WorkflowTaskInput {
  id: string;
  label: string;
  duration: number;
  deps: string[];
}

export interface WorkflowTaskResult extends WorkflowTaskInput {
  es: number;
  ef: number;
  ls: number;
  lf: number;
  float: number;
  critical: boolean;
}

export interface WorkflowResult {
  tasks: WorkflowTaskResult[];
  totalDuration: number;
  criticalIds: string[];
  summary: string;
}

/**
 * 执行工序拓扑排序与关键路径计算（CPM），检测环路与无效依赖。
 */
export function evaluateWorkflow(opts: {
  tasks: WorkflowTaskInput[];
}): WorkflowResult {
  const { tasks } = opts;
  if (!Array.isArray(tasks) || tasks.length < 2 || tasks.length > 10) {
    throw new RangeError("工序数量须在 2–10 项之间");
  }

  const byId = new Map<string, WorkflowTaskInput>();
  for (const t of tasks) {
    if (!t.id.trim() || !t.label.trim()) {
      throw new RangeError("工序 ID 与名称不能为空");
    }
    if (byId.has(t.id)) {
      throw new RangeError(`工序 ID 重复: ${t.id}`);
    }
    if (!Number.isInteger(t.duration) || t.duration < 1 || t.duration > 60) {
      throw new RangeError(`工序 ${t.id} 耗时须为 1–60 的整数`);
    }
    byId.set(t.id, t);
  }

  const inDegree = new Map<string, number>();
  const children = new Map<string, string[]>();
  for (const t of tasks) {
    inDegree.set(t.id, 0);
    children.set(t.id, []);
  }

  for (const t of tasks) {
    for (const dep of t.deps) {
      if (!byId.has(dep)) {
        throw new RangeError(`工序 ${t.id} 引用了不存在的前置工序: ${dep}`);
      }
      if (dep === t.id) {
        throw new RangeError(`工序 ${t.id} 不能依赖自身`);
      }
      inDegree.set(t.id, (inDegree.get(t.id) ?? 0) + 1);
      children.get(dep)!.push(t.id);
    }
  }

  const queue: string[] = [];
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) queue.push(id);
  }

  const topo: string[] = [];
  while (queue.length > 0) {
    const id = queue.shift()!;
    topo.push(id);
    for (const next of children.get(id)!) {
      const deg = (inDegree.get(next) ?? 0) - 1;
      inDegree.set(next, deg);
      if (deg === 0) queue.push(next);
    }
  }

  if (topo.length !== tasks.length) {
    throw new RangeError("流程存在循环依赖，无法完成拓扑排序");
  }

  const esMap = new Map<string, number>();
  const efMap = new Map<string, number>();
  for (const id of topo) {
    const t = byId.get(id)!;
    const es = t.deps.length
      ? Math.max(...t.deps.map((d) => efMap.get(d)!))
      : 0;
    const ef = es + t.duration;
    esMap.set(id, es);
    efMap.set(id, ef);
  }

  const totalDuration = Math.max(...Array.from(efMap.values()));

  const lsMap = new Map<string, number>();
  const lfMap = new Map<string, number>();
  for (let i = topo.length - 1; i >= 0; i--) {
    const id = topo[i];
    const t = byId.get(id)!;
    const nextIds = children.get(id)!;
    const lf = nextIds.length
      ? Math.min(...nextIds.map((nid) => lsMap.get(nid)!))
      : totalDuration;
    const ls = lf - t.duration;
    lfMap.set(id, lf);
    lsMap.set(id, ls);
  }

  const results: WorkflowTaskResult[] = tasks.map((t) => {
    const es = esMap.get(t.id)!;
    const ef = efMap.get(t.id)!;
    const ls = lsMap.get(t.id)!;
    const lf = lfMap.get(t.id)!;
    const float = ls - es;
    return {
      ...t,
      es,
      ef,
      ls,
      lf,
      float,
      critical: float === 0,
    };
  });

  const criticalIds = results
    .filter((r) => r.critical)
    .sort((a, b) => a.es - b.es)
    .map((r) => r.id);
  const summary = `总工期 ${totalDuration} 分钟 · 关键路径：${criticalIds.join(" → ")}（缩短非关键工序无法缩短总工期）。`;

  return {
    tasks: results,
    totalDuration,
    criticalIds,
    summary,
  };
}
