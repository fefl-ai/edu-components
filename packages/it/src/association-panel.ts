import { PlaybackController } from "@cleverfengliang/core/playback";
import { withErrorCard } from "@cleverfengliang/core/error-card";
import { eduThemeVars } from "./tokens";
import { LitElement, css, html } from "lit";
import type { LinkedRecord } from "./analysis";
import {
  DEFAULT_BASKET_RECORDS,
  analyzeAssociation,
  collectItems,
  type AssociationScope,
  type BasketRecord,
} from "./association";
import { register, type Mode } from "./base";
import { validateInput } from "./contracts";
import { registerRecordTable, type RecordTableInput } from "./record-table";

export interface AssociationState {
  mode: "interactive" | "demo";
  frame: number;
  params: {
    records?: BasketRecord[];
    antecedent: string;
    consequent: string;
    scope: AssociationScope;
    activeId: string | null;
  };
}

export interface AssociationInput {
  version: 1;
  id: string;
  kind: "edu-association";
  config: {
    mode?: "interactive" | "demo";
  };
  data: {
    records: BasketRecord[];
  };
  state?: AssociationState;
}

const DEMO_STEPS = (records: BasketRecord[]) => {
  const items = collectItems(records);
  const a = items[0] ?? "甲";
  const b = items[1] ?? items[0] ?? "乙";
  const firstBoth = records.find((r) => r.items.includes(a) && r.items.includes(b))?.id ?? null;
  return [
    {
      label: `全量记录共 ${records.length} 笔`,
      params: { antecedent: a, consequent: b, scope: "all" as AssociationScope, activeId: null },
    },
    {
      label: `筛选置信度分母：含「${a}」的记录`,
      params: { antecedent: a, consequent: b, scope: "antecedent" as AssociationScope, activeId: null },
    },
    {
      label: `聚焦分子：同时含「${a}、${b}」的记录`,
      params: { antecedent: a, consequent: b, scope: "both" as AssociationScope, activeId: firstBoth },
    },
    {
      label: `交换前后件「${b} → ${a}」对比置信度`,
      params: { antecedent: b, consequent: a, scope: "antecedent" as AssociationScope, activeId: null },
    },
  ];
};

export class Association extends withErrorCard(LitElement) {
  static properties = {
    mode: { reflect: true },
    frame: { state: true },
    playing: { state: true },
    records: { state: true },
    antecedent: { state: true },
    consequent: { state: true },
    scope: { state: true },
    activeId: { state: true },
    errorText: { state: true },
  };

  declare mode: "interactive" | "demo";
  declare frame: number;
  declare playing: boolean;
  declare records: BasketRecord[];
  declare antecedent: string;
  declare consequent: string;
  declare scope: AssociationScope;
  declare activeId: string | null;
  declare errorText: string;

