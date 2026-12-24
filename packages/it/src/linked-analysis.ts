import { PlaybackController } from "@cleverfengliang/core/playback";
import { withErrorCard } from "@cleverfengliang/core/error-card";
import { eduThemeVars } from "./tokens";
import { LitElement, css, html } from "lit";
import {
  DEFAULT_LINKED_RECORDS,
  analyzeRecords,
  clearSelection,
  type BrushBox,
  type LinkedAnalysisResult,
  type LinkedRecord,
  type LinkedSelection,
  type ScaleMode,
} from "./analysis";
import { register, type Mode } from "./base";
import { validateInput } from "./contracts";
import { registerRecordTable, type RecordTableInput } from "./record-table";
import { registerScatter, type ScatterInput } from "./scatter";

export interface LinkedAnalysisState {
  mode: "interactive" | "demo";
  frame: number;
  params: LinkedSelection;
}

export interface LinkedAnalysisInput {
  version: 1;
  id: string;
  kind: "edu-linked-analysis";
  config: {
    mode?: "interactive" | "demo";
    xLabel?: string;
    yLabel?: string;
    categoryLabel?: string;
  };
  data: {
    records: LinkedRecord[];
  };
  state?: LinkedAnalysisState;
}

const DEMO_STEPS = (records: LinkedRecord[]): { label: string; sel: LinkedSelection }[] => {
  const firstCat = records[0]?.category ?? "";
  const xs = records.map((r) => r.x);
  const ys = records.map((r) => r.y);
  const xMin = Math.min(...xs),
    xMax = Math.max(...xs);
  const yMin = Math.min(...ys),
    yMax = Math.max(...ys);
  const brush: BrushBox = {
    x0: xMin,
    y0: yMin + (yMax - yMin) * 0.15,
    x1: xMin + (xMax - xMin) * 0.25,
    y1: yMax,
  };
  const focus =
    records.find(
      (r) => r.x >= brush.x0 && r.x <= brush.x1 && r.y >= brush.y0 && r.y <= brush.y1,
    )?.id ??
    records[0]?.id ??
    null;
  return [
    { label: "全量数据总览", sel: clearSelection("linear") },
    {
      label: `分类筛选：${firstCat}`,
      sel: { scale: "linear", categories: firstCat ? [firstCat] : [], brush: null, activeId: null },
    },
    {
      label: "矩形刷选聚焦局部",
      sel: { scale: "linear", categories: [], brush, activeId: null },
    },
    {
      label: "切换对数尺度展开长尾分布",
      sel: { scale: "log", categories: [], brush, activeId: null },
    },
    {
      label: `双向定位记录 ${focus ?? ""}`,
      sel: { scale: "log", categories: [], brush, activeId: focus },
    },
    { label: "清空筛选恢复全量", sel: clearSelection("log") },
  ];
};

export class LinkedAnalysis extends withErrorCard(LitElement) {
  static properties = {
    mode: { reflect: true },
    frame: { state: true },
    playing: { state: true },
    records: { state: true },
    selection: { state: true },
    xLabel: { state: true },
    yLabel: { state: true },
    categoryLabel: { state: true },
    errorText: { state: true },
  };

  declare mode: "interactive" | "demo";
  declare frame: number;
  declare playing: boolean;
  declare records: LinkedRecord[];
  declare selection: LinkedSelection;
  declare xLabel: string;
  declare yLabel: string;
  declare categoryLabel: string;
  declare errorText: string;

