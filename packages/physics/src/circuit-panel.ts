import { Circuit3DStage } from "./circuit-3d.ts";
import { themeFromHost } from "@cleverfengliang/core/3d";
import { PlaybackController } from "@cleverfengliang/core/playback";
import { withErrorCard } from "@cleverfengliang/core/error-card";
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
  private baseline?:PhysicsCircuitState;
  private stage3d?: Circuit3DStage;
  private themeObs?: MutationObserver;
  private lastRes?: ReturnType<typeof evaluateCircuit>;
  private waitingForHost = false;
  private pendingFrame: number | null = null;
  declare view3d: boolean;
  declare webglFailed: boolean;
  private playback = new PlaybackController(this, {
    tick: () => this.advanceDemo(),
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

  private setWaitingForHost(frame: number | null) {
    if (
      this.pendingFrame === frame &&
      this.waitingForHost === (frame !== null)
    ) {
      return;
    }
    this.pendingFrame = frame;
    this.waitingForHost = frame !== null;
    this.requestUpdate();
  }

  private applyState(next: PhysicsCircuitState) {
    this.mode = next.mode;
    this.frame = next.frame;
    this.topology = next.params.topology;
    this.emf = next.params.emf;
    this.internalR = next.params.internalR;
    this.r1 = next.params.r1;
    this.r2 = next.params.r2;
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
    const nextMode = v.state?.mode ?? v.config.mode ?? "interactive";
    const nextFrame = v.state?.frame ?? 0;
    const continuingControlledPlay =
      this.waitingForHost &&
      !!v.state &&
      this.pendingFrame === nextFrame &&
      nextMode === "demo";
    if (!continuingControlledPlay) {
      this.pause();
    } else {
      this.waitingForHost = false;
      this.pendingFrame = null;
    }
    const firstSource = !this.source;
    this.source = structuredClone(v);
    this.applyState({mode: nextMode, frame: nextFrame, params: p});
    if (firstSource) this.baseline = this.snapshot();
    if (continuingControlledPlay) {
      if (nextFrame < 2) this.playback.play();
      else this.requestUpdate();
    }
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
    this.applyState(next);
    this.emit("change", action, this.snapshot());
  }

  setMode(mode: "interactive" | "demo") {
    if (mode !== "interactive" && mode !== "demo") return;
    this.pause();
    this.commit("mode", {mode,frame:0,params:mode==="demo"?{topology:"closed",emf:12,internalR:4,r1:4,r2:10}:this.snapshot().params});
  }

  seek(n: number) {
    if (!Number.isFinite(n)) return;
    const frame = Math.max(0, Math.min(Math.round(n), 2));
    this.commit("seek", this.demoState(frame));
  }

  private demoState(frame: number): PhysicsCircuitState {
    const params =
      frame === 0
        ? { topology: "closed" as const, emf: 12, internalR: 4, r1: 4, r2: 10 }
        : frame === 1
          ? { topology: "closed" as const, emf: 12, internalR: 4, r1: 20, r2: 10 }
          : { topology: "parallel" as const, emf: 12, internalR: 4, r1: 6, r2: 12 };
    return { ...this.snapshot(), mode: "demo", frame, params };
  }

  private advanceDemo(): boolean {
    if (this.mode !== "demo" || this.frame >= 2) return false;
    const next = this.demoState(this.frame + 1);
    if (this.controlled) {
      // Stop this tick before a synchronous host can restart the same controller.
      this.playback.pause();
      this.setWaitingForHost(next.frame);
      this.emit("intent", "seek", next);
      return this.playback.playing;
    }
    this.commit("seek", next);
    return next.frame < 2;
  }

  get playing() {
    return this.playback.playing || this.waitingForHost;
  }

  play() {
    if (this.mode !== "demo" || this.playing || !this.isConnected) return;
    if (this.controlled) {
      if (this.frame >= 2) {
        this.playback.pause();
        this.setWaitingForHost(0);
        this.emit("intent", "seek", this.demoState(0));
        return;
      }
      this.playback.play();
      return;
    }
    if (this.frame >= 2) this.seek(0);
    this.playback.play();
  }

  pause() {
    this.playback.pause();
    if (this.waitingForHost || this.pendingFrame !== null) {
      this.waitingForHost = false;
      this.pendingFrame = null;
      this.requestUpdate();
    }
  }

  reset() {
    this.pause();
    if (this.baseline) {
      this.commit("reset",structuredClone(this.baseline));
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
        this.stage3d = new Circuit3DStage(host, themeFromHost(this), () => { this.view3d = false; });
      } catch {
        this.webglFailed = true;
        return;
      }
    }
    if (this.lastRes) {
      this.stage3d.setData(this.lastRes, this.emf, this.r1, this.r2, this.internalR);
    }
  }

  connectedCallback(){
    super.connectedCallback();
    this.requestUpdate();
  }

  protected updated() {
    if(!this.isConnected)return;
    if(!this.themeObs){
    this.themeObs = new MutationObserver(() => this.stage3d?.setTheme(themeFromHost(this)));
    this.themeObs.observe(this, { attributes: true, attributeFilter: ["theme"] });
    }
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
    const series=this.topology==="series";
    const single=this.topology==="closed";
    const lo=single?1:series?2:.5, hi=single?50:series?100:25;
    const rUsed=single?this.internalR:0;
    const power=(r:number)=>r*(this.emf/(r+rUsed))**2;
    const peak=power(Math.max(lo,rUsed));
    const px=(r:number)=>350+(r-lo)/(hi-lo)*260;
    const py=(value:number)=>h-26-value/peak*(h-60);
    const pPts=Array.from({length:241},(_,i)=>{
      const r=lo+(hi-lo)*i/240;
      return px(r)+","+py(power(r));
    }).join(" ");
    const curX=px(res.effectiveR);
    const curY=py(power(res.effectiveR));
    const demo=this.mode==="demo";
    const resistance=(x:number,y:number,n:number,r:number)=>svg`
      <rect x=${x-43} y=${y-13} width="86" height="26" rx="4" fill="var(--_edu-surface-alt)" stroke="var(--_edu-range)" stroke-width="2" />
      <text x=${x} y=${y+4} text-anchor="middle" fill="var(--_edu-text)" font-size="12">R${n===1?"₁":"₂"} = ${r} Ω</text>`;

    return html`
      <div class="panel">
        <div class="bar">
          <div class="group">
            <div class="seg">
              <button aria-pressed=${!demo} @click=${()=>this.setMode("interactive")}>交互</button>
              <button aria-pressed=${demo} @click=${()=>this.setMode("demo")}>演示</button>
            </div>
            ${demo?html`<button ?disabled=${!this.frame} @click=${()=>{this.pause();this.seek(this.frame-1);}}>上一步</button>
              <button @click=${()=>this.playing?this.pause():this.play()}>${this.playing?"暂停":"播放"}</button>
              <button ?disabled=${this.frame===2} @click=${()=>{this.pause();this.seek(this.frame+1);}}>下一步</button>`:""}
            <button @click=${this.reset}>重置</button>
          </div>
          <div class="group" role="group" aria-label="电路拓扑">
            <button
              ?disabled=${demo}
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
              ?disabled=${demo}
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
              ?disabled=${demo}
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
              min="1"
              max="24"
              step="1"
              ?disabled=${demo}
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
              ?disabled=${demo||!single}
              .value=${String(this.internalR)}
              @input=${(e: Event) =>
                this.commit("internalR", {
                  ...this.snapshot(),
                  params: { ...this.snapshot().params, internalR: Number((e.target as HTMLInputElement).value) },
                })}
            />
            <output>${single?this.internalR+" Ω":"忽略"}</output>
          </label>
          <label class="slider">
            <span>R₁</span>
            <input
              type="range"
              min="1"
              max="50"
              step="1"
              ?disabled=${demo}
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
              max="50"
              step="1"
              ?disabled=${demo||single}
              .value=${String(this.r2)}
              @input=${(e: Event) =>
                this.commit("r2", {
                  ...this.snapshot(),
                  params: { ...this.snapshot().params, r2: Number((e.target as HTMLInputElement).value) },
                })}
            />
            <output>${single?"未接入":this.r2+" Ω"}</output>
          </label>
        </div>

        ${this.webglFailed ? "" : html`
          ${this.view3d ? html`<div class="stage-3d"><div data-edu-3d style="width:100%;height:100%"></div></div>` : html`<div class="bar" style="justify-content:flex-end;gap:6px"><div class="stage-3d-toggle"><button @click=${() => { this.view3d = true; }}>3D 视图</button></div></div>`}
        `}
        <div class="stage" style=${this.view3d && !this.webglFailed ? "display:none" : ""}>
          <svg viewBox="0 0 ${w} ${h}" role="img" aria-label="电路结构与输出功率曲线">
            ${svg`
              <rect x="28" y="34" width="260" height="106" rx="10" fill="none" stroke="var(--_edu-accent-bright)" stroke-width="2.5" />
              <rect x="80" y="20" width="156" height="28" rx="6" fill="var(--_edu-surface-alt)" stroke="var(--_edu-warn)" stroke-width="2" />
              <text x="158" y="39" text-anchor="middle" fill="var(--_edu-text)" font-size="12">E = ${this.emf} V　r = ${rUsed} Ω</text>
              ${single?resistance(158,140,1,this.r1):series?svg`${resistance(93,140,1,this.r1)}${resistance(224,140,2,this.r2)}`:svg`
                <path d="M28 88H288" stroke-width="2.5" stroke="var(--_edu-accent-bright)" />
                ${resistance(158,88,1,this.r1)}${resistance(158,140,2,this.r2)}`}
              <path d="M350 30V149H616" fill="none" stroke="var(--_edu-muted)" />
              <text x="350" y="165" fill="var(--_edu-muted)" font-size="11">${lo} Ω</text>
              <text x="616" y="165" text-anchor="end" fill="var(--_edu-muted)" font-size="11">${hi} Ω</text>
              <polyline fill="none" stroke="var(--_edu-accent-bright)" stroke-width="2.5" points=${pPts} />
              <circle cx=${curX} cy=${curY} r="5.5" fill="var(--_edu-warn)" />
              <text x="352" y="18" fill="var(--_edu-muted)" font-size="12">输出功率 / W　随等效外电阻变化</text>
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
