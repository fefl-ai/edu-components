import { Optics3DStage } from "./optics-3d.ts";
import { themeFromHost } from "@cleverfengliang/core/3d";
import { PlaybackController } from "@cleverfengliang/core/playback";
import { withErrorCard } from "@cleverfengliang/core/error-card";
import { LitElement, css, html, svg } from "lit";
import { physicsTokensStyles, registerPhysicsElement } from "./tokens.ts";
import { evaluateOptics } from "./optics.ts";
import { clamp, screenFocus } from "./optics-geometry.ts";
import { validatePhysicsInput, type PhysicsComponentInput } from "./contracts.ts";

export interface PhysicsOpticsState {
  mode: "interactive" | "demo";
  frame: number;
  params: {
    focalLength: number;
    objectDistance: number;
    objectHeight: number;
    occludedHalf: boolean;
    screenDistance?: number;
  };
}

export type PhysicsOpticsInput = PhysicsComponentInput<"edu-phy-optics">;

export class PhysicsOpticsPanel extends withErrorCard(LitElement) {
  static styles = [physicsTokensStyles, css`
    .stage-3d { position: relative; height: clamp(280px, 42vw, 440px); border-radius: 16px; overflow: hidden; border: 1px solid var(--_edu-border); background: var(--_edu-stage); box-shadow: inset 0 1px 0 rgba(255,255,255,0.06); }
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
    focalLength: { state: true },
    objectDistance: { state: true },
    objectHeight: { state: true },
    occludedHalf: { state: true },
    screenDistance: { state: true },
    frame: { state: true },
  };

  declare mode: "interactive" | "demo";
  declare focalLength: number;
  declare objectDistance: number;
  declare objectHeight: number;
  declare occludedHalf: boolean;
  declare screenDistance: number | null;
  declare frame: number;

  private source: PhysicsOpticsInput | null = null;
  private seq = 0;
  private stage3d?: Optics3DStage;
  private themeObs?: MutationObserver;
  private lastRes?: ReturnType<typeof evaluateOptics>;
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
    this.focalLength = 10;
    this.objectDistance = 20;
    this.objectHeight = 4;
    this.occludedHalf = false;
    this.screenDistance = 20;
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
          id: this.source?.id ?? this.id ?? "edu-phy-optics",
          kind: this.localName,
          seq: ++this.seq,
          action,
          payload,
        },
      }),
    );
  }

  snapshot(): PhysicsOpticsState {
    return {
      mode: this.mode,
      frame: this.frame,
      params: {
        focalLength: this.focalLength,
        objectDistance: this.objectDistance,
        objectHeight: this.objectHeight,
        occludedHalf: this.occludedHalf,
        screenDistance: this.screenDistance ?? undefined,
      },
    };
  }

  set input(v: PhysicsOpticsInput) {
    const err = validatePhysicsInput(v, this.localName);
    if (err) {
      this.emit("error", "validate", err);
      return;
    }
    const p = v.state?.params ?? v.data;
    try {
      evaluateOptics(p);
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
    this.focalLength = p.focalLength;
    this.objectDistance = p.objectDistance;
    this.objectHeight = p.objectHeight;
    this.occludedHalf = p.occludedHalf;
    this.screenDistance = p.screenDistance ?? null;
  }

  private commit(action: string, next: PhysicsOpticsState) {
    try {
      evaluateOptics(next.params);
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
    this.focalLength = next.params.focalLength;
    this.objectDistance = next.params.objectDistance;
    this.objectHeight = next.params.objectHeight;
    this.occludedHalf = next.params.occludedHalf;
    this.screenDistance = next.params.screenDistance ?? null;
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
        ? { focalLength: 10, objectDistance: 20, objectHeight: 4, occludedHalf: false, screenDistance: undefined }
        : frame === 1
          ? { focalLength: 10, objectDistance: 20, objectHeight: 4, occludedHalf: true, screenDistance: undefined }
          : { focalLength: 10, objectDistance: 10, objectHeight: 4, occludedHalf: false, screenDistance: undefined };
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
      params: { focalLength: 10, objectDistance: 20, objectHeight: 4, occludedHalf: false, screenDistance: 20 },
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
        this.stage3d = new Optics3DStage(host, themeFromHost(this), {
          on2D: () => {
            this.view3d = false;
          },
          onObjectDistanceDrag: (cm, final) => {
            this.dispatchEvent(
              new CustomEvent("edu-3d-change", {
                bubbles: true,
                composed: true,
                detail: { param: "objectDistance", value: cm, final },
              }),
            );
            this.commit("u", {
              ...this.snapshot(),
              params: { ...this.snapshot().params, objectDistance: cm },
            });
          },
          onScreenDistanceDrag: (cm, final) => {
            this.dispatchEvent(
              new CustomEvent("edu-3d-change", {
                bubbles: true,
                composed: true,
                detail: { param: "screenDistance", value: cm, final },
              }),
            );
            this.commit("screen", {
              ...this.snapshot(),
              params: { ...this.snapshot().params, screenDistance: cm },
            });
          },
        });
      } catch {
        this.webglFailed = true;
        return;
      }
    }
    if (this.lastRes) {
      this.stage3d.setData(
        this.lastRes,
        this.focalLength,
        this.objectDistance,
        this.objectHeight,
        this.occludedHalf,
        this.screenDistance ?? undefined,
      );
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
    const res = this.lastRes = evaluateOptics({
      focalLength: this.focalLength,
      objectDistance: this.objectDistance,
      objectHeight: this.objectHeight,
      occludedHalf: this.occludedHalf,
    });
    const focus = screenFocus(res, this.screenDistance ?? undefined);
    const defocused = res.imageType === "real" && focus.defocusCm > 0.4;

    const w = 640;
    const h = 180;
    const cx = w / 2;
    const cy = h / 2;
    const pxPerCm = 5.5;
    const objX = Math.max(24, cx - this.objectDistance * pxPerCm);
    const objTopY = cy - this.objectHeight * 7;
    const rawImgX =
      res.imageDistance !== null ? cx + res.imageDistance * pxPerCm : null;
    const imgX =
      rawImgX !== null ? Math.max(24, Math.min(w - 24, rawImgX)) : null;
    const imgTipY =
      res.imageHeight !== null
        ? Math.max(18, Math.min(h - 18, cy - res.imageHeight * 7))
        : null;

    return html`
      <div class="panel">
        <div class="bar">
          <div class="group">
            <button
              @click=${() =>
                this.commit("preset", {
                  ...this.snapshot(),
                  params: { focalLength: 10, objectDistance: 20, objectHeight: 4, occludedHalf: false, screenDistance: 20 },
                })}
            >
              u=2f 等大实像
            </button>
            <button
              @click=${() =>
                this.commit("preset", {
                  ...this.snapshot(),
                  params: {
                    focalLength: 10,
                    objectDistance: 10,
                    objectHeight: 4,
                    occludedHalf: false,
                    screenDistance: this.screenDistance ?? 20,
                  },
                })}
            >
              u=f 不成像
            </button>
            <button
              @click=${() =>
                this.commit("preset", {
                  ...this.snapshot(),
                  params: {
                    focalLength: 10,
                    objectDistance: 6,
                    objectHeight: 4,
                    occludedHalf: false,
                    screenDistance: this.screenDistance ?? 20,
                  },
                })}
            >
              u&lt;f 放大虚像
            </button>
            <button
              data-optics-occlude
              aria-pressed=${this.occludedHalf}
              @click=${() =>
                this.commit("occlude", {
                  ...this.snapshot(),
                  params: { ...this.snapshot().params, occludedHalf: !this.occludedHalf },
                })}
            >
              遮挡下半个透镜
            </button>
            <button
              data-optics-focus
              ?disabled=${res.imageType !== "real"}
              title=${res.imageType === "real" ? "把光屏移到像平面，得到清晰的像" : "虚像与平行光不能呈在光屏上"}
              @click=${() => {
                if (res.imageDistance === null) return;
                this.commit("focus", {
                  ...this.snapshot(),
                  params: {
                    ...this.snapshot().params,
                    screenDistance: clamp(Math.round(res.imageDistance * 2) / 2, 9, 35),
                  },
                });
              }}
            >
              一键找像
            </button>
          </div>
        </div>

        <div class="bar">
          <label class="slider">
            <span>焦距 f</span>
            <input
              type="range"
              min="5"
              max="25"
              step="1"
              .value=${String(this.focalLength)}
              @input=${(e: Event) =>
                this.commit("f", {
                  ...this.snapshot(),
                  params: { ...this.snapshot().params, focalLength: Number((e.target as HTMLInputElement).value) },
                })}
            />
            <output>${this.focalLength} cm</output>
          </label>
          <label class="slider">
            <span>物距 u</span>
            <input
              type="range"
              min="3"
              max="50"
              step="1"
              .value=${String(this.objectDistance)}
              @input=${(e: Event) =>
                this.commit("u", {
                  ...this.snapshot(),
                  params: { ...this.snapshot().params, objectDistance: Number((e.target as HTMLInputElement).value) },
                })}
            />
            <output>${this.objectDistance} cm</output>
          </label>
          <label class="slider">
            <span>光屏位置 v′</span>
            <input
              type="range"
              min="9"
              max="35"
              step="0.5"
              data-optics-screen
              .value=${String(focus.screenCm)}
              @input=${(e: Event) =>
                this.commit("screen", {
                  ...this.snapshot(),
                  params: { ...this.snapshot().params, screenDistance: Number((e.target as HTMLInputElement).value) },
                })}
            />
            <output>${focus.screenCm.toFixed(1)} cm</output>
          </label>
        </div>

        ${this.webglFailed ? "" : html`
          ${this.view3d
            ? html`<div class="stage-3d"><div data-edu-3d style="width:100%;height:100%"></div></div>`
            : html`<div class="bar" style="justify-content:flex-end;gap:6px"><div class="stage-3d-toggle"><button @click=${() => { this.view3d = true; }}>3D 视图</button></div></div>`}
        `}
        <div class="stage" style=${this.view3d && !this.webglFailed ? "display:none" : ""}>
          <svg viewBox="0 0 ${w} ${h}" role="img" aria-label="薄凸透镜成像光路图">
            ${svg`
              <line x1="16" y1=${cy} x2=${w - 16} y2=${cy} stroke="var(--_edu-stage-grid)" stroke-width="1.5" />
              <ellipse cx=${cx} cy=${cy} rx="8" ry="66" fill="var(--_edu-accent-soft)" stroke="var(--_edu-accent-bright)" stroke-width="2" />
              ${this.occludedHalf ? svg`<rect x=${cx - 12} y=${cy} width="24" height="68" fill="var(--_edu-err)" opacity="0.55" />` : ""}
              <circle cx=${cx - this.focalLength * pxPerCm} cy=${cy} r="3" fill="var(--_edu-muted)" />
              <circle cx=${cx + this.focalLength * pxPerCm} cy=${cy} r="3" fill="var(--_edu-muted)" />
              <line
                x1=${Math.max(24, Math.min(w - 24, cx + focus.screenCm * pxPerCm))}
                y1=${cy - 70}
                x2=${Math.max(24, Math.min(w - 24, cx + focus.screenCm * pxPerCm))}
                y2=${cy + 70}
                stroke="var(--_edu-muted)"
                stroke-width="2.5"
                opacity="0.7"
              />
              <line x1=${objX} y1=${cy} x2=${objX} y2=${objTopY} stroke="var(--_edu-warn)" stroke-width="3.5" />
              ${
                imgX !== null && imgTipY !== null
                  ? svg`
                    <line x1=${objX} y1=${objTopY} x2=${cx} y2=${objTopY} stroke="var(--_edu-accent-bright)" stroke-width="1.6" opacity=${res.brightnessRatio} />
                    <line x1=${cx} y1=${objTopY} x2=${imgX} y2=${imgTipY} stroke="var(--_edu-accent-bright)" stroke-width="1.6" stroke-dasharray=${res.imageType === "virtual" ? "4 3" : ""} opacity=${res.brightnessRatio} />
                    <line x1=${objX} y1=${objTopY} x2=${imgX} y2=${imgTipY} stroke="var(--_edu-range)" stroke-width="1.4" opacity=${res.brightnessRatio} />
                    <line x1=${imgX} y1=${cy} x2=${imgX} y2=${imgTipY} stroke="var(--_edu-done)" stroke-width="3.5" stroke-dasharray=${res.imageType === "virtual" ? "4 3" : ""} opacity=${res.brightnessRatio} />
                  `
                  : svg`
                    <line x1=${objX} y1=${objTopY} x2=${cx} y2=${objTopY} stroke="var(--_edu-accent-bright)" stroke-width="1.6" />
                    <line x1=${cx} y1=${objTopY} x2=${w - 20} y2=${objTopY + 45} stroke="var(--_edu-accent-bright)" stroke-width="1.6" />
                  `
              }
            `}
          </svg>
        </div>

        <div class="metrics">
          <div class="metric">
            <small>像的性质</small>
            <output>${res.imageType === "none" ? "不成像" : res.imageType === "real" ? "实像" : "虚像"}</output>
          </div>
          <div class="metric">
            <small>像距 v</small>
            <output>${res.imageDistance !== null ? `${res.imageDistance.toFixed(1)} cm` : "∞"}</output>
          </div>
          <div class="metric">
            <small>放大率 m</small>
            <output>${res.magnification !== null ? res.magnification.toFixed(2) : "-"}</output>
          </div>
          <div class="metric">
            <small>相对亮度</small>
            <output>${Math.round(res.brightnessRatio * 100)}%</output>
          </div>
          <div class="metric">
            <small>光屏位置 v′</small>
            <output>${focus.screenCm.toFixed(1)} cm</output>
          </div>
          <div class="metric">
            <small>屏上清晰度</small>
            <output>${res.imageType === "real" ? `${Math.round(focus.sharpness * 100)}%` : "承接不到像"}</output>
          </div>
        </div>

        <div class=${res.imageType === "none" ? "err" : this.occludedHalf ? "warn" : "status"} data-optics-status>
          <strong>${res.summary}</strong>
          ${defocused
            ? html`<div class="hint" data-optics-defocus>光屏不在像平面：拖动光屏或点「一键找像」，观察光斑收拢成清晰的像。</div>`
            : ""}
        </div>
      </div>
    `;
  }
}

export function registerPhysicsOptics() {
  registerPhysicsElement("edu-phy-optics", PhysicsOpticsPanel);
}
