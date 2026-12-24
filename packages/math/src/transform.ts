export const TRANSFORM_GRID_SIZE = 12;
export const TRANSFORM_GRID_MIN = 0;
export const TRANSFORM_GRID_MAX = TRANSFORM_GRID_SIZE - 1;
export const TRANSFORM_ANGLES = [90, 180, 270] as const;
export const TRANSFORM_TRANSLATION_MIN = -TRANSFORM_GRID_MAX;
export const TRANSFORM_TRANSLATION_MAX = TRANSFORM_GRID_MAX;
export const TRANSFORM_VERTEX_MIN = 3;
export const TRANSFORM_VERTEX_MAX = 12;
export const TRANSFORM_DEMO_FRAME_MAX = 2;

export type TransformAngle = (typeof TRANSFORM_ANGLES)[number];
export type TransformDirection = "counterclockwise" | "clockwise";

export interface TransformGridPoint {
  x: number;
  y: number;
}

export interface TransformTranslation {
  dx: number;
  dy: number;
}

export interface TransformParams {
  vertices: TransformGridPoint[];
  rotationCenter: TransformGridPoint;
  angle: TransformAngle;
  direction: TransformDirection;
  translation: TransformTranslation;
}

export interface TransformCorrespondence {
  index: number;
  label: string;
  original: TransformGridPoint;
  rotated: TransformGridPoint;
  image: TransformGridPoint;
}

export interface TransformOutOfBounds {
  stage: "rotated" | "image";
  vertexIndex: number;
  point: TransformGridPoint;
}

export interface TransformBounds {
  rotatedInBounds: boolean;
  imageInBounds: boolean;
  inBounds: boolean;
  outOfBounds: TransformOutOfBounds[];
}

export interface TransformResult {
  originalVertices: TransformGridPoint[];
  rotatedVertices: TransformGridPoint[];
  imageVertices: TransformGridPoint[];
  rotationCenter: TransformGridPoint;
  angle: TransformAngle;
  direction: TransformDirection;
  translation: TransformTranslation;
  correspondences: TransformCorrespondence[];
  correspondenceComplete: boolean;
  areas: {
    before: number;
    rotated: number;
    after: number;
    preserved: boolean;
  };
  bounds: TransformBounds;
}

function normalizeZero(value: number): number {
  return value === 0 ? 0 : value;
}

function point(x: number, y: number): TransformGridPoint {
  return { x: normalizeZero(x), y: normalizeZero(y) };
}

function assertLatticePoint(
  value: unknown,
  path: string,
): asserts value is TransformGridPoint {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new RangeError(`${path} 须为含整数 x、y 的格点`);
  }
  const candidate = value as Record<string, unknown>;
  if (
    !Number.isInteger(candidate.x) ||
    !Number.isInteger(candidate.y)
  ) {
    throw new RangeError(`${path} 的 x、y 须为整数`);
  }
}

function assertGridPoint(
  value: unknown,
  path: string,
): asserts value is TransformGridPoint {
  assertLatticePoint(value, path);
  if (
    value.x < TRANSFORM_GRID_MIN ||
    value.x > TRANSFORM_GRID_MAX ||
    value.y < TRANSFORM_GRID_MIN ||
    value.y > TRANSFORM_GRID_MAX
  ) {
    throw new RangeError(
      `${path} 须落在 ${TRANSFORM_GRID_MIN}–${TRANSFORM_GRID_MAX} 格点范围内`,
    );
  }
}

function assertAngle(value: unknown): asserts value is TransformAngle {
  if (
    !Number.isInteger(value) ||
    !TRANSFORM_ANGLES.includes(value as TransformAngle)
  ) {
    throw new RangeError("angle 须为 90、180 或 270");
  }
}

function assertDirection(value: unknown): asserts value is TransformDirection {
  if (value !== "counterclockwise" && value !== "clockwise") {
    throw new RangeError("direction 须为 counterclockwise 或 clockwise");
  }
}

function assertTranslation(value: unknown): asserts value is TransformTranslation {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new RangeError("translation 须包含整数 dx、dy");
  }
  const candidate = value as Record<string, unknown>;
  if (!Number.isInteger(candidate.dx) || !Number.isInteger(candidate.dy)) {
    throw new RangeError("translation.dx、dy 须为整数");
  }
  if (
    (candidate.dx as number) < TRANSFORM_TRANSLATION_MIN ||
    (candidate.dx as number) > TRANSFORM_TRANSLATION_MAX ||
    (candidate.dy as number) < TRANSFORM_TRANSLATION_MIN ||
    (candidate.dy as number) > TRANSFORM_TRANSLATION_MAX
  ) {
    throw new RangeError(
      `translation.dx、dy 须在 ${TRANSFORM_TRANSLATION_MIN}–${TRANSFORM_TRANSLATION_MAX} 之间`,
    );
  }
}

