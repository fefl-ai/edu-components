import type { Experiment } from "./types.ts";

const LOW_IGNITION_C = 48;
const RED_IGNITION_C = 240;
const MIN_OXYGEN_PERCENT = 12;
const OXYGEN_CONSUMPTION_PERCENT = 4.5;
const PRESSURE_LIMIT_KPA = 120.5;
const SIMULATION_SECONDS = 90;
const INITIAL_WATER_TEMPERATURE_C = 25;
const COPPER_HEATING_RATE = 0.035;

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));

function controlValue(
  params: Record<string, number>,
  key: string,
  fallback: number,
) {
  const value = params[key];
  return Number.isFinite(value) ? value : fallback;
}

export const c03: Experiment = {
  title: "燃烧条件探究",
  question:
    "密封演示舱里的低燃点样品、铜片上的红磷和热水中的样品，分别在什么条件下才会燃烧？",
  controls: [
    {
      key: "temperature",
      label: "热水温度",
      min: 20,
      max: 100,
      step: 1,
      value: 82,
      unit: "°C",
    },
    {
      key: "oxygen",
      label: "氧气接触",
      min: 0,
      max: 100,
      step: 1,
      value: 21,
      unit: "%",
    },
    {
      key: "seal",
      label: "演示舱",
      min: 0,
      max: 1,
      step: 1,
      value: 1,
      options: ["敞开", "罩合"],
    },
    {
      key: "lowSite",
      label: "铜片低燃点样品",
      min: 0,
      max: 1,
      step: 1,
      value: 1,
      options: ["移开", "就位"],
    },
    {
      key: "redSite",
      label: "铜片红磷样品",
      min: 0,
      max: 1,
      step: 1,
      value: 1,
      options: ["移开", "就位"],
    },
    {
      key: "waterSite",
      label: "水下低燃点样品",
      min: 0,
      max: 1,
      step: 1,
      value: 1,
      options: ["移开", "就位"],
    },
  ],
  evaluate(p, t) {
    if (!Number.isFinite(t) || t < 0 || t > 1) {
      throw new RangeError("t 必须在 0 到 1 之间");
    }

    const waterTemperature = clamp(controlValue(p, "temperature", 82), 20, 100);
    const initialOxygen = clamp(controlValue(p, "oxygen", 21), 0, 100);
    const sealed = controlValue(p, "seal", 1) >= 0.5;
    const lowPresent = controlValue(p, "lowSite", 1) >= 0.5;
    const redPresent = controlValue(p, "redSite", 1) >= 0.5;
    const waterPresent = controlValue(p, "waterSite", 1) >= 0.5;

    const seconds = t * SIMULATION_SECONDS;
    const copperTemperature =
      waterTemperature -
      (waterTemperature - INITIAL_WATER_TEMPERATURE_C) *
        Math.exp(-COPPER_HEATING_RATE * seconds);
    const totalHeatSeconds =
      waterTemperature > LOW_IGNITION_C
        ? Math.log(
            (waterTemperature - INITIAL_WATER_TEMPERATURE_C) /
              (waterTemperature - LOW_IGNITION_C),
          ) / COPPER_HEATING_RATE
        : Number.POSITIVE_INFINITY;
    const burnSeconds = Math.max(0, seconds - totalHeatSeconds);
    const ignitionPossible =
      lowPresent &&
      initialOxygen >= MIN_OXYGEN_PERCENT &&
      Number.isFinite(totalHeatSeconds);
    const burnDemand = ignitionPossible ? 1 - Math.exp(-burnSeconds / 18) : 0;
    const maxConsumption = sealed
      ? Math.max(0, initialOxygen - MIN_OXYGEN_PERCENT)
      : 0;
    const oxygenConsumed = Math.min(
      OXYGEN_CONSUMPTION_PERCENT * burnDemand,
      maxConsumption,
    );
    const oxygenRemaining = initialOxygen - oxygenConsumed;
    const oxygenFactor = clamp(
      (oxygenRemaining - MIN_OXYGEN_PERCENT) / 2,
      0,
      1,
    );
    const preliminaryBurn = burnDemand * oxygenFactor;

    const gasKelvin =
      293 + Math.max(0, waterTemperature - 20) * 0.65 + preliminaryBurn * 4;
    const pressureKPa = sealed ? (101.3 * gasKelvin) / 293 : 101.3;
    const safetyStop = sealed && pressureKPa > PRESSURE_LIMIT_KPA;
    const lowBurn = safetyStop ? 0 : preliminaryBurn;
    const burnConditionMet =
      lowPresent &&
      copperTemperature >= LOW_IGNITION_C &&
      oxygenRemaining > MIN_OXYGEN_PERCENT + 1e-6
        ? 1
        : 0;
    const redBurn = 0;
    const waterBurn = 0;

    let observation: string;
    if (safetyStop) {
      observation = `密闭舱压力升至 ${pressureKPa.toFixed(1)} kPa，超过安全上限，热源已自动停机。`;
    } else if (lowBurn > 0.04) {
      observation = `铜片上的低燃点样品出现受控琥珀微光，燃烧强度 ${(lowBurn * 100).toFixed(0)}%。`;
    } else {
      const missing: string[] = [];
      if (!lowPresent) missing.push("低燃点样品未放到铜片");
      if (oxygenRemaining <= MIN_OXYGEN_PERCENT) {
        missing.push(`氧气降至 ${oxygenRemaining.toFixed(1)}%`);
      }
      if (copperTemperature < LOW_IGNITION_C) {
        missing.push(`铜片仅 ${copperTemperature.toFixed(1)}°C`);
      }
      if (redPresent) {
        missing.push(`红磷着火点约 ${RED_IGNITION_C}°C，常规热水达不到`);
      }
      if (waterPresent) missing.push("水下样品被水隔绝氧气");
      observation = `${missing.join("；") || "燃烧条件尚未同时满足"}，没有燃烧。`;
    }

    const oxygenNote = sealed
      ? `密闭舱氧气由 ${initialOxygen.toFixed(0)}% 降至 ${oxygenRemaining.toFixed(1)}%，压力为 ${pressureKPa.toFixed(1)} kPa，安全上限 ${PRESSURE_LIMIT_KPA} kPa。`
      : "演示舱敞开，氧气不会被封闭消耗，压力保持环境压力。";
    const explanation =
      `燃烧必须同时具备可燃物、与氧气接触且温度达到着火点。` +
      `教材原型是铜片上的白磷、红磷和热水中的白磷；本实验用 ${LOW_IGNITION_C}°C 低燃点演示样品与约 ${RED_IGNITION_C}°C 红磷建立安全模型，不呈现真实药剂、明火或浓烟。` +
      oxygenNote +
      (waterPresent
        ? "热水中的样品温度足够，但被水隔绝氧气，因此不燃烧。"
        : "");

    return {
      observation,
      explanation,
      values: {
        copperTemperature,
        lowBurn,
        redBurn,
        waterBurn,
        burnIntensity: lowBurn,
        burnConditionMet,
        oxygenRemainingPercent: oxygenRemaining,
        oxygenConsumedPercent: oxygenConsumed,
        pressureKPa,
        safetyStop: safetyStop ? 1 : 0,
        lowSitePresent: lowPresent ? 1 : 0,
        redSitePresent: redPresent ? 1 : 0,
        waterSitePresent: waterPresent ? 1 : 0,
      },
    };
  },
};
