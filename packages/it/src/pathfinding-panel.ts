import { PlaybackController } from "@cleverfengliang/core/playback";
import { withErrorCard } from "@cleverfengliang/core/error-card";
import { eduThemeVars } from "./tokens";
import { LitElement, css, html } from "lit";
import { register, type Mode } from "./base";
import { validateInput } from "./contracts";
import { renderGraphSvg } from "./graph-view";
import {
  DEFAULT_PATH_EDGES,
  DEFAULT_PATH_NODES,
  dijkstraTrace,
  type PathEdge,
  type PathNode,
} from "./pathfinding";

export interface PathfindingState {
  mode: "interactive" | "demo";
  frame: number;
  params: {
    nodes?: PathNode[];
    edges: PathEdge[];
    startId?: string;
    goalId?: string;
    selectedEdgeId: string | null;
  };
}

export interface PathfindingInput {
  version: 1;
  id: string;
  kind: "edu-pathfinding";
  config: { mode?: "interactive" | "demo" };
  data: {
    nodes: PathNode[];
    edges: PathEdge[];
    startId?: string;
    goalId?: string;
  };
  state?: PathfindingState;
}

export class PathfindingPanel extends withErrorCard(LitElement) {
  static properties = {
    mode: { reflect: true },
    frame: { state: true },
    playing: { state: true },
    nodes: { state: true },
    edges: { state: true },
    startId: { state: true },
    goalId: { state: true },
    selectedEdgeId: { state: true },
    errorText: { state: true },
  };

  declare mode: "interactive" | "demo";
  declare frame: number;
  declare playing: boolean;
  declare nodes: PathNode[];
  declare edges: PathEdge[];
  declare startId: string;
  declare goalId: string;
  declare selectedEdgeId: string | null;
  declare errorText: string;

