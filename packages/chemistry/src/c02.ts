import type { Experiment } from "./types.ts";

const FARADAY = 96485;
const MOLAR_VOLUME_ML = 24465;
const CAPACITY_ML = 16;
const PRESSURE_LIMIT = 130;

const num = (p: Record<string, number>, key: string, fallback: number) => {
  const value = p[key];
  return Number.isFinite(value) ? value : fallback;
};

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

export const c02: Experiment = {
  title: "水的电解与气体体积比",
  question: "接通低压电源后，阴、阳两极生成的气体体积为何接近 2:1？",
  controls: [
    {
      key: "voltage",
      label: "电压",
      min: 0,
      max: 12,
      step: 1,
      value: 8,
      unit: "V",
    },
    {
      key: "electrolyte",
      label: "电解液",
      min: 0,
      max: 1,
      step: 1,
      value: 1,
      options: ["纯水", "稀硫酸钠"],
    },
    {
      key: "connected",
      label: "导线",
      min: 0,
      max: 1,
      step: 1,
      value: 1,
      options: ["未连接", "已连接"],
    },
    {
      key: "powered",
      label: "电源",
      min: 0,
      max: 1,
      step: 1,
      value: 1,
      options: ["关闭", "开启"],
    },
    {
      key: "polarity",
      label: "极性",
      min: 0,
      max: 1,
      step: 1,
      value: 0,
      options: ["正接（左氢右氧）", "反接（左氧右氢）"],
    },
    {
      key: "time",
      label: "集气时间",
      min: 0,
      max: 120,
      step: 1,
      value: 30,
      unit: "s",
    },
    {
      key: "leak",
      label: "气密性",
      min: 0,
      max: 1,
      step: 1,
      value: 0,
      options: ["正常", "氧气管泄漏"],
    },
  ],
  evaluate: (p, t) => {
    const time = num(p, "time", 30);
    const voltage = num(p, "voltage", 8);
    if (time < 0 || voltage < 0) throw new RangeError("电压与集气时间不能为负");
    if (!Number.isFinite(t) || t < 0 || t > 1)
      throw new RangeError("播放进度须在 0–1 之间");

    const connected = num(p, "connected", 1) >= 1;
    const powered = num(p, "powered", 1) >= 1;
    const conductive = num(p, "electrolyte", 1) >= 1;
    const reversed = num(p, "polarity", 0) >= 1;
    const oxygenLeak = num(p, "leak", 0) >= 1;

    const currentA =
      connected && powered && conductive
        ? Math.min(2, Math.max(0, voltage) * 0.18)
        : 0;
    const effectiveTime = time * clamp(t, 0, 1);
    // Stop the whole system at the first limit. Gas lost after production
    // affects the reading, not the stoichiometry of water consumed.
    const eta = 0.95;
    const oxygenRecovery = oxygenLeak ? 0.55 : 1;
    const maxTotalMl = ((PRESSURE_LIMIT - 101.3) * 40) / 38.2;
    const maxHydrogenMl = Math.min(
      CAPACITY_ML,
      maxTotalMl / (1 + oxygenRecovery / 2),
    );
    const maxCharge = (maxHydrogenMl * 2 * FARADAY) / (MOLAR_VOLUME_ML * eta);
    const chargeC = Math.min(maxCharge, currentA * effectiveTime);
    const overLimit = chargeC >= maxCharge;
    const nH2 = (chargeC * eta) / (2 * FARADAY),
      nO2 = nH2 / 2;
    const generationRatio = nH2 > 0 ? 2 : 0;
    const volumeH2Ml = Math.min(maxHydrogenMl, nH2 * MOLAR_VOLUME_ML);
    const volumeO2Ml = (volumeH2Ml * oxygenRecovery) / 2;
    const pressureKPa = 101.3 + ((volumeH2Ml + volumeO2Ml) * 38.2) / 40;
    const ratioH2O2 = volumeO2Ml > 0 ? volumeH2Ml / volumeO2Ml : 0;
    const waterConsumedMg = nH2 * 18.015 * 1000;
    const leftVolumeMl = reversed ? volumeO2Ml : volumeH2Ml;
    const rightVolumeMl = reversed ? volumeH2Ml : volumeO2Ml;

    let observation: string;
    let explanation: string;
    if (!connected) {
      observation = "导线未连通，两管均无气泡。";
      explanation = "电解回路未形成，电荷无法通过溶液。";
    } else if (!powered) {
      observation = "电源关闭，液面保持静止。";
      explanation = "无外加电压时，正负电极间没有持续电流。";
    } else if (!conductive) {
      observation = "纯水中电流读数接近 0，没有持续气泡。";
      explanation =
        "纯水导电性过弱。加入少量硫酸钠只提供离子导电，不改变水的分解体积比。";
    } else if (!chargeC) {
      observation = "尚未收集到气体，暂不能计算体积比。";
      explanation = "观察通电时间和电压，比较两侧液面的变化。";
    } else if (overLimit) {
      observation = `气体接近量程，压力达到 ${pressureKPa.toFixed(1)} kPa，自动停止。`;
      explanation =
        "收集量或压力超过安全限值时停止电解并提示泄压，不继续累加气体。";
    } else if (oxygenLeak) {
      observation = `氢气 ${volumeH2Ml.toFixed(2)} mL，氧气管读数仅 ${volumeO2Ml.toFixed(2)} mL。`;
      explanation =
        "氧气管泄漏降低了观测体积，观测比偏离 2:1，但电极反应的生成比仍保持 2:1。";
    } else {
      observation =
        `左管 ${leftVolumeMl.toFixed(2)} mL，右管 ${rightVolumeMl.toFixed(2)} mL，` +
        `氢气与氧气体积比 ${ratioH2O2.toFixed(2)}:1。`;
      explanation =
        "阴极每转移 4 mol 电子生成 2 mol 氢气，阳极生成 1 mol 氧气，因此理想收集体积为 2:1；极性反转后，两极的产气种类互换。";
    }

    return {
      observation,
      explanation,
      values: {
        currentA: overLimit ? 0 : currentA,
        chargeC,
        nH2,
        nO2,
        generationRatio,
        volumeH2Ml,
        volumeO2Ml,
        ratioH2O2,
        leftVolumeMl,
        rightVolumeMl,
        capacityMl: CAPACITY_ML,
        pressureKPa,
        pressureSafe: overLimit ? 0 : 1,
        waterConsumedMg,
        active: chargeC > 0 && !overLimit ? 1 : 0,
      },
    };
  },
};
