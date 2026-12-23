import type { Experiment } from "./types.ts";

const controls: Experiment["controls"] = [
  {
    key: "gas",
    label: "目标气体",
    min: 0,
    max: 1,
    step: 1,
    value: 0,
    options: ["氧气", "二氧化碳"],
  },
  {
    key: "reagent",
    label: "反应药品",
    min: 0,
    max: 1,
    step: 1,
    value: 0,
    options: ["过氧化氢与二氧化锰", "大理石与稀盐酸"],
  },
  {
    key: "method",
    label: "收集方法",
    min: 0,
    max: 2,
    step: 1,
    value: 0,
    options: ["排水法", "向上排空气法", "向下排空气法"],
  },
  {
    key: "orientation",
    label: "集气瓶方向",
    min: 0,
    max: 1,
    step: 1,
    value: 0,
    options: ["倒扣", "正放"],
  },
  {
    key: "seal",
    label: "装置气密性",
    min: 0,
    max: 1,
    step: 1,
    value: 1,
    options: ["漏气", "气密"],
  },
  {
    key: "tube",
    label: "导管伸入深度",
    min: 0,
    max: 1,
    step: 0.05,
    value: 0.9,
  },
];

const clamp01 = (value: number) =>
  Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;

const controlIndex = (p: Record<string, number>, key: string, max: number) => {
  const fallback = controls.find((control) => control.key === key)?.value ?? 0;
  const value = Number.isFinite(p[key]) ? p[key] : fallback;
  return Math.min(max, Math.max(0, Math.round(value)));
};

const methodText = ["排水法", "向上排空气法", "向下排空气法"] as const;

export const c05: Experiment = {
  title: "气体制取与收集",
  question: "怎样为氧气或二氧化碳选择正确药品、收集方法和装置连接？",
  controls,
  evaluate(p, t) {
    const gas = controlIndex(p, "gas", 1);
    const reagent = controlIndex(p, "reagent", 1);
    const method = controlIndex(p, "method", 2);
    const orientation = controlIndex(p, "orientation", 1);
    const seal = controlIndex(p, "seal", 1);
    const tube = clamp01(p.tube ?? 0.9);
    const progress = clamp01(t);
    const gasName = gas === 0 ? "氧气" : "二氧化碳";
    const matched = gas === reagent;
    const reaction = matched ? 1 : 0;
    const bubbles = matched
      ? Math.min(1, progress * 1.15) * (seal ? 1 : 0.68)
      : 0;
    const leak = !seal && matched ? 0.12 + 0.73 * progress : 0;

    let validMethod = 0;
    let orientationOk = 1;
    let depthOk = 1;
    let methodReason = "";

    if (gas === 0 && method === 0) {
      validMethod = 1;
      orientationOk = orientation === 0 ? 1 : 0;
      depthOk = tube >= 0.6 ? 1 : 0;
      methodReason = "氧气不易溶于水，集气瓶倒扣在水槽中，导管伸入瓶口。";
    } else if (gas === 0 && method === 1) {
      validMethod = 1;
      orientationOk = orientation === 1 ? 1 : 0;
      depthOk = tube >= 0.55 ? 1 : 0;
      methodReason = "氧气密度大于空气，集气瓶正放并将导管伸到瓶底。";
    } else if (gas === 1 && method === 1) {
      validMethod = 1;
      orientationOk = orientation === 1 ? 1 : 0;
      depthOk = tube >= 0.55 ? 1 : 0;
      methodReason =
        "二氧化碳密度大于空气且能溶于水，采用向上排空气法并伸到瓶底。";
    } else if (gas === 1 && method === 0) {
      methodReason = "二氧化碳溶于水并与水反应，排水法无法有效收集。";
    } else {
      methodReason = `${gasName}密度大于空气，向下排空气法不能有效收集。`;
    }

    const validAssembly = orientationOk && depthOk ? 1 : 0;
    const collectible = matched && seal && validMethod && validAssembly ? 1 : 0;
    const fill = collectible ? progress : 0;
    const flow = matched && seal ? 1 : 0;
    const jarWater =
      method === 0 && validMethod && orientationOk ? 1 - fill * 0.88 : 0;
    const success = fill >= 0.99 ? 1 : 0;

    let observation: string;
    let explanation: string;

    if (!matched) {
      observation = `所选药品不产生${gasName}。`;
      explanation =
        gas === 0
          ? "氧气由过氧化氢在二氧化锰催化下分解得到。大理石与稀盐酸生成二氧化碳。"
          : "二氧化碳由大理石与稀盐酸反应得到。过氧化氢分解生成氧气。";
    } else if (!seal) {
      observation = "装置接口漏气，气体逸出，集气瓶无法集满。";
      explanation =
        "反应能够发生，但导管连接处不密闭，气体没有全部进入收集装置。";
    } else if (!validMethod) {
      observation = `${methodText[method]}不适合收集${gasName}。`;
      explanation = methodReason;
    } else if (!validAssembly) {
      if (!depthOk) {
        observation = "导管口过浅，气体从瓶口逸出。";
        explanation = "排空气法导管应接近瓶底，排水法导管口应伸入倒扣的瓶内。";
      } else {
        observation = "集气瓶方向与所选收集方法不匹配。";
        explanation = methodReason;
      }
    } else if (progress === 0) {
      observation = "装置连接正确，等待反应产生气体。";
      explanation = methodReason;
    } else if (success) {
      observation = `气泡连续产生，${gasName}已在${methodText[method]}中集满。`;
      explanation = methodReason;
    } else {
      observation = `气泡连续产生，正在用${methodText[method]}收集${gasName}。`;
      explanation = methodReason;
    }

    return {
      observation,
      explanation,
      values: {
        reaction,
        bubbles,
        flow,
        fill,
        jarWater,
        leak,
        validMethod,
        validAssembly,
        success,
      },
    };
  },
};
