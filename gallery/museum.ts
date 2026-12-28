import { el } from "./dom";
import { retained3DEntries } from "./catalog";
import { INQUIRY_SUBJECT_NAMES } from "../inquiry-guides";
const SUBJECT_NAMES: Record<string, string> = INQUIRY_SUBJECT_NAMES;
const indexDrawer = el("index-drawer");
// 首页为 3D 科学剧场：导演台、章节导航、光学控制与紧凑展品导航。
type ViewMode = "curated" | "roam";
type FocalLength = 10 | 12 | 15;
const FOCAL_LENGTHS: readonly FocalLength[] = [10, 12, 15];
type MuseumHandle = {
  setCovered: (value: boolean) => void;
  teleportZone: (
    z: "center" | "it" | "chemistry" | "physics" | "tech" | "geography",
  ) => void;
  focusByName: (name: string) => void;
  resetView: () => void;
  zoomBy: (direction: 1 | -1) => void;
  setViewMode: (mode: ViewMode) => void;
  setTourPlaying: (playing: boolean) => void;
  setMotionPlaying: (playing: boolean) => void;
  setMotionRate: (rate: number) => void;
  setFocalLength: (value: number) => void;
  setSoundEnabled?: (enabled: boolean) => void;
  setScreenChannel: (id: string, focus?: boolean) => void;
  focusSmartboard: () => void;
  dispose: () => void;
};
let activeMuseum: MuseumHandle | undefined;
for (const dialog of document.querySelectorAll("dialog")) {
  new MutationObserver(() =>
    activeMuseum?.setCovered(
      Boolean(!indexDrawer?.hidden || document.querySelector("dialog[open]")),
    ),
  ).observe(dialog, { attributes: true, attributeFilter: ["open"] });
}

const MUSEUM_HALLS = [
  "physics",
  "it",
  "tech",
  "chemistry",
  "geography",
] as const;
type Hall = (typeof MUSEUM_HALLS)[number];
const museumCatalog = [
  {
    name: "spacecraft",
    tag: "edu-spacecraft",
    subject: "tech",
    title: "飞船与空间站",
    desc: "观察空间站与星舟一号的对接结构。",
    hint: "切换空间站和载人飞船，拆解舱段、查看部件并收听讲解。",
  },
  ...retained3DEntries,
];
const reducedMotionQuery = window.matchMedia(
  "(prefers-reduced-motion: reduce)",
);
let currentHall: "all" | Hall = "all";
let selectedName = museumCatalog[0].name;
let viewMode: ViewMode = "curated";
let tourPlaying = false;
let motionPlaying = !reducedMotionQuery.matches;
let motionRate = 1;
let focalLength: FocalLength = 12;
let soundEnabled = true;

const rail = el("museum-rail");
const hallButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>("[data-hall]"),
);
const modeButtons: Array<[ViewMode, HTMLButtonElement]> = [
  ["curated", el("museum-mode-curated") as HTMLButtonElement],
  ["roam", el("museum-mode-roam") as HTMLButtonElement],
];
const tourButton = el("museum-tour") as HTMLButtonElement;
const motionButton = el("museum-motion") as HTMLButtonElement;
const focalButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>("[data-focal-length]"),
);
const motionRateButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>("[data-motion-rate]"),
);
const screenChannelButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>("[data-screen-ch]"),
);
const screenEnter = document.getElementById(
  "screen-enter",
) as HTMLAnchorElement | null;
const focusSmartboardNav = document.getElementById("focus-smartboard");
const syncSmartboardUI = (id: string, focused = false) => {
  screenChannelButtons.forEach((btn) =>
    btn.setAttribute("aria-pressed", String(btn.dataset.screenCh === id)),
  );
  if (screenEnter) screenEnter.setAttribute("href", "#" + id);
  focusSmartboardNav?.setAttribute("aria-pressed", String(focused));
};
screenChannelButtons.forEach((btn) =>
  btn.addEventListener("click", () => {
    const id = btn.dataset.screenCh;
    if (!id) return;
    stopTour();
    syncSmartboardUI(id, true);
    activeMuseum?.setScreenChannel?.(id, true);
  }),
);
const jumpToSmartboard = () => {
  stopTour();
  focusSmartboardNav?.setAttribute("aria-pressed", "true");
  activeMuseum?.focusSmartboard?.();
};
focusSmartboardNav?.addEventListener("click", jumpToSmartboard);
document
  .getElementById("screen-focus-btn")
  ?.addEventListener("click", jumpToSmartboard);
