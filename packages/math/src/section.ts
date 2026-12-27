export type SectionPoint = [number, number, number];
export type SectionPoint2 = [number, number];

export interface SectionParams {
  yaw: number;
  pitch: number;
  offset: number;
}

export interface SectionPreset {
  label: string;
  detail: string;
  params: SectionParams;
}

export interface SectionModel extends SectionParams {
  normal: SectionPoint;
  u: SectionPoint;
  v: SectionPoint;
  planePoint: SectionPoint;
  vertices: SectionPoint[];
  polygon: SectionPoint2[];
  sides: number[];
  angles: number[];
  sideCount: number;
  regular: boolean;
  shapeName: string;
  perimeter: number;
  area: number;
}

export const SECTION_CUBE_HALF = 2;
export const SECTION_DEMO_FRAME_MAX = 3;
const EPSILON = 1e-8;
const REGULAR_HEX_PITCH = (Math.acos(1 / Math.sqrt(3)) * 180) / Math.PI;

export const SECTION_CUBE_CORNERS: readonly SectionPoint[] = [
  [-2, -2, -2],
  [2, -2, -2],
  [2, 2, -2],
  [-2, 2, -2],
  [-2, -2, 2],
  [2, -2, 2],
  [2, 2, 2],
  [-2, 2, 2],
];

export const SECTION_CUBE_EDGES: readonly (readonly [number, number])[] = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 0],
  [4, 5],
  [5, 6],
  [6, 7],
  [7, 4],
  [0, 4],
  [1, 5],
  [2, 6],
  [3, 7],
];

export const SECTION_PRESETS: readonly SectionPreset[] = [
  {
    label: "三角形",
    detail: "靠近一个顶点，平面只截到三条棱。",
    params: { yaw: 45, pitch: REGULAR_HEX_PITCH, offset: 1.9 },
  },
  {
    label: "四边形",
    detail: "平面垂直于一条棱，截面仍可是正方形。",
    params: { yaw: 0, pitch: 90, offset: 0 },
  },
  {
    label: "五边形",
    detail: "倾斜并平移后，平面与五条棱相交。",
    params: { yaw: 25, pitch: 35, offset: 0.5 },
  },
  {
    label: "正六边形",
    detail: "过中心且垂直于体对角线，六边等长、各角 120°。",
    params: { yaw: 45, pitch: REGULAR_HEX_PITCH, offset: 0 },
  },
];

export const SECTION_DEFAULT: SectionParams = {
  ...SECTION_PRESETS[SECTION_DEMO_FRAME_MAX].params,
};

