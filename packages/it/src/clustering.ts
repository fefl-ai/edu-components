export interface ClusterPoint {
  id: string;
  x: number;
  y: number;
  cluster?: number;
}

export interface ClusterCenter {
  id: string;
  x: number;
  y: number;
}

export interface ClusterFrame {
  step: number;
  points: (ClusterPoint & { cluster: number })[];
  centers: ClusterCenter[];
  emptyCenters: string[];
  converged: boolean;
}

export const DEFAULT_CLUSTER_POINTS: ClusterPoint[] = [
  { id: "P1", x: 12, y: 18 },
  { id: "P2", x: 18, y: 26 },
  { id: "P3", x: 24, y: 14 },
  { id: "P4", x: 30, y: 24 },
  { id: "P5", x: 68, y: 72 },
  { id: "P6", x: 76, y: 80 },
  { id: "P7", x: 84, y: 66 },
  { id: "P8", x: 90, y: 76 },
  { id: "P9", x: 46, y: 52 },
  { id: "P10", x: 52, y: 44 },
];

export const DEFAULT_CLUSTER_CENTERS: ClusterCenter[] = [
  { id: "C1", x: 20, y: 80 },
  { id: "C2", x: 80, y: 20 },
];

export function assignClusters(
  points: ClusterPoint[],
  centers: ClusterCenter[],
): (ClusterPoint & { cluster: number })[] {
  if (!points.length || !centers.length) {
    throw RangeError("样本点与聚类中心均不能为空");
  }
  return points.map((p) => {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) {
      throw RangeError(`样本点坐标非法: ${p.id}`);
    }
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < centers.length; i++) {
      const c = centers[i];
      if (!Number.isFinite(c.x) || !Number.isFinite(c.y)) {
        throw RangeError(`聚类中心坐标非法: ${c.id}`);
      }
      const d = (p.x - c.x) ** 2 + (p.y - c.y) ** 2;
      if (d < bestDist - 1e-12) {
        bestDist = d;
        bestIdx = i;
      }
    }
    return { ...p, cluster: bestIdx };
  });
}

export function recomputeCenters(
  points: (ClusterPoint & { cluster: number })[],
  centers: ClusterCenter[],
): { centers: ClusterCenter[]; emptyCenters: string[]; maxShift: number } {
  const emptyCenters: string[] = [];
  let maxShift = 0;
  const nextCenters = centers.map((c, idx) => {
    const members = points.filter((p) => p.cluster === idx);
    if (!members.length) {
      // Fixed empty-cluster policy: retain previous center position.
      emptyCenters.push(c.id);
      return { ...c };
    }
    const nx = members.reduce((s, p) => s + p.x, 0) / members.length;
    const ny = members.reduce((s, p) => s + p.y, 0) / members.length;
    const shift = Math.hypot(nx - c.x, ny - c.y);
    if (shift > maxShift) maxShift = shift;
    return { id: c.id, x: nx, y: ny };
  });
  return { centers: nextCenters, emptyCenters, maxShift };
}

export function clusterStep(
  points: ClusterPoint[],
  centers: ClusterCenter[],
  step = 0,
): ClusterFrame {
  const assigned = assignClusters(points, centers);
  const { centers: nextCenters, emptyCenters, maxShift } = recomputeCenters(
    assigned,
    centers,
  );
  const reassigned = assignClusters(assigned, nextCenters);
  return {
    step: step + 1,
    points: reassigned,
    centers: nextCenters,
    emptyCenters,
    converged: maxShift < 1e-9,
  };
}

export function clusterTrace(
  points: ClusterPoint[],
  initialCenters: ClusterCenter[],
  maxSteps = 10,
): ClusterFrame[] {
  const firstAssigned = assignClusters(points, initialCenters);
  const frames: ClusterFrame[] = [
    {
      step: 0,
      points: firstAssigned,
      centers: initialCenters.map((c) => ({ ...c })),
      emptyCenters: initialCenters
        .filter((_, idx) => !firstAssigned.some((p) => p.cluster === idx))
        .map((c) => c.id),
      converged: false,
    },
  ];
  let currPoints: ClusterPoint[] = firstAssigned;
  let currCenters = initialCenters.map((c) => ({ ...c }));
  for (let i = 0; i < maxSteps; i++) {
    const next = clusterStep(currPoints, currCenters, i);
    frames.push(next);
    currPoints = next.points;
    currCenters = next.centers;
    if (next.converged) break;
  }
  return frames;
}