function cross(
  origin: TransformGridPoint,
  a: TransformGridPoint,
  b: TransformGridPoint,
): number {
  return (a.x - origin.x) * (b.y - origin.y) -
    (a.y - origin.y) * (b.x - origin.x);
}

function onSegment(
  a: TransformGridPoint,
  b: TransformGridPoint,
  target: TransformGridPoint,
): boolean {
  return (
    target.x >= Math.min(a.x, b.x) &&
    target.x <= Math.max(a.x, b.x) &&
    target.y >= Math.min(a.y, b.y) &&
    target.y <= Math.max(a.y, b.y)
  );
}

function segmentsIntersect(
  a: TransformGridPoint,
  b: TransformGridPoint,
  c: TransformGridPoint,
  d: TransformGridPoint,
): boolean {
  const abc = cross(a, b, c);
  const abd = cross(a, b, d);
  const cda = cross(c, d, a);
  const cdb = cross(c, d, b);

  if (abc === 0 && onSegment(a, b, c)) return true;
  if (abd === 0 && onSegment(a, b, d)) return true;
  if (cda === 0 && onSegment(c, d, a)) return true;
  if (cdb === 0 && onSegment(c, d, b)) return true;

  return (
    abc !== 0 &&
    abd !== 0 &&
    cda !== 0 &&
    cdb !== 0 &&
    (abc > 0 ? abd < 0 : abd > 0) &&
    (cda > 0 ? cdb < 0 : cdb > 0)
  );
}

/**
 * 判断顶点序列是否构成面积大于 0 的简单多边形。
 * 相邻点重复、边反向重叠、非相邻边相交或共线退化均返回 false。
 */
export function isSimplePolygon(
  vertices: readonly TransformGridPoint[],
): boolean {
  if (vertices.length < TRANSFORM_VERTEX_MIN) return false;
  for (const current of vertices) {
    if (
      !Number.isInteger(current.x) ||
      !Number.isInteger(current.y) ||
      current.x < TRANSFORM_GRID_MIN ||
      current.x > TRANSFORM_GRID_MAX ||
      current.y < TRANSFORM_GRID_MIN ||
      current.y > TRANSFORM_GRID_MAX
    ) {
      return false;
    }
  }

  const count = vertices.length;
  for (let index = 0; index < count; index += 1) {
    const current = vertices[index];
    const next = vertices[(index + 1) % count];
    if (current.x === next.x && current.y === next.y) return false;
  }

  for (let index = 0; index < count; index += 1) {
    const previous = vertices[(index - 1 + count) % count];
    const current = vertices[index];
    const next = vertices[(index + 1) % count];
    const inX = current.x - previous.x;
    const inY = current.y - previous.y;
    const outX = next.x - current.x;
    const outY = next.y - current.y;
    const turn = inX * outY - inY * outX;
    const dot = inX * outX + inY * outY;
    if (turn === 0 && dot < 0) return false;
  }

  for (let first = 0; first < count; first += 1) {
    const a = vertices[first];
    const b = vertices[(first + 1) % count];
    for (let second = first + 1; second < count; second += 1) {
      if (second === first + 1 || (first === 0 && second === count - 1)) {
        continue;
      }
      const c = vertices[second];
      const d = vertices[(second + 1) % count];
      if (segmentsIntersect(a, b, c, d)) return false;
    }
  }

  return polygonArea(vertices) > 0;
}

/** 使用鞋带公式返回多边形的精确面积（整数顶点可为半整数）。 */
export function polygonArea(vertices: readonly TransformGridPoint[]): number {
  let twice = 0;
  for (let index = 0; index < vertices.length; index += 1) {
    const current = vertices[index];
    const next = vertices[(index + 1) % vertices.length];
    twice += current.x * next.y - next.x * current.y;
  }
  return Math.abs(twice) / 2;
}

function quarterTurns(
  angle: TransformAngle,
  direction: TransformDirection,
): number {
  const steps = angle / 90;
  return direction === "clockwise" ? (4 - steps) % 4 : steps;
}

/** 绕整数格点旋转 90° 的整数倍，始终输出整数格点坐标。 */
export function rotateGridPoint(
  source: TransformGridPoint,
  center: TransformGridPoint,
  angle: TransformAngle,
  direction: TransformDirection,
): TransformGridPoint {
  assertLatticePoint(source, "point");
  assertLatticePoint(center, "center");
  assertAngle(angle);
  assertDirection(direction);

  const rx = source.x - center.x;
  const ry = source.y - center.y;
  switch (quarterTurns(angle, direction)) {
    case 1:
      return point(center.x - ry, center.y + rx);
    case 2:
      return point(center.x - rx, center.y - ry);
    case 3:
      return point(center.x + ry, center.y - rx);
    default:
      return point(source.x, source.y);
  }
}

