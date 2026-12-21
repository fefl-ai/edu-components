import { Kinematics3DStage } from "./kinematics-3d.ts";
import { themeFromHost } from "./core-3d.ts";
import { PlaybackController } from "./core-playback.ts";
import { withErrorCard } from "./core-error-card.ts";
import { LitElement, css, html, svg } from "lit";
import { physicsTokensStyles, registerPhysicsElement } from "./tokens.ts";
import { evaluateKinematics } from "./kinematics.ts";
import { validatePhysicsInput, type PhysicsComponentInput } from "./contracts.ts";

export interface PhysicsKinematicsState {
  mode: "interactive" | "demo";
  frame: number;
  params: {
    v0: number;
    a: number;
    duration: number;
    t: number;
  };
}

export type PhysicsKinematicsInput = PhysicsComponentInput<"edu-phy-kinematics">;

export class PhysicsKinematicsPanel extends withErrorCard(LitElement) {
  static styles = [physicsTokensStyles, css`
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
    v0: { state: true },
    a: { state: true },
    duration: { state: true },
    t: { state: true },
    frame: { state: true },
  };

  declare mode: "interactive" | "demo";
  declare v0: number;
  declare a: number;
  declare duration: number;
  declare t: number;
  declare frame: number;

  private source: PhysicsKinematicsInput | null = null;
  private seq = 0;
  private stage3d?: Kinematics3DStage;
  private themeObs?: MutationObserver;
  private lastRes?: ReturnType<typeof evaluateKinematics>;
  declare view3d: boolean;
  declare webglFailed: boolean;
  private playback = new PlaybackController(this, {
    tick: () => {
      if (this.frame >= 20) return false;
      this.seek(this.frame + 1);
      return true;
    }, interval: 180,
  });

  constructor() {
    super();
    this.mode = "interactive";
    this.v0 = 8;
    this.a = -2;
    this.duration = 10;
    this.t = 4;
    this.frame = 8;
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
          id: this.source?.id ?? this.id ?? "edu-phy-kinematics",
          kind: this.localName,
          seq: ++this.seq,
          action,
          payload,
        },
      }),
    );
  }

  snapshot(): PhysicsKinematicsState {
    return {
      mode: this.mode,
      frame: this.frame,
      params: { v0: this.v0, a: this.a, duration: this.duration, t: this.t },
    };
  }

  set input(v: PhysicsKinematicsInput) {
    const err = validatePhysicsInput(v, this.localName);
    if (err) {
      this.emit("error", "validate", err);
      return;
    }
    const p = v.state?.params ?? v.data;
    try {
      evaluateKinematics(p);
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
    this.v0 = p.v0;
    this.a = p.a;
    this.duration = p.duration;
    this.t = p.t;
    this.frame = v.state?.frame ?? Math.round((p.t / p.duration) * 20);
  }

  private commit(action: string, next: PhysicsKinematicsState) {
    try {
      evaluateKinematics(next.params);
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
    this.v0 = next.params.v0;
    this.a = next.params.a;
    this.duration = next.params.duration;
    this.t = next.params.t;
    this.emit("change", action, this.snapshot());
  }

  setMode(mode: "interactive" | "demo") {
    if (mode !== "interactive" && mode !== "demo") return;
    this.pause();
    this.commit("mode", { ...this.snapshot(), mode, frame: 0 });
  }

  seek(n: number) {
    if (!Number.isFinite(n)) return;
    const frame = Math.max(0, Math.min(Math.round(n), 20));
    const t = Number(((this.duration * frame) / 20).toFixed(2));
    this.commit("seek", {
      ...this.snapshot(),
      frame,
      params: { ...this.snapshot().params, t },
    });
  }

  get playing() {
    return this.playback.playing;
  }

  play() {
    if (this.playback.playing || !this.isConnected) return;
    if (this.frame >= 20) this.seek(0);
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
      frame: 8,
      params: { v0: 8, a: -2, duration: 10, t: 4 },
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
        this.stage3d = new Kinematics3DStage(host, themeFromHost(this));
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
    const res = this.lastRes = evaluateKinematics({
      v0: this.v0,
      a: this.a,
      duration: this.duration,
      t: this.t,
    });

    const w = 640;
    const h = 180;
    const pad = 24;
    const midX = w / 2;
    const mapPlot = (
      vals: number[],
      xStart: number,
      xEnd: number,
    ) => {
      const minV = Math.min(...vals, 0);
      const maxV = Math.max(...vals, 0);
      const span = Math.max(1e-6, maxV - minV);
      const toX = (st: number) => xStart + (st / this.duration) * (xEnd - xStart);
      const toY = (v: number) => h - pad - ((v - minV) / span) * (h - pad * 2);
      return { toX, toY, zeroY: toY(0) };
    };

    const xPlot = mapPlot(res.series.map((p) => p.x), pad + 10, midX - 20);
    const vPlot = mapPlot(res.series.map((p) => p.v), midX + 20, w - pad);
    const xPts = res.series
      .map((p) => `${xPlot.toX(p.t).toFixed(1)},${xPlot.toY(p.x).toFixed(1)}`)
      .join(" ");
    const vPts = res.series
      .map((p) => `${vPlot.toX(p.t).toFixed(1)},${vPlot.toY(p.v).toFixed(1)}`)
      .join(" ");

    const isTurnaround = this.v0 === 8 && this.a === -2 && this.duration === 10 && this.t === 4;
    const isReturnOrigin = this.v0 === 8 && this.a === -2 && this.duration === 10 && this.t === 8;

    return html`
      <div class="panel">
        <div
          style="padding:8px 12px;border-radius:10px;background:var(--_edu-control-bg);border:1px solid var(--_edu-border);font-size:13px"
        >
          <strong>场景：物体做匀变速直线运动（如带初速度刹车后反向滑行）。</strong>
          <span style="color:var(--_edu-muted)">对比左图「位置 x-t」与右图「速度 v-t」，找准折返瞬间与总路程。</span>
        </div>
        <div class="bar">
          <div class="group">
            <button
              aria-pressed=${isTurnaround}
              @click=${() =>
                this.commit("preset", {
                  ...this.snapshot(),
                  frame: 8,
                  params: { v0: 8, a: -2, duration: 10, t: 4 },
                })}
            >
              折返点反例 (t=4s)
            </button>
            <button
              aria-pressed=${isReturnOrigin}
              @click=${() =>
                this.commit("preset", {
                  ...this.snapshot(),
                  frame: 16,
                  params: { v0: 8, a: -2, duration: 10, t: 8 },
                })}
            >
              回到原点路程32m (t=8s)
            </button>
          </div>
          <div class="group">
            <button class="primary" @click=${() => (this.playing ? this.pause() : this.play())}>
              ${this.playing ? "暂停" : "播放"}
            </button>
          </div>
        </div>

        <div class="bar">
          <label class="slider">
            <span>初速度 v₀</span>
            <input
              type="range"
              min="-15"
              max="15"
              step="1"
              .value=${String(this.v0)}
              @input=${(e: Event) =>
                this.commit("v0", {
                  ...this.snapshot(),
                  params: { ...this.snapshot().params, v0: Number((e.target as HTMLInputElement).value) },
                })}
            />
            <output>${this.v0} m/s</output>
          </label>
          <label class="slider">
            <span>加速度 a</span>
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
            <output>${this.a} m/s²</output>
          </label>
          <label class="slider">
            <span>时刻 t</span>
            <input
              type="range"
              min="0"
              max=${String(this.duration)}
              step="0.5"
              .value=${String(this.t)}
              @input=${(e: Event) => {
                const t = Number((e.target as HTMLInputElement).value);
                this.commit("t", {
                  ...this.snapshot(),
                  frame: Math.round((t / this.duration) * 20),
                  params: { ...this.snapshot().params, t },
                });
              }}
            />
            <output>${this.t.toFixed(1)} s</output>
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
          <svg viewBox="0 0 ${w} ${h}" role="img" aria-label="x-t 位移图像与 v-t 速度图像联动">
            ${svg`
              <line x1=${pad + 10} y1=${xPlot.zeroY} x2=${midX - 20} y2=${xPlot.zeroY} stroke="var(--_edu-stage-grid)" stroke-width="1.5" />
              <polyline fill="none" stroke="var(--_edu-accent-bright)" stroke-width="2.5" points=${xPts} />
              <circle cx=${xPlot.toX(this.t)} cy=${xPlot.toY(res.displacement)} r="5" fill="var(--_edu-warn)" />
              <text x=${pad + 12} y="16" fill="var(--_edu-muted)" font-size="12">x-t 位移图</text>

              <line x1=${midX + 20} y1=${vPlot.zeroY} x2=${w - pad} y2=${vPlot.zeroY} stroke="var(--_edu-stage-grid)" stroke-width="1.5" />
              <polyline fill="none" stroke="var(--_edu-range)" stroke-width="2.5" points=${vPts} />
              <circle cx=${vPlot.toX(this.t)} cy=${vPlot.toY(res.velocity)} r="5" fill="var(--_edu-warn)" />
              <text x=${midX + 22} y="16" fill="var(--_edu-muted)" font-size="12">v-t 速度图</text>
            `}
          </svg>
        </div>

        <div class="metrics">
          <div class="metric">
            <small>瞬时速度 v(t)</small>
            <output>${res.velocity.toFixed(1)} m/s</output>
          </div>
          <div class="metric">
            <small>位移 Δx</small>
            <output>${res.displacement.toFixed(1)} m</output>
          </div>
          <div class="metric">
            <small>总路程 s</small>
            <output>${res.distance.toFixed(1)} m</output>
          </div>
          <div class="metric">
            <small>加速度 a</small>
            <output>${this.a.toFixed(1)} m/s²</output>
          </div>
        </div>

        <div class=${res.isTurningPoint ? "warn" : "status"} data-kin-status>
          <strong>${res.summary}</strong>
        </div>
      </div>
    `;
  }
}

export function registerPhysicsKinematics() {
  registerPhysicsElement("edu-phy-kinematics", PhysicsKinematicsPanel);
}
