export const VACUUM_PERMEABILITY = 4 * Math.PI * 1e-7;

export const STRAIGHT_WIRE_FIELD_LIMITS = {
  currentA: { min: 0, max: 10, step: 0.5 },
  distanceM: { min: 0.5, max: 4, step: 0.1 },
  angleDeg: { min: 0, max: 360, step: 5 },
  timeS: { min: 0, max: 4, step: 0.05 },
  tolerance: 1e-9,
} as const;

export const STRAIGHT_WIRE_DEMO_STEP_S = 0.05;
export const STRAIGHT_WIRE_LAST_FRAME = 80;

export type CurrentDirection = "up" | "down";

export interface StraightWireFieldParams {
  currentA: number;
  direction: CurrentDirection;
  distanceM: number;
  angleDeg: number;
  timeS: number;
}

export interface StraightWireFieldPreset {
  id: "default" | "far" | "strong" | "reverse" | "off";
  label: string;
  hint: string;
  params: StraightWireFieldParams;
}

export const STRAIGHT_WIRE_FIELD_PRESETS = [
  {
    id: "default",
    label: "默认 5 A",
    hint: "I = 5 A、r = 1 m，B = 1.00 μT",
    params: {
      currentA: 5,
      direction: "up",
      distanceM: 1,
      angleDeg: 30,
      timeS: 0,
    },
  },
  {
    id: "far",
    label: "距离加倍",
    hint: "r 从 1 m 增至 2 m，B 从 1.00 μT 减至 0.50 μT",
    params: {
      currentA: 5,
      direction: "up",
      distanceM: 2,
      angleDeg: 30,
      timeS: 0,
    },
  },
  {
    id: "strong",
    label: "电流加倍",
    hint: "I 从 5 A 增至 10 A，B 从 1.00 μT 增至 2.00 μT",
    params: {
      currentA: 10,
      direction: "up",
      distanceM: 1,
      angleDeg: 30,
      timeS: 0,
    },
  },
  {
    id: "reverse",
    label: "电流反向",
    hint: "I 仍为 5 A，方向向下；B 大小不变、方向反转",
    params: {
      currentA: 5,
      direction: "down",
      distanceM: 1,
      angleDeg: 30,
      timeS: 0,
    },
  },
  {
    id: "off",
    label: "断开电流",
    hint: "I = 0 A，导线周围这部分磁场消失",
    params: {
      currentA: 0,
      direction: "up",
      distanceM: 1,
      angleDeg: 30,
      timeS: 0,
    },
  },
] as const satisfies readonly StraightWireFieldPreset[];

export type CirculationSense = "counterclockwise" | "clockwise" | "none";

export interface StraightWireFieldResult {
  params: StraightWireFieldParams;
  magnitudeT: number;
  magnitudeUT: number;
  radialX: number;
  radialZ: number;
  fieldX: number;
  fieldZ: number;
  probeX: number;
  probeZ: number;
  currentSign: 1 | -1;
  circulation: CirculationSense;
  circulationLabel: string;
  directionLabel: string;
  rightHandRule: string;
}

function assertRange(
  value: number,
  label: string,
  range: { min: number; max: number },
) {
  if (!Number.isFinite(value) || value < range.min || value > range.max) {
    throw new RangeError(`${label}须在 ${range.min}–${range.max} 之间`);
  }
}

export function normalizeFieldAngleDeg(angleDeg: number) {
  return ((angleDeg % 360) + 360) % 360;
}

/**
 * Vacuum field of an ideal long straight conductor.
 * World axes: current along ±y; the horizontal measurement plane is x–z.
 * Azimuth increases from +x toward −z, which is counterclockwise when viewed from +y.
 */
