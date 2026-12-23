import type { Experiment } from "./types.ts";

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const read = (p: Record<string, number>, key: string, fallback: number) => {
  const value = p[key];
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
};

const GAP_TOLERANCE_CM = 0.5;
const RIM_MARGIN_MM = 2;
const PAPER_MARGIN_MM = 2;
const CONTACT_TOLERANCE_MM = 3;
const FUNNEL_CAPACITY_ML = 60;

export const c08: Experiment = {
  title: "过滤操作：一贴二低三靠",
  question:
    "怎样摆放滤纸、漏斗、玻璃棒和烧杯，才能得到澄清滤液并截留难溶性杂质？",
  controls: [
    {
      key: "wallGap",
      label: "滤纸与漏斗壁间隙",
      min: 0,
      max: 2,
      step: 0.1,
      value: 0.3,
      unit: "cm",
    },
    {
      key: "paperOffset",
      label: "滤纸边相对漏斗口",
      min: -12,
      max: 12,
      step: 1,
      value: -4,
      unit: "mm",
    },
    {
      key: "liquidLevel",
      label: "液面相对滤纸边",
      min: -15,
      max: 10,
      step: 1,
      value: -6,
      unit: "mm",
    },
    {
      key: "spoutRodGap",
      label: "烧杯嘴与玻璃棒间隙",
      min: 0,
      max: 25,
      step: 1,
      value: 1,
      unit: "mm",
    },
    {
      key: "rodPaperGap",
      label: "玻璃棒与三层滤纸间隙",
      min: 0,
      max: 25,
      step: 1,
      value: 1,
      unit: "mm",
    },
    {
      key: "stemWallGap",
      label: "漏斗下端与烧杯壁间隙",
      min: 0,
      max: 25,
      step: 1,
      value: 1,
      unit: "mm",
    },
    {
      key: "pourRateMlPerS",
      label: "倾倒速度",
      min: 0,
      max: 5,
      step: 0.2,
      value: 2,
      unit: "mL/s",
    },
    {
      key: "pourTimeS",
      label: "倾倒时间",
      min: 0,
      max: 12,
      step: 0.5,
      value: 8,
      unit: "s",
    },
    {
      key: "insolubleLoadG",
      label: "难溶性固体",
      min: 0,
      max: 8,
      step: 0.2,
      value: 3,
      unit: "g",
    },
    {
      key: "dissolvedNaclG",
      label: "已溶解氯化钠",
      min: 0,
      max: 6,
      step: 0.2,
      value: 2.4,
      unit: "g",
    },
  ],
  evaluate(p, t) {
    const progress = clamp(Number.isFinite(t) ? t : 0, 0, 1);
    const wallGap = Math.max(0, read(p, "wallGap", 0.3));
    const paperOffset = read(p, "paperOffset", -4);
    const liquidLevel = read(p, "liquidLevel", -6);
    const spoutRodGap = Math.max(0, read(p, "spoutRodGap", 1));
    const rodPaperGap = Math.max(0, read(p, "rodPaperGap", 1));
    const stemWallGap = Math.max(0, read(p, "stemWallGap", 1));
    const pourRate = Math.max(0, read(p, "pourRateMlPerS", 2));
    const pourTime = Math.max(0, read(p, "pourTimeS", 8));
    const insolubleLoad = clamp(read(p, "insolubleLoadG", 3), 0, 8);
    const dissolvedNacl = clamp(read(p, "dissolvedNaclG", 2.4), 0, 6);

    const tight = wallGap <= GAP_TOLERANCE_CM;
    const paperBelowRim = paperOffset <= -RIM_MARGIN_MM;
    const liquidBelowPaper = liquidLevel <= -PAPER_MARGIN_MM;
    const spoutTouchRod = spoutRodGap <= CONTACT_TOLERANCE_MM;
    const rodTouchPaper = rodPaperGap <= CONTACT_TOLERANCE_MM;
    const stemTouchWall = stemWallGap <= CONTACT_TOLERANCE_MM;

    const paperAboveRim = paperOffset > 0;
    const liquidOverPaper = liquidLevel > 0;
    const bypass = paperAboveRim || liquidOverPaper;
    const pass =
      tight &&
      paperBelowRim &&
      liquidBelowPaper &&
      spoutTouchRod &&
      rodTouchPaper &&
      stemTouchWall;

    const criteria = [
      tight,
      paperBelowRim,
      liquidBelowPaper,
      spoutTouchRod,
      rodTouchPaper,
      stemTouchWall,
    ];
    const violations = criteria.filter((item) => !item).length;

    const pouredMl = pourRate * pourTime * progress;
    const active = pouredMl > 1e-9;
    const acceptedMl = Math.min(pouredMl, FUNNEL_CAPACITY_ML);
    const overflowMl = Math.max(0, pouredMl - acceptedMl);
    const clogging = clamp(insolubleLoad / 10, 0, 1);
    const flowFraction = clamp(
      1 - violations * 0.11 - clogging * 0.18,
      0.12,
      1,
    );
    const mouthCapture = spoutTouchRod ? 1 : 0.18;
    const paperCapture = rodTouchPaper ? 1 : 0.35;
    const capturedMl = acceptedMl * mouthCapture * paperCapture;
    const spillMl = acceptedMl - capturedMl;
    const spoutMissMl = acceptedMl * (1 - mouthCapture);
    const rodMissMl = acceptedMl * mouthCapture * (1 - paperCapture);
    const bypassFraction = bypass ? 0.55 : 0;
    const bypassMl = capturedMl * bypassFraction;
    const processedMl = capturedMl - bypassMl;
    const filtrateThroughPaperMl = processedMl * flowFraction;
    const holdupMl = processedMl - filtrateThroughPaperMl;
    const filtrateMl = filtrateThroughPaperMl + bypassMl;

    const processedFraction = active ? progress : 0;
    const retentionEfficiency = pass
      ? 1
      : clamp(
          (tight ? 0.9 : 0.3) *
            mouthCapture *
            (rodTouchPaper ? 1 : 0.35) *
            (bypass ? 0.3 : 1) *
            (stemTouchWall ? 1 : 0.85),
          0,
          0.96,
        );
    const retainedSolidG =
      insolubleLoad * processedFraction * retentionEfficiency;
    const escapedSolidG = insolubleLoad * processedFraction - retainedSolidG;
    const solidRemainingG = insolubleLoad * (1 - processedFraction);

    let penalty = 0;
    if (!tight) {
      penalty += 0.3 + 0.2 * clamp((wallGap - GAP_TOLERANCE_CM) / 1.5, 0, 1);
    }
    if (!paperBelowRim) penalty += 0.12;
    if (!liquidBelowPaper) penalty += 0.1;
    if (bypass) penalty += 0.36;
    if (!spoutTouchRod) penalty += 0.12;
    if (!rodTouchPaper) penalty += 0.14;
    if (!stemTouchWall) penalty += 0.1;
    penalty += bypassFraction * 0.16;
    const clarity = clamp(1 - penalty, 0, 1);
    const turbidity = 1 - clarity;
    const splash = active && (!spoutTouchRod || !stemTouchWall) ? 1 : 0;

    const passedShare =
      pouredMl > 1e-9 ? clamp(filtrateMl / pouredMl, 0, 1) : 0;
    const filtrateNaclG = dissolvedNacl * passedShare;

    let observation: string;
    if (!active) {
      observation = "尚未倾倒液体，滤液为 0 mL，滤纸上没有新增截留固体。";
    } else if (pass) {
      observation = `六项操作正确，滤液 ${filtrateMl.toFixed(1)} mL，呈澄清状态，滤纸截留难溶固体 ${retainedSolidG.toFixed(2)} g。`;
    } else {
      const issues: string[] = [];
      if (!tight) {
        issues.push(`滤纸未贴壁（间隙 ${wallGap.toFixed(1)} cm），出现沟流`);
      }
      if (!paperBelowRim) {
        issues.push(
          paperAboveRim
            ? "滤纸边缘高于漏斗口，出现旁路"
            : "滤纸边低于漏斗口的余量不足",
        );
      }
      if (!liquidBelowPaper) {
        issues.push(
          liquidOverPaper
            ? "液面高于滤纸边缘，液体从纸外旁路流下"
            : "液面低于滤纸边缘的余量不足",
        );
      }
      if (!spoutTouchRod) issues.push("烧杯嘴未靠玻璃棒，出现飞溅");
      if (!rodTouchPaper) issues.push("玻璃棒未接触三层滤纸处");
      if (!stemTouchWall) {
        issues.push("漏斗下端长管未靠烧杯内壁，出现飞溅或前沿受阻");
      }
      const lossNote =
        spillMl > 0.05
          ? `约 ${spillMl.toFixed(1)} mL 液体未进入漏斗。`
          : bypassMl > 0.05
            ? `约 ${bypassMl.toFixed(1)} mL 液体绕过纸边进入接收烧杯。`
            : "";
      observation = `操作未达标：${issues.join("；")}。${lossNote}滤液澄清度 ${(clarity * 100).toFixed(0)}%。`;
    }

    return {
      observation,
      explanation:
        "一贴要求滤纸紧贴漏斗内壁；二低要求滤纸边低于漏斗口、液面低于滤纸边；三靠要求烧杯嘴靠玻璃棒、玻璃棒靠三层滤纸、漏斗下端长管靠烧杯内壁。过滤只能除去难溶性固体，已溶解的氯化钠不会被滤纸除去。",
      values: {
        tight: Number(tight),
        paperBelowRim: Number(paperBelowRim),
        liquidBelowPaper: Number(liquidBelowPaper),
        spoutTouchRod: Number(spoutTouchRod),
        rodTouchPaper: Number(rodTouchPaper),
        stemTouchWall: Number(stemTouchWall),
        pass: Number(pass),
        bypass: Number(bypass),
        splash,
        violations,
        clarity,
        turbidity,
        filterRate:
          pourRate *
          flowFraction *
          mouthCapture *
          paperCapture *
          (1 - bypassFraction),
        pouredMl,
        funnelCapacityMl: FUNNEL_CAPACITY_ML,
        capturedMl,
        processedMl,
        filtrateMl,
        holdupMl,
        overflowMl,
        spillMl,
        spoutMissMl,
        rodMissMl,
        bypassMl,
        insolubleLoadG: insolubleLoad,
        retainedSolidG,
        escapedSolidG,
        solidRemainingG,
        dissolvedNaclG: dissolvedNacl,
        filtrateNaclG,
        naclRemovedG: 0,
      },
    };
  },
};
