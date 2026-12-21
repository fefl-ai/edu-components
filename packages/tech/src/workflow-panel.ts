import { Workflow3DStage } from "./workflow-3d.ts";
import { themeFromHost } from "./core-3d.ts";
import { PlaybackController } from "./core-playback.ts";
import { withErrorCard } from "./core-error-card.ts";
import { LitElement, css, html } from "lit";
import { techTokensStyles, registerTechElement } from "./tokens.ts";
import { evaluateWorkflow, type WorkflowTaskInput } from "./workflow.ts";
import { validateTechInput, type TechComponentInput } from "./contracts.ts";

export interface TechWorkflowState {
  mode: "interactive" | "demo";
  frame: number;
  params: {
    tasks: WorkflowTaskInput[];
  };
}

export type TechWorkflowInput = TechComponentInput<"edu-tech-workflow">;

const PARALLEL_TASKS: WorkflowTaskInput[] = [
  { id: "T1", label: "备料", duration: 4, deps: [] },
  { id: "T2", label: "加工底座", duration: 10, deps: ["T1"] },
  { id: "T3", label: "加工支架", duration: 3, deps: ["T1"] },
  { id: "T4", label: "总装调试", duration: 5, deps: ["T2", "T3"] },
];

const SHORT_NON_CRITICAL_TASKS: WorkflowTaskInput[] = [
  { id: "T1", label: "备料", duration: 4, deps: [] },
  { id: "T2", label: "加工底座", duration: 10, deps: ["T1"] },
  { id: "T3", label: "加工支架", duration: 1, deps: ["T1"] },
  { id: "T4", label: "总装调试", duration: 5, deps: ["T2", "T3"] },
];

const SERIAL_TASKS: WorkflowTaskInput[] = [
  { id: "T1", label: "备料", duration: 4, deps: [] },
  { id: "T2", label: "加工底座", duration: 10, deps: ["T1"] },
  { id: "T3", label: "加工支架", duration: 3, deps: ["T2"] },
  { id: "T4", label: "总装调试", duration: 5, deps: ["T3"] },
];

export class TechWorkflowPanel extends withErrorCard(LitElement) {
  static styles = [techTokensStyles, css`
    .stage-3d { position: relative; height: clamp(230px, 32vw, 300px); border-radius: 12px; overflow: hidden; border: 1px solid var(--_edu-border); background: var(--_edu-stage); }
    .stage-3d-hint { position: absolute; left: 10px; top: 8px; padding: 3px 9px; border-radius: 999px; background: var(--_edu-control-bg); border: 1px solid var(--_edu-border); font-size: 11px; color: var(--_edu-muted); pointer-events: none; }
    .stage-3d-toggle { display: inline-flex; gap: 4px; align-items: center; }
    .stage-3d-toggle button { min-height: 28px; padding: 2px 9px; font-size: 12px; }
    :host([data-classroom]) .stage-3d { height: 220px; }
    :host([data-classroom]) .panel { padding: 10px 12px; gap: 6px; }
    :host([data-classroom]) .metrics { display: none; }
  `];

  static properties = {
    view3d: { state: true },
    webglFailed: { state: true },
    mode: { type: String },
    tasks: { state: true },
    frame: { state: true },
  };

  declare mode: "interactive" | "demo";
  declare tasks: WorkflowTaskInput[];
  declare frame: number;

  private source: TechWorkflowInput | null = null;
  private seq = 0;
  private stage3d?: Workflow3DStage;
  private themeObs?: MutationObserver;
  private lastRes?: ReturnType<typeof evaluateWorkflow>;
  declare view3d: boolean;
  declare webglFailed: boolean;
  private playback = new PlaybackController(this, {
    tick: () => {
      if (this.frame >= 2) return false;
      this.seek(this.frame + 1);
      return true;
    },
  });

  constructor() {
    super();
    this.mode = "interactive";
    this.tasks = structuredClone(PARALLEL_TASKS);
    this.frame = 0;
    this.view3d = true;
    this.webglFailed = false;
  }

  private get controlled() {
    return !!this.source?.state;
  }

  private emit(kind: "intent" | "change" | "error", action: string, payload: unknown) {
    this.dispatchEvent(
      new CustomEvent(`edu:${kind}`, {
        bubbles: true,
        composed: true,
        detail: {
          version: 1,
          id: this.source?.id ?? this.id ?? "edu-tech-workflow",
          kind: this.localName,
          seq: ++this.seq,
          action,
          payload,
        },
      }),
    );
  }