export function evaluateStraightWireField(
  params: StraightWireFieldParams,
): StraightWireFieldResult {
  assertRange(params.currentA, "电流", STRAIGHT_WIRE_FIELD_LIMITS.currentA);
  assertRange(
    params.distanceM,
    "测点到导线的距离",
    STRAIGHT_WIRE_FIELD_LIMITS.distanceM,
  );
  assertRange(
    params.angleDeg,
    "测点方位角",
    STRAIGHT_WIRE_FIELD_LIMITS.angleDeg,
  );
  assertRange(params.timeS, "时间", STRAIGHT_WIRE_FIELD_LIMITS.timeS);
  if (params.direction !== "up" && params.direction !== "down") {
    throw new RangeError("电流方向须为 up 或 down");
  }

  const currentSign: 1 | -1 = params.direction === "up" ? 1 : -1;
  const angleRad = (params.angleDeg * Math.PI) / 180;
  const radialX = Math.cos(angleRad);
  const radialZ = -Math.sin(angleRad);
  const probeX = params.distanceM * radialX;
  const probeZ = params.distanceM * radialZ;
  const magnitudeT =
    (VACUUM_PERMEABILITY * params.currentA) / (2 * Math.PI * params.distanceM);
  const magnitudeUT = magnitudeT * 1e6;
  const tangentX = -Math.sin(angleRad);
  const tangentZ = -Math.cos(angleRad);
  const fieldX =
    params.currentA === 0 ? 0 : currentSign * magnitudeT * tangentX;
  const fieldZ =
    params.currentA === 0 ? 0 : currentSign * magnitudeT * tangentZ;
  const circulation: CirculationSense =
    params.currentA === 0
      ? "none"
      : params.direction === "up"
        ? "counterclockwise"
        : "clockwise";
  const circulationLabel =
    circulation === "none"
      ? "无磁场"
      : circulation === "counterclockwise"
        ? "逆时针"
        : "顺时针";
  const directionLabel =
    params.direction === "up" ? "向上（+y）" : "向下（−y）";
  const rightHandRule =
    params.currentA === 0
      ? "电流为零，导线周围无磁场"
      : params.direction === "up"
        ? "右手拇指向上，四指俯视逆时针"
        : "右手拇指向下，四指俯视顺时针";

  return {
    params: { ...params },
    magnitudeT,
    magnitudeUT,
    radialX,
    radialZ,
    fieldX,
    fieldZ,
    probeX,
    probeZ,
    currentSign,
    circulation,
    circulationLabel,
    directionLabel,
    rightHandRule,
  };
}

/**
 * Guided experiment over frames 0–80 (0.05 s per frame):
 *  0–20 = hold and trace current flow,
 * 21–40 = move the probe along a field circle,
 * 41–60 = reverse current at the same probe point,
 * 61–80 = double or halve the distance.
 */
export function straightWireFieldAtFrame(
  base: StraightWireFieldParams,
  frame: number,
): StraightWireFieldParams {
  const f = Math.max(0, Math.min(STRAIGHT_WIRE_LAST_FRAME, Math.round(frame)));
  let direction: CurrentDirection = base.direction;
  let angleDeg = normalizeFieldAngleDeg(base.angleDeg);
  let distanceM = base.distanceM;

  if (f > 20 && f <= 60) {
    const progress = Math.min(1, (f - 20) / 20);
    angleDeg = normalizeFieldAngleDeg(base.angleDeg + 90 * progress);
    if (f > 40) direction = base.direction === "up" ? "down" : "up";
  } else if (f > 60) {
    direction = base.direction === "up" ? "down" : "up";
    angleDeg = normalizeFieldAngleDeg(base.angleDeg + 90);
    const progress = Math.min(1, (f - 60) / 20);
    distanceM =
      base.distanceM <= 2
        ? base.distanceM * (1 + progress)
        : base.distanceM * (1 - 0.5 * progress);
  } else {
    angleDeg = normalizeFieldAngleDeg(base.angleDeg);
  }

  const round4 = (value: number) => Number(value.toFixed(4));
  return {
    currentA: base.currentA,
    direction,
    distanceM: round4(
      Math.max(
        STRAIGHT_WIRE_FIELD_LIMITS.distanceM.min,
        Math.min(STRAIGHT_WIRE_FIELD_LIMITS.distanceM.max, distanceM),
      ),
    ),
    angleDeg: round4(angleDeg),
    timeS: round4(f * STRAIGHT_WIRE_DEMO_STEP_S),
  };
}