const experimentPanel = el("experiment-panel");
const expOptics = el("exp-optics");
const expMotion = el("exp-motion");
const expNote = el("exp-note");
const theaterCue = document.getElementById("theater-cue");
const dimTheaterCue = () => theaterCue?.classList.add("is-dim");
el("museum-canvas").addEventListener("pointerdown", dimTheaterCue, {
  once: true,
});
el("museum-canvas").addEventListener("wheel", dimTheaterCue, {
  once: true,
  passive: true,
});

function visibleExhibits() {
  const list =
    currentHall === "all"
      ? museumCatalog
      : museumCatalog.filter((e) => e.subject === currentHall);
  return [...list].sort(
    (a, b) =>
      Number(b.name === "spacecraft") - Number(a.name === "spacecraft") ||
      MUSEUM_HALLS.indexOf(a.subject as Hall) -
        MUSEUM_HALLS.indexOf(b.subject as Hall) ||
      museumCatalog.indexOf(a) - museumCatalog.indexOf(b),
  );
}

function updateDock() {
  const e =
    museumCatalog.find((x) => x.name === selectedName) ?? museumCatalog[0];
  const list = visibleExhibits();
  const index = Math.max(
    0,
    list.findIndex((item) => item.name === e.name),
  );
  el("dock-number").textContent =
    `${String(index + 1).padStart(2, "0")} / ${String(list.length).padStart(2, "0")}`;
  const subject = el("dock-subject");
  subject.textContent =
    e.name === "phy-optics"
      ? "物理 · 几何光学"
      : e.name === "geo-graticule"
        ? "地理 · 地球与经纬网"
        : (SUBJECT_NAMES[e.subject] ?? e.subject);
  subject.dataset.subject = e.subject;
  el("dock-title").textContent = e.name === "phy-optics" ? "光与成像" : e.title;
  el("dock-desc").textContent = e.desc;
  el("museum-enter").setAttribute("href", "#" + e.name);
  const isOptics = e.name === "phy-optics";
  experimentPanel.hidden = false;
  expOptics.hidden = !isOptics;
  expMotion.hidden = isOptics;
  if (!isOptics) {
    expNote.textContent = e.hint;
  }
  document.body.dataset.subject = e.subject;
}

function renderRail() {
  const list = visibleExhibits();
  if (!list.some((e) => e.name === selectedName)) selectedName = list[0].name;
  rail.replaceChildren(
    ...list.map((e, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "rail-item";
      btn.dataset.exhibit = e.name;
      btn.dataset.subject = e.subject;
      btn.dataset.label = `${String(idx + 1).padStart(2, "0")} ${e.name === "phy-optics" ? "光与成像" : e.title}`;
      btn.setAttribute("role", "option");
      btn.setAttribute("aria-label", e.title);
      btn.title = e.title;
      btn.tabIndex = e.name === selectedName ? 0 : -1;
      const sel = String(e.name === selectedName);
      btn.setAttribute("aria-current", sel);
      btn.setAttribute("aria-selected", sel);
      btn.innerHTML = `<span class="rail-dot"></span><span class="rail-text"><strong>${e.title}</strong><code>&lt;${e.tag}&gt;</code></span>`;
      return btn;
    }),
  );
  updateDock();
  rail
    .querySelector<HTMLButtonElement>('[aria-current="true"]')
    ?.scrollIntoView({ inline: "center", block: "nearest" });
}

function syncHallTabs() {
  hallButtons.forEach((b) =>
    b.setAttribute("aria-pressed", String(b.dataset.hall === currentHall)),
  );
}

function syncModeButtons() {
  modeButtons.forEach(([mode, button]) =>
    button.setAttribute("aria-pressed", String(mode === viewMode)),
  );
}

function syncTourButton() {
  tourButton.dataset.playing = String(tourPlaying);
  el("museum-tour-label").textContent = tourPlaying ? "暂停导览" : "自动导览";
}

function syncMotionButton() {
  motionButton.dataset.playing = String(motionPlaying);
  el("museum-motion-label").textContent = motionPlaying
    ? "暂停动态"
    : "继续动态";
}

