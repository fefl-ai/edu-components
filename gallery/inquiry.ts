import { el } from "./dom";
import {
  INQUIRY_GUIDES,
  INQUIRY_GRADE_NAMES,
  INQUIRY_SUBJECT_NAMES,
  guidesForComponent,
  inquiryGuide,
  isTrackedInquiryComponent,
  normalizeVisited,
  parseVisited,
  progressFor,
  serializeVisited,
  type InquiryGuide,
} from "../inquiry-guides";
import { entries, has3D, type Entry } from "./catalog";
const SUBJECT_NAMES: Record<string, string> = INQUIRY_SUBJECT_NAMES;
const models = new Set(entries.filter(has3D).map((it) => it.name));
export function bindInquiry(closeIndex: () => void) {
  const INQUIRY_STORAGE_KEY = "edukit.inquiry.visited.v1";
  function loadInquiryVisited() {
    try {
      return parseVisited(window.localStorage.getItem(INQUIRY_STORAGE_KEY));
    } catch {
      return new Set<string>();
    }
  }
  let inquiryVisited = loadInquiryVisited();
  let activeGuideId = INQUIRY_GUIDES[0].id;
  let activeDetailName = "";
  const inquiryDialog = document.getElementById(
    "inquiry-dialog",
  ) as HTMLDialogElement | null;
  const inquiryTabs = document.getElementById("inquiry-tabs");
  el("guide-count").textContent = String(INQUIRY_GUIDES.length);
  const inquiryMain = document.getElementById("inquiry-main");
  const inquirySteps = document.getElementById("inquiry-steps");
  const inquiryLinks = document.getElementById("inquiry-links");

  function renderInquiryTabs() {
    if (!inquiryTabs) return;
    inquiryTabs.innerHTML = INQUIRY_GUIDES.map((guide, index) => {
      const progress = progressFor(guide, inquiryVisited);
      return `<button type="button" class="inquiry-tab" data-guide="${guide.id}" aria-pressed="${guide.id === activeGuideId}" aria-label="${guide.title}，已探索 ${progress.completed} / ${progress.total} 步">
      <span class="inquiry-tab-index">${String(index + 1).padStart(2, "0")}</span>
      <span class="inquiry-tab-copy"><strong>${guide.title}</strong><span>${guide.subjects.map((subject) => SUBJECT_NAMES[subject]).join(" × ")}</span></span>
      <span class="inquiry-tab-progress" aria-hidden="true"><span class="track"><span style="width:${progress.percent}%"></span></span>${progress.completed}/${progress.total}</span>
    </button>`;
    }).join("");
  }

  function renderInquiryGuide(guide: InquiryGuide) {
    if (inquiryMain) inquiryMain.dataset.guide = guide.id;
    const lead = document.getElementById("inquiry-lead");
    if (lead) {
      lead.textContent = `${guide.subjects.map((subject) => SUBJECT_NAMES[subject]).join(" × ")} · ${guide.grades.map((grade) => INQUIRY_GRADE_NAMES[grade]).join(" / ")}`;
    }
    const question = document.getElementById("inquiry-question");
    if (question) question.textContent = guide.question;
    const summary = document.getElementById("inquiry-summary");
    if (summary) summary.textContent = guide.summary;
    const progress = progressFor(guide, inquiryVisited);
    const progressLabel = document.getElementById("inquiry-progress-label");
    if (progressLabel)
      progressLabel.textContent = `已探索 ${progress.completed} / ${progress.total} 步`;
    if (inquirySteps) {
      inquirySteps.innerHTML = guide.steps
        .map((step, index) => {
          const item = entries.find((entry) => entry.name === step.component);
          const subject = item?.subject ?? "science";
          const title = item?.title ?? step.title;
          const visited = inquiryVisited.has(step.component);
          return `<li class="inquiry-step" data-visited="${visited}">
        <span class="inquiry-step-node">${String(index + 1).padStart(2, "0")}</span>
        <div class="inquiry-step-body">
          <div class="inquiry-step-head">
            <h4>${step.title}</h4>
            <span class="inquiry-subject-pill" data-subject="${subject}">${SUBJECT_NAMES[subject] ?? subject}</span>
            <span class="inquiry-mode-pill">${models.has(step.component) ? "3D" : "2D"}</span>
          </div>
          <p class="inquiry-step-action">${step.action}</p>
          <p class="inquiry-evidence"><strong>观察证据</strong><span>${step.evidence}</span></p>
          <div class="inquiry-step-actions">
            <a class="inquiry-step-link" data-inquiry-link href="#${step.component}">打开「${title}」 →</a>
            <span class="inquiry-state">${visited ? "已探索" : "待验证"}</span>
          </div>
        </div>
      </li>`;
        })
        .join("");
    }
    const takeaway = document.getElementById("inquiry-takeaway");
    if (takeaway) takeaway.textContent = guide.takeaway;
  }

  function renderInquiry() {
    const guide = inquiryGuide(activeGuideId) ?? INQUIRY_GUIDES[0];
    renderInquiryTabs();
    renderInquiryGuide(guide);
  }

  function closeInquiry() {
    if (inquiryDialog?.open) inquiryDialog.close();
  }

  function openInquiry(guideId?: string) {
    closeIndex();
    const related = activeDetailName
      ? guidesForComponent(activeDetailName)
      : [];
    const selected =
      (guideId ? inquiryGuide(guideId) : undefined) ??
      related[0] ??
      inquiryGuide(activeGuideId) ??
      INQUIRY_GUIDES[0];
    activeGuideId = selected.id;
    renderInquiry();
    if (inquiryDialog && !inquiryDialog.open) inquiryDialog.showModal();
    inquiryMain?.scrollTo(0, 0);
    inquiryTabs
      ?.querySelector('[aria-pressed="true"]')
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  function renderInquiryLinks(name: string) {
    if (!inquiryLinks) return;
    const related = guidesForComponent(name);
    inquiryLinks.hidden = !related.length;
    inquiryLinks.innerHTML = related.length
      ? `<span class="inquiry-links-label">关联探究</span>${related
          .map((guide) => {
            const progress = progressFor(guide, inquiryVisited);
            return `<button type="button" data-guide="${guide.id}">${guide.title}<span>${progress.completed}/${progress.total}</span></button>`;
          })
          .join("")}`
      : "";
  }

  function recordInquiryVisit(name: string) {
    if (!isTrackedInquiryComponent(name)) return;
    const next = normalizeVisited([...inquiryVisited, name]);
    if (next.size === inquiryVisited.size) return;
    inquiryVisited = next;
    try {
      window.localStorage.setItem(
        INQUIRY_STORAGE_KEY,
        serializeVisited(inquiryVisited),
      );
    } catch {
      // Storage can be unavailable in hardened embedding hosts; progress stays in memory.
    }
    if (inquiryDialog?.open) renderInquiry();
  }

  document
    .getElementById("open-inquiry")
    ?.addEventListener("click", () => openInquiry());
  document
    .getElementById("drawer-inquiry")
    ?.addEventListener("click", () => openInquiry());
  document
    .getElementById("close-inquiry")
    ?.addEventListener("click", closeInquiry);
  inquiryDialog?.addEventListener("click", (event) => {
    if (event.target === inquiryDialog) closeInquiry();
  });
  inquiryTabs?.addEventListener("click", (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>(
      "[data-guide]",
    );
    if (!button?.dataset.guide) return;
    activeGuideId = button.dataset.guide;
    renderInquiry();
    inquiryMain?.scrollTo(0, 0);
    inquiryTabs
      ?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')
      ?.focus({ preventScroll: true });
  });
  inquirySteps?.addEventListener("click", (event) => {
    if ((event.target as HTMLElement).closest("[data-inquiry-link]"))
      closeInquiry();
  });
  inquiryLinks?.addEventListener("click", (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>(
      "[data-guide]",
    );
    if (button?.dataset.guide) openInquiry(button.dataset.guide);
  });
  return (it?: Entry) => {
    if (it) {
      activeDetailName = it.name;
      recordInquiryVisit(it.name);
      renderInquiryLinks(it.name);
    } else {
      activeDetailName = "";
      if (inquiryLinks) {
        inquiryLinks.hidden = true;
        inquiryLinks.innerHTML = "";
      }
    }
  };
}
