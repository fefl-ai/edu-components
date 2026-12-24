import { PlaybackController } from "@cleverfengliang/core/playback";
import { withErrorCard } from "@cleverfengliang/core/error-card";
import { eduThemeVars } from "./tokens";
import { LitElement, css, html } from "lit";
import { register, type Mode } from "./base";
import { validateInput } from "./contracts";
import {
  DEFAULT_FLOW_EDGES,
  DEFAULT_FLOW_NODES,
  flowchartTrace,
} from "./flowchart";
import { renderGraphSvg } from "./graph-view";

export interface FlowchartState {
  mode: "interactive" | "demo";
  frame: number;
  params: {
    limit: number;
    budget: number;
    missingFalseBranch: boolean;
  };
}

export interface FlowchartInput {
  version: 1;
  id: string;
  kind: "edu-flowchart";
  config: { mode?: "interactive" | "demo" };
  data: {
    limit?: number;
    budget?: number;
    missingFalseBranch?: boolean;
  };
  state?: FlowchartState;
}

export class FlowchartPanel extends withErrorCard(LitElement) {
  static properties = {
    mode: { reflect: true },
    frame: { state: true },
    playing: { state: true },
    limit: { state: true },
    budget: { state: true },
    missingFalseBranch: { state: true },
  };

  declare mode: "interactive" | "demo";
  declare frame: number;
  declare playing: boolean;
  declare limit: number;
  declare budget: number;
  declare missingFalseBranch: boolean;

  interval = 700;
  private playback?: PlaybackController;
  private seq = 0;
  private epoch = 0;
  private source?: FlowchartInput;

  static styles = [eduThemeVars, css`
    :host {
      display: block;
      color: var(--_edu-text);
      font-family: var(--_edu-font);
    }
    .panel {
      background: var(--_edu-surface);
      border: 1px solid var(--_edu-border);
      border-radius: var(--_edu-radius);
      padding: 16px;
      display: grid;
      gap: 12px;
    }
    .bar {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
      justify-content: space-between;
    }
    .group {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      align-items: center;
    }
    button {
      font: inherit;
      font-size: 13px;
      min-height: 36px;
      padding: 4px 11px;
      border-radius: 9px;
      border: 1px solid var(--_edu-border);
      background: var(--_edu-surface-alt);
      color: inherit;
      cursor: pointer;
    }
    button[aria-pressed="true"] {
      background: var(--_edu-accent);
      color: var(--_edu-on-accent);
      border-color: var(--_edu-accent);
    }
    button:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }
    .stage {
      background: var(--_edu-stage);
      border-radius: 12px;
      padding: 10px;
    }
    svg {
      display: block;
      width: 100%;
      aspect-ratio: 560 / 300;
      height: auto;
    }
    .status {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      font-size: 13px;
      background: var(--_edu-surface-alt);
      border-radius: 10px;
      padding: 10px 12px;
    }
    .err {
      padding: 8px 12px;
      border-radius: 8px;
      background: var(--_edu-err-soft);
      color: var(--_edu-danger-fg);
      font-size: 13px;
    }
    .edge-pulse { animation: follow-edge 420ms var(--_edu-ease); }
    @keyframes follow-edge {
      from { transform: translate(var(--dx), var(--dy)); }
      to { transform: none; }
    }
  `];

  constructor() {
    super();
    this.mode = "interactive";
    this.frame = 0;
    this.playing = false;
    this.limit = 3;
    this.budget = 16;
    this.missingFalseBranch = false;
  }

  connectedCallback() {
    super.connectedCallback();
    if (!this.source) {
      const script = this.querySelector(':scope > script[type="application/json"]');
      if (script?.textContent) {
        try {
          this.input = JSON.parse(script.textContent) as FlowchartInput;
        } catch {
          this.emit("error", "parse", {
            code: "JSON",
            path: "input",
            message: "JSON 解析失败",
          });
        }
      }
    }
    this.emit("ready", "ready", this.snapshot());
  }

  disconnectedCallback() {
    this.dispose();
    super.disconnectedCallback();
  }

  private get controlled() {
    return !!this.source?.state;
  }