function syncFocalButtons() {
  focalButtons.forEach((button) =>
    button.setAttribute(
      "aria-pressed",
      String(Number(button.dataset.focalLength) === focalLength),
    ),
  );
  el("focal-value").textContent = `${focalLength} cm`;
}

function syncMotionRateButtons() {
  motionRateButtons.forEach((button) =>
    button.setAttribute(
      "aria-pressed",
      String(Number(button.dataset.motionRate) === motionRate),
    ),
  );
  el("motion-rate-value").textContent = `${motionRate.toFixed(1)}×`;
}

function focusRailItem(name: string) {
  const item = rail.querySelector<HTMLButtonElement>(
    `[data-exhibit="${name}"]`,
  );
  if (!item) return;
  item.scrollIntoView({ inline: "center", block: "nearest" });
  item.focus({ preventScroll: true });
}

function stopTour() {
  tourPlaying = false;
  syncTourButton();
  activeMuseum?.setTourPlaying?.(false);
}

function selectExhibit(name: string, focusScene: boolean, focusRail = false) {
  const e = museumCatalog.find((x) => x.name === name);
  if (!e) return;
  if (currentHall !== "all" && e.subject !== currentHall) {
    currentHall = "all";
    syncHallTabs();
  }
  selectedName = name;
  renderRail();
  if (focusScene) activeMuseum?.focusByName(name);
  if (focusRail) focusRailItem(name);
}

function stepExhibit(dir: number) {
  stopTour();
  const list = visibleExhibits();
  const idx = list.findIndex((e) => e.name === selectedName);
  const next = list[(idx + dir + list.length) % list.length];
  selectExhibit(next.name, true);
}

function changeViewMode(mode: ViewMode) {
  stopTour();
  viewMode = mode;
  syncModeButtons();
  activeMuseum?.setViewMode?.(mode);
}

function changeTourPlaying(playing: boolean) {
  if (playing && viewMode !== "curated") {
    viewMode = "curated";
    syncModeButtons();
    activeMuseum?.setViewMode?.("curated");
  }
  tourPlaying = playing;
  syncTourButton();
  activeMuseum?.setTourPlaying?.(playing);
}

function changeMotionPlaying(playing: boolean) {
  motionPlaying = playing;
  syncMotionButton();
  activeMuseum?.setMotionPlaying?.(playing);
}

function changeFocalLength(value: number) {
  if (!FOCAL_LENGTHS.includes(value as FocalLength)) return;
  stopTour();
  focalLength = value as FocalLength;
  syncFocalButtons();
  activeMuseum?.setFocalLength?.(focalLength);
}

function changeMotionRate(rate: number) {
  if (!Number.isFinite(rate)) return;
  motionRate = rate;
  syncMotionRateButtons();
  activeMuseum?.setMotionRate?.(motionRate);
}

