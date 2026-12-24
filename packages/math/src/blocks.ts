import { rangeError, type EduError } from "@cleverfengliang/core/errors";

export const BLOCKS_GRID_SIZE = 4;
export const BLOCKS_COORD_MIN = 0;
export const BLOCKS_COORD_MAX = BLOCKS_GRID_SIZE - 1;
export const BLOCKS_CUBE_MIN = 1;
export const BLOCKS_CUBE_MAX = 24;
export const BLOCKS_DEMO_FRAME_MAX = 3;

export interface BlocksCube {
  x: number;
  y: number;
  z: number;
}

export interface BlocksParams {
  cubes: BlocksCube[];
}

export interface BlocksFrontCell {
  x: number;
  z: number;
}

export interface BlocksSideCell {
  y: number;
  z: number;
}

export interface BlocksTopCell {
  x: number;
  y: number;
}

export interface BlocksProjections {
  front: BlocksFrontCell[];
  side: BlocksSideCell[];
  top: BlocksTopCell[];
}

export interface BlocksResult extends BlocksProjections {
  cubes: BlocksCube[];
  counts: {
    cubes: number;
    front: number;
    side: number;
    top: number;
  };
  projectionsWithinCubeCount: boolean;
}

export interface BlocksComparison {
  sameFront: boolean;
  sameSide: boolean;
  sameTop: boolean;
  frontSameButTopDifferent: boolean;
}

export interface BlocksEditResult {
  ok: boolean;
  cubes: BlocksCube[];
  error?: EduError;
}

export type BlocksEditAction = "add" | "remove";
export type BlocksView2D = "front" | "side" | "top";