function dot(a: SectionPoint, b: SectionPoint) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross(a: SectionPoint, b: SectionPoint): SectionPoint {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function normalize(vector: SectionPoint): SectionPoint {
  const length = Math.hypot(...vector);
  return [vector[0] / length, vector[1] / length, vector[2] / length];
}

function distance3(a: SectionPoint, b: SectionPoint) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

function validateParams(params: SectionParams) {
  if (
    !params ||
    Object.keys(params).some((key) => !Object.hasOwn(SECTION_DEFAULT, key)) ||
    !Number.isFinite(params.yaw) ||
    params.yaw < 0 ||
    params.yaw > 360 ||
    !Number.isFinite(params.pitch) ||
    params.pitch < 0 ||
    params.pitch > 90 ||
    !Number.isFinite(params.offset) ||
    params.offset < -2 ||
    params.offset > 2
  ) {
    throw new RangeError("方位角限 0–360°，法向倾角限 0–90°，平移限 -2–2 cm");
  }
}

export function isSectionDemoParams(frame: number, params: SectionParams) {
  if (
    !Number.isInteger(frame) ||
    frame < 0 ||
    frame > SECTION_DEMO_FRAME_MAX ||
    !params
  )
    return false;
  const expected = SECTION_PRESETS[frame].params;
  return (Object.keys(expected) as (keyof SectionParams)[]).every(
    (key) => Math.abs(params[key] - expected[key]) < 1e-4,
  );
}

export function projectSectionPoint(
  model: Pick<SectionModel, "planePoint" | "u" | "v">,
  point: SectionPoint,
): SectionPoint2 {
  const relative: SectionPoint = [
    point[0] - model.planePoint[0],
    point[1] - model.planePoint[1],
    point[2] - model.planePoint[2],
  ];
  return [dot(relative, model.u), dot(relative, model.v)];
}

function shapeName(sideCount: number, regular: boolean) {
  if (sideCount === 3) return regular ? "正三角形" : "三角形";
  if (sideCount === 4) return regular ? "正方形" : "四边形";
  if (sideCount === 5) return regular ? "正五边形" : "五边形";
  if (sideCount === 6) return regular ? "正六边形" : "六边形";
  return `${sideCount}边形`;
}

export function sectionCube(params: SectionParams): SectionModel {
  validateParams(params);
  const yaw = (params.yaw * Math.PI) / 180;
  const pitch = (params.pitch * Math.PI) / 180;
  const normal: SectionPoint = [
    Math.sin(pitch) * Math.cos(yaw),
    Math.cos(pitch),
    Math.sin(pitch) * Math.sin(yaw),
  ];
  const planePoint: SectionPoint = [
    normal[0] * params.offset,
    normal[1] * params.offset,
    normal[2] * params.offset,
  ];
  const reference: SectionPoint =
    Math.abs(normal[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = normalize(cross(reference, normal));
  const v = cross(normal, u);

  const distances = SECTION_CUBE_CORNERS.map(
    (corner) => dot(corner, normal) - params.offset,
  );
  const vertices: SectionPoint[] = [];
  const add = (point: SectionPoint) => {
    if (vertices.every((existing) => distance3(existing, point) > 1e-7))
      vertices.push(point);
  };

  for (const [index, corner] of SECTION_CUBE_CORNERS.entries()) {
    if (Math.abs(distances[index]) <= EPSILON)
      add([corner[0], corner[1], corner[2]]);
  }
  for (const [start, end] of SECTION_CUBE_EDGES) {
    const a = SECTION_CUBE_CORNERS[start];
    const b = SECTION_CUBE_CORNERS[end];
    const da = distances[start];
    const db = distances[end];
    if ((da < -EPSILON && db > EPSILON) || (da > EPSILON && db < -EPSILON)) {
      const t = da / (da - db);
      add([
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t,
        a[2] + (b[2] - a[2]) * t,
      ]);
    }
  }
  if (vertices.length < 3) throw new RangeError("当前平面未截出有效多边形");

  const plane = { planePoint, u, v };
  const projected = vertices.map((vertex) =>
    projectSectionPoint(plane, vertex),
  );
  const rawCenter: SectionPoint2 = [
    projected.reduce((sum, point) => sum + point[0], 0) / projected.length,
    projected.reduce((sum, point) => sum + point[1], 0) / projected.length,
  ];
  const order = projected
    .map((point, index) => ({
      index,
      angle: Math.atan2(point[1] - rawCenter[1], point[0] - rawCenter[0]),
    }))
    .sort((a, b) => a.angle - b.angle)
    .map((entry) => entry.index);
  const orderedVertices = order.map((index) => vertices[index]);
  const orderedProjected = order.map((index) => projected[index]);
  const polygon = orderedProjected.map((point): SectionPoint2 => [
    point[0] - rawCenter[0],
    point[1] - rawCenter[1],
  ]);
  const sideCount = polygon.length;
  const sides = polygon.map((point, index) => {
    const next = polygon[(index + 1) % sideCount];
    return Math.hypot(next[0] - point[0], next[1] - point[1]);
  });
  const angles = polygon.map((point, index) => {
    const previous = polygon[(index - 1 + sideCount) % sideCount];
    const next = polygon[(index + 1) % sideCount];
    const ax = previous[0] - point[0];
    const ay = previous[1] - point[1];
    const bx = next[0] - point[0];
    const by = next[1] - point[1];
    const cosine = Math.max(
      -1,
      Math.min(
        1,
        (ax * bx + ay * by) / Math.hypot(ax, ay) / Math.hypot(bx, by),
      ),
    );
    return (Math.acos(cosine) * 180) / Math.PI;
  });
  let doubleArea = 0;
  for (let index = 0; index < sideCount; index += 1) {
    const current = polygon[index];
    const next = polygon[(index + 1) % sideCount];
    doubleArea += current[0] * next[1] - next[0] * current[1];
  }
  const area = Math.abs(doubleArea) / 2;
  const perimeter = sides.reduce((sum, side) => sum + side, 0);
  const averageSide = perimeter / sideCount;
  const expectedAngle = ((sideCount - 2) * 180) / sideCount;
  const regular =
    sides.every(
      (side) =>
        Math.abs(side - averageSide) <= Math.max(1e-6, averageSide * 1e-4),
    ) && angles.every((angle) => Math.abs(angle - expectedAngle) <= 0.015);

  return {
    ...params,
    normal,
    u,
    v,
    planePoint,
    vertices: orderedVertices,
    polygon,
    sides,
    angles,
    sideCount,
    regular,
    shapeName: shapeName(sideCount, regular),
    perimeter,
    area,
  };
}