  snapshot(): FlowchartState {
    return {
      mode: this.mode,
      frame: this.frame,
      params: {
        limit: this.limit,
        budget: this.budget,
        missingFalseBranch: this.missingFalseBranch,
      },
    };
  }

  private emit(name: string, action: string, payload: unknown) {
    this.dispatchEvent(
      new CustomEvent("edu:" + name, {
        bubbles: true,
        composed: true,
        detail: {
          version: 1,
          id: this.source?.id ?? this.id,
          kind: this.localName,
          seq: ++this.seq,
          action,
          payload,
        },
      }),
    );
  }

  set input(v: FlowchartInput) {
    const err = validateInput(v, this.localName);
    if (err) {
      this.emit("error", "validate", err);
      return;
    }
    const nextLimit = v.state?.params.limit ?? v.data.limit ?? 3;
    const nextBudget = v.state?.params.budget ?? v.data.budget ?? 16;
    const nextMissing =
      v.state?.params.missingFalseBranch ?? v.data.missingFalseBranch ?? false;
    const trace = flowchartTrace(nextLimit, nextBudget, nextMissing);
    const nextMode = v.state?.mode ?? v.config.mode ?? "interactive";
    const nextFrame = v.state?.frame ?? 0;
    if (nextFrame >= trace.length) {
      this.emit("error", "validate", {
        code: "RANGE",
        path: "state.frame",
        message: "帧超出范围",
      });
      return;
    }
    this.epoch++;
    if (nextMode !== this.mode || !v.state) this.pause();
    this.source = structuredClone(v);
    this.limit = nextLimit;
    this.budget = nextBudget;
    this.missingFalseBranch = nextMissing;
    this.mode = nextMode;
    this.frame = nextFrame;
    if (this.playing) this.schedule(trace.length);
  }

  private commit(action: string, next: FlowchartState) {
    if (this.controlled) {
      this.emit("intent", action, next);
      return;
    }
    this.mode = next.mode;
    this.frame = next.frame;
    this.limit = next.params.limit;
    this.budget = next.params.budget;
    this.missingFalseBranch = next.params.missingFalseBranch;
    this.emit("change", action, this.snapshot());
  }

  setMode(mode: Mode) {
    if (mode !== "interactive" && mode !== "demo") return;
    this.pause();
    this.commit("mode", { ...this.snapshot(), mode, frame: 0 });
  }

  seek(n: number) {
    if (!Number.isFinite(n)) return;
    const trace = flowchartTrace(
      this.limit,
      this.budget,
      this.missingFalseBranch,
    );
    const frame = Math.max(0, Math.min(Math.round(n), trace.length - 1));
    this.commit("seek", { ...this.snapshot(), frame });
  }

  play() {
    if (this.mode !== "demo" || this.playing || !this.isConnected) return;
    const total = flowchartTrace(
      this.limit,
      this.budget,
      this.missingFalseBranch,
    ).length;
    this.playing = true;
    if (this.frame >= total - 1) this.advance(0, this.epoch);
    else this.schedule(total);
  }

  pause() {
    this.playback?.pause();
    this.playing = false;
  }

  private schedule(total: number) {
    this.playback?.pause();
    if (this.frame >= total - 1) {
      this.pause();
      return;
    }
    this.playback ??= new PlaybackController(this, {
      tick: () => {
        const t = this.epoch;
        this.advance(this.frame + 1, t);
        return this.playing && !this.controlled && t === this.epoch;
      },
      interval: this.interval,
    });
    this.playback.play();
  }

  private advance(frame: number, token: number) {
    if (token !== this.epoch || !this.isConnected || !this.playing) return;
    this.seek(frame);
    const total = flowchartTrace(
      this.limit,
      this.budget,
      this.missingFalseBranch,
    ).length;
    if (this.playing && !this.controlled && token === this.epoch) {
      this.schedule(total);
    }
  }

  reset() {
    this.epoch++;
    this.pause();
    this.commit("reset", {
      mode: this.source?.config.mode ?? "interactive",
      frame: 0,
      params: {
        limit: this.source?.data.limit ?? 3,
        budget: this.source?.data.budget ?? 16,
        missingFalseBranch: this.source?.data.missingFalseBranch ?? false,
      },
    });
  }

  dispose() {
    this.epoch++;
    this.pause();
  }

