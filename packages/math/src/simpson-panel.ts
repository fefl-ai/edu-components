import { LitElement, html } from "lit";
import { mathTokensStyles, registerMathElement } from "./tokens.ts";
import { evaluateSimpson, type SimpsonGroupInput } from "./simpson.ts";
import { validateMathInput, type MathComponentInput } from "./contracts.ts";

export interface MathSimpsonState {
  mode: "interactive" | "demo";
  frame: number;
  params: {
    groups: [SimpsonGroupInput, SimpsonGroupInput];
  };
}

export type MathSimpsonInput = MathComponentInput<"edu-math-simpson">;

const PARADOX_GROUPS: [SimpsonGroupInput, SimpsonGroupInput] = [
  { label: "甲组（轻量）", aSuccess: 8, aTotal: 10, bSuccess: 75, bTotal: 100 },
  { label: "乙组（轻量反）", aSuccess: 40, aTotal: 100, bSuccess: 3, bTotal: 10 },
];

const BALANCED_GROUPS: [SimpsonGroupInput, SimpsonGroupInput] = [
  { label: "甲组（均衡）", aSuccess: 40, aTotal: 50, bSuccess: 35, bTotal: 50 },
  { label: "乙组（均衡）", aSuccess: 25, aTotal: 50, bSuccess: 15, bTotal: 50 },
];

export class MathSimpsonPanel extends LitElement {
  static styles = [mathTokensStyles];

  static properties = {
    mode: { type: String },
    groups: { state: true },
    frame: { state: true },
    playing: { state: true },
  };

  declare mode: "interactive" | "demo";
  declare groups: [SimpsonGroupInput, SimpsonGroupInput];
  declare frame: number;
  declare playing: boolean;

  private source: MathSimpsonInput | null = null;
  private seq = 0;
  private timer: number | undefined;

