import { registerTechStructure } from "../packages/tech/src/structure-panel.ts";
import { registerTechWorkflow } from "../packages/tech/src/workflow-panel.ts";
import {
  validateTechInput,
  type TechComponentInput,
  type TechKind,
} from "../packages/tech/src/contracts.ts";

registerTechStructure();
registerTechWorkflow();

interface TechPreset<K extends TechKind = TechKind> {
  label: string;
  payload: TechComponentInput<K>;
}

interface TechLesson<K extends TechKind = TechKind> {
  id: string;
  tab: string;
  title: string;
  source: string;
  kind: K;
  guide: string;
  presets: TechPreset<K>[];
}

const LESSONS: TechLesson[] = [
  {
    id: "tech-structure",
    tab: "结构受力与稳定性",
    title: "结构与设计：三角形抗剪切与重心支撑面稳定性",
    source: "高中通用技术 必修2 第1单元",
    kind: "edu-tech-structure",
    guide:
      "先观察窄底座高重心四边形框架在 30° 倾角下失稳倾倒且发生剪切变形；再切换至「加宽支撑 + 三角形桁架稳定」，验证剪切变形归零且恢复稳定。",
    presets: [
      {
        label: "倾倒+剪切变形反例",
        payload: {
          version: 1,
          id: "tech-struct-unstable",
          kind: "edu-tech-structure",
          config: { mode: "interactive" },
          data: {
            frameType: "quad",
            lateralForce: 40,
            baseWidth: 40,
            cgHeight: 40,
            tiltDeg: 30,
          },
        },
      },
      {
        label: "加宽支撑 + 三角形桁架稳定",
        payload: {
          version: 1,
          id: "tech-struct-stable",
          kind: "edu-tech-structure",
          config: { mode: "interactive" },
          data: {
            frameType: "truss",
            lateralForce: 10,
            baseWidth: 100,
            cgHeight: 40,
            tiltDeg: 30,
          },
        },
      },
    ],
  },
  {
    id: "tech-workflow",
    tab: "流程优化与关键路径",
    title: "流程与设计：时序优化、关键路径与非关键工序误区",
    source: "高中通用技术 必修2 第2单元",
    kind: "edu-tech-workflow",
    guide:
      "对比并行优化（19 分钟）、仅缩短非关键工序（总工期仍为 19 分钟）以及串行低效流程（22 分钟），理解关键路径对工期的决定性作用。",
    presets: [
      {
        label: "并行优化 (19分)",
        payload: {
          version: 1,
          id: "tech-wf-parallel",
          kind: "edu-tech-workflow",
          config: { mode: "interactive" },
          data: {
            tasks: [
              { id: "T1", label: "备料", duration: 4, deps: [] },
              { id: "T2", label: "加工底座", duration: 10, deps: ["T1"] },
              { id: "T3", label: "加工支架", duration: 3, deps: ["T1"] },
              { id: "T4", label: "总装调试", duration: 5, deps: ["T2", "T3"] },
            ],
          },
        },
      },
      {
        label: "缩短非关键工序反例 (仍19分)",
        payload: {
          version: 1,
          id: "tech-wf-noncrit",
          kind: "edu-tech-workflow",
          config: { mode: "interactive" },
          data: {
            tasks: [
              { id: "T1", label: "备料", duration: 4, deps: [] },
              { id: "T2", label: "加工底座", duration: 10, deps: ["T1"] },
              { id: "T3", label: "加工支架", duration: 1, deps: ["T1"] },
              { id: "T4", label: "总装调试", duration: 5, deps: ["T2", "T3"] },
            ],
          },
        },
      },
      {
        label: "串行低效流程 (22分)",
        payload: {
          version: 1,
          id: "tech-wf-serial",
          kind: "edu-tech-workflow",
          config: { mode: "interactive" },
          data: {
            tasks: [
              { id: "T1", label: "备料", duration: 4, deps: [] },
              { id: "T2", label: "加工底座", duration: 10, deps: ["T1"] },
              { id: "T3", label: "加工支架", duration: 3, deps: ["T2"] },
              { id: "T4", label: "总装调试", duration: 5, deps: ["T3"] },
            ],
          },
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

function renderPresets(lesson: TechLesson) {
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

function applyPreset(lesson: TechLesson, preset: TechPreset) {
  const err = validateTechInput(preset.payload, lesson.kind);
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