  snapshot(): TechWorkflowState {
    return {
      mode: this.mode,
      frame: this.frame,
      params: { tasks: structuredClone(this.tasks) },
    };
  }

  set input(v: TechWorkflowInput) {
    const err = validateTechInput(v, this.localName);
    if (err) {
      this.emit("error", "validate", err);
      return;
    }
    const tasks = structuredClone(v.state?.params.tasks ?? v.data.tasks);
    try {
      evaluateWorkflow({ tasks });
    } catch (e) {
      this.emit("error", "range", {
        code: "RANGE",
        path: "data.tasks",
        message: (e as Error).message,
      });
      return;
    }
    this.pause();
    this.source = structuredClone(v);
    this.mode = v.state?.mode ?? v.config.mode ?? "interactive";
    this.frame = v.state?.frame ?? 0;
    this.tasks = tasks;
  }

  private commit(action: string, next: TechWorkflowState) {
    try {
      evaluateWorkflow({ tasks: next.params.tasks });
    } catch (e) {
      this.emit("error", "range", {
        code: "RANGE",
        path: "tasks",
        message: (e as Error).message,
      });
      return;
    }
    if (this.controlled) {
      this.emit("intent", action, next);
      return;
    }
    this.mode = next.mode;
    this.frame = next.frame;
    this.tasks = structuredClone(next.params.tasks);
    this.emit("change", action, this.snapshot());
  }

  setMode(mode: "interactive" | "demo") {
    if (mode !== "interactive" && mode !== "demo") return;
    this.pause();
    this.commit("mode", { ...this.snapshot(), mode, frame: 0 });
  }

  seek(n: number) {
    if (!Number.isFinite(n)) return;
    const frame = Math.max(0, Math.min(Math.round(n), 2));
    const tasks = structuredClone(
      frame === 0 ? PARALLEL_TASKS : frame === 1 ? SHORT_NON_CRITICAL_TASKS : SERIAL_TASKS,
    );
    this.commit("seek", { ...this.snapshot(), frame, params: { tasks } });
  }

  get playing() {
    return this.playback.playing;
  }

  play() {
    if (this.playback.playing || !this.isConnected) return;
    if (this.frame >= 2) this.seek(0);
    this.playback.play();
  }

  pause() {
    this.playback.pause();
  }

  reset() {
    this.pause();
    if (this.source) {
      this.input = this.source;
      return;
    }
    this.commit("reset", {
      mode: "interactive",
      frame: 0,
      params: { tasks: structuredClone(PARALLEL_TASKS) },
    });
  }

  private sync3D() {
    if (!this.view3d || this.webglFailed) {
      this.stage3d?.dispose();
      this.stage3d = undefined;
      return;
    }
    const host = this.renderRoot.querySelector("[data-edu-3d]") as HTMLElement | null;
    if (!host) return;
    if (!this.stage3d) {
      try {
        this.stage3d = new Workflow3DStage(host, themeFromHost(this));
      } catch {
        this.webglFailed = true;
        return;
      }
    }
    if (this.lastRes) {
      this.stage3d.setData(this.lastRes);
    }
  }

  protected firstUpdated() {
    this.themeObs = new MutationObserver(() => this.stage3d?.setTheme(themeFromHost(this)));
    this.themeObs.observe(this, { attributes: true, attributeFilter: ["theme"] });
    this.sync3D();
  }

  protected updated() {
    this.sync3D();
  }

  dispose() {
    this.pause();
    this.themeObs?.disconnect();
    this.themeObs = undefined;
    this.stage3d?.dispose();
    this.stage3d = undefined;
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.dispose();
  }

  private updateDuration(id: string, duration: number) {
    const next = structuredClone(this.tasks).map((t) =>
      t.id === id ? { ...t, duration } : t,
    );
    this.commit("duration", { ...this.snapshot(), params: { tasks: next } });
  }

