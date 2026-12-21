import { Structure3DStage } from "./structure-3d.ts";
import { themeFromHost } from "./core-3d.ts";
import { PlaybackController } from "./core-playback.ts";
import { withErrorCard } from "./core-error-card.ts";
import { LitElement, css, html, svg } from "lit";
import { techTokensStyles, registerTechElement } from "./tokens.ts";
import { evaluateStructure, type FrameType } from "./structure.ts";
import { validateTechInput, type TechComponentInput } from "./contracts.ts";

export interface TechStructureState {
  mode: "interactive" | "demo";
  frame: number;
  params: {
    frameType: FrameType;
    lateralForce: number;
    baseWidth: number;
    cgHeight: number;
    tiltDeg: number;
  };
}

export type TechStructureInput = TechComponentInput<"edu-tech-structure">;

export class TechStructurePanel extends withErrorCard(LitElement) {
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
    frameType: { state: true },
    lateralForce: { state: true },
    baseWidth: { state: true },
    cgHeight: { state: true },
    tiltDeg: { state: true },
    frame: { state: true },
  };

  declare mode: "interactive" | "demo";
  declare frameType: FrameType;
  declare lateralForce: number;
  declare baseWidth: number;
  declare cgHeight: number;
  declare tiltDeg: number;
  declare frame: number;

  private source: TechStructureInput | null = null;
  private seq = 0;
  private stage3d?: Structure3DStage;
  private themeObs?: MutationObserver;
  private lastRes?: ReturnType<typeof evaluateStructure>;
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
    this.frameType = "quad";
    this.lateralForce = 40;
    this.baseWidth = 40;
    this.cgHeight = 40;
    this.tiltDeg = 30;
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
          id: this.source?.id ?? this.id ?? "edu-tech-structure",
          kind: this.localName,
          seq: ++this.seq,
          action,
          payload,
        },
      }),
    );
  }

  snapshot(): TechStructureState {
    return {
      mode: this.mode,
      frame: this.frame,
      params: {
        frameType: this.frameType,
        lateralForce: this.lateralForce,
        baseWidth: this.baseWidth,
        cgHeight: this.cgHeight,
        tiltDeg: this.tiltDeg,
      },
    };
  }

  set input(v: TechStructureInput) {
    const err = validateTechInput(v, this.localName);
    if (err) {
      this.emit("error", "validate", err);
      return;
    }
    const p = v.state?.params ?? v.data;
    try {
      evaluateStructure(p);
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
    this.frame = v.state?.frame ?? 0;
    this.frameType = p.frameType;
    this.lateralForce = p.lateralForce;
    this.baseWidth = p.baseWidth;
    this.cgHeight = p.cgHeight;
    this.tiltDeg = p.tiltDeg;
  }

  private commit(action: string, next: TechStructureState) {
    try {
      evaluateStructure(next.params);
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
    this.frameType = next.params.frameType;
    this.lateralForce = next.params.lateralForce;
    this.baseWidth = next.params.baseWidth;
    this.cgHeight = next.params.cgHeight;
    this.tiltDeg = next.params.tiltDeg;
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
    const params =
      frame === 0
        ? { frameType: "quad" as const, lateralForce: 40, baseWidth: 40, cgHeight: 40, tiltDeg: 30 }
        : frame === 1
          ? { frameType: "truss" as const, lateralForce: 40, baseWidth: 40, cgHeight: 40, tiltDeg: 30 }
          : { frameType: "truss" as const, lateralForce: 40, baseWidth: 100, cgHeight: 40, tiltDeg: 30 };
    this.commit("seek", { ...this.snapshot(), frame, params });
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
      params: {
        frameType: "quad",
        lateralForce: 40,
        baseWidth: 40,
        cgHeight: 40,
        tiltDeg: 30,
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
        this.stage3d = new Structure3DStage(host, themeFromHost(this));
      } catch {
        this.webglFailed = true;
        return;
      }
    }
    if (this.lastRes) {
      this.stage3d.setData(this.lastRes, this.frameType, this.lateralForce, this.baseWidth, this.cgHeight);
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
    const res = this.lastRes = evaluateStructure({
      frameType: this.frameType,
      lateralForce: this.lateralForce,
      baseWidth: this.baseWidth,
      cgHeight: this.cgHeight,
      tiltDeg: this.tiltDeg,
    });

    const w = 640;
    const h = 210;
    const groundY = 176;
    const cx = w / 2;
    const scale = 1.1;
    const bw = this.baseWidth * scale;
    const ch = this.cgHeight * scale * 1.25;
    const pivotX = cx + bw / 2;
    const rad = (this.tiltDeg * Math.PI) / 180;
    const shearPx = res.shearDeg * 1.4;

    const rot = (x: number, y: number): [number, number] => {
      const dx = x - pivotX;
      const dy = y - groundY;
      return [
        pivotX + dx * Math.cos(rad) - dy * Math.sin(rad),
        groundY + dx * Math.sin(rad) + dy * Math.cos(rad),
      ];
    };

    const bl = rot(cx - bw / 2, groundY);
    const br = rot(cx + bw / 2, groundY);
    const tl = rot(cx - bw / 2 + shearPx, groundY - ch);
    const tr = rot(cx + bw / 2 + shearPx, groundY - ch);
    const cg = rot(cx + shearPx * 0.5, groundY - this.cgHeight * scale);
    const strokeColor = res.tipped
      ? "var(--_edu-err)"
      : !res.rigid && res.shearDeg > 0
        ? "var(--_edu-warn)"
        : "var(--_edu-accent-bright)";

    return html`
      <div class="panel">
        <div class="bar">
          <div class="group" role="group" aria-label="结构类型">
            <button
              data-frame-type="quad"
              aria-pressed=${this.frameType === "quad"}
              @click=${() =>
                this.commit("frameType", {
                  ...this.snapshot(),
                  params: { ...this.snapshot().params, frameType: "quad" },
                })}
            >
              四边形框架
            </button>
            <button
              data-frame-type="truss"
              aria-pressed=${this.frameType === "truss"}
              @click=${() =>
                this.commit("frameType", {
                  ...this.snapshot(),
                  params: { ...this.snapshot().params, frameType: "truss" },
                })}
            >
              三角形桁架
            </button>
          </div>
        </div>

        <div class="bar">
          <label class="slider">
            <span>水平推力</span>
            <input
              type="range"
              min="0"
              max="100"
              step="5"
              .value=${String(this.lateralForce)}
              @input=${(e: Event) =>
                this.commit("lateralForce", {
                  ...this.snapshot(),
                  params: { ...this.snapshot().params, lateralForce: Number((e.target as HTMLInputElement).value) },
                })}
            />
            <output>${this.lateralForce} N</output>
          </label>
          <label class="slider">
            <span>支撑面宽</span>
            <input
              type="range"
              min="20"
              max="120"
              step="5"
              .value=${String(this.baseWidth)}
              @input=${(e: Event) =>
                this.commit("baseWidth", {
                  ...this.snapshot(),
                  params: { ...this.snapshot().params, baseWidth: Number((e.target as HTMLInputElement).value) },
                })}
            />
            <output>${this.baseWidth} cm</output>
          </label>
          <label class="slider">
            <span>重心高度</span>
            <input
              type="range"
              min="10"
              max="120"
              step="5"
              .value=${String(this.cgHeight)}
              @input=${(e: Event) =>
                this.commit("cgHeight", {
                  ...this.snapshot(),
                  params: { ...this.snapshot().params, cgHeight: Number((e.target as HTMLInputElement).value) },
                })}
            />
            <output>${this.cgHeight} cm</output>
          </label>
          <label class="slider">
            <span>倾斜角</span>
            <input
              type="range"
              min="0"
              max="45"
              step="1"
              .value=${String(this.tiltDeg)}
              @input=${(e: Event) =>
                this.commit("tiltDeg", {
                  ...this.snapshot(),
                  params: { ...this.snapshot().params, tiltDeg: Number((e.target as HTMLInputElement).value) },
                })}
            />
            <output>${this.tiltDeg}°</output>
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
          <svg viewBox="0 0 ${w} ${h}" role="img" aria-label="结构受力与重心稳定示意图">
            ${svg`
              <line x1="24" y1=${groundY} x2=${w - 24} y2=${groundY} stroke="var(--_edu-stage-grid)" stroke-width="2" />
              <line x1=${cx - bw / 2} y1=${groundY} x2=${cx + bw / 2} y2=${groundY} stroke="var(--_edu-done)" stroke-width="4" />
              <polygon
                points="${bl[0].toFixed(1)},${bl[1].toFixed(1)} ${tl[0].toFixed(1)},${tl[1].toFixed(1)} ${tr[0].toFixed(1)},${tr[1].toFixed(1)} ${br[0].toFixed(1)},${br[1].toFixed(1)}"
                fill="none"
                stroke=${strokeColor}
                stroke-width="3.5"
              />
              ${this.frameType === "truss" ? svg`<line x1=${bl[0]} y1=${bl[1]} x2=${tr[0]} y2=${tr[1]} stroke="var(--_edu-done)" stroke-width="3" />` : ""}
              <line x1=${cg[0]} y1=${cg[1]} x2=${cg[0]} y2=${groundY + 14} stroke=${res.tipped ? "var(--_edu-err)" : "var(--_edu-warn)"} stroke-width="2" stroke-dasharray="5 3" />
              <circle cx=${cg[0]} cy=${cg[1]} r="6" fill="var(--_edu-warn)" />
              <text x=${cg[0] + 10} y=${cg[1] + 4} fill="var(--_edu-text)" font-size="12">重心 CG</text>
            `}
          </svg>
        </div>

        <div class="metrics">
          <div class="metric">
            <small>临界倾倒角 θc</small>
            <output>${res.criticalAngleDeg.toFixed(1)}°</output>
          </div>
          <div class="metric">
            <small>稳定裕度</small>
            <output>${res.marginDeg >= 0 ? "+" : ""}${res.marginDeg.toFixed(1)}°</output>
          </div>
          <div class="metric">
            <small>剪切变形角</small>
            <output>${res.shearDeg.toFixed(1)}°</output>
          </div>
        </div>

        <div class=${res.tipped ? "err" : !res.rigid && res.shearDeg > 0 ? "warn" : "status"} data-structure-status>
          <strong>${res.summary}</strong>
        </div>
      </div>
    `;
  }
}

export function registerTechStructure() {
  registerTechElement("edu-tech-structure", TechStructurePanel);
}
