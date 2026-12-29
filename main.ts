/// <reference types="vite/client" />
import { catalog, entries, has3D, RETAINED_3D, type Entry } from "./gallery/catalog";
import { integrationFor } from "./gallery/integration";
import { loadPanel } from "./gallery/load-panel";
import { el } from "./gallery/dom";
import { bindInquiry } from "./gallery/inquiry";
import { closeMuseum, coverMuseum, openMuseum } from "./gallery/museum";
import { INQUIRY_SUBJECT_NAMES } from "./inquiry-guides";
const SUBJECT_NAMES: Record<string, string> = INQUIRY_SUBJECT_NAMES;

/** 展示层收口：非保留件在详情页/美术馆弹窗中只呈现 2D 实验台。 */
function enforce2DDisplay(component: HTMLElement, name: string) {
  if (!["math-simpson", "math-sampling", "math-function", "tech-workflow"].includes(name)) {
    return;
  }
  type ShadowPanel = HTMLElement & {
    view3d?: boolean;
    webglFailed?: boolean;
    mount3D?: () => void;
    updateComplete?: Promise<unknown>;
  };
  const panel = component as ShadowPanel;
  if ("view3d" in panel) panel.view3d = false;
  if (name === "math-simpson") {
    // Simpson 面板没有 view3d 开关，展示层在挂载前阻止其无条件创建 3D 舞台。
    panel.webglFailed = true;
    panel.mount3D = () => {};
  }
  const hide3D = () => {
    const root = panel.shadowRoot;
    if (!root) return;
    const css = ".stage-3d, .stage-3d-toggle { display: none !important; }";
    try {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(css);
      root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
    } catch {
      const style = document.createElement("style");
      style.textContent = css;
      root.append(style);
    }
  };
  const settled = panel.updateComplete;
  if (settled) void settled.then(hide3D, hide3D);
  else queueMicrotask(hide3D);
}

// 全库目录抽屉：从 3D 科学教室随时检索全部组件。
const indexDrawer = el("index-drawer");
const indexBackdrop = el("index-backdrop");
const catalogButton = el("jump-catalog");
const background = [document.querySelector<HTMLElement>(".top")!, el("gallery"), el("detail")];
function openIndex() {
  if (!indexDrawer.hidden) return;
  indexBackdrop.hidden = indexDrawer.hidden = false;
  catalogButton.setAttribute("aria-expanded", "true");
  for (const node of background) node.inert = true;
  coverMuseum(true);
  if (!cards.size) {
    catalog.forEach(cardFor);
    list();
  }
  // 手机打开目录时避免键盘自动弹出，桌面可直接输入。
  (matchMedia("(pointer: coarse)").matches ? el("close-index") : search).focus({ preventScroll: true });
}
function closeIndex() {
  if (indexDrawer.hidden) return;
  indexBackdrop.hidden = indexDrawer.hidden = true;
  for (const node of background) node.inert = false;
  catalogButton.setAttribute("aria-expanded", "false");
  coverMuseum(false);
  catalogButton.focus({ preventScroll: true });
}
catalogButton.addEventListener("click", openIndex);
document.getElementById("close-index")?.addEventListener("click", closeIndex);
indexBackdrop?.addEventListener("click", closeIndex);
document.getElementById("cards")?.addEventListener("click", (e) => {
  if ((e.target as HTMLElement).closest("a")) closeIndex();
});

const showInquiry = bindInquiry(closeIndex);
window.addEventListener("keydown", (e) => {
  if (document.querySelector("dialog[open]")) return;
  if (e.key === "Escape" && !indexDrawer.hidden) {
    e.preventDefault();
    closeIndex();
    return;
  }
  if (document.activeElement?.tagName === "INPUT") return;
  if ((e.key === "i" || e.key === "I") && !el("gallery").hidden) {
    if (indexDrawer?.hidden) openIndex();
    else closeIndex();
  }
});

const search = document.querySelector<HTMLInputElement>('input[type="search"]')!;
const filters = Array.from(
  document.querySelectorAll<HTMLButtonElement>(".filters button"),
);
const gradeFilters = Array.from(
  document.querySelectorAll<HTMLButtonElement>(".grade-filters button"),
);
const subjectFilters = Array.from(
  document.querySelectorAll<HTMLButtonElement>(".subject-filters button"),
);
let group = 0;
let grade = "";
let subject = "";
for (const id of ["drawer-count", "usage-count", "usage-count-mobile"]) {
  el(id).textContent = String(entries.length);
}
const modelCount = entries.filter(it => has3D(it)).length;
el("model-count").textContent = el("usage-model-count").textContent = String(modelCount);
el("usage-museum-count").textContent = String(RETAINED_3D.size);
el("usage-embedded-count").textContent = String(modelCount - RETAINED_3D.size);
const cards = new Map<string, HTMLAnchorElement>();
let artModule: Promise<typeof import("./art")> | undefined;
function cardFor(it: Entry) {
  const cached = cards.get(it.name);
  if (cached) return cached;
  const link = document.createElement("a");
  link.className = "card";
  link.dataset.subject = it.subject;
  link.href = "#" + it.name;
  const mode = !has3D(it) ? "2D" :
    (it.name === "sorter" || it.subject === "chemistry" || it.embedded) ? "3D" : "2D+3D";
  link.innerHTML = `<div class="art"><span>${mode}</span></div>
    <div class="copy"><div class="line"><strong>${it.title}</strong><span class="arrow" aria-hidden="true">↗</span></div>
      <p>${it.desc}</p><div class="card-meta"><span>${SUBJECT_NAMES[it.subject]}</span><code title="&lt;${it.tag}&gt;">&lt;${it.tag}&gt;</code></div>
    </div>`;
  cards.set(it.name, link);
  return link;
}

