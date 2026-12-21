import { PlaybackController } from "./core-playback.ts";
import { withErrorCard } from "./core-error-card.ts";
import { LitElement, css, html } from "lit";
import { mathTokensStyles, registerMathElement } from "./tokens.ts";
import { evaluateSimpson, type SimpsonGroupInput } from "./simpson.ts";
import { validateMathInput, type MathComponentInput } from "./contracts.ts";
import { Simpson3DStage, type SimpsonTheme } from "./simpson-3d.ts";

export interface MathSimpsonState {
  mode: "interactive" | "demo";
  frame: number;
  params: {
    groups: [SimpsonGroupInput, SimpsonGroupInput];
  };
}

export type MathSimpsonInput = MathComponentInput<"edu-math-simpson">;

const PARADOX_GROUPS: [SimpsonGroupInput, SimpsonGroupInput] = [
  { label: "轻症组", aSuccess: 8, aTotal: 10, bSuccess: 75, bTotal: 100 },
  { label: "重症组", aSuccess: 40, aTotal: 100, bSuccess: 3, bTotal: 10 },
];

const BALANCED_GROUPS: [SimpsonGroupInput, SimpsonGroupInput] = [
  { label: "轻症组", aSuccess: 40, aTotal: 50, bSuccess: 35, bTotal: 50 },
  { label: "重症组", aSuccess: 25, aTotal: 50, bSuccess: 15, bTotal: 50 },
];

function sameGroups(
  a: [SimpsonGroupInput, SimpsonGroupInput],
  b: [SimpsonGroupInput, SimpsonGroupInput],
) {
  return a.every(
    (g, i) =>
      g.aSuccess === b[i].aSuccess &&
      g.aTotal === b[i].aTotal &&
      g.bSuccess === b[i].bSuccess &&
      g.bTotal === b[i].bTotal,
  );
}

export class MathSimpsonPanel extends withErrorCard(LitElement) {
  static styles = [
    mathTokensStyles,
    css`
      .stage-3d {
        position: relative;
        height: clamp(300px, 40vw, 420px);
        border-radius: 14px;
        overflow: hidden;
        border: 1px solid var(--_edu-border);
        background: var(--_edu-stage);
      }
      :host([data-classroom]) .panel {
        padding: 10px 12px;
        gap: 6px;
      }
      :host([data-classroom]) .stage-3d {
        height: 280px;
      }
      :host([data-classroom]) .simpson-scene-bar,
      :host([data-classroom]) .simpson-sliders,
      :host([data-classroom]) .simpson-formula,
      :host([data-classroom]) .metrics:not(.fallback) {
        display: none;
      }
      :host([data-classroom]) .metric {
        padding: 6px 8px;
        gap: 4px;
      }
      :host([data-classroom]) .simpson-weight {
        display: none;
      }
    `,
  ];

  static properties = {
    mode: { type: String },
    groups: { state: true },
    frame: { state: true },
    pourProgress: { state: true },
    pouring: { state: true },
    webglFailed: { state: true },
  };

  declare mode: "interactive" | "demo";
  declare groups: [SimpsonGroupInput, SimpsonGroupInput];
  declare frame: number;
  declare pourProgress: number;
  declare pouring: boolean;
  declare webglFailed: boolean;

