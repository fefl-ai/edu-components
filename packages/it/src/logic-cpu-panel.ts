import { PlaybackController } from "@cleverfengliang/core/playback";
import { withErrorCard } from "@cleverfengliang/core/error-card";
import { LitElement, css, html, svg } from "lit";
import { register, type Mode } from "./base";
import { validateInput } from "./contracts";
import {
  cpuCycleTrace,
  evaluateLogicGate,
  type CpuStep,
  type LogicGateKind,
} from "./logic-cpu";
import { designTokensStyles, renderLegend } from "./tokens";

export interface LogicCpuState {
  mode: "interactive" | "demo";
  frame: number;
  params: {
    tab: "gates" | "cpu";
    gate: LogicGateKind;
    a: 0 | 1;
    b: 0 | 1;
  };
}

export interface LogicCpuInput {
  version: 1;
  id: string;
  kind: "edu-logic-cpu";
  config: { mode?: "interactive" | "demo" };
  data: {
    tab?: "gates" | "cpu";
    gate?: LogicGateKind;
    a?: 0 | 1;
    b?: 0 | 1;
  };
  state?: LogicCpuState;
}

export class LogicCpuPanel extends withErrorCard(LitElement) {
  static properties = {
    mode: { reflect: true },
    frame: { state: true },
    playing: { state: true },
    tab: { state: true },
    gate: { state: true },
    a: { state: true },
    b: { state: true },
  };

  declare mode: "interactive" | "demo";
  declare frame: number;
  declare playing: boolean;
  declare tab: "gates" | "cpu";
  declare gate: LogicGateKind;
  declare a: 0 | 1;
  declare b: 0 | 1;

  interval = 800;
  private playback?: PlaybackController;
  private seq = 0;
  private epoch = 0;
  private source?: LogicCpuInput;

  static styles = [
    designTokensStyles,
    css`
      .gate-layout {
        display: grid;
        gap: 12px;
        grid-template-columns: minmax(0, 1.35fr) minmax(220px, 0.9fr);
        align-items: start;
      }

      @container (max-width: 680px) {
        .gate-layout {
          grid-template-columns: 1fr;
        }
      }

      svg {
        display: block;
        width: 100%;
        height: auto;
      }

      .wire-on {
        stroke-dasharray: 8 6;
      }

      @media (prefers-reduced-motion: no-preference) {
        .wire-on {
          animation: logic-flow 700ms linear infinite;
        }
      }

      @keyframes logic-flow {
        to {
          stroke-dashoffset: -28;
        }
      }

      .truth-wrap {
        border: 1px solid var(--_edu-border);
        border-radius: 12px;
        overflow: hidden;
        background: rgba(6, 11, 22, 0.65);
      }

      table {
        width: 100%;
        border-collapse: collapse;
        font-size: 13px;
        font-family: var(--_edu-mono);
      }

      th,
      td {
        border-bottom: 1px solid var(--_edu-border);
        padding: 8px 10px;
        text-align: center;
      }

      th {
        background: rgba(17, 29, 53, 0.9);
        color: var(--_edu-muted);
        font-size: 12px;
        font-weight: 700;
      }

      tr:last-child td {
        border-bottom: none;
      }

      tr.is-active {
        background: var(--_edu-accent-soft);
        color: var(--_edu-accent-text);
        font-weight: 800;
      }

      .in-btn[aria-pressed="true"] {
        background: var(--_edu-done);
        border-color: var(--_edu-done);
        color: var(--_edu-on-accent);
        box-shadow: 0 2px 8px var(--_edu-done-soft);
      }
    `,
  ];

  constructor() {
    super();
    this.mode = "interactive";
    this.frame = 0;
    this.playing = false;
    this.tab = "gates";
    this.gate = "HALF_ADDER";
    this.a = 1;
    this.b = 1;
  }