  render() {
    const trace = flowchartTrace(
      this.limit,
      this.budget,
      this.missingFalseBranch,
    );
    const f = trace[Math.min(this.frame, trace.length - 1)];
    const shownEdges = this.missingFalseBranch
      ? DEFAULT_FLOW_EDGES.filter((e) => e.id !== "FE5")
      : DEFAULT_FLOW_EDGES;

    return html`<div class="panel" part="panel">
      <div class="bar">
        <div class="group">
          <button
            aria-pressed=${this.mode === "interactive" ? "true" : "false"}
            @click=${() => this.setMode("interactive")}
          >
            交互
          </button>
          <button
            aria-pressed=${this.mode === "demo" ? "true" : "false"}
            @click=${() => this.setMode("demo")}
          >
            演示
          </button>
          <label>
            limit ${this.limit}
            <input
              type="range"
              min="1"
              max="6"
              .value=${String(this.limit)}
              ?disabled=${this.mode !== "interactive"}
              @input=${(e: Event) =>
                this.commit("param", {
                  mode: this.mode,
                  frame: 0,
                  params: {
                    ...this.snapshot().params,
                    limit: Number((e.target as HTMLInputElement).value),
                  },
                })}
            />
          </label>
          <label>
            步数上限 ${this.budget}
            <input
              type="range"
              min="3"
              max="18"
              .value=${String(this.budget)}
              ?disabled=${this.mode !== "interactive"}
              @input=${(e: Event) =>
                this.commit("param", {
                  mode: this.mode,
                  frame: 0,
                  params: {
                    ...this.snapshot().params,
                    budget: Number((e.target as HTMLInputElement).value),
                  },
                })}
            />
          </label>
          <button
            data-flow-missing
            aria-pressed=${this.missingFalseBranch ? "true" : "false"}
            ?disabled=${this.mode !== "interactive"}
            @click=${() =>
              this.commit("param", {
                mode: this.mode,
                frame: 0,
                params: {
                  ...this.snapshot().params,
                  missingFalseBranch: !this.missingFalseBranch,
                },
              })}
          >
            ${this.missingFalseBranch ? "恢复「否」出口" : "模拟缺少「否」出口"}
          </button>
        </div>
        <button @click=${this.reset}>重置</button>
      </div>

      ${f.status === "invalid"
        ? html`<div class="err" role="alert" data-flow-error>${f.label}</div>`
        : ""}

      <div class="stage">
        <svg viewBox="0 0 560 300" role="application" aria-label="流程图画布">
          ${renderGraphSvg({
            nodes: DEFAULT_FLOW_NODES.map((n) => ({
              id: n.id,
              label: n.label,
              x: n.x,
              y: n.y,
              shape: n.kind === "decision" ? "diamond" : "rect",
            })),
            edges: shownEdges.map((e) => ({
              id: e.id,
              from: e.from,
              to: e.to,
              label: e.branch ?? "",
            })),
            activeNodeId: f.errorNodeId ?? f.nodeId,
            activeEdgeId: f.edgeId,
            markerId: "d-arrow",
          })}
        </svg>
      </div>

      <div class="status">
        <strong data-flow-label>${f.label}</strong>
        <span>
          变量：i=${f.vars.i ?? 0} · s=${f.vars.s ?? 0} · limit=${f.vars.limit}
        </span>
        <span data-flow-out>输出：${f.out.length ? f.out.join(", ") : "—"}</span>
      </div>

      <div class="bar">
        <div class="group">
          <button ?disabled=${this.frame <= 0} @click=${() => this.seek(this.frame - 1)}>
            上一步
          </button>
          <button
            ?disabled=${this.frame >= trace.length - 1}
            @click=${() => this.seek(this.frame + 1)}
          >
            下一步
          </button>
          ${this.mode === "demo"
            ? html`<button @click=${() => (this.playing ? this.pause() : this.play())}>
                ${this.playing ? "暂停" : "播放"}
              </button>`
            : ""}
        </div>
        <span>第 ${this.frame + 1} / ${trace.length} 步</span>
      </div>
    </div>`;
  }
}

export function registerFlowchart() {
  register("edu-flowchart", FlowchartPanel);
}
