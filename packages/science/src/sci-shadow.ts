import { rangeError, type EduError } from "@cleverfengliang/core/errors";

export const SCI_SHADOW_AZIMUTHS = ["east", "south", "west"] as const;
export type SciShadowAzimuth = (typeof SCI_SHADOW_AZIMUTHS)[number];

export const SCI_SHADOW_LIMITS = {
  sunAltitudeDeg: { min: 10, max: 85 },
  objectHeightCm: { min: 10, max: 100 },
} as const;

export interface SciShadowParams {
  sunAltitudeDeg: number;
  sunAzimuth: SciShadowAzimuth;
  objectHeightCm: number;
}

export const SCI_SHADOW_DEFAULT_PARAMS: SciShadowParams = {
  sunAltitudeDeg: 35,
  sunAzimuth: "east",
  objectHeightCm: 40,
};

export interface SciShadowResult {
  params: SciShadowParams;
  shadowLengthCm: number;
  noonShadowLengthCm: number;
  shadowDirection: "west" | "north" | "east";
  shadowDirectionLabel: string;
  sunDirectionLabel: string;
  summary: string;
}

export class SciShadowInputError extends Error {
  readonly eduError: EduError;
  constructor(eduError: EduError) {
    super(eduError.message);
    this.eduError = eduError;
  }
}

export function validateSciShadowParams(params: SciShadowParams): void {
  if (
    !Number.isFinite(params.sunAltitudeDeg) ||
    params.sunAltitudeDeg < SCI_SHADOW_LIMITS.sunAltitudeDeg.min ||
    params.sunAltitudeDeg > SCI_SHADOW_LIMITS.sunAltitudeDeg.max
  ) {
    throw new SciShadowInputError(
      rangeError(
        "data.sunAltitudeDeg",
        `光源高度角须在 ${SCI_SHADOW_LIMITS.sunAltitudeDeg.min}–${SCI_SHADOW_LIMITS.sunAltitudeDeg.max}° 之间`,
        {
          expected: SCI_SHADOW_LIMITS.sunAltitudeDeg,
          received: params.sunAltitudeDeg,
          hint: "将光源高度角调整到 10°–85° 之间",
        },
      ),
    );
  }
  if (!SCI_SHADOW_AZIMUTHS.includes(params.sunAzimuth)) {
    throw new SciShadowInputError(
      rangeError("data.sunAzimuth", "光源方位无效", {
        expected: { oneOf: [...SCI_SHADOW_AZIMUTHS] },
        received: params.sunAzimuth,
        hint: "请使用 east、south 或 west",
      }),
    );
  }
  if (
    !Number.isFinite(params.objectHeightCm) ||
    params.objectHeightCm < SCI_SHADOW_LIMITS.objectHeightCm.min ||
    params.objectHeightCm > SCI_SHADOW_LIMITS.objectHeightCm.max
  ) {
    throw new SciShadowInputError(
      rangeError(
        "data.objectHeightCm",
        `物体高度须在 ${SCI_SHADOW_LIMITS.objectHeightCm.min}–${SCI_SHADOW_LIMITS.objectHeightCm.max} cm 之间`,
        {
          expected: SCI_SHADOW_LIMITS.objectHeightCm,
          received: params.objectHeightCm,
          hint: "将物体高度调整到 10–100 cm 之间",
        },
      ),
    );
  }
}

export function evaluateSciShadow(params: SciShadowParams): SciShadowResult {
  validateSciShadowParams(params);
  const rad = (params.sunAltitudeDeg * Math.PI) / 180;
  const shadowLengthCm = Number(
    (params.objectHeightCm / Math.tan(rad)).toFixed(1),
  );
  const noonShadowLengthCm = Number(
    (params.objectHeightCm / Math.tan((80 * Math.PI) / 180)).toFixed(1),
  );

  const dirMap = {
    east: {
      sun: "东偏南（上午）",
      dir: "west" as const,
      label: "正西",
    },
    south: {
      sun: "正南（正午）",
      dir: "north" as const,
      label: "正北",
    },
    west: {
      sun: "西偏南（下午）",
      dir: "east" as const,
      label: "正东",
    },
  }[params.sunAzimuth];

  return {
    params,
    shadowLengthCm,
    noonShadowLengthCm,
    shadowDirection: dirMap.dir,
    shadowDirectionLabel: dirMap.label,
    sunDirectionLabel: dirMap.sun,
    summary: `光源在${dirMap.sun}、高度角 ${params.sunAltitudeDeg}° 时，${params.objectHeightCm} cm 物体的影子朝向${dirMap.label}、长 ${shadowLengthCm} cm（高度角越大影子越短，正午 80° 时仅 ${noonShadowLengthCm} cm）。`,
  };
}