  constructor() {
    super();
    this.mode = "interactive";
    this.groups = structuredClone(PARADOX_GROUPS);
    this.frame = 0;
    this.playing = false;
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
          id: this.source?.id ?? this.id ?? "edu-math-simpson",
          kind: this.localName,
          seq: ++this.seq,
          action,
          payload,
        },
      }),
    );
  }

  snapshot(): MathSimpsonState {
    return {
      mode: this.mode,
      frame: this.frame,
      params: { groups: structuredClone(this.groups) },
    };
  }

  set input(v: MathSimpsonInput) {
    const err = validateMathInput(v, this.localName);
    if (err) {
      this.emit("error", "validate", err);
      return;
    }
    const groups = structuredClone(v.state?.params.groups ?? v.data.groups);
    try {
      evaluateSimpson({ groups });
    } catch (e) {
      this.emit("error", "range", {
        code: "RANGE",
        path: "data.groups",
        message: (e as Error).message,
      });
      return;
    }
    this.pause();
    this.source = structuredClone(v);
    this.mode = v.state?.mode ?? v.config.mode ?? "interactive";
    this.frame = v.state?.frame ?? 0;
    this.groups = groups;
  }

  private commit(action: string, next: MathSimpsonState) {
    try {
      evaluateSimpson({ groups: next.params.groups });
    } catch (e) {
      this.emit("error", "range", {
        code: "RANGE",
        path: "groups",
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
    this.groups = structuredClone(next.params.groups);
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
    const groups = structuredClone(frame === 2 ? BALANCED_GROUPS : PARADOX_GROUPS);
    this.commit("seek", { ...this.snapshot(), frame, params: { groups } });
  }

  play() {
    if (this.playing || !this.isConnected) return;
    this.playing = true;
    if (this.frame >= 2) this.seek(0);
    this.timer = window.setInterval(() => {
      if (!this.playing) return;
      if (this.frame >= 2) {
        this.pause();
        return;
      }
      this.seek(this.frame + 1);
    }, 650);
  }

  pause() {
    this.playing = false;
    if (this.timer !== undefined) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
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
      params: { groups: structuredClone(PARADOX_GROUPS) },
    });
  }

  dispose() {
    this.pause();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.dispose();
  }

  private updateGroup(
    idx: 0 | 1,
    patch: Partial<Pick<SimpsonGroupInput, "aSuccess" | "aTotal" | "bSuccess" | "bTotal">>,
  ) {
    const next = structuredClone(this.groups);
    const g = { ...next[idx], ...patch };
    g.aSuccess = Math.min(g.aSuccess, g.aTotal);
    g.bSuccess = Math.min(g.bSuccess, g.bTotal);
    next[idx] = g;
    this.commit("group", { ...this.snapshot(), params: { groups: next } });
  }

  private renderBarRow(
    title: string,
    aSuccess: number,
    aTotal: number,
    bSuccess: number,
    bTotal: number,
    winner: "A" | "B" | "tie",
  ) {
    const aPct = (aSuccess / aTotal) * 100;
    const bPct = (bSuccess / bTotal) * 100;
    return html`
      <div class="metric" style="gap:6px">
        <div class="bar" style="justify-content:space-between">
          <strong>${title}</strong>
          <output>胜出：${winner === "tie" ? "平局" : `方案 ${winner}`}</output>
        </div>
        <div style="display:grid;gap:4px;font-size:13px">
          <div>
            方案 A（${aSuccess}/${aTotal} = ${aPct.toFixed(1)}%）
            <div style="height:10px;border-radius:999px;background:var(--_edu-stage);overflow:hidden;margin-top:2px">
              <div style="height:100%;width:${aPct.toFixed(1)}%;background:var(--_edu-accent-bright)"></div>
            </div>
          </div>
          <div>
            方案 B（${bSuccess}/${bTotal} = ${bPct.toFixed(1)}%）
            <div style="height:10px;border-radius:999px;background:var(--_edu-stage);overflow:hidden;margin-top:2px">
              <div style="height:100%;width:${bPct.toFixed(1)}%;background:var(--_edu-warn)"></div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  render() {
    const res = evaluateSimpson({ groups: this.groups });
    return html`
      <div class="panel">
        <div class="bar">
          <div class="group">
            <button
              data-simpson-preset="paradox"
              @click=${() =>
                this.commit("preset", {
                  ...this.snapshot(),
                  params: { groups: structuredClone(PARADOX_GROUPS) },
                })}
            >
              经典悖论反例
            </button>
            <button
              data-simpson-preset="balanced"
              @click=${() =>
                this.commit("preset", {
                  ...this.snapshot(),
                  params: { groups: structuredClone(BALANCED_GROUPS) },
                })}
            >
              均衡权重对照
            </button>
          </div>
        </div>

        <div class="bar">
          <label class="slider">
            <span>甲组 A 成功 (${this.groups[0].aSuccess}/${this.groups[0].aTotal})</span>
            <input
              type="range"
              min="0"
              max=${String(this.groups[0].aTotal)}
              .value=${String(this.groups[0].aSuccess)}
              @input=${(e: Event) =>
                this.updateGroup(0, { aSuccess: Number((e.target as HTMLInputElement).value) })}
            />
          </label>
          <label class="slider">
            <span>甲组 B 成功 (${this.groups[0].bSuccess}/${this.groups[0].bTotal})</span>
            <input
              type="range"
              min="0"
              max=${String(this.groups[0].bTotal)}
              .value=${String(this.groups[0].bSuccess)}
              @input=${(e: Event) =>
                this.updateGroup(0, { bSuccess: Number((e.target as HTMLInputElement).value) })}
            />
          </label>
          <label class="slider">
            <span>乙组 A 成功 (${this.groups[1].aSuccess}/${this.groups[1].aTotal})</span>
            <input
              type="range"
              min="0"
              max=${String(this.groups[1].aTotal)}
              .value=${String(this.groups[1].aSuccess)}
              @input=${(e: Event) =>
                this.updateGroup(1, { aSuccess: Number((e.target as HTMLInputElement).value) })}
            />
          </label>
        </div>

        <div class="metrics">
          ${this.renderBarRow(
            res.groups[0].label,
            res.groups[0].aSuccess,
            res.groups[0].aTotal,
            res.groups[0].bSuccess,
            res.groups[0].bTotal,
            res.groups[0].winner,
          )}
          ${this.renderBarRow(
            res.groups[1].label,
            res.groups[1].aSuccess,
            res.groups[1].aTotal,
            res.groups[1].bSuccess,
            res.groups[1].bTotal,
            res.groups[1].winner,
          )}
          ${this.renderBarRow(
            "合并总计（加权）",
            res.combined.aSuccess,
            res.combined.aTotal,
            res.combined.bSuccess,
            res.combined.bTotal,
            res.combined.winner,
          )}
        </div>

        <div class=${res.paradox ? "err" : "status"} data-simpson-status>
          <strong>${res.summary}</strong>
        </div>
      </div>
    `;
  }
}

export function registerMathSimpson() {
  registerMathElement("edu-math-simpson", MathSimpsonPanel);
}