export const BLOCKS_DEFAULT_CUBES: readonly BlocksCube[] = [
  { x: 0, y: 1, z: 0 },
  { x: 1, y: 1, z: 0 },
  { x: 2, y: 1, z: 0 },
  { x: 0, y: 1, z: 1 },
  { x: 0, y: 1, z: 2 },
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function cloneCube(cube: BlocksCube): BlocksCube {
  return { x: cube.x, y: cube.y, z: cube.z };
}

export function sameBlocksCube(
  first: BlocksCube,
  second: BlocksCube,
): boolean {
  return (
    first.x === second.x &&
    first.y === second.y &&
    first.z === second.z
  );
}

export function isBlocksCube(value: unknown): value is BlocksCube {
  if (!isRecord(value)) return false;
  return (["x", "y", "z"] as const).every((axis) => {
    const coordinate = value[axis];
    return (
      Number.isInteger(coordinate) &&
      (coordinate as number) >= BLOCKS_COORD_MIN &&
      (coordinate as number) <= BLOCKS_COORD_MAX
    );
  });
}

export function validateBlockCubes(
  value: unknown,
  path = "cubes",
): EduError | null {
  if (!Array.isArray(value)) {
    return rangeError(path, "须为方块坐标数组", {
      expected: {
        type: "array",
        item: { x: "0–3 整数", y: "0–3 整数", z: "0–3 整数" },
      },
      received: value,
      hint: `把 ${path} 改为 1–${BLOCKS_CUBE_MAX} 个 {x,y,z} 坐标`,
    });
  }
  if (value.length < BLOCKS_CUBE_MIN) {
    return rangeError(path, `至少需要 ${BLOCKS_CUBE_MIN} 个方块`, {
      expected: { minLength: BLOCKS_CUBE_MIN },
      received: value,
      hint: `在 ${path} 中加入至少 1 个格点坐标`,
    });
  }
  if (value.length > BLOCKS_CUBE_MAX) {
    return rangeError(path, `不能超过 ${BLOCKS_CUBE_MAX} 个方块`, {
      expected: { maxLength: BLOCKS_CUBE_MAX },
      received: value,
      hint: `移除多余方块，使 ${path} 长度不超过 ${BLOCKS_CUBE_MAX}`,
    });
  }

  const seen = new Set<string>();
  for (let index = 0; index < value.length; index += 1) {
    const itemPath = `${path}[${index}]`;
    const candidate = value[index] as unknown;
    if (!isRecord(candidate)) {
      return rangeError(itemPath, "须为含 x、y、z 的坐标对象", {
        expected: { type: "object", required: ["x", "y", "z"] },
        received: candidate,
        hint: `把 ${itemPath} 改为 {x: 0–3, y: 0–3, z: 0–3} 的整数坐标`,
      });
    }
    for (const axis of ["x", "y", "z"] as const) {
      const coordinate = candidate[axis];
      if (
        !Number.isInteger(coordinate) ||
        (coordinate as number) < BLOCKS_COORD_MIN ||
        (coordinate as number) > BLOCKS_COORD_MAX
      ) {
        return rangeError(
          `${itemPath}.${axis}`,
          `须为 ${BLOCKS_COORD_MIN}–${BLOCKS_COORD_MAX} 的整数`,
          {
            expected: { min: BLOCKS_COORD_MIN, max: BLOCKS_COORD_MAX },
            received: coordinate,
            hint: `把 ${itemPath}.${axis} 改为 ${BLOCKS_COORD_MIN}–${BLOCKS_COORD_MAX} 内的整数`,
          },
        );
      }
    }
    const cube = candidate as unknown as BlocksCube;
    const key = `${cube.x},${cube.y},${cube.z}`;
    if (seen.has(key)) {
      return rangeError(itemPath, "与前面的方块坐标重复", {
        expected: { unique: true },
        received: cloneCube(cube),
        hint: `删除 ${itemPath}，或把它改到尚未占用的格点`,
      });
    }
    seen.add(key);
  }
  return null;
}

function buildProjections(cubes: readonly BlocksCube[]): BlocksProjections {
  const frontMap = new Map<string, BlocksFrontCell>();
  const sideMap = new Map<string, BlocksSideCell>();
  const topMap = new Map<string, BlocksTopCell>();

  for (const cube of cubes) {
    frontMap.set(`${cube.x},${cube.z}`, { x: cube.x, z: cube.z });
    sideMap.set(`${cube.y},${cube.z}`, { y: cube.y, z: cube.z });
    topMap.set(`${cube.x},${cube.y}`, { x: cube.x, y: cube.y });
  }

  return {
    front: [...frontMap.values()].sort(
      (first, second) => first.x - second.x || first.z - second.z,
    ),
    side: [...sideMap.values()].sort(
      (first, second) => first.y - second.y || first.z - second.z,
    ),
    top: [...topMap.values()].sort(
      (first, second) => first.x - second.x || first.y - second.y,
    ),
  };
}

export function projectBlocks(
  cubes: readonly BlocksCube[],
): BlocksProjections {
  const error = validateBlockCubes(cubes);
  if (error) throw new RangeError(error.message);
  return buildProjections(cubes);
}

export function evaluateBlocks(params: BlocksParams): BlocksResult {
  if (!isRecord(params)) {
    throw new RangeError("积木三视图须提供含 cubes 的参数对象");
  }
  const error = validateBlockCubes(params.cubes);
  if (error) throw new RangeError(error.message);

  const cubes = params.cubes.map(cloneCube);
  const projections = buildProjections(cubes);
  const counts = {
    cubes: cubes.length,
    front: projections.front.length,
    side: projections.side.length,
    top: projections.top.length,
  };

  return {
    cubes,
    ...projections,
    counts,
    projectionsWithinCubeCount:
      counts.front <= counts.cubes &&
      counts.side <= counts.cubes &&
      counts.top <= counts.cubes,
  };
}

function sameCells<T extends object>(
  first: readonly T[],
  second: readonly T[],
): boolean {
  if (first.length !== second.length) return false;
  return first.every(
    (cell, index) =>
      JSON.stringify(cell) === JSON.stringify(second[index]),
  );
}

export function compareBlocks(
  first: readonly BlocksCube[],
  second: readonly BlocksCube[],
): BlocksComparison {
  const left = projectBlocks(first);
  const right = projectBlocks(second);
  const sameFront = sameCells(left.front, right.front);
  const sameSide = sameCells(left.side, right.side);
  const sameTop = sameCells(left.top, right.top);
  return {
    sameFront,
    sameSide,
    sameTop,
    frontSameButTopDifferent: sameFront && !sameTop,
  };
}

export function applyBlockEdit(
  cubes: readonly BlocksCube[],
  action: BlocksEditAction,
  target: BlocksCube,
): BlocksEditResult {
  const baseError = validateBlockCubes(cubes);
  if (baseError) {
    return { ok: false, cubes: cubes.map(cloneCube), error: baseError };
  }
  const base = cubes.map(cloneCube);

  if (action === "add") {
    if (base.some((cube) => sameBlocksCube(cube, target))) {
      return {
        ok: false,
        cubes: base,
        error: rangeError("cubes", "不能添加已存在的方块坐标", {
          expected: { unique: true },
          received: cloneCube(target),
          hint: "选择尚未占用的格点，或切换到移除工具",
        }),
      };
    }
    const candidate = [...base, cloneCube(target)];
    const error = validateBlockCubes(candidate);
    if (error) return { ok: false, cubes: base, error };
    return { ok: true, cubes: candidate };
  }

  const targetIndex = base.findIndex((cube) =>
    sameBlocksCube(cube, target),
  );
  if (targetIndex < 0) {
    return {
      ok: false,
      cubes: base,
      error: rangeError("cubes", "要移除的方块不存在", {
        received: cloneCube(target),
        hint: "点选画面中实际存在的方块",
      }),
    };
  }
  if (base.length === BLOCKS_CUBE_MIN) {
    return {
      ok: false,
      cubes: base,
      error: rangeError("cubes", "至少保留 1 个方块", {
        expected: { minLength: BLOCKS_CUBE_MIN },
        received: cloneCube(target),
        hint: "先添加新方块，再移除当前最后一个方块",
      }),
    };
  }
  return {
    ok: true,
    cubes: base.filter((_, index) => index !== targetIndex),
  };
}
