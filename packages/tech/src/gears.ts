export const GEAR_TEETH_MIN = 12;
export const GEAR_TEETH_MAX = 48;
export const GEAR_RPM_MIN = 0;
export const GEAR_RPM_MAX = 180;
export const GEAR_ANGLE_MIN = 0;
export const GEAR_ANGLE_MAX = 360;
export const GEAR_STAGE_WIDTH = 7.2;
export const GEAR_STAGE_DIAMETER = 4.6;
export const GEAR_ADDENDUM = 0.78;
export const GEAR_DEDENDUM = 0.95;

export interface GearParams {
  driverTeeth: number;
  idlerTeeth: number;
  drivenTeeth: number;
  inputRpm: number;
  idlerEnabled: boolean;
  driverAngleDeg: number;
}

export const GEAR_STEPS: readonly GearParams[] = [
  {
    driverTeeth: 24,
    idlerTeeth: 16,
    drivenTeeth: 32,
    inputRpm: 60,
    idlerEnabled: false,
    driverAngleDeg: 0,
  },
  {
    driverTeeth: 24,
    idlerTeeth: 16,
    drivenTeeth: 32,
    inputRpm: 60,
    idlerEnabled: false,
    driverAngleDeg: 90,
  },
  {
    driverTeeth: 24,
    idlerTeeth: 16,
    drivenTeeth: 32,
    inputRpm: 60,
    idlerEnabled: true,
    driverAngleDeg: 0,
  },
  {
    driverTeeth: 24,
    idlerTeeth: 16,
    drivenTeeth: 48,
    inputRpm: 60,
    idlerEnabled: true,
    driverAngleDeg: 0,
  },
  {
    driverTeeth: 36,
    idlerTeeth: 18,
    drivenTeeth: 36,
    inputRpm: 60,
    idlerEnabled: true,
    driverAngleDeg: 0,
  },
];

export const GEAR_DEMO_MAX = GEAR_STEPS.length - 1;
export const GEAR_DEFAULT: GearParams = { ...GEAR_STEPS[2] };

export type GearRole = "driver" | "idler" | "driven";
export type GearDirection = "same" | "opposite";

export interface GearPose {
  role: GearRole;
  teeth: number;
  rpm: number;
  radius: number;
  outerRadius: number;
  rootRadius: number;
  x: number;
  phaseDeg: number;
  angleDeg: number;
}

export interface GearContact {
  from: "driver" | "idler";
  to: "idler" | "driven";
  distance: number;
  fromPhase: number;
  toPhase: number;
  phaseError: number;
}

export interface GearResult {
  driverTeeth: number;
  idlerTeeth: number;
  drivenTeeth: number;
  inputRpm: number;
  idlerEnabled: boolean;
  driverAngleDeg: number;
  toothRatio: number;
  speedRatio: number;
  outputRpm: number;
  idlerRpm: number | null;
  direction: GearDirection;
  module: number;
  totalWidth: number;
  gears: {
    driver: GearPose;
    idler: GearPose | null;
    driven: GearPose;
  };
  contacts: GearContact[];
  summary: string;
}

const TAU = Math.PI * 2;

export function normalizeGearAngleDeg(angleDeg: number) {
  return ((angleDeg % 360) + 360) % 360;
}

/** Fractional tooth index at a world contact direction: 0 is tooth-centred, 0.5 is gap-centred. */
export function toothPhase(
  gearAngleRad: number,
  contactDirectionRad: number,
  teeth: number,
) {
  const pitch = TAU / teeth;
  const turns = (contactDirectionRad - gearAngleRad) / pitch;
  return ((turns % 1) + 1) % 1;
}

function phaseError(fromPhase: number, toPhase: number) {
  const desired = (0.5 - fromPhase + 1) % 1;
  const diff = Math.abs(toPhase - desired);
  return Math.min(diff, 1 - diff);
}

function validateGearParams(params: GearParams) {
  if (
    Object.keys(params).some((key) => !Object.hasOwn(GEAR_DEFAULT, key))
  ) {
    throw new RangeError("齿轮参数包含未声明字段");
  }
  for (const [label, value] of [
    ["主动轮齿数", params.driverTeeth],
    ["惰轮齿数", params.idlerTeeth],
    ["从动轮齿数", params.drivenTeeth],
  ] as const) {
    if (
      !Number.isInteger(value) ||
      value < GEAR_TEETH_MIN ||
      value > GEAR_TEETH_MAX
    ) {
      throw new RangeError(`${label}须为 ${GEAR_TEETH_MIN}–${GEAR_TEETH_MAX} 的整数`);
    }
  }
  if (
    !Number.isFinite(params.inputRpm) ||
    params.inputRpm < GEAR_RPM_MIN ||
    params.inputRpm > GEAR_RPM_MAX
  ) {
    throw new RangeError(`输入转速须在 ${GEAR_RPM_MIN}–${GEAR_RPM_MAX} r/min 之间`);
  }
  if (
    !Number.isFinite(params.driverAngleDeg) ||
    params.driverAngleDeg < GEAR_ANGLE_MIN ||
    params.driverAngleDeg > GEAR_ANGLE_MAX
  ) {
    throw new RangeError(
      `主动轮相位角须在 ${GEAR_ANGLE_MIN}–${GEAR_ANGLE_MAX}° 之间`,
    );
  }
  if (typeof params.idlerEnabled !== "boolean") {
    throw new RangeError("idlerEnabled 须为布尔值");
  }
}

