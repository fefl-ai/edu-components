import { PlaybackController } from "@cleverfengliang/core/playback";
import { withErrorCard } from "@cleverfengliang/core/error-card";
import { eduThemeVars } from "./tokens";
import { LitElement, css, html } from "lit";
import type { LinkedRecord } from "./analysis";
import { register, type Mode } from "./base";
import {
  DEFAULT_CLEAN_RECORDS,
  cleanRecords,
  type CleanOptions,
  type RawCleanRecord,
} from "./cleaning";
import { validateInput } from "./contracts";
import { registerRecordTable, type RecordTableInput } from "./record-table";

export interface CleaningState {
  mode: "interactive" | "demo";
  frame: number;
  params: CleanOptions & { activeId: string | null; records?: RawCleanRecord[] };
}

export interface CleaningInput {
  version: 1;
  id: string;
  kind: "edu-cleaning";
  config: { mode?: "interactive" | "demo" };
  data: { records: RawCleanRecord[] };
  state?: CleaningState;
}

const DEMO_STEPS: { label: string; opts: CleanOptions }[] = [
  {
    label: "原始脏数据（含缺失、重复与前导零）",
    opts: { fillMissing: false, dedupe: false, codeType: "text", mask: false },
  },
  {
    label: "缺失值均值填充",
    opts: { fillMissing: true, dedupe: false, codeType: "text", mask: false },
  },
  {
    label: "按编号去重并保留全部来源 ID",
    opts: { fillMissing: true, dedupe: true, codeType: "text", mask: false },
  },
  {
    label: "切换为数值型（观察前导零丢失）",
    opts: { fillMissing: true, dedupe: true, codeType: "number", mask: false },
  },
  {
    label: "恢复文本型并执行隐私脱敏导出",
    opts: { fillMissing: true, dedupe: true, codeType: "text", mask: true },
  },
];

export class CleaningPanel extends withErrorCard(LitElement) {
  static properties = {
    mode: { reflect: true },
    frame: { state: true },
    playing: { state: true },
    records: { state: true },
    options: { state: true },
    activeId: { state: true },
  };

  declare mode: "interactive" | "demo";
  declare frame: number;
  declare playing: boolean;
  declare records: RawCleanRecord[];
  declare options: CleanOptions;
  declare activeId: string | null;