  connectedCallback() {
    super.connectedCallback();
    if (!this.source) {
      const script = this.querySelector(':scope > script[type="application/json"]');
      if (script?.textContent) {
        try {
          this.input = JSON.parse(script.textContent) as LogicCpuInput;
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

  snapshot(): LogicCpuState {
    return {
      mode: this.mode,
      frame: this.frame,
      params: { tab: this.tab, gate: this.gate, a: this.a, b: this.b },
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

  set input(v: LogicCpuInput) {
    const err = validateInput(v, this.localName);
    if (err) {
      this.emit("error", "validate", err);
      return;
    }
    const nextTab = v.state?.params.tab ?? v.data.tab ?? "gates";
    const nextGate = v.state?.params.gate ?? v.data.gate ?? "HALF_ADDER";
    const nextA = v.state?.params.a ?? v.data.a ?? 1;
    const nextB = v.state?.params.b ?? v.data.b ?? 1;
    const cpu = cpuCycleTrace();
    const nextMode = v.state?.mode ?? v.config.mode ?? "interactive";
    const nextFrame = v.state?.frame ?? 0;
    if (nextFrame >= cpu.length) {
      this.emit("error", "validate", {
        code: "RANGE",
        path: "state.frame",
        message: "帧超出范围",
      });
      return;
    }
    this.epoch++;
    if (nextMode !== this.mode || !v.state) this.pause();
    this.source = structuredClone(v);
    this.mode = nextMode;
    this.frame = nextFrame;
    this.tab = nextTab;
    this.gate = nextGate;
    this.a = nextA;
    this.b = nextB;
    if (this.playing) this.schedule(cpu.length);
  }

  private commit(action: string, next: LogicCpuState) {
    if (this.controlled) {
      this.emit("intent", action, next);
      return;
    }
    this.mode = next.mode;
    this.frame = next.frame;
    this.tab = next.params.tab;
    this.gate = next.params.gate;
    this.a = next.params.a;
    this.b = next.params.b;
    this.emit("change", action, this.snapshot());
  }

  setMode(mode: Mode) {
    if (mode !== "interactive" && mode !== "demo") return;
    this.pause();
    this.commit("mode", { ...this.snapshot(), mode, frame: 0 });
  }

  seek(n: number) {
    if (!Number.isFinite(n)) return;
    const total = cpuCycleTrace().length;
    const frame = Math.max(0, Math.min(Math.round(n), total - 1));
    this.commit("seek", { ...this.snapshot(), frame });
  }

  play() {
    if (this.mode !== "demo" || this.playing || !this.isConnected) return;
    const total = cpuCycleTrace().length;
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
    const total = cpuCycleTrace().length;
    if (this.playing && !this.controlled && token === this.epoch) this.schedule(total);
  }

  reset() {
    this.epoch++;
    this.pause();
    this.commit("reset", {
      mode: this.source?.config.mode ?? "interactive",
      frame: 0,
      params: {
        tab: this.source?.data.tab ?? "gates",
        gate: this.source?.data.gate ?? "HALF_ADDER",
        a: this.source?.data.a ?? 1,
        b: this.source?.data.b ?? 1,
      },
    });
  }

  dispose() {
    this.epoch++;
    this.pause();
  }

  private wire(d: string, high: 0 | 1) {
    return svg`<path
      d=${d}
      fill="none"
      stroke=${high ? "var(--_edu-done)" : "var(--_edu-muted)"}
      stroke-width=${high ? 3.5 : 2.2}
      stroke-linecap="round"
      stroke-linejoin="round"
      class=${high ? "wire-on" : ""}
    />`;
  }

  private gateShape(kind: "AND" | "OR" | "NOT" | "XOR", x: number, y: number, label: string) {
    if (kind === "AND") {
      return svg`
        <path d="M ${x} ${y - 26} H ${x + 30} A 26 26 0 0 1 ${x + 30} ${y + 26} H ${x} Z" fill="var(--_edu-surface-alt)" stroke="var(--_edu-muted)" stroke-width="2.2" />
        <text x=${x + 26} y=${y + 4} fill="var(--_edu-stage-fg)" font-size="11.5" font-weight="700" text-anchor="middle">${label}</text>
      `;
    }
    if (kind === "OR") {
      return svg`
        <path d="M ${x} ${y - 26} Q ${x + 14} ${y} ${x} ${y + 26} Q ${x + 40} ${y + 26} ${x + 60} ${y} Q ${x + 40} ${y - 26} ${x} ${y - 26} Z" fill="var(--_edu-surface-alt)" stroke="var(--_edu-muted)" stroke-width="2.2" />
        <text x=${x + 30} y=${y + 4} fill="var(--_edu-stage-fg)" font-size="11.5" font-weight="700" text-anchor="middle">${label}</text>
      `;
    }
    if (kind === "XOR") {
      return svg`
        <path d="M ${x - 8} ${y - 26} Q ${x + 6} ${y} ${x - 8} ${y + 26}" fill="none" stroke="var(--_edu-muted)" stroke-width="2.2" />
        <path d="M ${x} ${y - 26} Q ${x + 14} ${y} ${x} ${y + 26} Q ${x + 40} ${y + 26} ${x + 60} ${y} Q ${x + 40} ${y - 26} ${x} ${y - 26} Z" fill="var(--_edu-surface-alt)" stroke="var(--_edu-muted)" stroke-width="2.2" />
        <text x=${x + 30} y=${y + 4} fill="var(--_edu-stage-fg)" font-size="11.5" font-weight="700" text-anchor="middle">${label}</text>
      `;
    }
    return svg`
      <polygon points="${x},${y - 24} ${x + 48},${y} ${x},${y + 24}" fill="var(--_edu-surface-alt)" stroke="var(--_edu-muted)" stroke-width="2.2" />
      <circle cx=${x + 54} cy=${y} r="6" fill="var(--_edu-surface-alt)" stroke="var(--_edu-muted)" stroke-width="2.2" />
      <text x=${x + 18} y=${y + 4} fill="var(--_edu-stage-fg)" font-size="11" font-weight="700" text-anchor="middle">${label}</text>
    `;
  }

  private renderGateSchematic(out: 0 | 1, carry: 0 | 1) {
    if (this.gate === "HALF_ADDER") {
      return svg`
        <svg viewBox="0 0 460 186" role="img" aria-label="半加器逻辑门电路图">
          ${this.wire("M 66 56 H 196", this.a)}
          ${this.wire("M 118 56 V 122 H 200", this.a)}
          ${this.wire("M 66 138 H 146 V 76 H 196", this.b)}
          ${this.wire("M 146 138 H 200", this.b)}
          <circle cx="118" cy="56" r="4" fill=${this.a ? "var(--_edu-done)" : "var(--_edu-muted)"} />
          <circle cx="146" cy="138" r="4" fill=${this.b ? "var(--_edu-done)" : "var(--_edu-muted)"} />
          ${this.wire("M 260 66 H 370", out)}
          ${this.wire("M 256 130 H 370", carry)}
          ${this.gateShape("XOR", 200, 66, "XOR")}
          ${this.gateShape("AND", 200, 130, "AND")}
          <rect x="16" y="40" width="50" height="32" rx="8" fill=${this.a ? "var(--_edu-done-soft)" : "var(--_edu-surface-alt)"} stroke=${this.a ? "var(--_edu-done)" : "var(--_edu-muted)"} stroke-width="2" />
          <text x="41" y="60" fill="var(--_edu-stage-fg)" font-size="12" font-weight="700" text-anchor="middle">A=${this.a}</text>
          <rect x="16" y="122" width="50" height="32" rx="8" fill=${this.b ? "var(--_edu-done-soft)" : "var(--_edu-surface-alt)"} stroke=${this.b ? "var(--_edu-done)" : "var(--_edu-muted)"} stroke-width="2" />
          <text x="41" y="142" fill="var(--_edu-stage-fg)" font-size="12" font-weight="700" text-anchor="middle">B=${this.b}</text>
          <rect x="370" y="48" width="74" height="36" rx="10" fill=${out ? "var(--_edu-done-soft)" : "var(--_edu-surface-alt)"} stroke=${out ? "var(--_edu-done)" : "var(--_edu-muted)"} stroke-width="2" />
          <text x="407" y="70" fill="var(--_edu-stage-fg)" font-size="12.5" font-weight="700" text-anchor="middle">和 S=${out}</text>
          <rect x="370" y="112" width="74" height="36" rx="10" fill=${carry ? "var(--_edu-compare-soft)" : "var(--_edu-surface-alt)"} stroke=${carry ? "var(--_edu-compare)" : "var(--_edu-muted)"} stroke-width="2" />
          <text x="407" y="134" fill="var(--_edu-stage-fg)" font-size="12.5" font-weight="700" text-anchor="middle">进位 C=${carry}</text>
        </svg>
      `;
    }

    const isNot = this.gate === "NOT";
    return svg`
      <svg viewBox="0 0 460 156" role="img" aria-label="${this.gate} 逻辑门电路图">
        ${isNot ? this.wire("M 74 78 H 196", this.a) : this.wire("M 74 58 H 196", this.a)}
        ${isNot ? "" : this.wire("M 74 98 H 196", this.b)}
        ${this.wire(isNot ? "M 256 78 H 366" : "M 256 78 H 366", out)}
        ${this.gateShape(this.gate, 196, 78, this.gate)}
        <rect x="18" y=${isNot ? 62 : 42} width="56" height="32" rx="8" fill=${this.a ? "var(--_edu-done-soft)" : "var(--_edu-surface-alt)"} stroke=${this.a ? "var(--_edu-done)" : "var(--_edu-muted)"} stroke-width="2" />
        <text x="46" y=${isNot ? 82 : 62} fill="var(--_edu-stage-fg)" font-size="12" font-weight="700" text-anchor="middle">A=${this.a}</text>
        ${isNot
          ? ""
          : svg`<rect x="18" y="82" width="56" height="32" rx="8" fill=${this.b ? "var(--_edu-done-soft)" : "var(--_edu-surface-alt)"} stroke=${this.b ? "var(--_edu-done)" : "var(--_edu-muted)"} stroke-width="2" />
               <text x="46" y="102" fill="var(--_edu-stage-fg)" font-size="12" font-weight="700" text-anchor="middle">B=${this.b}</text>`}
        <rect x="366" y="60" width="76" height="36" rx="10" fill=${out ? "var(--_edu-done-soft)" : "var(--_edu-surface-alt)"} stroke=${out ? "var(--_edu-done)" : "var(--_edu-muted)"} stroke-width="2" />
        <text x="404" y="82" fill="var(--_edu-stage-fg)" font-size="12.5" font-weight="700" text-anchor="middle">OUT=${out}</text>
      </svg>
    `;
  }

  private renderCpuDiagram(c: CpuStep) {
    const fetchOn = c.phase === "fetch";
    const decodeOn = c.phase === "decode";
    const execOn = c.phase === "execute";
    const box = (x: number, y: number, w: number, h: number, title: string, val: string, active: boolean, accent = "var(--_edu-range)") => svg`
      <rect x=${x} y=${y} width=${w} height=${h} rx="10" fill=${active ? "var(--_edu-range-soft)" : "var(--_edu-surface-alt)"} stroke=${active ? accent : "var(--_edu-muted)"} stroke-width=${active ? 2.5 : 1.5} />
      <text x=${x + w / 2} y=${y + 20} fill=${active ? "var(--_edu-stage-fg)" : "var(--_edu-muted)"} font-size="11" font-weight="700" text-anchor="middle">${title}</text>
      <text x=${x + w / 2} y=${y + 40} fill="var(--_edu-stage-fg)" font-size="12.5" font-family="monospace" font-weight="700" text-anchor="middle">${val}</text>
    `;
    const bus = (d: string, active: boolean, color = "var(--_edu-range)") => svg`
      <path d=${d} fill="none" stroke=${active ? color : "var(--_edu-muted)"} stroke-width=${active ? 3 : 1.8} stroke-linecap="round" class=${active ? "wire-on" : ""} />
    `;
    return svg`
      <svg viewBox="0 0 600 185" role="img" aria-label="冯·诺依曼取指译码执行部件框图">
        ${bus("M 140 52 H 215", fetchOn, "var(--_edu-range)")}
        ${bus("M 78 98 V 80", fetchOn, "var(--_edu-range)")}
        ${bus("M 345 52 H 415", decodeOn, "var(--_edu-compare)")}
        ${bus("M 480 80 V 104", decodeOn || execOn, "var(--_edu-compare)")}
        ${bus("M 345 115 H 415", execOn, "var(--_edu-done)")}
        ${execOn ? svg`<g data-writeback>
          ${bus("M 415 144 H 345",true,"var(--_edu-done)")}
          <path d="M 346 144 l 10 -6 v 12 Z M 414 115 l -10 -6 v 12 Z" fill="var(--_edu-done)"/>
          <text x="380" y="166" fill="var(--_edu-done)" text-anchor="middle" font-size="12">写回 R1</text>
        </g>` : ""}
        ${box(16, 24, 124, 56, "内存 Memory", "[0] ADD R1,R2", fetchOn, "var(--_edu-range)")}
        ${box(16, 98, 124, 56, "程序计数器 PC", `PC = ${c.pc}`, fetchOn, "var(--_edu-range)")}
        ${box(215, 24, 130, 56, "指令寄存器 IR", c.ir, fetchOn || decodeOn, "var(--_edu-compare)")}
        ${box(415, 24, 168, 56, "控制器 CU", decodeOn ? "解析 ADD R1, R2" : "控制时序同步", decodeOn, "var(--_edu-compare)")}
        ${box(215, 98, 130, 56, "通用寄存器", `R1=${c.r1} · R2=${c.r2}`, decodeOn || execOn, "var(--_edu-done)")}
        ${box(415, 98, 168, 56, "运算器 ALU", execOn ? "3 + 5 → R1=8" : "等待执行指令", execOn, "var(--_edu-done)")}
      </svg>
    `;
  }

  render() {
    const g = evaluateLogicGate(this.gate, this.a, this.b);
    const cpu = cpuCycleTrace();
    const c = cpu[Math.min(this.frame, cpu.length - 1)];

    return html`<div class="panel" part="panel">
      <div class="bar">
        <div class="group">
          <div class="seg" role="group" aria-label="模式切换">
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
          </div>
          <span class="divider" aria-hidden="true"></span>
          <div class="seg" role="tablist" aria-label="实验模块">
            <button
              data-logic-tab="gates"
              aria-pressed=${this.tab === "gates" ? "true" : "false"}
              ?disabled=${this.mode !== "interactive"}
              @click=${() =>
                this.commit("tab", {
                  mode: this.mode,
                  frame: 0,
                  params: { ...this.snapshot().params, tab: "gates" },
                })}
            >
              逻辑门与半加器
            </button>
            <button
              data-logic-tab="cpu"
              aria-pressed=${this.tab === "cpu" ? "true" : "false"}
              ?disabled=${this.mode !== "interactive"}
              @click=${() =>
                this.commit("tab", {
                  mode: this.mode,
                  frame: 0,
                  params: { ...this.snapshot().params, tab: "cpu" },
                })}
            >
              取指-译码-执行周期
            </button>
          </div>
        </div>
        <button @click=${this.reset}>重置</button>
      </div>

      ${this.tab === "gates"
        ? html`<div class="bar">
              <div class="group">
                <div class="seg" role="group" aria-label="逻辑门选择">
                  ${(["AND", "OR", "NOT", "XOR", "HALF_ADDER"] as const).map(
                    (k) => html`<button
                      data-gate=${k}
                      aria-pressed=${this.gate === k ? "true" : "false"}
                      ?disabled=${this.mode !== "interactive"}
                      @click=${() =>
                        this.commit("gate", {
                          mode: this.mode,
                          frame: 0,
                          params: { ...this.snapshot().params, gate: k },
                        })}
                    >
                      ${k === "HALF_ADDER" ? "半加器" : k}
                    </button>`,
                  )}
                </div>
                <span class="divider" aria-hidden="true"></span>
                <div class="group" role="group" aria-label="输入电平开关">
                  <button
                    class="in-btn"
                    data-input-a
                    aria-pressed=${this.a === 1 ? "true" : "false"}
                    ?disabled=${this.mode !== "interactive"}
                    @click=${() =>
                      this.commit("a", {
                        mode: this.mode,
                        frame: 0,
                        params: { ...this.snapshot().params, a: this.a ? 0 : 1 },
                      })}
                  >
                    A=${this.a}
                  </button>
                  ${this.gate !== "NOT"
                    ? html`<button
                        class="in-btn"
                        data-input-b
                        aria-pressed=${this.b === 1 ? "true" : "false"}
                        ?disabled=${this.mode !== "interactive"}
                        @click=${() =>
                          this.commit("b", {
                            mode: this.mode,
                            frame: 0,
                            params: { ...this.snapshot().params, b: this.b ? 0 : 1 },
                          })}
                      >
                        B=${this.b}
                      </button>`
                    : ""}
                </div>
              </div>
              ${renderLegend([
                { color: "var(--_edu-done)", label: "高电平 (1)" },
                { color: "var(--_edu-muted)", label: "低电平 (0)" },
              ])}
            </div>

            <div class="gate-layout">
              <div class="stage">${this.renderGateSchematic(g.out, g.carry)}</div>
              <div class="truth-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>A</th>
                      ${this.gate !== "NOT" ? html`<th>B</th>` : ""}
                      <th>${this.gate === "HALF_ADDER" ? "和 S" : "输出"}</th>
                      ${this.gate === "HALF_ADDER" ? html`<th>进位 C</th>` : ""}
                    </tr>
                  </thead>
                  <tbody>
                    ${g.table.map((r) => {
                      const active = r.a === this.a && (this.gate === "NOT" || r.b === this.b);
                      return html`<tr class=${active ? "is-active" : ""}>
                        <td>${r.a}</td>
                        ${this.gate !== "NOT" ? html`<td>${r.b}</td>` : ""}
                        <td>${r.out}</td>
                        ${this.gate === "HALF_ADDER" ? html`<td>${r.carry}</td>` : ""}
                      </tr>`;
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div class="status" data-gate-out>
              <strong>
                ${this.gate === "HALF_ADDER"
                  ? `半加器输出：和 S=${g.out} · 进位 C=${g.carry}`
                  : `输出电平：${g.out}`}
              </strong>
              <span class="step-counter">当前输入 A=${this.a}${this.gate !== "NOT" ? ` · B=${this.b}` : ""}</span>
            </div>`
        : html`<div class="stage">${this.renderCpuDiagram(c)}</div>
            ${renderLegend([
              { color: "var(--_edu-range)", label: "取指 Fetch" },
              { color: "var(--_edu-compare)", label: "译码 Decode" },
              { color: "var(--_edu-done)", label: "执行 Execute" },
            ])}
            <div class="status" data-cpu-status>
              <strong>${c.label}</strong>
              <span class="step-counter">PC=${c.pc} · IR="${c.ir}" · R1=${c.r1} · R2=${c.r2}</span>
            </div>
            <div class="bar">
              <div class="group">
                <button ?disabled=${this.frame <= 0} @click=${() => this.seek(this.frame - 1)}>
                  上一步
                </button>
                <button
                  class="primary"
                  ?disabled=${this.frame >= cpu.length - 1}
                  @click=${() => this.seek(this.frame + 1)}
                >
                  下一步
                </button>
                ${this.mode === "demo"
                  ? html`<button @click=${() => (this.playing ? this.pause() : this.play())}>
                      ${this.playing ? "暂停" : "播放"}
                    </button>`
                  : ""}
              </div>
              <span class="step-counter">第 ${this.frame + 1} / ${cpu.length} 步</span>
            </div>`}
    </div>`;
  }
}

export function registerLogicCpu() {
  register("edu-logic-cpu", LogicCpuPanel);
}