function list() {
  const terms = search.value.trim().toLowerCase().split(/\s+/);
  const items = catalog.filter(it => {
    if (group === 3 ? !has3D(it) : group && it.group !== group) return false;
    if (grade && !it.grades.includes(grade)) return false;
    if (subject && it.subject !== subject) return false;
    const mode = it.subject === "chemistry" ? "3d" : has3D(it) ? "3d 2d" : "2d";
    const text = [it.title, it.desc, it.tag, SUBJECT_NAMES[it.subject], mode].join(" ").toLowerCase();
    return terms.every(term => text.includes(term));
  });
  el("drawer-count").textContent = items.length === entries.length
    ? String(entries.length) : `${items.length} / ${entries.length}`;
  el("cards").replaceChildren(...items.map(cardFor));
  el("empty").hidden = !!items.length;
  indexDrawer.scrollTop = 0;
  // 先呈现文本链接。插图模块加载失败时，筛选和跳转仍可用。
  if (!artModule) {
    artModule = import("./art");
    void artModule.then(({ cardArt }) => {
      for (const [name, card] of cards) {
        card.querySelector(".art")!.insertAdjacentHTML("afterbegin", cardArt(name));
      }
    }).catch(() => { artModule = undefined; });
  }
}
filters.forEach((btn, i) =>
  btn.addEventListener("click", () => {
    group = i;
    filters.forEach((b) => b.setAttribute("aria-pressed", String(btn === b)));
    list();
  }),
);
gradeFilters.forEach((btn) =>
  btn.addEventListener("click", () => {
    grade = btn.dataset.grade ?? "";
    gradeFilters.forEach((b) => b.setAttribute("aria-pressed", String(btn === b)));
    list();
  }),
);
subjectFilters.forEach((btn) =>
  btn.addEventListener("click", () => {
    subject = btn.dataset.subject ?? "";
    subjectFilters.forEach((b) => b.setAttribute("aria-pressed", String(btn === b)));
    list();
  }),
);
search.oninput = list;
el("empty").querySelector("button")!.onclick = () => {
  search.value = "";
  grade = "";
  subject = "";
  gradeFilters.forEach((b, idx) => b.setAttribute("aria-pressed", String(idx === 0)));
  subjectFilters.forEach((b, idx) => b.setAttribute("aria-pressed", String(idx === 0)));
  filters[0].click();
};
const usageDialog = el("usage-dialog") as HTMLDialogElement;
el("guide").onclick = () => usageDialog.showModal();
el("close").onclick = () => usageDialog.close();
usageDialog.addEventListener("click", (event) => {
  if (event.target === usageDialog) usageDialog.close();
});
const preview = el("preview");
const applyPreviewTheme = () => {
  const isLight = preview.classList.contains("alt");
  el("theme").setAttribute("aria-pressed", String(isLight));
  const child = preview.firstElementChild as (HTMLElement & { refreshTheme?: () => void }) | null;
  if (child) {
    child.dataset.theme = isLight ? "light" : "dark";
    child.setAttribute("theme", child.dataset.theme);
    child.refreshTheme?.();
  }
};
el("theme").onclick = () => {
  preview.classList.toggle("alt");
  applyPreviewTheme();
};
let codeSnippets: Record<"esm" | "npm" | "ai", string> = { esm: "", npm: "", ai: "" };
let activeCodeTab: "esm" | "npm" | "ai" = "esm";
const codeTabButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>("[data-code-tab]"),
);
function renderCodeTab() {
  codeTabButtons.forEach((btn) =>
    btn.setAttribute("aria-pressed", String(btn.dataset.codeTab === activeCodeTab)),
  );
  el("snippet").textContent = codeSnippets[activeCodeTab] ?? "";
  el("copy").textContent = "复制代码";
  el("copy-ai").textContent = "复制给 AI 的提示词";
}
codeTabButtons.forEach((btn) =>
  btn.addEventListener("click", () => {
    activeCodeTab = (btn.dataset.codeTab as "esm" | "npm" | "ai") ?? "esm";
    renderCodeTab();
  }),
);
const GRADE_LABELS: Record<string, string> = {
  primary: "小学",
  junior: "初中",
  senior: "高中",
};
async function copySnippet(ai: boolean) {
  const source = codeSnippets;
  const tab = activeCodeTab;
  const button = el(ai ? "copy-ai" : "copy");
  try {
    await navigator.clipboard.writeText(source[ai ? "ai" : tab]);
    if (source === codeSnippets && tab === activeCodeTab)
      button.textContent = ai ? "已复制提示词" : "已复制";
  } catch {
    if (source !== codeSnippets || tab !== activeCodeTab) return;
    if (ai) {
      activeCodeTab = "ai";
      renderCodeTab();
    }
    const range = document.createRange();
    range.selectNodeContents(el("snippet"));
    const selection = getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    button.textContent = ai ? "请手动复制提示词" : "请手动复制";
  }
}
el("copy").onclick = () => copySnippet(false);
el("copy-ai").onclick = () => copySnippet(true);
let disposeLesson: (() => void) | undefined;
let revision = 0;
let scroll = 0;
async function route() {
  closeIndex();
  disposeLesson?.();
  disposeLesson = undefined;
  const rev = ++revision;
  const i = entries.findIndex((it) => location.hash === "#" + it.name),
    it = entries[i];
  if (!el("gallery").hidden) scroll = window.scrollY;
  const flight = location.hash === "#spacecraft";
  if (it || flight) {
    closeMuseum();
  }
  el("gallery").hidden = !!it || flight;
  el("detail").hidden = !it;
  showInquiry(it);
  document.body.classList.toggle("is-museum", !it);
  const navTheater = document.getElementById("nav-theater");
  if (navTheater) {
    if (it) navTheater.removeAttribute("aria-current");
    else navTheater.setAttribute("aria-current", "page");
  }
  preview.replaceChildren();
  document.title = (it ? it.title : "交互组件库") + " · EduKit";
  if (flight) {
    document.title = "星舟一号 · EduKit";
    closeIndex();
    const { Spacecraft } = await import("./examples/spacecraft");
    if (revision !== rev) return;
    const ship = new Spacecraft();
    document.body.append(ship);
    disposeLesson = () => ship.remove();
    return;
  }
  if (!it) {
    delete document.body.dataset.subject;
    window.scrollTo(0, scroll);
    void openMuseum();
    return;
  }
  window.scrollTo(0, 0);
  document.body.dataset.subject = it.subject;
  el("subject-badge").textContent = SUBJECT_NAMES[it.subject] ?? "信息科技";
  el("tag").textContent = "<" + it.tag + ">";
  el("title").textContent = it.title;
  el("hint").textContent = it.hint;
  const next = entries[(i + 1) % entries.length];
  el("next").textContent = next.title + " →";
  el("next").setAttribute("href", "#" + next.name);
  document.querySelector("details")!.open = false;
  const hasModel3D = has3D(it);
  const { pkg, input, snippets } = integrationFor(it);
  codeSnippets = snippets;
  activeCodeTab = "esm";
  renderCodeTab();
  const metaPills = document.getElementById("detail-meta-pills");
  if (metaPills) {
    const grades = it.grades.map((g) => GRADE_LABELS[g] ?? g).join(" · ");
    const modeLabel = hasModel3D ? "3D · WebGL2" : "2D 零依赖";
    metaPills.innerHTML = [
      grades ? `<span class="meta-pill">${grades}</span>` : "",
      `<span class="meta-pill">${modeLabel}</span>`,
      `<span class="meta-pill">${pkg}</span>`,
    ].join(" ");
  }
  preview.textContent = "正在加载实验台…";
  let lesson: typeof import("./lesson");
  try {
    [lesson] = await Promise.all([
      import("./lesson"),
      loadPanel(it),
    ]);
  } catch (error) {
    if (rev === revision) {
      console.error("实验台加载失败", error);
      preview.textContent = "实验台加载失败，请刷新后重试。";
    }
    return;
  }
  if (rev !== revision) return;
  const component = document.createElement(it.tag);
  Object.assign(component, { input });
  if (!hasModel3D) enforce2DDisplay(component, it.name);
  preview.replaceChildren(component);
  applyPreviewTheme();
  disposeLesson = lesson.bindLesson(it.name, it.title, component, input);
}
void route();

const navigateWithTransition = () => {
  const doc = document as Document & {
    startViewTransition?: (cb: () => void | Promise<void>) => {
      ready?: Promise<unknown>;
      finished?: Promise<unknown>;
    };
  };
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (doc.startViewTransition && !reduced) {
    const vt = doc.startViewTransition(() => route());
    vt?.ready?.catch(() => {});
    vt?.finished?.catch(() => {});
  } else {
    void route();
  }
};
window.addEventListener("hashchange", navigateWithTransition);
