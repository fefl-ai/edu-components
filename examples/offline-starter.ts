import { registerBinary } from "../packages/it/src/binary-panel";
import { validateInput, type ComponentInput } from "../packages/it/src/contracts";

registerBinary();

type EduEl = HTMLElement & { input: unknown; dispose?: () => void };

const PRESETS: Record<"normal" | "flip2", ComponentInput<"edu-binary">> = {
  normal: {
    version: 1,
    id: "offline-binary-normal",
    kind: "edu-binary",
    config: { mode: "interactive" },
    data: { bits: [0, 1, 0, 0, 0, 0, 0, 1], flipped: [] },
  },
  flip2: {
    version: 1,
    id: "offline-binary-flip2",
    kind: "edu-binary",
    config: { mode: "interactive" },
    data: { bits: [0, 1, 0, 0, 0, 0, 0, 1], flipped: [0, 1] },
  },
};

const THEMES = [
  { key: "dark", label: "深色" },
  { key: "light", label: "亮色" },
  { key: "projector", label: "投影" },
] as const;

let themeIndex = 0;
let classroom = false;

const stageEl = document.getElementById("stage")!;
const normalBtn = document.getElementById("preset-normal")!;
const flip2Btn = document.getElementById("preset-flip2")!;
const themeBtn = document.getElementById("btn-theme")!;
const classroomBtn = document.getElementById("btn-classroom")!;

const el = document.createElement("edu-binary") as EduEl;
stageEl.append(el);

function applyAppearance() {
  const theme = THEMES[themeIndex];
  document.body.dataset.theme = theme.key;
  document.body.dataset.classroom = String(classroom);
  themeBtn.textContent = `主题：${theme.label}`;
  classroomBtn.setAttribute("aria-pressed", String(classroom));
  if (theme.key === "dark") el.removeAttribute("theme");
  else el.setAttribute("theme", theme.key);
  el.toggleAttribute("data-classroom", classroom);
}

function loadPreset(key: "normal" | "flip2") {
  const payload = PRESETS[key];
  const err = validateInput(payload, "edu-binary");
  if (err) throw new Error(`${err.path}: ${err.message}`);
  el.input = payload;
  normalBtn.setAttribute("aria-pressed", String(key === "normal"));
  flip2Btn.setAttribute("aria-pressed", String(key === "flip2"));
}

normalBtn.onclick = () => loadPreset("normal");
flip2Btn.onclick = () => loadPreset("flip2");
themeBtn.onclick = () => {
  themeIndex = (themeIndex + 1) % THEMES.length;
  applyAppearance();
};
classroomBtn.onclick = () => {
  classroom = !classroom;
  applyAppearance();
};

applyAppearance();
loadPreset("normal");