  interval = 850;
  private playback?: PlaybackController;
  private seq = 0;
  private epoch = 0;
  private source?: PathfindingInput;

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
    button,
    input[type="number"] {
      font: inherit;
      font-size: 13px;
      min-height: 36px;
      padding: 4px 10px;
      border-radius: 9px;
      border: 1px solid var(--_edu-border);
      background: var(--_edu-surface-alt);
      color: inherit;
    }
    button {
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
    .edge-pulse { animation: relax-edge 500ms var(--_edu-ease); }
    @keyframes relax-edge {
      from { transform: translate(var(--dx), var(--dy)); }
      to { transform: none; }
    }
  `];

  constructor() {
    super();
    this.mode = "interactive";
    this.frame = dijkstraTrace(
      DEFAULT_PATH_NODES,
      DEFAULT_PATH_EDGES,
      "A",
      "C",
    ).length - 1;
    this.playing = false;
    this.nodes = DEFAULT_PATH_NODES.map((n) => ({ ...n }));
    this.edges = DEFAULT_PATH_EDGES.map((e) => ({ ...e }));
    this.startId = "A";
    this.goalId = "C";
    this.selectedEdgeId = DEFAULT_PATH_EDGES[0].id;
    this.errorText = "";
  }

  connectedCallback() {
    super.connectedCallback();
    if (!this.source) {
      const script = this.querySelector(':scope > script[type="application/json"]');
      if (script?.textContent) {
        try {
          this.input = JSON.parse(script.textContent) as PathfindingInput;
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

  snapshot(): PathfindingState {
    return {
      mode: this.mode,
      frame: this.frame,
      params: {
        nodes: this.nodes.map((node) => ({ ...node })),
        edges: this.edges.map((e) => ({ ...e })),
        startId: this.startId,
        goalId: this.goalId,
        selectedEdgeId: this.selectedEdgeId,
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

  set input(v: PathfindingInput) {
    const err = validateInput(v, this.localName);
    if (err) {
      this.errorText = err.message;
      this.emit("error", "validate", err);
      return;
    }
    const nextStart = v.data.startId ?? v.data.nodes[0]?.id ?? "A";
    const nextGoal =
      v.data.goalId ?? v.data.nodes[v.data.nodes.length - 1]?.id ?? "C";
    const nextEdges = v.state?.params.edges ?? v.data.edges;
    let trace;
    try {
      trace = dijkstraTrace(v.data.nodes, nextEdges, nextStart, nextGoal);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "图数据非法";
      this.errorText = msg;
      this.emit("error", "validate", { code: "GRAPH", path: "data", message: msg });
      return;
    }
    const nextMode = v.state?.mode ?? v.config.mode ?? "interactive";
    const nextFrame = v.state?.frame ?? trace.length - 1;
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
    this.nodes = v.data.nodes.map((n) => ({ ...n }));
    this.edges = nextEdges.map((e) => ({ ...e }));
    this.startId = nextStart;
    this.goalId = nextGoal;
    this.selectedEdgeId =
      v.state?.params.selectedEdgeId ?? nextEdges[0]?.id ?? null;
    this.mode = nextMode;
    this.frame = nextFrame;
    this.errorText = "";
    if (this.playing) this.schedule(trace.length);
  }

  private commit(action: string, next: PathfindingState) {
    try {
      dijkstraTrace(this.nodes, next.params.edges, this.startId, this.goalId);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "边权非法";
      this.errorText = msg;
      this.emit("error", action, { code: "WEIGHT", path: "edges", message: msg });
      return;
    }
    this.errorText = "";
    if (this.controlled) {
      this.emit("intent", action, next);
      return;
    }
    this.mode = next.mode;
    this.frame = next.frame;
    this.edges = next.params.edges.map((e) => ({ ...e }));
    this.selectedEdgeId = next.params.selectedEdgeId;
    this.emit("change", action, this.snapshot());
  }

  setMode(mode: Mode) {
    if (mode !== "interactive" && mode !== "demo") return;
    this.pause();
    const trace = dijkstraTrace(this.nodes, this.edges, this.startId, this.goalId);
    this.commit("mode", {
      mode,
      frame: mode === "demo" ? 0 : trace.length - 1,
      params: this.snapshot().params,
    });
  }

  seek(n: number) {
    if (!Number.isFinite(n)) return;
    const trace = dijkstraTrace(this.nodes, this.edges, this.startId, this.goalId);
    const frame = Math.max(0, Math.min(Math.round(n), trace.length - 1));
    this.commit("seek", { mode: this.mode, frame, params: this.snapshot().params });
  }

  play() {
    if (this.mode !== "demo" || this.playing || !this.isConnected) return;
    const total = dijkstraTrace(this.nodes, this.edges, this.startId, this.goalId).length;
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
    const total = dijkstraTrace(this.nodes, this.edges, this.startId, this.goalId).length;
    if (this.playing && !this.controlled && token === this.epoch) {
      this.schedule(total);
    }
  }

  reset() {
    this.epoch++;
    this.pause();
    const baseEdges = this.source?.data.edges ?? DEFAULT_PATH_EDGES;
    const trace = dijkstraTrace(this.nodes, baseEdges, this.startId, this.goalId);
    const mode = this.source?.config.mode ?? "interactive";
    this.commit("reset", {
      mode,
      frame: mode === "demo" ? 0 : trace.length - 1,
      params: {
        edges: baseEdges.map((e) => ({ ...e })),
        selectedEdgeId: baseEdges[0]?.id ?? null,
      },
    });
  }

  dispose() {
    this.epoch++;
    this.pause();
  }

  private updateWeight(weight: number | null) {
    if (this.mode !== "interactive" || !this.selectedEdgeId) return;
    const nextEdges = this.edges.map((e) =>
      e.id === this.selectedEdgeId ? { ...e, weight } : e,
    );
    const trace = dijkstraTrace(
      this.nodes,
      nextEdges,
      this.startId,
      this.goalId,
    );
    this.commit("weight", {
      mode: this.mode,
      frame: trace.length - 1,
      params: { edges: nextEdges, selectedEdgeId: this.selectedEdgeId },
    });
  }

  render() {
    const trace = dijkstraTrace(this.nodes, this.edges, this.startId, this.goalId);
    const f = trace[Math.min(this.frame, trace.length - 1)];
    const selectedEdge = this.edges.find((e) => e.id === this.selectedEdgeId);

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
          ${selectedEdge
            ? html`<span>选中边 ${selectedEdge.from}→${selectedEdge.to} 权重：</span>
                <input
                  type="number"
                  min="0"
                  max="99"
                  aria-label="边权重"
                  ?disabled=${this.mode !== "interactive"}
                  .value=${selectedEdge.weight === null ? "" : String(selectedEdge.weight)}
                  @change=${(e: Event) => {
                    const raw = (e.target as HTMLInputElement).value.trim();
                    if (!raw) {
                      this.updateWeight(null);
                      return;
                    }
                    const n = Number(raw);
                    if (!Number.isFinite(n) || n < 0) {
                      this.errorText = "边权必须为非负数";
                      this.emit("error", "weight", {
                        code: "NEGATIVE",
                        path: "weight",
                        message: "禁止负权输入",
                      });
                      return;
                    }
                    this.updateWeight(n);
                  }}
                />
                <button
                  data-break-edge
                  aria-pressed=${selectedEdge.weight === null ? "true" : "false"}
                  ?disabled=${this.mode !== "interactive"}
                  @click=${() =>
                    this.updateWeight(selectedEdge.weight === null ? 5 : null)}
                >
                  ${selectedEdge.weight === null ? "恢复连通" : "设为断路"}
                </button>`
            : ""}
        </div>
        <button @click=${this.reset}>重置</button>
      </div>

      ${this.errorText ? html`<div class="err" role="alert">${this.errorText}</div>` : ""}

      <div class="stage">
        <svg viewBox="0 0 560 300" role="application" aria-label="最短路径图画布">
          ${renderGraphSvg({
            nodes: this.nodes,
            edges: this.edges.map((e) => ({
              id: e.id,
              from: e.from,
              to: e.to,
              label: e.weight === null ? "" : String(e.weight),
              broken: e.weight === null,
            })),
            activeNodeId: f.currentNode,
            visitedNodeIds: new Set(f.visited),
            activeEdgeId: f.activeEdgeId,
            pathEdgeIds: new Set(f.pathEdges),
            selectedEdgeId: this.selectedEdgeId,
            markerId: "c-arrow",
            onEdgeClick: (edgeId) => {
              this.selectedEdgeId = edgeId;
            },
          })}
        </svg>
      </div>

      <div class="status">
        <strong data-path-result>${f.label}</strong>
        <span>
          各点最短代价：
          ${this.nodes
            .map((n) => `${n.id}=${f.dist[n.id] === null ? "∞" : f.dist[n.id]}`)
            .join(" · ")}
        </span>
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

export function registerPathfinding() {
  register("edu-pathfinding", PathfindingPanel);
}