  interval = 900;
  private playback?: PlaybackController;
  private seq = 0;
  private epoch = 0;
  private source?: AssociationInput;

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
    button,
    select {
      font: inherit;
      font-size: 13px;
      min-height: 36px;
      padding: 4px 10px;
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
    button:disabled,
    select:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }
    .metrics {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
      gap: 10px;
    }
    .metric {
      background: var(--_edu-surface-alt);
      border: 1px solid var(--_edu-border);
      border-radius: 12px;
      padding: 10px 12px;
    }
    .metric small {
      display: block;
      color: var(--_edu-muted);
      font-size: 12px;
    }
    .metric output {
      display: block;
      font-size: 20px;
      font-weight: 700;
      color: var(--_edu-accent-text);
      margin-top: 2px;
    }
    .metric span {
      font-size: 12px;
      color: var(--_edu-muted);
    }
    .grid {
      display: grid;
      grid-template-columns: 1fr 1.4fr;
      gap: 14px;
      align-items: start;
    }
    @media (max-width: 820px) {
      .grid {
        grid-template-columns: 1fr;
      }
    }
    .matrix {
      border-collapse: collapse;
      width: 100%;
      font-size: 13px;
      background: var(--_edu-surface-alt);
      border-radius: 10px;
      overflow: hidden;
    }
    .matrix th,
    .matrix td {
      border: 1px solid var(--_edu-border);
      padding: 8px 10px;
      text-align: center;
    }
    .matrix th {
      background: var(--_edu-control-bg);
      font-weight: 600;
    }
    .path-bar {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
      font-size: 13px;
      background: var(--_edu-surface-alt);
      padding: 10px 12px;
      border-radius: 10px;
    }
    .err {
      padding: 8px 12px;
      border-radius: 8px;
      background: var(--_edu-err-soft);
      color: var(--_edu-danger-fg);
      font-size: 13px;
    }
  `];

  constructor() {
    super();
    this.mode = "interactive";
    this.frame = 0;
    this.playing = false;
    this.records = DEFAULT_BASKET_RECORDS.slice();
    this.antecedent = "甲";
    this.consequent = "乙";
    this.scope = "all";
    this.activeId = null;
    this.errorText = "";
  }

  connectedCallback() {
    super.connectedCallback();
    if (!this.source) {
      const script = this.querySelector(':scope > script[type="application/json"]');
      if (script?.textContent) {
        try {
          this.input = JSON.parse(script.textContent) as AssociationInput;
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

  snapshot(): AssociationState {
    return {
      mode: this.mode,
      frame: this.frame,
      params: {
        records: this.records.map((record) => ({
          ...record,
          items: record.items.slice(),
        })),
        antecedent: this.antecedent,
        consequent: this.consequent,
        scope: this.scope,
        activeId: this.activeId,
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

  set input(v: AssociationInput) {
    const err = validateInput(v, this.localName);
    if (err) {
      this.errorText = err.message;
      this.emit("error", "validate", err);
      return;
    }
    const items = collectItems(v.data.records);
    const nextAnt = v.state?.params.antecedent ?? items[0] ?? "甲";
    const nextCons =
      v.state?.params.consequent ?? items.find((i) => i !== nextAnt) ?? "乙";
    const nextScope = v.state?.params.scope ?? "all";
    const nextActive = v.state?.params.activeId ?? null;
    const steps = DEMO_STEPS(v.data.records);
    const nextMode = v.state?.mode ?? v.config.mode ?? "interactive";
    const nextFrame = v.state?.frame ?? 0;
    if (nextMode === "demo" && nextFrame >= steps.length) {
      this.emit("error", "validate", {
        code: "RANGE",
        path: "state.frame",
        message: "演示帧超出范围",
      });
      return;
    }

    try {
      analyzeAssociation(v.data.records, nextAnt, nextCons, nextScope, nextActive);
    } catch (e) {
      const message = e instanceof Error ? e.message : "规则参数非法";
      this.errorText = message;
      this.emit("error", "validate", {
        code: "ASSOCIATION",
        path: "input",
        message,
      });
      return;
    }

    this.epoch++;
    if (nextMode !== this.mode || !v.state) this.pause();
    this.source = structuredClone(v);
    this.records = v.data.records.slice();
    this.mode = nextMode;
    this.frame = nextFrame;
    this.antecedent = nextAnt;
    this.consequent = nextCons;
    this.scope = nextScope;
    this.activeId = nextActive;
    this.errorText = "";
    if (this.playing) this.schedule(steps.length);
  }

  private commit(action: string, next: AssociationState) {
    try {
      const res = analyzeAssociation(
        this.records,
        next.params.antecedent,
        next.params.consequent,
        next.params.scope,
        next.params.activeId,
      );
      const normalized: AssociationState = {
        mode: next.mode,
        frame: next.frame,
        params: {
          antecedent: res.antecedent,
          consequent: res.consequent,
          scope: res.scope,
          activeId: res.activeId,
        },
      };
      this.errorText = "";
      if (this.controlled) {
        this.emit("intent", action, normalized);
        return;
      }
      this.mode = normalized.mode;
      this.frame = normalized.frame;
      this.antecedent = normalized.params.antecedent;
      this.consequent = normalized.params.consequent;
      this.scope = normalized.params.scope;
      this.activeId = normalized.params.activeId;
      this.emit("change", action, this.snapshot());
    } catch (e) {
      const message = e instanceof Error ? e.message : "操作无效";
      this.errorText = message;
      this.emit("error", action, { code: "ASSOCIATION", path: "params", message });
    }
  }

  setMode(mode: Mode) {
    if (mode !== "interactive" && mode !== "demo") return;
    this.pause();
    if (mode === "demo") {
      const first = DEMO_STEPS(this.records)[0];
      this.commit("mode", { mode, frame: 0, params: first.params });
      return;
    }
    this.commit("mode", { ...this.snapshot(), mode, frame: 0 });
  }

  seek(n: number) {
    if (!Number.isFinite(n)) return;
    const steps = DEMO_STEPS(this.records);
    const frame = Math.max(0, Math.min(Math.round(n), steps.length - 1));
    const params =
      this.mode === "demo" ? steps[frame].params : this.snapshot().params;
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
    const items = collectItems(this.records);
    const a = items[0] ?? "甲";
    const b = items.find((i) => i !== a) ?? "乙";
    this.commit("reset", {
      mode: this.source?.config.mode ?? "interactive",
      frame: 0,
      params: { antecedent: a, consequent: b, scope: "all", activeId: null },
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
      params: { ...this.snapshot().params, activeId },
    });
  }

  render() {
    const res = analyzeAssociation(
      this.records,
      this.antecedent,
      this.consequent,
      this.scope,
      this.activeId,
    );
    const pct = (v: number) => `${(v * 100).toFixed(1).replace(/\.0$/, "")}%`;
    const tableRecords: LinkedRecord[] = res.shownRecords.map((r) => {
      const hasA = r.items.includes(res.antecedent);
      const hasB = r.items.includes(res.consequent);
      return {
        id: r.id,
        category:
          hasA && hasB
            ? "同时命中"
            : hasA
              ? `仅含${res.antecedent}`
              : hasB
                ? `仅含${res.consequent}`
                : "均不含",
        x: r.items.length,
        y: hasA && hasB ? 1 : 0,
        label: r.items.join("、"),
      };
    });
    const tableInput: RecordTableInput = {
      version: 1,
      id: `${this.source?.id ?? this.id}-table`,
      kind: "edu-record-table",
      config: {
        mode: this.mode,
        xLabel: "项数",
        yLabel: "共现",
        categoryLabel: "命中状态",
      },
      data: { records: tableRecords },
      state: {
        mode: this.mode,
        frame: 0,
        params: { activeId: res.activeId },
      },
    };
    const steps = DEMO_STEPS(this.records);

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
            前件
            <select
              aria-label="前件"
              ?disabled=${this.mode !== "interactive"}
              .value=${this.antecedent}
              @change=${(e: Event) => {
                const v = (e.target as HTMLSelectElement).value;
                this.commit("rule", {
                  mode: this.mode,
                  frame: this.frame,
                  params: { ...this.snapshot().params, antecedent: v },
                });
              }}
            >
              ${res.items.map((it) => html`<option value=${it}>${it}</option>`)}
            </select>
          </label>
          <span>→</span>
          <label>
            后件
            <select
              aria-label="后件"
              ?disabled=${this.mode !== "interactive"}
              .value=${this.consequent}
              @change=${(e: Event) => {
                const v = (e.target as HTMLSelectElement).value;
                this.commit("rule", {
                  mode: this.mode,
                  frame: this.frame,
                  params: { ...this.snapshot().params, consequent: v },
                });
              }}
            >
              ${res.items.map((it) => html`<option value=${it}>${it}</option>`)}
            </select>
          </label>
        </div>
        <button @click=${this.reset}>重置</button>
      </div>

      ${this.errorText ? html`<div class="err" role="alert">${this.errorText}</div>` : ""}

      <div class="path-bar" aria-label="分母与筛选路径">
        <span>筛选路径：</span>
        <button
          data-scope="all"
          aria-pressed=${this.scope === "all" ? "true" : "false"}
          ?disabled=${this.mode !== "interactive"}
          @click=${() =>
            this.commit("scope", {
              mode: this.mode,
              frame: this.frame,
              params: { ...this.snapshot().params, scope: "all" },
            })}
        >
          全部记录 (${res.totalCount})
        </button>
        <span>→</span>
        <button
          data-scope="antecedent"
          aria-pressed=${this.scope === "antecedent" ? "true" : "false"}
          ?disabled=${this.mode !== "interactive"}
          @click=${() =>
            this.commit("scope", {
              mode: this.mode,
              frame: this.frame,
              params: { ...this.snapshot().params, scope: "antecedent" },
            })}
        >
          含前件「${res.antecedent}」(${res.antecedentCount})
        </button>
        <span>→</span>
        <button
          data-scope="both"
          aria-pressed=${this.scope === "both" ? "true" : "false"}
          ?disabled=${this.mode !== "interactive"}
          @click=${() =>
            this.commit("scope", {
              mode: this.mode,
              frame: this.frame,
              params: { ...this.snapshot().params, scope: "both" },
            })}
        >
          同时含「${res.antecedent}、${res.consequent}」(${res.bothCount})
        </button>
      </div>

      <div class="metrics">
        <div class="metric" data-support>
          <small>支持度 Support(${res.antecedent} → ${res.consequent})</small>
          <output>${pct(res.support)}</output>
          <span>分子 ${res.bothCount} / 总分母 ${res.totalCount}</span>
        </div>
        <div class="metric" data-confidence>
          <small>置信度 Confidence(${res.antecedent} → ${res.consequent})</small>
          <output>${res.confidence === null ? "无" : pct(res.confidence)}</output>
          <span>分子 ${res.bothCount} / 前件分母 ${res.antecedentCount}</span>
        </div>
        <div class="metric" data-lift>
          <small>提升度 Lift（关联不等于因果）</small>
          <output>${res.lift === null ? "无" : res.lift.toFixed(2)}</output>
          <span>后件基准率 ${res.consequentCount} / ${res.totalCount}</span>
        </div>
      </div>

      <div class="grid">
        <table class="matrix" aria-label="共现矩阵">
          <thead>
            <tr>
              <th></th>
              <th>含 ${res.consequent}</th>
              <th>不含 ${res.consequent}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th>含 ${res.antecedent}</th>
              <td>${res.matrix.both}</td>
              <td>${res.matrix.antOnly}</td>
            </tr>
            <tr>
              <th>不含 ${res.antecedent}</th>
              <td>${res.matrix.consOnly}</td>
              <td>${res.matrix.neither}</td>
            </tr>
          </tbody>
        </table>

        <edu-record-table
          .input=${tableInput}
          @edu:intent=${this.onTableIntent}
        ></edu-record-table>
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
                ?disabled=${this.frame >= steps.length - 1}
                @click=${() => this.seek(this.frame + 1)}
              >
                下一步
              </button>
            </div>
            <span>第 ${this.frame + 1} / ${steps.length} 步 · ${steps[this.frame]?.label ?? ""}</span>
          </div>`
        : ""}
    </div>`;
  }
}

export function registerAssociation() {
  registerRecordTable();
  register("edu-association", Association);
}