function pose(
  role: GearRole,
  teeth: number,
  rpm: number,
  module: number,
  x: number,
  phaseRad: number,
  angleRad: number,
): GearPose {
  const radius = (module * teeth) / 2;
  return {
    role,
    teeth,
    rpm,
    radius,
    outerRadius: radius + module * GEAR_ADDENDUM,
    rootRadius: radius - module * GEAR_DEDENDUM,
    x,
    phaseDeg: normalizeGearAngleDeg((phaseRad * 180) / Math.PI),
    angleDeg: normalizeGearAngleDeg((angleRad * 180) / Math.PI),
  };
}

/**
 * External spur-gear train on one common module.
 * Tooth-centred phases are solved at driver angle 0 and then propagated by exact
 * angular ratios, so direction, tooth counts, mesh phase and speed ratio share one state.
 */
export function evaluateGears(params: GearParams): GearResult {
  validateGearParams(params);
  const {
    driverTeeth,
    idlerTeeth,
    drivenTeeth,
    inputRpm,
    idlerEnabled,
    driverAngleDeg,
  } = params;
  // Apply the ratio to the entire input rotation before wrapping each wheel.
  const driverDelta = (driverAngleDeg * Math.PI) / 180;
  const sumTeeth = driverTeeth + (idlerEnabled ? idlerTeeth : 0) + drivenTeeth;
  const maxTeeth = Math.max(
    driverTeeth,
    idlerEnabled ? idlerTeeth : 0,
    drivenTeeth,
  );
  const module = Math.min(
    GEAR_STAGE_WIDTH / sumTeeth,
    GEAR_STAGE_DIAMETER / (maxTeeth + 2 * GEAR_ADDENDUM),
  );
  const r1 = (module * driverTeeth) / 2;
  const r2 = (module * idlerTeeth) / 2;
  const r3 = (module * drivenTeeth) / 2;
  const totalWidth = 2 * (r1 + (idlerEnabled ? r2 : 0) + r3);
  const left = -totalWidth / 2;
  const x1 = left + r1;

  const pitch2 = TAU / idlerTeeth;
  const pitch3 = TAU / drivenTeeth;
  const idlerPhase = Math.PI - pitch2 * 0.5;
  const drivenPhase = idlerEnabled
    ? Math.PI -
      pitch3 *
        ((toothPhase(idlerPhase, 0, idlerTeeth) + 0.5) % 1)
    : Math.PI - pitch3 * 0.5;
  const idlerRatio = driverTeeth / idlerTeeth;
  const drivenRatio = driverTeeth / drivenTeeth;
  const idlerAngle = idlerPhase - idlerRatio * driverDelta;
  const drivenAngle = drivenPhase + (idlerEnabled ? 1 : -1) * drivenRatio * driverDelta;

  const driverRpm = inputRpm;
  const idlerRpm = idlerEnabled ? -inputRpm * idlerRatio : null;
  const outputRpm =
    (idlerEnabled ? 1 : -1) * inputRpm * drivenRatio;
  const direction: GearDirection = idlerEnabled ? "same" : "opposite";
  const toothRatio = drivenTeeth / driverTeeth;
  const speedRatio = driverTeeth / drivenTeeth;
  const driver = pose("driver", driverTeeth, driverRpm, module, x1, 0, driverDelta);
  const idler = idlerEnabled
    ? pose(
        "idler",
        idlerTeeth,
        idlerRpm ?? 0,
        module,
        x1 + r1 + r2,
        idlerPhase,
        idlerAngle,
      )
    : null;
  const driven = pose(
    "driven",
    drivenTeeth,
    outputRpm,
    module,
    idler ? idler.x + r2 + r3 : x1 + r1 + r3,
    drivenPhase,
    drivenAngle,
  );

  const contacts: GearContact[] = [];
  if (idler) {
    const driverContact = toothPhase(driverDelta, 0, driverTeeth);
    const idlerLeftContact = toothPhase(idlerAngle, Math.PI, idlerTeeth);
    const idlerRightContact = toothPhase(idlerAngle, 0, idlerTeeth);
    const drivenLeftContact = toothPhase(drivenAngle, Math.PI, drivenTeeth);
    contacts.push(
      {
        from: "driver",
        to: "idler",
        distance: r1 + r2,
        fromPhase: driverContact,
        toPhase: idlerLeftContact,
        phaseError: phaseError(driverContact, idlerLeftContact),
      },
      {
        from: "idler",
        to: "driven",
        distance: r2 + r3,
        fromPhase: idlerRightContact,
        toPhase: drivenLeftContact,
        phaseError: phaseError(idlerRightContact, drivenLeftContact),
      },
    );
  } else {
    const driverContact = toothPhase(driverDelta, 0, driverTeeth);
    const drivenLeftContact = toothPhase(drivenAngle, Math.PI, drivenTeeth);
    contacts.push({
      from: "driver",
      to: "driven",
      distance: r1 + r3,
      fromPhase: driverContact,
      toPhase: drivenLeftContact,
      phaseError: phaseError(driverContact, drivenLeftContact),
    });
  }

  const speed = Math.abs(outputRpm).toFixed(1);
  const summary = idlerEnabled
    ? `惰轮只改变回转方向、不改变总传动比：i = z从/z主 = ${drivenTeeth}/${driverTeeth} = ${toothRatio.toFixed(3)}，从动轮 ${speed} r/min，与主动轮同向。`
    : `两轮外啮合：i = z从/z主 = ${drivenTeeth}/${driverTeeth} = ${toothRatio.toFixed(3)}，从动轮 ${speed} r/min，与主动轮反向。`;

  return {
    driverTeeth,
    idlerTeeth,
    drivenTeeth,
    inputRpm,
    idlerEnabled,
    driverAngleDeg,
    toothRatio,
    speedRatio,
    outputRpm,
    idlerRpm,
    direction,
    module,
    totalWidth,
    gears: { driver, idler, driven },
    contacts,
    summary,
  };
}