  interval = 900;
  private playback?: PlaybackController;
  private seq = 0;
  private epoch = 0;
  private source?: CleaningInput;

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
    .grid {
      display: grid;
      grid-template-columns: 1.3fr 1fr;
      gap: 12px;
      align-items: start;
    }
    @media (max-width: 820px) {
      .grid {
        grid-template-columns: 1fr;
      }
    }
    .card {
      background: var(--_edu-surface-alt);
      border: 1px solid var(--_edu-border);
      border-radius: 12px;
      padding: 12px;
      font-size: 13px;
    }
    pre {
      margin: 8px 0 0;
      max-height: 180px;
      overflow: auto;
      font-size: 12px;
      background: var(--_edu-stage);
      color: var(--_edu-stage-fg);
      padding: 10px;
      border-radius: 8px;
    }
  `];

  constructor() {
    super();
    this.mode = "interactive";
    this.frame = 0;
    this.playing = false;
    this.records = DEFAULT_CLEAN_RECORDS.map((r) => ({ ...r }));
    this.options = {
      fillMissing: false,
      dedupe: false,
      codeType: "text",
      mask: false,
    };
    this.activeId = null;
  }

  connectedCallback() {
    super.connectedCallback();
    if (!this.source) {
      const script = this.querySelector(':scope > script[type="application/json"]');
      if (script?.textContent) {
        try {
          this.input = JSON.parse(script.textContent) as CleaningInput;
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

  snapshot(): CleaningState {
    return {
      mode: this.mode,
      frame: this.frame,
      params: {
        ...this.options,
        activeId: this.activeId,
        records: this.records.map((record) => ({ ...record })),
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

  set input(v: CleaningInput) {
    const err = validateInput(v, this.localName);
    if (err) {
      this.emit("error", "validate", err);
      return;
    }
    const nextOpts: CleanOptions = v.state
      ? {
          fillMissing: v.state.params.fillMissing,
          dedupe: v.state.params.dedupe,
          codeType: v.state.params.codeType,
          mask: v.state.params.mask,
        }
      : { fillMissing: false, dedupe: false, codeType: "text", mask: false };
    try {
      cleanRecords(v.data.records, nextOpts);
    } catch (e) {
      this.emit("error", "validate", {
        code: "CLEAN",
        path: "data.records",
        message: e instanceof Error ? e.message : "记录格式非法",
      });
      return;
    }
    const nextMode = v.state?.mode ?? v.config.mode ?? "interactive";
    const nextFrame = v.state?.frame ?? 0;
    if (nextMode === "demo" && nextFrame >= DEMO_STEPS.length) {
      this.emit("error", "validate", {
        code: "RANGE",
        path: "state.frame",
        message: "演示帧超出范围",
      });
      return;
    }
    this.epoch++;
    if (nextMode !== this.mode || !v.state) this.pause();
    this.source = structuredClone(v);
    this.mode = nextMode;
    this.frame = nextFrame;
    this.records = v.data.records.map((r) => ({ ...r }));
    this.options = nextOpts;
    this.activeId = v.state?.params.activeId ?? null;
    if (this.playing) this.schedule();
  }

  private commit(action: string, next: CleaningState) {
    if (this.controlled) {
      this.emit("intent", action, next);
      return;
    }
    this.mode = next.mode;
    this.frame = next.frame;
    this.options = {
      fillMissing: next.params.fillMissing,
      dedupe: next.params.dedupe,
      codeType: next.params.codeType,
      mask: next.params.mask,
    };
    this.activeId = next.params.activeId;
    this.emit("change", action, this.snapshot());
  }

  setMode(mode: Mode) {
    if (mode !== "interactive" && mode !== "demo") return;
    this.pause();
    if (mode === "demo") {
      this.commit("mode", {
        mode,
        frame: 0,
        params: { ...DEMO_STEPS[0].opts, activeId: null },
      });
      return;
    }
    this.commit("mode", { ...this.snapshot(), mode, frame: 0 });
  }

  seek(n: number) {
    if (!Number.isFinite(n)) return;
    const frame = Math.max(0, Math.min(Math.round(n), DEMO_STEPS.length - 1));
    const opts = this.mode === "demo" ? DEMO_STEPS[frame].opts : this.options;
    this.commit("seek", {
      mode: this.mode,
      frame,
      params: { ...opts, activeId: this.activeId },
    });
  }

  play() {
    if (this.mode !== "demo" || this.playing || !this.isConnected) return;
    this.playing = true;
    if (this.frame >= DEMO_STEPS.length - 1) this.advance(0, this.epoch);
    else this.schedule();
  }

  pause() {
    this.playback?.pause();
    this.playing = false;
  }

  private schedule() {
    this.playback?.pause();
    if (this.frame >= DEMO_STEPS.length - 1) {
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
    if (this.playing && !this.controlled && token === this.epoch) {
      this.schedule();
    }
  }

  reset() {
    this.epoch++;
    this.pause();
    this.commit("reset", {
      mode: this.source?.config.mode ?? "interactive",
      frame: 0,
      params: {
        fillMissing: false,
        dedupe: false,
        codeType: "text",
        mask: false,
        activeId: null,
      },
    });
  }

  dispose() {
    this.epoch++;
    this.pause();
  }

  private onTableIntent(e: CustomEvent) {
    e.stopPropagation();
    if (this.mode !== "interactive") return;
    const activeId = (e.detail as { payload: { params: { activeId: string | null } } })
      .payload.params.activeId;
    this.commit("select", {
      mode: this.mode,
      frame: this.frame,
      params: { ...this.options, activeId },
    });
  }

  render() {
    const res = cleanRecords(this.records, this.options);
    const activeRow =
      res.rows.find((r) => r.id === this.activeId) ?? res.rows[0] ?? null;
    const tableRecords: LinkedRecord[] = res.rows.map((r) => ({
      id: r.id,
      category: `来源 ${r.sourceIds.join("+")}`,
      x: r.score ?? -1,
      y: r.sourceIds.length,
      label: `${r.code} · ${r.name} · ${r.phone}`,
    }));
    const tableInput: RecordTableInput = {
      version: 1,
      id: `${this.source?.id ?? this.id}-table`,
      kind: "edu-record-table",
      config: {
        mode: this.mode,
        xLabel: "分值",
        yLabel: "来源数",
        categoryLabel: "溯源",
      },
      data: { records: tableRecords },
      state: {
        mode: this.mode,
        frame: 0,
        params: { activeId: activeRow?.id ?? null },
      },
    };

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
          <button
            data-clean-fill
            aria-pressed=${this.options.fillMissing ? "true" : "false"}
            ?disabled=${this.mode !== "interactive"}
            @click=${() =>
              this.commit("toggle", {
                mode: this.mode,
                frame: this.frame,
                params: {
                  ...this.options,
                  fillMissing: !this.options.fillMissing,
                  activeId: this.activeId,
                },
              })}
          >
            缺失填充 (${res.fillValue})
          </button>
          <button
            data-clean-dedupe
            aria-pressed=${this.options.dedupe ? "true" : "false"}
            ?disabled=${this.mode !== "interactive"}
            @click=${() =>
              this.commit("toggle", {
                mode: this.mode,
                frame: this.frame,
                params: {
                  ...this.options,
                  dedupe: !this.options.dedupe,
                  activeId: this.activeId,
                },
              })}
          >
            按编号去重
          </button>
          <button
            data-clean-type
            aria-pressed=${this.options.codeType === "number" ? "true" : "false"}
            ?disabled=${this.mode !== "interactive"}
            @click=${() =>
              this.commit("toggle", {
                mode: this.mode,
                frame: this.frame,
                params: {
                  ...this.options,
                  codeType: this.options.codeType === "text" ? "number" : "text",
                  activeId: this.activeId,
                },
              })}
          >
            编号类型：${this.options.codeType === "text" ? "文本（保留前导零）" : "数值（去前导零）"}
          </button>
          <button
            data-clean-mask
            aria-pressed=${this.options.mask ? "true" : "false"}
            ?disabled=${this.mode !== "interactive"}
            @click=${() =>
              this.commit("toggle", {
                mode: this.mode,
                frame: this.frame,
                params: {
                  ...this.options,
                  mask: !this.options.mask,
                  activeId: this.activeId,
                },
              })}
          >
            隐私脱敏
          </button>
        </div>
        <button @click=${this.reset}>重置</button>
      </div>

      <div class="grid">
        <edu-record-table
          .input=${tableInput}
          @edu:intent=${this.onTableIntent}
        ></edu-record-table>

        <div style="display:grid;gap:10px">
          <div class="card" data-provenance>
            <strong>来源溯源（${res.rows.length} / ${res.rawCount} 条）</strong>
            <p style="margin:6px 0 0">
              ${activeRow
                ? `当前行 ${activeRow.id} 来源 ID：${activeRow.sourceIds.join("、")}（编号：${activeRow.code}）`
                : "点击左侧记录行查看来源 ID"}
            </p>
          </div>
          <div class="card">
            <strong>导出预览（${this.options.mask ? "已脱敏" : "未脱敏"}）</strong>
            <pre data-clean-export>${res.exportedText}</pre>
          </div>
        </div>
      </div>

      ${this.mode === "demo"
        ? html`<div class="bar">
            <div class="group">
              <button @click=${() => (this.playing ? this.pause() : this.play())}>
                ${this.playing ? "暂停" : "播放"}
              </button>
              <button ?disabled=${this.frame <= 0} @click=${() => this.seek(this.frame - 1)}>
                上一步
              </button>
              <button
                ?disabled=${this.frame >= DEMO_STEPS.length - 1}
                @click=${() => this.seek(this.frame + 1)}
              >
                下一步
              </button>
            </div>
            <span>第 ${this.frame + 1} / ${DEMO_STEPS.length} 步 · ${DEMO_STEPS[this.frame]?.label ?? ""}</span>
          </div>`
        : ""}
    </div>`;
  }
}

export function registerCleaning() {
  registerRecordTable();
  register("edu-cleaning", CleaningPanel);
}