export function translateGridPoint(
  source: TransformGridPoint,
  translation: TransformTranslation,
): TransformGridPoint {
  assertLatticePoint(source, "point");
  if (
    !Number.isInteger(translation.dx) ||
    !Number.isInteger(translation.dy)
  ) {
    throw new RangeError("translation.dx、dy 须为整数");
  }
  return point(source.x + translation.dx, source.y + translation.dy);
}

export function isPointInTransformGrid(pointValue: TransformGridPoint): boolean {
  return (
    Number.isInteger(pointValue.x) &&
    Number.isInteger(pointValue.y) &&
    pointValue.x >= TRANSFORM_GRID_MIN &&
    pointValue.x <= TRANSFORM_GRID_MAX &&
    pointValue.y >= TRANSFORM_GRID_MIN &&
    pointValue.y <= TRANSFORM_GRID_MAX
  );
}

function validateTransformParams(
  input: TransformParams,
): asserts input is TransformParams {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new RangeError("方格变换须提供完整参数对象");
  }
  if (
    !Array.isArray(input.vertices) ||
    input.vertices.length < TRANSFORM_VERTEX_MIN ||
    input.vertices.length > TRANSFORM_VERTEX_MAX
  ) {
    throw new RangeError(
      `vertices 须为 ${TRANSFORM_VERTEX_MIN}–${TRANSFORM_VERTEX_MAX} 个顶点的数组`,
    );
  }
  input.vertices.forEach((item, index) => {
    assertGridPoint(item, `vertices.${index}`);
  });
  assertGridPoint(input.rotationCenter, "rotationCenter");
  assertAngle(input.angle);
  assertDirection(input.direction);
  assertTranslation(input.translation);
  if (!isSimplePolygon(input.vertices)) {
    throw new RangeError("vertices 须按边界顺序组成面积大于 0 的简单多边形");
  }
}

function clonePoint(source: TransformGridPoint): TransformGridPoint {
  return { x: source.x, y: source.y };
}

/**
 * 固定按“绕格点旋转 → 整数平移”计算图形运动，并返回对应顶点、精确面积与越界诊断。
 */
export function evaluateTransform(input: TransformParams): TransformResult {
  validateTransformParams(input);

  const originalVertices = input.vertices.map(clonePoint);
  const rotatedVertices = originalVertices.map((current) =>
    rotateGridPoint(
      current,
      input.rotationCenter,
      input.angle,
      input.direction,
    ),
  );
  const imageVertices = rotatedVertices.map((current) =>
    translateGridPoint(current, input.translation),
  );

  const correspondences: TransformCorrespondence[] = originalVertices.map(
    (original, index) => ({
      index,
      label: String.fromCharCode(65 + index),
      original: clonePoint(original),
      rotated: clonePoint(rotatedVertices[index]),
      image: clonePoint(imageVertices[index]),
    }),
  );

  const outOfBounds: TransformOutOfBounds[] = [];
  rotatedVertices.forEach((current, vertexIndex) => {
    if (!isPointInTransformGrid(current)) {
      outOfBounds.push({
        stage: "rotated",
        vertexIndex,
        point: clonePoint(current),
      });
    }
  });
  imageVertices.forEach((current, vertexIndex) => {
    if (!isPointInTransformGrid(current)) {
      outOfBounds.push({
        stage: "image",
        vertexIndex,
        point: clonePoint(current),
      });
    }
  });

  const rotatedInBounds = !outOfBounds.some((item) => item.stage === "rotated");
  const imageInBounds = !outOfBounds.some((item) => item.stage === "image");
  const before = polygonArea(originalVertices);
  const rotated = polygonArea(rotatedVertices);
  const after = polygonArea(imageVertices);

  return {
    originalVertices,
    rotatedVertices,
    imageVertices,
    rotationCenter: clonePoint(input.rotationCenter),
    angle: input.angle,
    direction: input.direction,
    translation: {
      dx: input.translation.dx,
      dy: input.translation.dy,
    },
    correspondences,
    correspondenceComplete:
      correspondences.length === originalVertices.length &&
      correspondences.every(
        (item, index) =>
          item.index === index &&
          item.label === String.fromCharCode(65 + index),
      ),
    areas: {
      before,
      rotated,
      after,
      preserved: before === rotated && rotated === after,
    },
    bounds: {
      rotatedInBounds,
      imageInBounds,
      inBounds: rotatedInBounds && imageInBounds,
      outOfBounds,
    },
  };
}
