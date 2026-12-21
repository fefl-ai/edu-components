import { Circuit3DStage } from "./circuit-3d.ts";
import { themeFromHost } from "./core-3d.ts";
import { PlaybackController } from "./core-playback.ts";
import { withErrorCard } from "./core-error-card.ts";
import { LitElement, css, html, svg } from "lit";
import { physicsTokensStyles, registerPhysicsElement } from "./tokens.ts";
import { evaluateCircuit, type CircuitTopology } from "./circuit.ts";
import { validatePhysicsInput, type PhysicsComponentInput } from "./contracts.ts";

export interface PhysicsCircuitState {
  mode: "interactive" | "demo";
  frame: number;
  params: {
    topology: CircuitTopology;
    emf: number;
    internalR: number;
    r1: number;
    r2: number;
  };
}

export type PhysicsCircuitInput = PhysicsComponentInput<"edu-phy-circuit">;

export class PhysicsCircuitPanel extends withErrorCard(LitElement) {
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
    topology: { state: true },
    emf: { state: true },
    internalR: { state: true },
    r1: { state: true },
    r2: { state: true },
    frame: { state: true },
  };

  declare mode: "interactive" | "demo";
  declare topology: CircuitTopology;
  declare emf: number;
  declare internalR: number;
  declare r1: number;
  declare r2: number;
  declare frame: number;

  private source: PhysicsCircuitInput | null = null;
  private seq = 0;
  private stage3d?: Circuit3DStage;
  private themeObs?: MutationObserver;
  private lastRes?: ReturnType<typeof evaluateCircuit>;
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
    this.topology = "closed";
    this.emf = 12;
    this.internalR = 4;
    this.r1 = 4;
    this.r2 = 10;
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
          id: this.source?.id ?? this.id ?? "edu-phy-circuit",
          kind: this.localName,
          seq: ++this.seq,
          action,
          payload,
        },
      }),
    );
  }

  snapshot(): PhysicsCircuitState {
    return {
      mode: this.mode,
      frame: this.frame,
      params: {
        topology: this.topology,
        emf: this.emf,
        internalR: this.internalR,
        r1: this.r1,
        r2: this.r2,
      },
    };
  }

  set input(v: PhysicsCircuitInput) {
    const err = validatePhysicsInput(v, this.localName);
    if (err) {
      this.emit("error", "validate", err);
      return;
    }
    const p = v.state?.params ?? v.data;
    try {
      evaluateCircuit(p);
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
    this.topology = p.topology;
    this.emf = p.emf;
    this.internalR = p.internalR;
    this.r1 = p.r1;
    this.r2 = p.r2;
  }

  private commit(action: string, next: PhysicsCircuitState) {
    try {
      evaluateCircuit(next.params);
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
    this.topology = next.params.topology;
    this.emf = next.params.emf;
    this.internalR = next.params.internalR;
    this.r1 = next.params.r1;
    this.r2 = next.params.r2;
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
        ? { topology: "closed" as const, emf: 12, internalR: 4, r1: 4, r2: 10 }
        : frame === 1
          ? { topology: "closed" as const, emf: 12, internalR: 4, r1: 20, r2: 10 }
          : { topology: "parallel" as const, emf: 12, internalR: 4, r1: 6, r2: 12 };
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
      params: { topology: "closed", emf: 12, internalR: 4, r1: 4, r2: 10 },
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
        this.stage3d = new Circuit3DStage(host, themeFromHost(this));
      } catch {
        this.webglFailed = true;
        return;
      }
    }
    if (this.lastRes) {
      this.stage3d.setData(this.lastRes, this.emf, this.r1, this.r2, this.internalR);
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
    const res = this.lastRes = evaluateCircuit({
      topology: this.topology,
      emf: this.emf,
      internalR: this.internalR,
      r1: this.r1,
      r2: this.r2,
    });

    const w = 640;
    const h = 175;
    const pPts = Array.from({ length: 30 }, (_, i) => {
      const r = 1 + i * 1.5;
      const rUsed = this.topology === "closed" ? this.internalR : 0;
      const p = ((this.emf / (r + rUsed)) ** 2) * r;
      const maxP = res.maxOutputPower ?? (this.emf * this.emf) / 2;
      const x = 350 + (r / 46) * 260;
      const y = h - 22 - (p / Math.max(1, maxP * 1.1)) * (h - 46);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(" ");
    const curX = 350 + (Math.min(46, res.effectiveR) / 46) * 260;
    const maxP = res.maxOutputPower ?? (this.emf * this.emf) / 2;
    const curY = h - 22 - (res.outputPower / Math.max(1, maxP * 1.1)) * (h - 46);

    return html`
      <div class="panel">
        <div class="bar">
          <div class="group" role="group" aria-label="电路拓扑">
            <button
              aria-pressed=${this.topology === "closed"}
              @click=${() =>
                this.commit("topology", {
                  ...this.snapshot(),
                  params: { ...this.snapshot().params, topology: "closed" },
                })}
            >
              闭合电路 (含内阻 r)
            </button>
            <button
              aria-pressed=${this.topology === "series"}
              @click=${() =>
                this.commit("topology", {
                  ...this.snapshot(),
                  params: { ...this.snapshot().params, topology: "series" },
                })}
            >
              串联
            </button>
            <button
              aria-pressed=${this.topology === "parallel"}
              @click=${() =>
                this.commit("topology", {
                  ...this.snapshot(),
                  params: { ...this.snapshot().params, topology: "parallel" },
                })}
            >
              并联
            </button>
          </div>
        </div>

        <div class="bar">
          <label class="slider">
            <span>电动势 E</span>
            <input
              type="range"
              min="3"
              max="24"
              step="1"
              .value=${String(this.emf)}
              @input=${(e: Event) =>
                this.commit("emf", {
                  ...this.snapshot(),
                  params: { ...this.snapshot().params, emf: Number((e.target as HTMLInputElement).value) },
                })}
            />
            <output>${this.emf} V</output>
          </label>
          <label class="slider">
            <span>内阻 r</span>
            <input
              type="range"
              min="0"
              max="10"
              step="1"
              .value=${String(this.internalR)}
              @input=${(e: Event) =>
                this.commit("internalR", {
                  ...this.snapshot(),
                  params: { ...this.snapshot().params, internalR: Number((e.target as HTMLInputElement).value) },
                })}
            />
            <output>${this.internalR} Ω</output>
          </label>
          <label class="slider">
            <span>R₁</span>
            <input
              type="range"
              min="1"
              max="40"
              step="1"
              .value=${String(this.r1)}
              @input=${(e: Event) =>
                this.commit("r1", {
                  ...this.snapshot(),
                  params: { ...this.snapshot().params, r1: Number((e.target as HTMLInputElement).value) },
                })}
            />
            <output>${this.r1} Ω</output>
          </label>
          <label class="slider">
            <span>R₂</span>
            <input
              type="range"
              min="1"
              max="40"
              step="1"
              .value=${String(this.r2)}
              @input=${(e: Event) =>
                this.commit("r2", {
                  ...this.snapshot(),
                  params: { ...this.snapshot().params, r2: Number((e.target as HTMLInputElement).value) },
                })}
            />
            <output>${this.r2} Ω</output>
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
          <svg viewBox="0 0 ${w} ${h}" role="img" aria-label="电路结构与输出功率曲线">
            ${svg`
              <rect x="28" y="34" width="260" height="106" rx="10" fill="none" stroke="var(--_edu-accent-bright)" stroke-width="2.5" />
              <rect x="64" y="20" width="76" height="28" rx="6" fill="var(--_edu-surface-alt)" stroke="var(--_edu-warn)" stroke-width="2" />
              <text x="102" y="39" text-anchor="middle" fill="var(--_edu-text)" font-size="12">E=${this.emf}V r=${this.topology === "closed" ? this.internalR : 0}Ω</text>
              <rect x="106" y="126" width="110" height="28" rx="6" fill="var(--_edu-surface-alt)" stroke="var(--_edu-range)" stroke-width="2" />
              <text x="161" y="145" text-anchor="middle" fill="var(--_edu-text)" font-size="12">R_外=${res.effectiveR.toFixed(1)}Ω</text>

              <line x1="350" y1=${h - 22} x2="616" y2=${h - 22} stroke="var(--_edu-stage-grid)" stroke-width="1.5" />
              <polyline fill="none" stroke="var(--_edu-accent-bright)" stroke-width="2.5" points=${pPts} />
              <circle cx=${curX} cy=${curY} r="5.5" fill="var(--_edu-warn)" />
              <text x="352" y="18" fill="var(--_edu-muted)" font-size="12">输出功率 P_out(R_外)</text>
            `}
          </svg>
        </div>

        <div class="metrics">
          <div class="metric">
            <small>等效外电阻 R_外</small>
            <output>${res.effectiveR.toFixed(2)} Ω</output>
          </div>
          <div class="metric">
            <small>总电流 I</small>
            <output>${res.current.toFixed(2)} A</output>
          </div>
          <div class="metric">
            <small>路端电压 U</small>
            <output>${res.terminalVoltage.toFixed(2)} V</output>
          </div>
          <div class="metric">
            <small>输出功率 P_out</small>
            <output>${res.outputPower.toFixed(2)} W</output>
          </div>
        </div>

        <div class=${res.atMaxPower ? "warn" : "status"} data-circuit-status>
          <strong>${res.summary}</strong>
        </div>
      </div>
    `;
  }
}

export function registerPhysicsCircuit() {
  registerPhysicsElement("edu-phy-circuit", PhysicsCircuitPanel);
}
