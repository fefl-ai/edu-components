import { registerMathSampling } from "../packages/math/src/sampling-panel.ts";
import { registerMathSimpson } from "../packages/math/src/simpson-panel.ts";
import { registerMathFunction } from "../packages/math/src/function-panel.ts";
import {
  validateMathInput,
  type MathComponentInput,
  type MathKind,
} from "../packages/math/src/contracts.ts";

registerMathSampling();
registerMathSimpson();
registerMathFunction();

interface MathPreset<K extends MathKind = MathKind> {
  label: string;
  payload: MathComponentInput<K>;
}

interface MathLesson<K extends MathKind = MathKind> {
  id: string;
  tab: string;
  title: string;
  source: string;
  kind: K;
  guide: string;
  presets: MathPreset<K>[];
}

const LESSONS: MathLesson[] = [
  {
    id: "math-sampling",
    tab: "大数定律与抽样偏差",
    title: "概率统计：均匀随机抽样收敛 vs 偏置抽样反例",
    source: "初中概率统计 / 高中必修统计",
    kind: "edu-math-sampling",
    guide:
      "观察均匀抽样下样本量增大时累计均值如何逼近总体均值 60；再切换至「偏置抽样反例」，验证只从高值群体抽样时即使增大样本量仍持续偏高。",
    presets: [
      {
        label: "均匀随机抽样",
        payload: {
          version: 1,
          id: "math-sampling-uniform",
          kind: "edu-math-sampling",
          config: { mode: "interactive" },
          data: {
            populationMean: 60,
            biasStrength: 15,
            sampleSize: 120,
            seed: 42,
            policy: "uniform",
          },
        },
      },
      {
        label: "偏置抽样反例",
        payload: {
          version: 1,
          id: "math-sampling-biased",
          kind: "edu-math-sampling",
          config: { mode: "interactive" },
          data: {
            populationMean: 60,
            biasStrength: 15,
            sampleSize: 120,
            seed: 42,
            policy: "biased",
          },
        },
      },
    ],
  },
  {
    id: "math-simpson",
    tab: "辛普森悖论",
    title: "统计决策：分组均胜出却在合并后反转",
    source: "高中统计案例 / 概率与统计决策",
    kind: "edu-math-simpson",
    guide:
      "用医院轻症/重症两组对比：每一组都是方案 A 治愈率更高，但因人数（权重）差 10 倍，合起来算总治愈率却是方案 B 反超。点击「均衡权重对照」观察人数相同时的变化。",
    presets: [
      {
        label: "经典悖论反例",
        payload: {
          version: 1,
          id: "math-simpson-paradox",
          kind: "edu-math-simpson",
          config: { mode: "interactive" },
          data: {
            groups: [
              { label: "轻症组", aSuccess: 8, aTotal: 10, bSuccess: 75, bTotal: 100 },
              { label: "重症组", aSuccess: 40, aTotal: 100, bSuccess: 3, bTotal: 10 },
            ],
          },
        },
      },
      {
        label: "均衡权重对照",
        payload: {
          version: 1,
          id: "math-simpson-balanced",
          kind: "edu-math-simpson",
          config: { mode: "interactive" },
          data: {
            groups: [
              { label: "轻症组", aSuccess: 40, aTotal: 50, bSuccess: 35, bTotal: 50 },
              { label: "重症组", aSuccess: 25, aTotal: 50, bSuccess: 15, bTotal: 50 },
            ],
          },
        },
      },
    ],
  },
  {
    id: "math-function",
    tab: "函数变换与切线极值",
    title: "函数与导数：参数变换、解析导数与切线动态联动",
    source: "初中二次函数 / 高中三角函数与导数",
    kind: "edu-math-function",
    guide:
      "观察二次函数 x²-2x+1 在驻点 x₀=1 处切线水平且取极小值 0；切换至正弦函数 2·sin(0.5x) 观察原点切线斜率为 1。",
    presets: [
      {
        label: "二次函数驻点 (x0=1)",
        payload: {
          version: 1,
          id: "math-fn-quad",
          kind: "edu-math-function",
          config: { mode: "interactive" },
          data: { kind: "quadratic", a: 1, b: -2, c: 1, x0: 1, xMin: -5, xMax: 5 },
        },
      },
      {
        label: "正弦函数原点斜率 (x0=0)",
        payload: {
          version: 1,
          id: "math-fn-sine",
          kind: "edu-math-function",
          config: { mode: "interactive" },
          data: { kind: "sine", a: 2, b: 0.5, c: 0, x0: 0, xMin: -5, xMax: 5 },
        },
      },
    ],
  },
];