  render() {
    const res = this.lastRes = evaluateWorkflow({ tasks: this.tasks });
    const sameTasks = (target: WorkflowTaskInput[]) =>
      this.tasks.length === target.length &&
      this.tasks.every(
        (t, i) =>
          t.id === target[i].id &&
          t.duration === target[i].duration &&
          t.deps.join(",") === target[i].deps.join(","),
      );
    const isParallel = sameTasks(PARALLEL_TASKS);
    const isShortNonCritical = sameTasks(SHORT_NON_CRITICAL_TASKS);
    const isSerial = sameTasks(SERIAL_TASKS);
    return html`
      <div class="panel">
        <div
          style="padding:8px 12px;border-radius:10px;background:var(--_edu-control-bg);border:1px solid var(--_edu-border);font-size:13px"
        >
          <strong>场景：项目排期甘特图（当前总工期 ${res.totalDuration} 分钟）。</strong>
          <span style="color:var(--_edu-muted)">红色为关键工序（时差为 0，任一延误都会拖慢总工期）；青色为有缓冲余量的非关键工序。</span>
        </div>
        <div class="bar">
          <div class="group">
            <button
              aria-pressed=${isParallel}
              @click=${() =>
                this.commit("preset", {
                  ...this.snapshot(),
                  params: { tasks: structuredClone(PARALLEL_TASKS) },
                })}
            >
              并行优化 (19分)
            </button>
            <button
              aria-pressed=${isShortNonCritical}
              @click=${() =>
                this.commit("preset", {
                  ...this.snapshot(),
                  params: { tasks: structuredClone(SHORT_NON_CRITICAL_TASKS) },
                })}
            >
              缩短非关键工序反例 (仍19分)
            </button>
            <button
              aria-pressed=${isSerial}
              @click=${() =>
                this.commit("preset", {
                  ...this.snapshot(),
                  params: { tasks: structuredClone(SERIAL_TASKS) },
                })}
            >
              串行流程 (22分)
            </button>
          </div>
        </div>

        <div class="bar">
          ${this.tasks.map(
            (t) => html`
              <label class="slider">
                <span>${t.id} ${t.label}</span>
                <input
                  type="range"
                  min="1"
                  max="20"
                  step="1"
                  .value=${String(t.duration)}
                  @input=${(e: Event) =>
                    this.updateDuration(t.id, Number((e.target as HTMLInputElement).value))}
                />
                <output>${t.duration} 分</output>
              </label>
            `,
          )}
        </div>

        ${this.webglFailed ? "" : html`
          <div class="bar" style="justify-content:flex-end;gap:6px">
            <div class="stage-3d-toggle">
              <button aria-pressed=${this.view3d} @click=${() => { this.view3d = true; }}>3D 视图</button>
              <button aria-pressed=${!this.view3d} @click=${() => { this.view3d = false; }}>2D 视图</button>
              ${this.view3d ? html`<button @click=${() => this.stage3d?.resetCamera()}>复位视角</button>` : ""}
            </div>
          </div>
          ${this.view3d ? html`<div class="stage-3d"><div data-edu-3d style="width:100%;height:100%"></div><span class="stage-3d-hint">3D 交互 · 拖拽旋转 · 滚轮缩放</span></div>` : ""}
        `}
        <div class="stage" style=${this.view3d && !this.webglFailed ? "display:none" : "display:grid;gap:10px"}>
          ${res.tasks.map((t) => {
            const leftPct = (t.es / res.totalDuration) * 100;
            const widthPct = (t.duration / res.totalDuration) * 100;
            return html`
              <div style="display:grid;gap:4px;font-size:13px">
                <div class="bar" style="justify-content:space-between">
                  <strong>${t.id} · ${t.label} (${t.es}–${t.ef} 分)</strong>
                  <output>${t.critical ? "关键工序 (时差 0)" : `非关键 (总时差 ${t.float} 分)`}</output>
                </div>
                <div style="position:relative;height:14px;border-radius:999px;background:var(--_edu-surface-alt);overflow:hidden">
                  <div
                    style="position:absolute;left:${leftPct.toFixed(1)}%;width:${widthPct.toFixed(1)}%;height:100%;border-radius:999px;background:${t.critical ? "var(--_edu-err)" : "var(--_edu-accent-bright)"}"
                  ></div>
                </div>
              </div>
            `;
          })}
        </div>

        <div class="status" data-workflow-status>
          <strong>${res.summary}</strong>
        </div>
      </div>
    `;
  }
}

export function registerTechWorkflow() {
  registerTechElement("edu-tech-workflow", TechWorkflowPanel);
}
