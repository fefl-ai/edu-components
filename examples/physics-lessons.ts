import { registerPhysicsKinematics } from "../packages/physics/src/kinematics-panel.ts";
import { registerPhysicsCircuit } from "../packages/physics/src/circuit-panel.ts";
import { registerPhysicsOptics } from "../packages/physics/src/optics-panel.ts";
import {
  validatePhysicsInput,
  type PhysicsComponentInput,
  type PhysicsKind,
} from "../packages/physics/src/contracts.ts";

registerPhysicsKinematics();
registerPhysicsCircuit();
registerPhysicsOptics();

interface PhysicsPreset<K extends PhysicsKind = PhysicsKind> {
  label: string;
  payload: PhysicsComponentInput<K>;
}

interface PhysicsLesson<K extends PhysicsKind = PhysicsKind> {
  id: string;
  tab: string;
  title: string;
  source: string;
  kind: K;
  guide: string;
  presets: PhysicsPreset<K>[];
}

const LESSONS: PhysicsLesson[] = [
  {
    id: "phy-kinematics",
    tab: "运动图像与折返反例",
    title: "匀变速直线运动：x-t / v-t 联动与折返点加速度反例",
    source: "初中机械运动 / 高中必修1",
    kind: "edu-phy-kinematics",
    guide:
      "在 t=4s 折返点时速度 v=0 但加速度 a=-2 m/s² 并不为零；切换到 t=8s 观察位移回零但总路程已达 32 m。",
    presets: [
      {
        label: "折返点反例 (t=4s)",
        payload: {
          version: 1,
          id: "phy-kin-turn",
          kind: "edu-phy-kinematics",
          config: { mode: "interactive" },
          data: { v0: 8, a: -2, duration: 10, t: 4 },
        },
      },
      {
        label: "回到原点路程32m (t=8s)",
        payload: {
          version: 1,
          id: "phy-kin-back",
          kind: "edu-phy-kinematics",
          config: { mode: "interactive" },
          data: { v0: 8, a: -2, duration: 10, t: 8 },
        },
      },
    ],
  },
  {
    id: "phy-circuit",
    tab: "闭合电路与最大功率",
    title: "欧姆定律：R=r 最大输出功率与并联电阻规律",
    source: "初中欧姆定律 / 高中必修3",
    kind: "edu-phy-circuit",
    guide:
      "闭合电路内阻 r=4Ω 时，外电阻 R1=4Ω 取得最大输出功率 9W；继续增大外电阻至 20Ω，输出功率反而下降至 5W。",
    presets: [
      {
        label: "R1=r=4Ω 最大功率 (9W)",
        payload: {
          version: 1,
          id: "phy-cir-max",
          kind: "edu-phy-circuit",
          config: { mode: "interactive" },
          data: { topology: "closed", emf: 12, internalR: 4, r1: 4, r2: 10 },
        },
      },
      {
        label: "外阻增大功率反降反例 (R1=20Ω)",
        payload: {
          version: 1,
          id: "phy-cir-drop",
          kind: "edu-phy-circuit",
          config: { mode: "interactive" },
          data: { topology: "closed", emf: 12, internalR: 4, r1: 20, r2: 10 },
        },
      },
    ],
  },
  {
    id: "phy-optics",
    tab: "透镜成像与遮挡反例",
    title: "几何光学：薄凸透镜成像规律与半透镜遮挡实验",
    source: "初中透镜应用 / 高中选择性必修1",
    kind: "edu-phy-optics",
    guide:
      "遮挡下半个凸透镜时，像依然完整且像距不变，仅相对亮度减半为 50%；当物距 u=f 时出射光平行不成像。",
    presets: [
      {
        label: "u=2f 等大实像",
        payload: {
          version: 1,
          id: "phy-opt-real",
          kind: "edu-phy-optics",
          config: { mode: "interactive" },
          data: { focalLength: 10, objectDistance: 20, objectHeight: 4, occludedHalf: false },
        },
      },
      {
        label: "遮挡半透镜反例",
        payload: {
          version: 1,
          id: "phy-opt-occ",
          kind: "edu-phy-optics",
          config: { mode: "interactive" },
          data: { focalLength: 10, objectDistance: 20, objectHeight: 4, occludedHalf: true },
        },
      },
      {
        label: "焦平面不成像 (u=f)",
        payload: {
          version: 1,
          id: "phy-opt-none",
          kind: "edu-phy-optics",
          config: { mode: "interactive" },
          data: { focalLength: 10, objectDistance: 10, objectHeight: 4, occludedHalf: false },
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

function renderPresets(lesson: PhysicsLesson) {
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

function applyPreset(lesson: PhysicsLesson, preset: PhysicsPreset) {
  const err = validatePhysicsInput(preset.payload, lesson.kind);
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
