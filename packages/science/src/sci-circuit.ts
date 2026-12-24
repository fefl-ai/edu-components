import { rangeError, type EduError } from "@cleverfengliang/core/errors";

export const SCI_CIRCUIT_TOPOLOGIES = ["series", "parallel", "short"] as const;
export type SciCircuitTopology = (typeof SCI_CIRCUIT_TOPOLOGIES)[number];

export const SCI_CIRCUIT_SAMPLES = [
  "copper",
  "graphite",
  "saltwater",
  "wood",
  "rubber",
  "plastic",
] as const;
export type SciCircuitSample = (typeof SCI_CIRCUIT_SAMPLES)[number];

export interface SciCircuitSampleInfo {
  id: SciCircuitSample;
  label: string;
  conductive: boolean;
  strength: number;
  categoryLabel: string;
}

export const SCI_CIRCUIT_SAMPLE_INFO: Record<
  SciCircuitSample,
  SciCircuitSampleInfo
> = {
  copper: {
    id: "copper",
    label: "铜丝",
    conductive: true,
    strength: 1,
    categoryLabel: "良导体",
  },
  graphite: {
    id: "graphite",
    label: "铅笔芯",
    conductive: true,
    strength: 0.72,
    categoryLabel: "导体（电阻较大）",
  },
  saltwater: {
    id: "saltwater",
    label: "盐水",
    conductive: true,
    strength: 0.68,
    categoryLabel: "导电液体",
  },
  wood: {
    id: "wood",
    label: "干木条",
    conductive: false,
    strength: 0,
    categoryLabel: "绝缘体",
  },
  rubber: {
    id: "rubber",
    label: "橡皮",
    conductive: false,
    strength: 0,
    categoryLabel: "绝缘体",
  },
  plastic: {
    id: "plastic",
    label: "塑料尺",
    conductive: false,
    strength: 0,
    categoryLabel: "绝缘体",
  },
};

export interface SciCircuitParams {
  topology: SciCircuitTopology;
  switchClosed: boolean;
  branchSwitchClosed: boolean;
  sample: SciCircuitSample;
}

export const SCI_CIRCUIT_DEFAULT_PARAMS: SciCircuitParams = {
  topology: "series",
  switchClosed: true,
  branchSwitchClosed: true,
  sample: "copper",
};

export interface SciCircuitResult {
  params: SciCircuitParams;
  sampleInfo: SciCircuitSampleInfo;
  isShortCircuit: boolean;
  circuitClosed: boolean;
  bulb1Lit: boolean;
  bulb2Lit: boolean;
  bulb1Brightness: number;
  bulb2Brightness: number;
  statusTag: string;
  summary: string;
}

export class SciCircuitInputError extends Error {
  readonly eduError: EduError;
  constructor(eduError: EduError) {
    super(eduError.message);
    this.eduError = eduError;
  }
}

export function validateSciCircuitParams(params: SciCircuitParams): void {
  if (!SCI_CIRCUIT_TOPOLOGIES.includes(params.topology)) {
    throw new SciCircuitInputError(
      rangeError("data.topology", "电路连接方式无效", {
        expected: { oneOf: [...SCI_CIRCUIT_TOPOLOGIES] },
        received: params.topology,
        hint: "请使用 series、parallel 或 short",
      }),
    );
  }
  if (!SCI_CIRCUIT_SAMPLES.includes(params.sample)) {
    throw new SciCircuitInputError(
      rangeError("data.sample", "待测样品无效", {
        expected: { oneOf: [...SCI_CIRCUIT_SAMPLES] },
        received: params.sample,
        hint: "请使用内置导体或绝缘体样品编号",
      }),
    );
  }
}

export function evaluateSciCircuit(
  params: SciCircuitParams,
): SciCircuitResult {
  validateSciCircuitParams(params);
  const sampleInfo = SCI_CIRCUIT_SAMPLE_INFO[params.sample];

  if (params.topology === "short" && params.switchClosed) {
    return {
      params,
      sampleInfo,
      isShortCircuit: true,
      circuitClosed: true,
      bulb1Lit: false,
      bulb2Lit: false,
      bulb1Brightness: 0,
      bulb2Brightness: 0,
      statusTag: "电源短路警告",
      summary:
        "导线直接连通电源正负极形成短路！电流绕过灯泡急剧增大，灯泡反而不亮且电池会剧烈发热。",
    };
  }

  if (!params.switchClosed) {
    return {
      params,
      sampleInfo,
      isShortCircuit: false,
      circuitClosed: false,
      bulb1Lit: false,
      bulb2Lit: false,
      bulb1Brightness: 0,
      bulb2Brightness: 0,
      statusTag: "总开关断开",
      summary:
        "总开关处于断开状态，电路未形成闭合回路，所有灯泡都不亮。",
    };
  }

  if (!sampleInfo.conductive) {
    return {
      params,
      sampleInfo,
      isShortCircuit: false,
      circuitClosed: false,
      bulb1Lit: false,
      bulb2Lit: false,
      bulb1Brightness: 0,
      bulb2Brightness: 0,
      statusTag: `${sampleInfo.label} · 绝缘体阻断`,
      summary: `${sampleInfo.label}属于${sampleInfo.categoryLabel}，接入检测夹后无法导电，回路相当于断开，灯泡不亮。`,
    };
  }

  if (params.topology === "series") {
    const b = Number((0.58 * sampleInfo.strength).toFixed(2));
    return {
      params,
      sampleInfo,
      isShortCircuit: false,
      circuitClosed: true,
      bulb1Lit: true,
      bulb2Lit: true,
      bulb1Brightness: b,
      bulb2Brightness: b,
      statusTag: "串联通路 · 两灯同亮",
      summary: `串联电路中电流只有一条路径，接入${sampleInfo.label}（${sampleInfo.categoryLabel}）后两盏灯同时发光但亮度低于并联。`,
    };
  }

  if (params.topology === "parallel") {
    const b1 = Number(sampleInfo.strength.toFixed(2));
    const b2 = params.branchSwitchClosed ? b1 : 0;
    return {
      params,
      sampleInfo,
      isShortCircuit: false,
      circuitClosed: true,
      bulb1Lit: true,
      bulb2Lit: params.branchSwitchClosed,
      bulb1Brightness: b1,
      bulb2Brightness: b2,
      statusTag: params.branchSwitchClosed
        ? "并联通路 · 支路独立"
        : "并联 · 支路2断开",
      summary: params.branchSwitchClosed
        ? `并联电路有两条独立支路，接入${sampleInfo.label}后两灯互不影响、都能全亮。`
        : `支路 2 开关断开后 2 号灯熄灭，但 1 号灯所在支路依然闭合且亮度不变，证明并联各支路互不干扰。`,
    };
  }

  return {
    params,
    sampleInfo,
    isShortCircuit: false,
    circuitClosed: false,
    bulb1Lit: false,
    bulb2Lit: false,
    bulb1Brightness: 0,
    bulb2Brightness: 0,
    statusTag: "总开关断开（短接状态）",
    summary: "总开关尚未闭合；一旦闭合将直接形成电源短路。",
  };
}