type EduElement = HTMLElement & {
  input: unknown;
  dispose?: () => void;
};

const THEMES = [
  { key: "dark", label: "深色" },
  { key: "light", label: "亮色" },
  { key: "projector", label: "投影" },
] as const;

let currentLessonIndex = 0;
let currentPresetIndex = 0;
let themeIndex = 0;
let classroom = false;
let activeEl: EduElement | null = null;

const tabsEl = document.getElementById("lesson-tabs")!;
const presetsEl = document.getElementById("preset-buttons")!;
const stageEl = document.getElementById("stage")!;
const titleEl = document.getElementById("lesson-title")!;
const sourceEl = document.getElementById("lesson-source")!;
const kindEl = document.getElementById("lesson-kind")!;
const guideEl = document.getElementById("lesson-guide")!;
const contractEl = document.getElementById("contract-status")!;
const eventEl = document.getElementById("event-status")!;
const themeBtn = document.getElementById("btn-theme")!;
const classroomBtn = document.getElementById("btn-classroom")!;

function applyAppearance(el: EduElement | null) {
  const theme = THEMES[themeIndex];
  document.body.dataset.theme = theme.key;
  document.body.dataset.classroom = String(classroom);
  themeBtn.textContent = `主题：${theme.label}`;
  classroomBtn.setAttribute("aria-pressed", String(classroom));
  if (!el) return;
  if (theme.key === "dark") el.removeAttribute("theme");
  else el.setAttribute("theme", theme.key);
  el.toggleAttribute("data-classroom", classroom);
}

function renderTabs() {
  tabsEl.replaceChildren(
    ...LESSONS.map((lesson, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = lesson.tab;
      btn.setAttribute("aria-pressed", String(idx === currentLessonIndex));
      btn.onclick = () => {
        if (idx === currentLessonIndex) return;
        currentLessonIndex = idx;
        currentPresetIndex = 0;
        mountLesson();
      };
      return btn;
    }),
  );
}

function renderPresets(lesson: MathLesson) {
  presetsEl.replaceChildren(
    ...lesson.presets.map((preset, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = preset.label;
      btn.setAttribute("aria-pressed", String(idx === currentPresetIndex));
      btn.onclick = () => {
        currentPresetIndex = idx;
        applyPreset(lesson, preset);
        renderPresets(lesson);
      };
      return btn;
    }),
  );
}

function applyPreset(lesson: MathLesson, preset: MathPreset) {
  const err = validateMathInput(preset.payload, lesson.kind);
  if (err) {
    contractEl.textContent = `契约校验失败：${err.path} - ${err.message}`;
    return;
  }
  const kindCode = document.createElement("code");
  kindCode.textContent = lesson.kind;
  const idCode = document.createElement("code");
  idCode.textContent = preset.payload.id;
  contractEl.replaceChildren(
    document.createTextNode("契约校验通过："),
    kindCode,
    document.createTextNode(" · "),
    idCode,
  );
  if (activeEl) {
    activeEl.input = preset.payload;
  }
}

function mountLesson() {
  activeEl?.dispose?.();
  activeEl = null;
  stageEl.replaceChildren();

  const lesson = LESSONS[currentLessonIndex];
  const preset = lesson.presets[currentPresetIndex] ?? lesson.presets[0];

  renderTabs();
  sourceEl.textContent = lesson.source;
  kindEl.textContent = `<${lesson.kind}>`;
  titleEl.textContent = lesson.title;
  guideEl.textContent = lesson.guide;
  eventEl.textContent = "等待交互事件";

  const el = document.createElement(lesson.kind) as EduElement;
  applyAppearance(el);
  el.addEventListener("edu:intent", (e: Event) => {
    const detail = (e as CustomEvent).detail as { action?: string } | undefined;
    eventEl.textContent = `收到 edu:intent (${detail?.action ?? "update"})`;
  });
  el.addEventListener("edu:change", () => {
    eventEl.textContent = "状态已提交 (edu:change)";
  });
  el.addEventListener("edu:error", (e: Event) => {
    const detail = (e as CustomEvent).detail as { payload?: { message?: string } } | undefined;
    eventEl.textContent = `异常 edu:error：${detail?.payload?.message ?? "未知错误"}`;
  });

  activeEl = el;
  stageEl.append(el);
  applyPreset(lesson, preset);
  renderPresets(lesson);
}

themeBtn.onclick = () => {
  themeIndex = (themeIndex + 1) % THEMES.length;
  applyAppearance(activeEl);
};

classroomBtn.onclick = () => {
  classroom = !classroom;
  applyAppearance(activeEl);
};

mountLesson();