hallButtons.forEach((btn) =>
  btn.addEventListener("click", () => {
    stopTour();
    currentHall = (btn.dataset.hall ?? "all") as "all" | Hall;
    syncHallTabs();
    renderRail();
    activeMuseum?.teleportZone(currentHall === "all" ? "center" : currentHall);
  }),
);
rail.addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>(
    "[data-exhibit]",
  );
  if (!btn?.dataset.exhibit) return;
  stopTour();
  selectExhibit(btn.dataset.exhibit, true, true);
});
rail.addEventListener("keydown", (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const target = (event.target as HTMLElement).closest<HTMLButtonElement>(
    "[data-exhibit]",
  );
  if (!target?.dataset.exhibit) return;
  const list = visibleExhibits();
  const index = list.findIndex((item) => item.name === target.dataset.exhibit);
  if (index < 0) return;
  let nextIndex = index;
  if (event.key === "ArrowLeft")
    nextIndex = (index - 1 + list.length) % list.length;
  else if (event.key === "ArrowRight") nextIndex = (index + 1) % list.length;
  else if (event.key === "Home") nextIndex = 0;
  else if (event.key === "End") nextIndex = list.length - 1;
  else return;
  event.preventDefault();
  stopTour();
  selectExhibit(list[nextIndex].name, true, true);
});
el("museum-next").addEventListener("click", () => stepExhibit(1));
el("museum-prev").addEventListener("click", () => stepExhibit(-1));
el("museum-reset").addEventListener("click", () => {
  stopTour();
  currentHall = "all";
  syncHallTabs();
  selectedName = museumCatalog[0].name;
  renderRail();
  activeMuseum?.resetView();
});
el("museum-zoom-in").addEventListener("click", () => {
  stopTour();
  activeMuseum?.zoomBy(1);
});
el("museum-zoom-out").addEventListener("click", () => {
  stopTour();
  activeMuseum?.zoomBy(-1);
});
modeButtons.forEach(([mode, button]) =>
  button.addEventListener("click", () => changeViewMode(mode)),
);
tourButton.addEventListener("click", () => changeTourPlaying(!tourPlaying));
motionButton.addEventListener("click", () =>
  changeMotionPlaying(!motionPlaying),
);
focalButtons.forEach((button) =>
  button.addEventListener("click", () =>
    changeFocalLength(Number(button.dataset.focalLength)),
  ),
);
motionRateButtons.forEach((button) =>
  button.addEventListener("click", () =>
    changeMotionRate(Number(button.dataset.motionRate)),
  ),
);
el("museum-sound")?.addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  const btn = el("museum-sound");
  btn.setAttribute("aria-pressed", String(soundEnabled));
  btn.style.opacity = soundEnabled ? "1" : "0.45";
  activeMuseum?.setSoundEnabled?.(soundEnabled);
});
el("museum-fullscreen").addEventListener("click", async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    // Fullscreen can be denied by an embedded host; the museum remains usable inline.
  }
});
document.addEventListener("fullscreenchange", () => {
  el("museum-fullscreen").setAttribute(
    "aria-pressed",
    String(!!document.fullscreenElement),
  );
  el("museum-fullscreen").title = document.fullscreenElement
    ? "退出全屏"
    : "全屏";
  el("museum-fullscreen").setAttribute(
    "aria-label",
    document.fullscreenElement ? "退出全屏" : "全屏",
  );
});
reducedMotionQuery.addEventListener("change", (event) => {
  if (event.matches && motionPlaying) changeMotionPlaying(false);
});

export async function openMuseum() {
  if (activeMuseum) return;
  const host = el("museum-canvas");
  host.replaceChildren();
  try {
    const { ScienceMuseum3D } = await import("../museum-3d.ts");
    if (el("gallery").hidden || activeMuseum) return;
    activeMuseum = new ScienceMuseum3D(host, {
      onSelect: (ex) => {
        focusSmartboardNav?.setAttribute("aria-pressed", "false");
        if (ex) selectExhibit(ex.name, false);
      },
      onTourChange: (playing) => {
        tourPlaying = playing;
        syncTourButton();
      },
      onScreenChange: (ch, focused) => {
        syncSmartboardUI(ch.id, focused);
      },
      onNearbyChange: (nearby) => {
        const prompt = document.getElementById("roam-prompt");
        if (!prompt) return;
        if (nearby) {
          prompt.textContent = `按 E 聚焦：${nearby.title}（Shift 快走 · 滚轮可切第一人称）`;
          prompt.hidden = false;
        } else {
          prompt.hidden = true;
        }
      },
    });
    activeMuseum.setCovered(
      Boolean(!indexDrawer?.hidden || document.querySelector("dialog[open]")),
    );
    const restoreName = selectedName;
    if (currentHall !== "all") activeMuseum.teleportZone(currentHall);
    if (restoreName === museumCatalog[0].name && currentHall === "all") {
      activeMuseum.resetView();
    } else {
      activeMuseum.focusByName(restoreName);
    }
    activeMuseum?.setViewMode?.(viewMode);
    activeMuseum?.setTourPlaying?.(tourPlaying);
    activeMuseum?.setMotionPlaying?.(motionPlaying);
    activeMuseum?.setMotionRate?.(motionRate);
    activeMuseum?.setFocalLength?.(focalLength);
    activeMuseum?.setSoundEnabled?.(soundEnabled);
  } catch {
    host.textContent = "3D 科学剧场需要 WebGL 支持。";
  }
}

syncHallTabs();
syncModeButtons();
syncTourButton();
syncMotionButton();
syncMotionRateButtons();
syncFocalButtons();
renderRail();

export function coverMuseum(covered: boolean) {
  activeMuseum?.setCovered(covered);
}
export function closeMuseum() {
  activeMuseum?.dispose();
  activeMuseum = undefined;
}
