import { registerSignal } from "../packages/it/src/signal-panel";
import { registerNetwork } from "../packages/it/src/network-panel";
import { registerSortSearch } from "../packages/it/src/sort-search-panel";
import { validateInput, type ComponentInput, type Kind } from "../packages/it/src/contracts";

registerSignal();
registerNetwork();
registerSortSearch();

interface LessonPreset<K extends Kind = Kind> {
  label: string;
  payload: ComponentInput<K>;
}

interface MicroLesson<K extends Kind = Kind> {
  id: string;
  tab: string;
  title: string;
  source: string;
  kind: K;
  guide: string;
  presets: LessonPreset<K>[];
}

const LESSONS: MicroLesson[] = [
  {
    id: "signal-aliasing",
    tab: "采样与混叠",
    title: "声音数字化：正常采样与欠采样混叠对比",
    source: "粤教必修1 1.2 · 小学4 / 初中7 / 高中",
    kind: "edu-signal",
    guide:
      "先观察正常采样（16 Hz 采 2 Hz 正弦波）的重建曲线；再切换到「欠采样反例」，观察 10 Hz 采 8 Hz 方波时出现的基频折叠 2 Hz 混叠失真。",
    presets: [
      {
        label: "正常采样（无混叠）",
        payload: {
          version: 1,
          id: "demo-signal-normal",
          kind: "edu-signal",
          config: { mode: "interactive" },
          data: { hz: 2, rate: 16, shape: 0, bits: 4 },
        },
      },
      {
        label: "欠采样反例（基频折叠）",
        payload: {
          version: 1,
          id: "demo-signal-aliasing",
          kind: "edu-signal",
          config: { mode: "interactive" },
          data: { hz: 8, rate: 10, shape: 2, bits: 3 },
        },
      },
    ],
  },
  {
    id: "network-ttl",
    tab: "网络分包与 TTL",
    title: "分组交换：MTU 分包、多跳转发与 TTL 归零丢包",
    source: "高中必修2 第3章 · 小学 / 初中 / 高中",
    kind: "edu-network",
    guide:
      "对比多跳可达（2400 B 按 MTU 1000 B 分片）与「TTL=1 归零丢包反例」「断链不可达反例」，验证分片数量与路由器丢包行为。",
    presets: [
      {
        label: "多跳可达（MTU 分片）",
        payload: {
          version: 1,
          id: "demo-network-ok",
          kind: "edu-network",
          config: { mode: "interactive" },
          data: { dataBytes: 2400, mtu: 1000, ttl: 5, linkBroken: false },
        },
      },
      {
        label: "TTL=1 归零丢包反例",
        payload: {
          version: 1,
          id: "demo-network-ttl",
          kind: "edu-network",
          config: { mode: "interactive" },
          data: { dataBytes: 2400, mtu: 1000, ttl: 1, linkBroken: false },
        },
      },
      {
        label: "断链不可达反例",
        payload: {
          version: 1,
          id: "demo-network-broken",
          kind: "edu-network",
          config: { mode: "interactive" },
          data: { dataBytes: 1500, mtu: 1000, ttl: 5, linkBroken: true },
        },
      },
    ],
  },
  {
    id: "search-compare",
    tab: "顺序 vs 二分查找",
    title: "查找效率对照：8 元有序表的顺序与二分查找",
    source: "高中选修1 第3章 · 小学5 / 初中8 / 高中",
    kind: "edu-sort-search",
    guide:
      "在同一个 8 元有序数组中查找目标 42，对比顺序查找逐个比对与二分查找每次折半排除一半区间（最多 4 次比较）的次数差异。",
    presets: [
      {
        label: "顺序查找（8 元有序表）",
        payload: {
          version: 1,
          id: "demo-search-linear",
          kind: "edu-sort-search",
          config: { mode: "interactive" },
          data: {
            algo: "linear",
            array: [3, 8, 12, 19, 25, 31, 42, 56],
            target: 42,
          },
        },
      },
      {
        label: "二分查找（最多 4 次比较）",
        payload: {
          version: 1,
          id: "demo-search-binary",
          kind: "edu-sort-search",
          config: { mode: "interactive" },
          data: {
            algo: "binary",
            array: [3, 8, 12, 19, 25, 31, 42, 56],
            target: 42,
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
  if (theme.key === "dark") {
    el.removeAttribute("theme");
  } else {
    el.setAttribute("theme", theme.key);
  }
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

function renderPresets(lesson: MicroLesson) {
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

function applyPreset(lesson: MicroLesson, preset: LessonPreset) {
  const err = validateInput(preset.payload, lesson.kind);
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
    const detail = (e as CustomEvent).detail as { type?: string } | undefined;
    eventEl.textContent = `收到 edu:intent (${detail?.type ?? "update"})`;
  });
  el.addEventListener("edu:change", () => {
    eventEl.textContent = "状态已提交 (edu:change)";
  });
  el.addEventListener("edu:error", (e: Event) => {
    const detail = (e as CustomEvent).detail as { message?: string } | undefined;
    eventEl.textContent = `异常 edu:error：${detail?.message ?? "未知错误"}`;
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