  private source: MathSimpsonInput | null = null;
  private seq = 0;
  private stage3d?: Simpson3DStage;
  private pourRaf = 0;
  private themeObserver?: MutationObserver;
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
    this.groups = structuredClone(PARADOX_GROUPS);
    this.frame = 0;
    this.pourProgress = 0;
    this.pouring = false;
    this.webglFailed = false;
  }

  private get currentTheme(): SimpsonTheme {
    const t = this.getAttribute("theme");
    return t === "light" || t === "projector" ? t : "dark";
  }

  protected firstUpdated() {
    this.mount3D();
    this.themeObserver = new MutationObserver(() => {
      this.stage3d?.setTheme(this.currentTheme);
    });
    this.themeObserver.observe(this, {
      attributes: true,
      attributeFilter: ["theme"],
    });
  }

  protected updated(changed: Map<PropertyKey, unknown>) {
    if (changed.has("groups") && this.stage3d) {
      this.stage3d.setData(evaluateSimpson({ groups: this.groups }));
    }
    if (changed.has("pourProgress") && this.stage3d) {
      this.stage3d.setProgress(this.pourProgress);
    }
  }

  private mount3D() {
    const host = this.renderRoot.querySelector("[data-simpson-3d]") as HTMLElement | null;
    if (!host || this.stage3d) return;
    try {
      this.stage3d = new Simpson3DStage(host, this.currentTheme);
      this.stage3d.setData(evaluateSimpson({ groups: this.groups }));
      this.stage3d.setProgress(this.pourProgress);
    } catch {
      this.webglFailed = true;
    }
  }

  private stopPour() {
    if (this.pourRaf) {
      cancelAnimationFrame(this.pourRaf);
      this.pourRaf = 0;
    }
    this.pouring = false;
  }

  startPour() {
    this.stopPour();
    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      this.pourProgress = 1;
      return;
    }
    const startFrom = this.pourProgress >= 0.99 ? 0 : this.pourProgress;
    this.pourProgress = startFrom;
    this.pouring = true;
    const duration = 2600 * (1 - startFrom);
    const t0 = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, startFrom + (now - t0) / Math.max(120, duration));
      this.pourProgress = p;
      if (p < 1 && this.pouring) {
        this.pourRaf = requestAnimationFrame(step);
      } else {
        this.pourRaf = 0;
        this.pouring = false;
      }
    };
    this.pourRaf = requestAnimationFrame(step);
  }

  resetPour() {
    this.stopPour();
    this.pourProgress = 0;
  }

  dispose() {
    this.stopPour();
    this.playback.pause();
    this.themeObserver?.disconnect();
    this.themeObserver = undefined;
    this.stage3d?.dispose();
    this.stage3d = undefined;
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.dispose();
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
      params: { groups: structuredClone(PARADOX_GROUPS) },
    });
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
    opts: { maxTotal: number; aAllTotal: number; bAllTotal: number; isCombined?: boolean; paradoxFrom?: "A" | "B" | "tie" },
  ) {
    const aPct = (aSuccess / aTotal) * 100;
    const bPct = (bSuccess / bTotal) * 100;
    const aShare = Math.round((aTotal / opts.aAllTotal) * 100);
    const bShare = Math.round((bTotal / opts.bAllTotal) * 100);
    const aWeightW = Math.max(4, (aTotal / opts.maxTotal) * 100);
    const bWeightW = Math.max(4, (bTotal / opts.maxTotal) * 100);
    const reversed = opts.isCombined && opts.paradoxFrom && opts.paradoxFrom !== winner;
    return html`
      <div
        class="metric"
        style=${reversed
          ? "gap:8px;border-color:var(--_edu-err);background:var(--_edu-err-soft)"
          : "gap:8px"}
      >
        <div class="bar" style="justify-content:space-between;gap:6px">
          <strong>${title}</strong>
          <output
            style=${reversed ? "color:var(--_edu-err)" : "color:var(--_edu-accent-text)"}
          >
            ${reversed
              ? `反转！${opts.paradoxFrom} 胜 → ${winner} 反超`
              : `胜出：${winner === "tie" ? "平局" : `方案 ${winner}`}`}
          </output>
        </div>
        <div style="display:grid;gap:8px;font-size:13px">
          <div>
            <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:4px 8px">
              <span>方案 A：<strong>${aPct.toFixed(1)}%</strong> (${aSuccess}/${aTotal})</span>
              ${opts.isCombined
                ? ""
                : html`<small style="color:var(--_edu-muted)">占A ${aShare}%</small>`}
            </div>
            <div style="height:10px;border-radius:999px;background:var(--_edu-stage);overflow:hidden;margin-top:3px">
              <div style="height:100%;width:${aPct.toFixed(1)}%;background:var(--_edu-accent-bright)"></div>
            </div>
          </div>
          <div>
            <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:4px 8px">
              <span>方案 B：<strong>${bPct.toFixed(1)}%</strong> (${bSuccess}/${bTotal})</span>
              ${opts.isCombined
                ? ""
                : html`<small style="color:var(--_edu-muted)">占B ${bShare}%</small>`}
            </div>
            <div style="height:10px;border-radius:999px;background:var(--_edu-stage);overflow:hidden;margin-top:3px">
              <div style="height:100%;width:${bPct.toFixed(1)}%;background:var(--_edu-warn)"></div>
            </div>
          </div>
        </div>
        ${opts.isCombined
          ? html`<small class="simpson-formula" style="color:var(--_edu-muted);line-height:1.4">
              总成功率 = (轻症治愈 + 重症治愈) ÷ 总人数。人数多的一组拉动更大。
            </small>`
          : html`
              <div class="simpson-weight" style="display:grid;gap:4px;padding-top:6px;border-top:1px dashed var(--_edu-border)">
                <small style="color:var(--_edu-muted)">样本量对比（条越长权重越大）</small>
                <div style="display:flex;align-items:center;gap:6px;font-size:12px">
                  <span style="min-width:52px">A ${aTotal} 人</span>
                  <div style="flex:1;height:6px;border-radius:999px;background:var(--_edu-stage);overflow:hidden">
                    <div style="height:100%;width:${aWeightW.toFixed(1)}%;background:var(--_edu-accent-bright);opacity:0.7"></div>
                  </div>
                </div>
                <div style="display:flex;align-items:center;gap:6px;font-size:12px">
                  <span style="min-width:52px">B ${bTotal} 人</span>
                  <div style="flex:1;height:6px;border-radius:999px;background:var(--_edu-stage);overflow:hidden">
                    <div style="height:100%;width:${bWeightW.toFixed(1)}%;background:var(--_edu-warn);opacity:0.7"></div>
                  </div>
                </div>
              </div>
            `}
      </div>
    `;
  }

  render() {
    const res = evaluateSimpson({ groups: this.groups });
    const isParadoxPreset = sameGroups(this.groups, PARADOX_GROUPS);
    const isBalancedPreset = sameGroups(this.groups, BALANCED_GROUPS);
    const maxTotal = Math.max(
      res.groups[0].aTotal,
      res.groups[0].bTotal,
      res.groups[1].aTotal,
      res.groups[1].bTotal,
      1,
    );
    const aAllTotal = res.combined.aTotal;
    const bAllTotal = res.combined.bTotal;
    return html`
      <div class="panel">
        <div
          class="simpson-scene-bar"
          style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;padding:8px 12px;border-radius:10px;background:var(--_edu-control-bg);border:1px solid var(--_edu-border);font-size:13px"
        >
          <span>
            <strong>场景：医院比较两种治疗方案 A 与 B 的治愈率。</strong>
            <span style="color:var(--_edu-muted)">
              ${res.paradox
                ? " 注意看下方「样本量对比」——人数差 10 倍，导致合并结果被拉反！"
                : " 当前两组人数均衡，合并结果与分组结论一致。"}
            </span>
          </span>
        </div>

        <div class="bar">
          <div class="group">
            <button
              data-simpson-preset="paradox"
              aria-pressed=${isParadoxPreset}
              @click=${() => {
                this.resetPour();
                this.commit("preset", {
                  ...this.snapshot(),
                  params: { groups: structuredClone(PARADOX_GROUPS) },
                });
              }}
            >
              经典悖论反例（人数失衡）
            </button>
            <button
              data-simpson-preset="balanced"
              aria-pressed=${isBalancedPreset}
              @click=${() => {
                this.resetPour();
                this.commit("preset", {
                  ...this.snapshot(),
                  params: { groups: structuredClone(BALANCED_GROUPS) },
                });
              }}
            >
              均衡权重对照（人数相同）
            </button>
          </div>
          <div class="group">
            <button
              class="primary"
              data-simpson-pour
              @click=${() => (this.pouring ? this.stopPour() : this.startPour())}
            >
              ${this.pouring
                ? "暂停倾倒"
                : this.pourProgress >= 0.99
                  ? "重播倾倒"
                  : this.pourProgress > 0
                    ? "继续倾倒"
                    : "倾倒合并动画"}
            </button>
            <button
              @click=${() => {
                this.resetPour();
                this.stage3d?.resetCamera();
              }}
            >
              复位
            </button>
          </div>
        </div>

        ${this.webglFailed
          ? ""
          : html`
              <div class="stage-3d">
                <div
                  data-simpson-3d
                  role="img"
                  aria-label="辛普森悖论 3D 玻璃量筒与球体倾倒动画"
                  style="width:100%;height:100%"
                ></div>
                <div
                  style="position:absolute;left:12px;top:10px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:5px 10px;border-radius:999px;background:var(--_edu-control-bg);border:1px solid var(--_edu-border);font-size:12px;pointer-events:none"
                >
                  <span style="display:inline-flex;align-items:center;gap:4px">
                    <span style="width:9px;height:9px;border-radius:50%;background:var(--_edu-accent-bright)"></span>
                    A 治愈
                  </span>
                  <span style="display:inline-flex;align-items:center;gap:4px">
                    <span style="width:9px;height:9px;border-radius:50%;background:var(--_edu-warn)"></span>
                    B 治愈
                  </span>
                  <span style="display:inline-flex;align-items:center;gap:4px">
                    <span style="width:9px;height:9px;border-radius:50%;background:var(--_edu-muted)"></span>
                    未治愈
                  </span>
                  <span style="color:var(--_edu-muted)">· 拖拽旋转 · 滚轮缩放</span>
                </div>
              </div>

              <label
                class="slider"
                style="display:flex;align-items:center;gap:12px;justify-content:space-between"
              >
                <span style="white-space:nowrap">合并进度</span>
                <input
                  style="flex:1;min-width:0;margin:0"
                  type="range"
                  min="0"
                  max="100"
                  step="1"
                  .value=${String(Math.round(this.pourProgress * 100))}
                  @input=${(e: Event) => {
                    this.stopPour();
                    this.pourProgress =
                      Number((e.target as HTMLInputElement).value) / 100;
                  }}
                />
                <output style="min-width:44px;text-align:right">
                  ${Math.round(this.pourProgress * 100)}%
                </output>
              </label>
            `}

        <div class=${this.webglFailed ? "metrics fallback" : "metrics"} style="grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr))">
          ${this.renderBarRow(
            res.groups[0].label,
            res.groups[0].aSuccess,
            res.groups[0].aTotal,
            res.groups[0].bSuccess,
            res.groups[0].bTotal,
            res.groups[0].winner,
            { maxTotal, aAllTotal, bAllTotal },
          )}
          ${this.renderBarRow(
            res.groups[1].label,
            res.groups[1].aSuccess,
            res.groups[1].aTotal,
            res.groups[1].bSuccess,
            res.groups[1].bTotal,
            res.groups[1].winner,
            { maxTotal, aAllTotal, bAllTotal },
          )}
          ${this.renderBarRow(
            "合并总计（加权）",
            res.combined.aSuccess,
            res.combined.aTotal,
            res.combined.bSuccess,
            res.combined.bTotal,
            res.combined.winner,
            {
              maxTotal,
              aAllTotal,
              bAllTotal,
              isCombined: true,
              paradoxFrom: res.paradox ? res.groups[0].winner : undefined,
            },
          )}
        </div>

        <div class="simpson-sliders" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr));gap:10px">
          ${[0, 1].map((idx) => {
            const g = this.groups[idx];
            return html`
              <div style="display:grid;gap:8px;padding:10px 12px;border-radius:10px;background:var(--_edu-control-bg);border:1px solid var(--_edu-border)">
                <strong style="font-size:13px">${g.label}（调整治愈人数）</strong>
                <label class="slider" style="display:flex;align-items:center;gap:10px;min-width:0;justify-content:space-between">
                  <span style="white-space:nowrap;min-width:80px">A 治愈 ${g.aSuccess}/${g.aTotal}</span>
                  <input
                    style="flex:1;min-width:0;margin:0"
                    type="range"
                    min="0"
                    max=${String(g.aTotal)}
                    .value=${String(g.aSuccess)}
                    @input=${(e: Event) =>
                      this.updateGroup(idx as 0 | 1, {
                        aSuccess: Number((e.target as HTMLInputElement).value),
                      })}
                  />
                </label>
                <label class="slider" style="display:flex;align-items:center;gap:10px;min-width:0;justify-content:space-between">
                  <span style="white-space:nowrap;min-width:80px">B 治愈 ${g.bSuccess}/${g.bTotal}</span>
                  <input
                    style="flex:1;min-width:0;margin:0"
                    type="range"
                    min="0"
                    max=${String(g.bTotal)}
                    .value=${String(g.bSuccess)}
                    @input=${(e: Event) =>
                      this.updateGroup(idx as 0 | 1, {
                        bSuccess: Number((e.target as HTMLInputElement).value),
                      })}
                  />
                </label>
              </div>
            `;
          })}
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