  interval = 900;
  private playback?: PlaybackController;
  private seq = 0;
  private epoch = 0;
  private source?: LinkedAnalysisInput;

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
      gap: 14px;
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
    .stat {
      font-size: 13px;
      color: var(--_edu-muted);
      font-weight: 600;
    }
    .grid {
      display: grid;
      grid-template-columns: 1.4fr 1fr;
      gap: 14px;
      align-items: start;
    }
    @media (max-width: 820px) {
      .grid {
        grid-template-columns: 1fr;
      }
    }
    .bins {
      display: grid;
      gap: 8px;
      background: var(--_edu-surface-alt);
      border: 1px solid var(--_edu-border);
      border-radius: 12px;
      padding: 12px;
    }
    .bin-row {
      display: grid;
      grid-template-columns: 84px 1fr 54px;
      gap: 8px;
      align-items: center;
      font-size: 13px;
    }
    .bin-track {
      height: 10px;
      background: var(--_edu-border);
      border-radius: 999px;
      overflow: hidden;
    }
    .bin-fill {
      height: 100%;
      background: var(--_edu-accent);
      transition: width 120ms ease;
    }
    .err {
      padding: 8px 12px;
      border-radius: 8px;
      background: var(--_edu-err-soft);
      color: var(--_edu-danger-fg);
      font-size: 13px;
    }
    .demo-bar {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
      padding-top: 6px;
      border-top: 1px solid var(--_edu-border);
      font-size: 13px;
    }
  `];

  constructor() {
    super();
    this.mode = "interactive";
    this.frame = 0;
    this.playing = false;
    this.records = DEFAULT_LINKED_RECORDS.slice();
    this.selection = clearSelection("linear");
    this.xLabel = "单价 (x)";
    this.yLabel = "销量 (y)";
    this.categoryLabel = "分类";
    this.errorText = "";
  }

  connectedCallback() {
    super.connectedCallback();
    if (!this.source) {
      const script = this.querySelector(':scope > script[type="application/json"]');
      if (script?.textContent) {
        try {
          this.input = JSON.parse(script.textContent) as LinkedAnalysisInput;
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

  snapshot(): LinkedAnalysisState {
    return {
      mode: this.mode,
      frame: this.frame,
      params: {
        scale: this.selection.scale,
        categories: this.selection.categories.slice(),
        brush: this.selection.brush ? { ...this.selection.brush } : null,
        activeId: this.selection.activeId,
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

  set input(v: LinkedAnalysisInput) {
    const err = validateInput(v, this.localName);
    if (err) {
      this.errorText = err.message;
      this.emit("error", "validate", err);
      return;
    }
    const nextMode = v.state?.mode ?? v.config.mode ?? "interactive";
    const nextSel: LinkedSelection = v.state
      ? {
          scale: v.state.params.scale,
          categories: v.state.params.categories.slice(),
          brush: v.state.params.brush ? { ...v.state.params.brush } : null,
          activeId: v.state.params.activeId,
        }
      : clearSelection("linear");
    const steps = DEMO_STEPS(v.data.records);
    const nextFrame = v.state?.frame ?? 0;
    if (nextMode === "demo" && nextFrame >= steps.length) {
      this.emit("error", "validate", {
        code: "RANGE",
        path: "state.frame",
        message: "演示帧超出范围",
      });
      return;
    }

    let analyzed: LinkedAnalysisResult;
    try {
      analyzed = analyzeRecords(v.data.records, nextSel);
    } catch (e) {
      const message = e instanceof Error ? e.message : "数据或尺度非法";
      this.errorText = message;
      this.emit("error", "validate", {
        code: "ANALYSIS",
        path: "data.records",
        message,
      });
      return;
    }

    this.epoch++;
    if (nextMode !== this.mode || !v.state) this.pause();
    this.source = structuredClone(v);
    this.records = v.data.records.slice();
    this.xLabel = v.config.xLabel ?? "单价 (x)";
    this.yLabel = v.config.yLabel ?? "销量 (y)";
    this.categoryLabel = v.config.categoryLabel ?? "分类";
    this.mode = nextMode;
    this.frame = nextFrame;
    this.selection = analyzed.selection;
    this.errorText = "";
    if (this.playing) this.schedule(steps.length);
  }

  private commit(action: string, next: LinkedAnalysisState) {
    let analyzed: LinkedAnalysisResult;
    try {
      analyzed = analyzeRecords(this.records, next.params);
    } catch (e) {
      const message = e instanceof Error ? e.message : "操作无效";
      this.errorText = message;
      this.emit("error", action, { code: "ANALYSIS", path: "params", message });
      return;
    }
    const normalized: LinkedAnalysisState = {
      mode: next.mode,
      frame: next.frame,
      params: analyzed.selection,
    };
    this.errorText = "";
    if (this.controlled) {
      this.emit("intent", action, normalized);
      return;
    }
    this.mode = normalized.mode;
    this.frame = normalized.frame;
    this.selection = normalized.params;
    this.emit("change", action, this.snapshot());
  }

  setMode(mode: Mode) {
    if (mode !== "interactive" && mode !== "demo") return;
    this.pause();
    if (mode === "demo") {
      const step = DEMO_STEPS(this.records)[0];
      this.commit("mode", { mode, frame: 0, params: step.sel });
      return;
    }
    this.commit("mode", { mode, frame: 0, params: this.snapshot().params });
  }

  seek(n: number) {
    if (!Number.isFinite(n)) return;
    const steps = DEMO_STEPS(this.records);
    const frame = Math.max(0, Math.min(Math.round(n), steps.length - 1));
    const params =
      this.mode === "demo" ? steps[frame].sel : this.snapshot().params;
    this.commit("seek", { mode: this.mode, frame, params });
  }

  play() {
    if (this.mode !== "demo" || this.playing || !this.isConnected) return;
    const total = DEMO_STEPS(this.records).length;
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
    const total = DEMO_STEPS(this.records).length;
    if (this.playing && !this.controlled && token === this.epoch) {
      this.schedule(total);
    }
  }

  reset() {
    this.epoch++;
    this.pause();
    const baseMode = this.source?.config.mode ?? "interactive";
    this.commit("reset", {
      mode: baseMode,
      frame: 0,
      params: clearSelection("linear"),
    });
  }

  dispose() {
    this.epoch++;
    this.pause();
  }

  private toggleCategory(cat: string) {
    if (this.mode !== "interactive") return;
    const set = new Set(this.selection.categories);
    if (set.has(cat)) set.delete(cat);
    else set.add(cat);
    this.commit("filter", {
      mode: this.mode,
      frame: this.frame,
      params: { ...this.selection, categories: [...set] },
    });
  }

  private setScale(scale: ScaleMode) {
    if (this.mode !== "interactive" || this.selection.scale === scale) return;
    this.commit("scale", {
      mode: this.mode,
      frame: this.frame,
      params: { ...this.selection, scale },
    });
  }

  private clearAll() {
    if (this.mode !== "interactive") return;
    this.commit("clear", {
      mode: this.mode,
      frame: this.frame,
      params: clearSelection(this.selection.scale),
    });
  }

  private onScatterIntent(e: CustomEvent) {
    e.stopPropagation();
    if (this.mode !== "interactive") return;
    const detail = e.detail as { action: string; payload: { params: { brush: BrushBox | null; activeId: string | null } } };
    this.commit(detail.action, {
      mode: this.mode,
      frame: this.frame,
      params: {
        ...this.selection,
        brush: detail.payload.params.brush,
        activeId: detail.payload.params.activeId,
      },
    });
  }

  private onTableIntent(e: CustomEvent) {
    e.stopPropagation();
    if (this.mode !== "interactive") return;
    const detail = e.detail as { action: string; payload: { params: { activeId: string | null } } };
    this.commit(detail.action, {
      mode: this.mode,
      frame: this.frame,
      params: {
        ...this.selection,
        activeId: detail.payload.params.activeId,
      },
    });
  }

  render() {
    const analyzed = analyzeRecords(this.records, this.selection);
    const matchedIds = new Set(analyzed.brushed.map((r) => r.id));
    const scatterInput: ScatterInput = {
      version: 1,
      id: `${this.source?.id ?? this.id}-scatter`,
      kind: "edu-scatter",
      config: { mode: this.mode, xLabel: this.xLabel, yLabel: this.yLabel },
      data: { records: this.records },
      state: {
        mode: this.mode,
        frame: 0,
        params: {
          scale: this.selection.scale,
          brush: this.selection.brush,
          activeId: analyzed.activeId,
        },
      },
    };
    const tableInput: RecordTableInput = {
      version: 1,
      id: `${this.source?.id ?? this.id}-table`,
      kind: "edu-record-table",
      config: {
        mode: this.mode,
        xLabel: this.xLabel,
        yLabel: this.yLabel,
        categoryLabel: this.categoryLabel,
      },
      data: { records: analyzed.brushed },
      state: {
        mode: this.mode,
        frame: 0,
        params: { activeId: analyzed.activeId },
      },
    };
    const steps = DEMO_STEPS(this.records);
    const totalCount = this.records.length;

    return html`<div class="panel" part="panel">
      <div class="bar">
        <div class="group" role="group" aria-label="运行模式">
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
          <button
            aria-pressed=${this.selection.scale === "linear" ? "true" : "false"}
            ?disabled=${this.mode !== "interactive"}
            @click=${() => this.setScale("linear")}
          >
            线性
          </button>
          <button
            aria-pressed=${this.selection.scale === "log" ? "true" : "false"}
            ?disabled=${this.mode !== "interactive"}
            @click=${() => this.setScale("log")}
          >
            对数
          </button>
        </div>
        <div class="group">
          <span class="stat" data-match-count>
            匹配 ${analyzed.brushed.length} / ${totalCount} 条
          </span>
          <button ?disabled=${this.mode !== "interactive"} @click=${this.clearAll}>
            清空筛选
          </button>
          <button @click=${this.reset}>重置</button>
        </div>
      </div>

