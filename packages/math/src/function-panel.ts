import { Function3DStage } from "./function-3d.ts";
import { themeFromHost } from "./core-3d.ts";
import { PlaybackController } from "./core-playback.ts";
import { withErrorCard } from "./core-error-card.ts";
import { LitElement, css, html, svg } from "lit";
import { mathTokensStyles, registerMathElement } from "./tokens.ts";
import { evaluateFunction, type FunctionKind } from "./function.ts";
import { validateMathInput, type MathComponentInput } from "./contracts.ts";

export interface MathFunctionState {
  mode: "interactive" | "demo";
  frame: number;
  params: {
    kind: FunctionKind;
    a: number;
    b: number;
    c: number;
    x0: number;
    xMin: number;
    xMax: number;
  };
}

export type MathFunctionInput = MathComponentInput<"edu-math-function">;

export class MathFunctionPanel extends withErrorCard(LitElement) {
  static styles = [mathTokensStyles, css`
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
    kind: { state: true },
    a: { state: true },
    b: { state: true },
    c: { state: true },
    x0: { state: true },
    xMin: { state: true },
    xMax: { state: true },
    frame: { state: true },
  };

  declare mode: "interactive" | "demo";
  declare kind: FunctionKind;
  declare a: number;
  declare b: number;
  declare c: number;
  declare x0: number;
  declare xMin: number;
  declare xMax: number;
  declare frame: number;

  private source: MathFunctionInput | null = null;
  private seq = 0;
  private stage3d?: Function3DStage;
  private themeObs?: MutationObserver;
  private lastRes?: ReturnType<typeof evaluateFunction>;
  declare view3d: boolean;
  declare webglFailed: boolean;
  private playback = new PlaybackController(this, {
    tick: () => {
      if (this.frame >= 100) return false;
      this.seek(this.frame + 2);
      return true;
    }, interval: 90,
  });

  constructor() {
    super();
    this.mode = "interactive";
    this.kind = "quadratic";
    this.a = 1;
    this.b = -2;
    this.c = 1;
    this.x0 = 1;
    this.xMin = -5;
    this.xMax = 5;
    this.frame = 60;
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
          id: this.source?.id ?? this.id ?? "edu-math-function",
          kind: this.localName,
          seq: ++this.seq,
          action,
          payload,
        },
      }),
    );
  }

  snapshot(): MathFunctionState {
    return {
      mode: this.mode,
      frame: this.frame,
      params: {
        kind: this.kind,
        a: this.a,
        b: this.b,
        c: this.c,
        x0: this.x0,
        xMin: this.xMin,
        xMax: this.xMax,
      },
    };
  }

  set input(v: MathFunctionInput) {
    const err = validateMathInput(v, this.localName);
    if (err) {
      this.emit("error", "validate", err);
      return;
    }
    const d = v.state?.params ?? v.data;
    const xMin = d.xMin ?? -5;
    const xMax = d.xMax ?? 5;
    try {
      evaluateFunction({
        kind: d.kind,
        a: d.a,
        b: d.b,
        c: d.c,
        x0: d.x0,
        xMin,
        xMax,
      });
    } catch (e) {
      this.emit("error", "range", {
        code: "RANGE",
        path: "data",
        message: (e as Error).message,
      });
      return;
    }
    this.pause();
    this.source = structuredClone(v);
    this.mode = v.state?.mode ?? v.config.mode ?? "interactive";
    this.kind = d.kind;
    this.a = d.a;
    this.b = d.b;
    this.c = d.c;
    this.x0 = d.x0;
    this.xMin = xMin;
    this.xMax = xMax;
    this.frame = v.state?.frame ?? Math.round(((d.x0 - xMin) / (xMax - xMin)) * 100);
  }

  private commit(action: string, next: MathFunctionState) {
    try {
      evaluateFunction(next.params);
    } catch (e) {
      this.emit("error", "range", {
        code: "RANGE",
        path: "params",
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
    this.kind = next.params.kind;
    this.a = next.params.a;
    this.b = next.params.b;
    this.c = next.params.c;
    this.x0 = next.params.x0;
    this.xMin = next.params.xMin;
    this.xMax = next.params.xMax;
    this.emit("change", action, this.snapshot());
  }

  setMode(mode: "interactive" | "demo") {
    if (mode !== "interactive" && mode !== "demo") return;
    this.pause();
    this.commit("mode", { ...this.snapshot(), mode });
  }

  seek(n: number) {
    if (!Number.isFinite(n)) return;
    const frame = Math.max(0, Math.min(Math.round(n), 100));
    const x0 = Number(
      (this.xMin + ((this.xMax - this.xMin) * frame) / 100).toFixed(2),
    );
    this.commit("seek", {
      ...this.snapshot(),
      frame,
      params: { ...this.snapshot().params, x0 },
    });
  }

  get playing() {
    return this.playback.playing;
  }

  play() {
    if (this.playback.playing || !this.isConnected) return;
    if (this.frame >= 100) this.seek(0);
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
      frame: 60,
      params: {
        kind: "quadratic",
        a: 1,
        b: -2,
        c: 1,
        x0: 1,
        xMin: -5,
        xMax: 5,
      },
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
        this.stage3d = new Function3DStage(host, themeFromHost(this));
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

  render() {
    const res = this.lastRes = evaluateFunction({
      kind: this.kind,
      a: this.a,
      b: this.b,
      c: this.c,
      x0: this.x0,
      xMin: this.xMin,
      xMax: this.xMax,
    });

    const w = 640;
    const h = 240;
    const pad = 28;
    const ys = res.curve.map((p) => p.y).concat([0]);
    const yMin = Math.min(...ys) - 1;
    const yMax = Math.max(...ys) + 1;
    const toX = (x: number) =>
      pad + ((x - this.xMin) / (this.xMax - this.xMin)) * (w - pad * 2);
    const toY = (y: number) =>
      h - pad - ((y - yMin) / Math.max(1e-6, yMax - yMin)) * (h - pad * 2);

    const curvePts = res.curve
      .map((p) => `${toX(p.x).toFixed(1)},${toY(p.y).toFixed(1)}`)
      .join(" ");
    const [tL, tR] = res.tangentPoints;
    const axisY = toY(0);
    const axisX = toX(0);

    return html`
      <div class="panel">
        <div class="bar">
          <div class="group" role="group" aria-label="函数类型">
            <button
              data-fn-kind="quadratic"
              aria-pressed=${this.kind === "quadratic"}
              @click=${() =>
                this.commit("kind", {
                  ...this.snapshot(),
                  params: { ...this.snapshot().params, kind: "quadratic" },
                })}
            >
              二次函数 ax²+bx+c
            </button>
            <button
              data-fn-kind="sine"
              aria-pressed=${this.kind === "sine"}
              @click=${() =>
                this.commit("kind", {
                  ...this.snapshot(),
                  params: { ...this.snapshot().params, kind: "sine" },
                })}
            >
              正弦函数 a·sin(bx+c)
            </button>
          </div>
          <div class="group">
            <button @click=${() => (this.playing ? this.pause() : this.play())}>
              ${this.playing ? "暂停扫描" : "扫描切点"}
            </button>
          </div>
        </div>

        <div class="bar">
          <label class="slider">
            <span>a</span>
            <input
              type="range"
              min="-5"
              max="5"
              step="0.5"
              .value=${String(this.a)}
              @input=${(e: Event) =>
                this.commit("a", {
                  ...this.snapshot(),
                  params: { ...this.snapshot().params, a: Number((e.target as HTMLInputElement).value) },
                })}
            />
            <output>${this.a}</output>
          </label>
          <label class="slider">
            <span>b</span>
            <input
              type="range"
              min="-5"
              max="5"
              step="0.5"
              .value=${String(this.b)}
              @input=${(e: Event) =>
                this.commit("b", {
                  ...this.snapshot(),
                  params: { ...this.snapshot().params, b: Number((e.target as HTMLInputElement).value) },
                })}
            />
            <output>${this.b}</output>
          </label>
          <label class="slider">
            <span>c</span>
            <input
              type="range"
              min="-5"
              max="5"
              step="0.5"
              .value=${String(this.c)}
              @input=${(e: Event) =>
                this.commit("c", {
                  ...this.snapshot(),
                  params: { ...this.snapshot().params, c: Number((e.target as HTMLInputElement).value) },
                })}
            />
            <output>${this.c}</output>
          </label>
          <label class="slider">
            <span>切点 x₀</span>
            <input
              type="range"
              min=${String(this.xMin)}
              max=${String(this.xMax)}
              step="0.2"
              .value=${String(this.x0)}
              @input=${(e: Event) => {
                const x0 = Number((e.target as HTMLInputElement).value);
                this.commit("x0", {
                  ...this.snapshot(),
                  frame: Math.round(((x0 - this.xMin) / (this.xMax - this.xMin)) * 100),
                  params: { ...this.snapshot().params, x0 },
                });
              }}
            />
            <output>${this.x0.toFixed(1)}</output>
          </label>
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
        <div class="stage" style=${this.view3d && !this.webglFailed ? "display:none" : ""}>
          <svg viewBox="0 0 ${w} ${h}" role="img" aria-label="函数图像与切线">
            ${svg`
              <line x1=${pad} y1=${axisY} x2=${w - pad} y2=${axisY} stroke="var(--_edu-stage-grid)" stroke-width="1.5" />
              <line x1=${axisX} y1=${pad} x2=${axisX} y2=${h - pad} stroke="var(--_edu-stage-grid)" stroke-width="1.5" />
              <polyline fill="none" stroke="var(--_edu-accent-bright)" stroke-width="2.5" points=${curvePts} />
              <line x1=${toX(tL.x)} y1=${toY(tL.y)} x2=${toX(tR.x)} y2=${toY(tR.y)} stroke="var(--_edu-warn)" stroke-width="2" stroke-dasharray="5 3" />
              <circle cx=${toX(res.minPoint.x)} cy=${toY(res.minPoint.y)} r="4" fill="var(--_edu-range)" />
              <circle cx=${toX(res.maxPoint.x)} cy=${toY(res.maxPoint.y)} r="4" fill="var(--_edu-done)" />
              <circle cx=${toX(res.x0)} cy=${toY(res.y0)} r="5.5" fill="var(--_edu-warn)" />
            `}
          </svg>
        </div>

        <div class="metrics">
          <div class="metric">
            <small>切点 (x₀, f(x₀))</small>
            <output>(${res.x0.toFixed(1)}, ${res.y0.toFixed(2)})</output>
          </div>
          <div class="metric">
            <small>导数斜率 f'(x₀)</small>
            <output>${res.slope.toFixed(2)}</output>
          </div>
          <div class="metric">
            <small>区间采样极小值</small>
            <output>${res.minPoint.y.toFixed(2)} @ ${res.minPoint.x.toFixed(1)}</output>
          </div>
          <div class="metric">
            <small>区间采样极大值</small>
            <output>${res.maxPoint.y.toFixed(2)} @ ${res.maxPoint.x.toFixed(1)}</output>
          </div>
        </div>

        <div class="status" data-fn-status>
          <strong>${res.trendLabel}</strong>
        </div>
      </div>
    `;
  }
}

export function registerMathFunction() {
  registerMathElement("edu-math-function", MathFunctionPanel);
}