      <div class="group" role="group" aria-label="分类筛选">
        ${analyzed.bins.map((bin) => {
          const active = this.selection.categories.includes(bin.category);
          return html`<button
            data-category=${bin.category}
            aria-pressed=${active ? "true" : "false"}
            ?disabled=${this.mode !== "interactive"}
            @click=${() => this.toggleCategory(bin.category)}
          >
            ${bin.category} (${bin.count})
          </button>`;
        })}
      </div>

      ${this.errorText ? html`<div class="err" role="alert">${this.errorText}</div>` : ""}

      <div class="grid">
        <edu-scatter
          .input=${scatterInput}
          .highlightedIds=${matchedIds}
          @edu:intent=${this.onScatterIntent}
        ></edu-scatter>
        <div style="display:grid;gap:12px">
          <div class="bins" aria-label="分类聚合柱">
            ${analyzed.bins.map((bin) => {
              const pct = totalCount ? (bin.count / totalCount) * 100 : 0;
              return html`<div class="bin-row" data-bin=${bin.category}>
                <span>${bin.category}</span>
                <div class="bin-track">
                  <div class="bin-fill" style="width:${pct}%"></div>
                </div>
                <span>${bin.count} / ${bin.total}</span>
              </div>`;
            })}
          </div>
          <edu-record-table
            .input=${tableInput}
            @edu:intent=${this.onTableIntent}
          ></edu-record-table>
        </div>
      </div>

      ${this.mode === "demo"
        ? html`<div class="demo-bar">
            <button @click=${() => (this.playing ? this.pause() : this.play())}>
              ${this.playing ? "暂停" : "播放"}
            </button>
            <button ?disabled=${this.frame <= 0} @click=${() => this.seek(this.frame - 1)}>
              上一步
            </button>
            <button
              ?disabled=${this.frame >= steps.length - 1}
              @click=${() => this.seek(this.frame + 1)}
            >
              下一步
            </button>
            <span>第 ${this.frame + 1} / ${steps.length} 步 · ${steps[this.frame]?.label ?? ""}</span>
          </div>`
        : ""}
    </div>`;
  }
}

export function registerLinkedAnalysis() {
  registerScatter();
  registerRecordTable();
  register("edu-linked-analysis", LinkedAnalysis);
}
