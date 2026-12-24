import { PlaybackController } from "@cleverfengliang/core/playback";
import { withErrorCard } from "@cleverfengliang/core/error-card";
import { LitElement, css, html, svg } from "lit";
import { register, type Mode } from "./base";
import { validateInput } from "./contracts";
import { NET_EDGES, simulateNetwork } from "./network";
import { designTokensStyles, renderLegend } from "./tokens";

export interface NetworkState {
  mode: "interactive" | "demo";
  frame: number;
  params: {
    dataBytes: number;
    mtu: number;
    ttl: number;
    linkBroken: boolean;
  };
}

export interface NetworkInput {
  version: 1;
  id: string;
  kind: "edu-network";
  config: { mode?: "interactive" | "demo" };
  data: {
    dataBytes?: number;
    mtu?: number;
    ttl?: number;
    linkBroken?: boolean;
  };
  state?: NetworkState;
}

const NODE_LAYOUT = [
  { id: "PC", title: "本机", sub: "192.168.1.10", x: 76, y: 82 },
  { id: "GW", title: "网关 R1", sub: "192.168.1.1", x: 238, y: 82 },
  { id: "R2", title: "核心 R2", sub: "10.0.0.2", x: 400, y: 82 },
  { id: "SRV", title: "目标服务器", sub: "203.0.113.10", x: 562, y: 82 },
];

export class NetworkPanel extends withErrorCard(LitElement) {
  static properties = {
    mode: { reflect: true },
    frame: { state: true },
    playing: { state: true },
    dataBytes: { state: true },
    mtu: { state: true },
    ttl: { state: true },
    linkBroken: { state: true },
  };

  declare mode: "interactive" | "demo";
  declare frame: number;
  declare playing: boolean;
  declare dataBytes: number;
  declare mtu: number;
  declare ttl: number;
  declare linkBroken: boolean;

  interval = 800;
  private playback?: PlaybackController;
  private seq = 0;
  private epoch = 0;
  private source?: NetworkInput;

  static styles = [
    designTokensStyles,
    css`
      .net-stage {
        display: grid;
        gap: 10px;
      }

      .net-meta {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        font-size: 12px;
        color: var(--_edu-muted);
      }

      .frag-strip {
        display: inline-flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
      }

      .frag-chip {
        font-family: var(--_edu-mono);
        font-size: 11px;
        font-weight: 700;
        padding: 2px 8px;
        border-radius: 6px;
        background: var(--_edu-range-soft);
        border: 1px solid var(--_edu-range);
        color: var(--_edu-stage-fg);
      }

      .frag-chip.is-dropped {
        background: var(--_edu-swap-soft);
        border-color: var(--_edu-swap);
        color: var(--_edu-danger-fg);
      }

      .frag-chip.is-delivered {
        background: var(--_edu-done-soft);
        border-color: var(--_edu-done);
        color: var(--_edu-stage-fg);
      }

      svg {
        display: block;
        width: 100%;
        height: auto;
        max-height: 210px;
      }

      .edge-flow {
        stroke-dasharray: 8 8;
      }

      @media (prefers-reduced-motion: no-preference) {
        .edge-flow {
          animation: net-dash 750ms linear infinite;
        }
        .packet-mover {
          animation: net-hop 750ms var(--_edu-ease) infinite;
        }
        .drop-burst {
          animation: net-drop 620ms var(--_edu-ease) infinite alternate;
        }
      }

      @keyframes net-dash {
        to {
          stroke-dashoffset: -32;
        }
      }

      @keyframes net-hop {
        0% {
          transform: translateX(-5px);
          opacity: 0.4;
        }
        50% {
          transform: translateX(0);
          opacity: 1;
        }
        100% {
          transform: translateX(5px);
          opacity: 0.4;
        }
      }

      @keyframes net-drop {
        from {
          transform: scale(0.92);
          opacity: 0.75;
        }
        to {
          transform: scale(1.08);
          opacity: 1;
        }
      }
    `,
  ];

  constructor() {
    super();
    this.mode = "interactive";
    this.frame = 4;
    this.playing = false;
    this.dataBytes = 1500;
    this.mtu = 600;
    this.ttl = 4;
    this.linkBroken = false;
  }

  connectedCallback() {
    super.connectedCallback();
    if (!this.source) {
      const script = this.querySelector(':scope > script[type="application/json"]');
      if (script?.textContent) {
        try {
          this.input = JSON.parse(script.textContent) as NetworkInput;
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

  snapshot(): NetworkState {
    return {
      mode: this.mode,
      frame: this.frame,
      params: {
        dataBytes: this.dataBytes,
        mtu: this.mtu,
        ttl: this.ttl,
        linkBroken: this.linkBroken,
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

  set input(v: NetworkInput) {
    const err = validateInput(v, this.localName);
    if (err) {
      this.emit("error", "validate", err);
      return;
    }
    const params = {
      dataBytes: v.state?.params.dataBytes ?? v.data.dataBytes ?? 1500,
      mtu: v.state?.params.mtu ?? v.data.mtu ?? 600,
      ttl: v.state?.params.ttl ?? v.data.ttl ?? 4,
      linkBroken: v.state?.params.linkBroken ?? v.data.linkBroken ?? false,
    };
    const res = simulateNetwork(params);
    const nextMode = v.state?.mode ?? v.config.mode ?? "interactive";
    const nextFrame = v.state?.frame ?? (nextMode === "demo" ? 0 : res.steps.length - 1);
    if (nextFrame >= res.steps.length) {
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
    this.dataBytes = params.dataBytes;
    this.mtu = params.mtu;
    this.ttl = params.ttl;
    this.linkBroken = params.linkBroken;
    if (this.playing) this.schedule(res.steps.length);
  }

  private commit(action: string, next: NetworkState) {
    if (this.controlled) {
      this.emit("intent", action, next);
      return;
    }
    this.mode = next.mode;
    this.frame = next.frame;
    this.dataBytes = next.params.dataBytes;
    this.mtu = next.params.mtu;
    this.ttl = next.params.ttl;
    this.linkBroken = next.params.linkBroken;
    this.emit("change", action, this.snapshot());
  }

  setMode(mode: Mode) {
    if (mode !== "interactive" && mode !== "demo") return;
    this.pause();
    const total = simulateNetwork(this.snapshot().params).steps.length;
    this.commit("mode", {
      ...this.snapshot(),
      mode,
      frame: mode === "demo" ? 0 : total - 1,
    });
  }

  seek(n: number) {
    if (!Number.isFinite(n)) return;
    const total = simulateNetwork(this.snapshot().params).steps.length;
    const frame = Math.max(0, Math.min(Math.round(n), total - 1));
    this.commit("seek", { ...this.snapshot(), frame });
  }

  play() {
    if (this.mode !== "demo" || this.playing || !this.isConnected) return;
    const total = simulateNetwork(this.snapshot().params).steps.length;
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
    const total = simulateNetwork(this.snapshot().params).steps.length;
    if (this.playing && !this.controlled && token === this.epoch) this.schedule(total);
  }

  reset() {
    this.epoch++;
    this.pause();
    const params = {
      dataBytes: this.source?.data.dataBytes ?? 1500,
      mtu: this.source?.data.mtu ?? 600,
      ttl: this.source?.data.ttl ?? 4,
      linkBroken: this.source?.data.linkBroken ?? false,
    };
    const total = simulateNetwork(params).steps.length;
    const mode = this.source?.config.mode ?? "interactive";
    this.commit("reset", { mode, frame: mode === "demo" ? 0 : total - 1, params });
  }

  dispose() {
    this.epoch++;
    this.pause();
  }

  render() {
    const res = simulateNetwork(this.snapshot().params);
    const f = res.steps[Math.min(this.frame, res.steps.length - 1)];
    const byId = new Map(NODE_LAYOUT.map((n) => [n.id, n]));
    const visibleFrags = Math.min(res.packetCount, 5);
    const reachedIndex = NODE_LAYOUT.findIndex((n) => n.id === f.nodeId);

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
          <label class="slider-field">
            <span>MTU</span>
            <input
              class="edu-range"
              type="range"
              min="300"
              max="1500"
              step="100"
              .value=${String(this.mtu)}
              ?disabled=${this.mode !== "interactive"}
              @input=${(e: Event) => {
                const mtu = Number((e.target as HTMLInputElement).value);
                const next = { ...this.snapshot().params, mtu };
                this.commit("mtu", {
                  mode: this.mode,
                  frame: simulateNetwork(next).steps.length - 1,
                  params: next,
                });
              }}
            />
            <output>${this.mtu}B</output>
          </label>
          <label class="slider-field">
            <span>TTL</span>
            <input
              class="edu-range"
              data-net-ttl
              type="range"
              min="1"
              max="6"
              .value=${String(this.ttl)}
              ?disabled=${this.mode !== "interactive"}
              @input=${(e: Event) => {
                const ttl = Number((e.target as HTMLInputElement).value);
                const next = { ...this.snapshot().params, ttl };
                this.commit("ttl", {
                  mode: this.mode,
                  frame: simulateNetwork(next).steps.length - 1,
                  params: next,
                });
              }}
            />
            <output>${this.ttl}</output>
          </label>
        </div>
        <div class="group">
          <button
            class=${this.linkBroken ? "danger" : ""}
            data-net-break
            aria-pressed=${this.linkBroken ? "true" : "false"}
            ?disabled=${this.mode !== "interactive"}
            @click=${() => {
              const next = { ...this.snapshot().params, linkBroken: !this.linkBroken };
              this.commit("break", {
                mode: this.mode,
                frame: simulateNetwork(next).steps.length - 1,
                params: next,
              });
            }}
          >
            ${this.linkBroken ? "恢复骨干 1 (R1→R2)" : "断开骨干 1 (R1→R2)"}
          </button>
          <button @click=${this.reset}>重置</button>
        </div>
      </div>

      <div class="stage net-stage">
        <div class="net-meta">
          <span>载荷 ${res.dataBytes}B · MTU ${res.mtu}B → <strong>${res.packetCount} 个分片</strong></span>
          <div class="frag-strip" aria-label="分片队列">
            ${Array.from({ length: visibleFrags }, (_, i) => {
              const cls =
                f.status === "dropped"
                  ? "is-dropped"
                  : f.status === "delivered"
                    ? "is-delivered"
                    : "";
              return html`<span class="frag-chip ${cls}">#${i + 1}/${res.packetCount}</span>`;
            })}
            ${res.packetCount > 5 ? html`<span class="frag-chip">+${res.packetCount - 5}</span>` : ""}
          </div>
        </div>

        <svg viewBox="0 0 640 165" role="application" aria-label="网络路由拓扑图">
          <defs>
            <marker id="u-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--_edu-muted)" />
            </marker>
            <marker id="u-arrow-active" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--_edu-range)" />
            </marker>
          </defs>

          ${NET_EDGES.map((e) => {
            const a = byId.get(e.from)!;
            const b = byId.get(e.to)!;
            const x1 = a.x + 60;
            const x2 = b.x - 62;
            const mx = (x1 + x2) / 2;
            const broken = this.linkBroken && e.id === "NE2";
            const active = f.edgeId === e.id;
            const stroke = broken
              ? "var(--_edu-swap)"
              : active && f.status === "dropped"
                ? "var(--_edu-swap)"
                : active
                  ? "var(--_edu-range)"
                  : "var(--_edu-muted)";
            return svg`
              <g data-edge-id=${e.id}>
                <line
                  x1=${x1}
                  y1=${a.y}
                  x2=${x2}
                  y2=${b.y}
                  stroke=${stroke}
                  stroke-width=${active ? 3.5 : 2}
                  stroke-dasharray=${broken ? "5 5" : "none"}
                  class=${active && !broken && f.status !== "dropped" ? "edge-flow" : ""}
                  marker-end="url(#${active && !broken ? "u-arrow-active" : "u-arrow"})"
                />
                <rect
                  x=${mx - 24}
                  y=${a.y - 34}
                  width="48"
                  height="20"
                  rx="6"
                  fill=${broken ? "var(--_edu-swap-soft)" : "var(--_edu-stage)"}
                  stroke=${stroke}
                  stroke-width="1"
                />
                <text
                  x=${mx}
                  y=${a.y - 20}
                  fill=${broken ? "var(--_edu-danger-fg)" : "var(--_edu-stage-fg)"}
                  font-size="10.5"
                  font-weight="600"
                  text-anchor="middle"
                >
                  ${broken ? "断路" : e.label}
                </text>
                ${active && !broken && f.status !== "dropped"
                  ? svg`<g class="packet-mover">
                      <rect x=${mx - 15} y=${a.y - 9} width="30" height="18" rx="5" fill="var(--_edu-range)" stroke="var(--_edu-stage-fg)" stroke-width="1.5" />
                      <text x=${mx} y=${a.y + 3.5} fill="var(--_edu-on-accent)" font-size="9.5" font-weight="800" text-anchor="middle">${res.packetCount}P</text>
                    </g>`
                  : active && f.status === "dropped"
                    ? svg`<g class="drop-burst" style="transform-origin:${mx}px ${a.y}px">
                        <circle cx=${mx} cy=${a.y} r="12" fill="var(--_edu-swap)" stroke="var(--_edu-danger-fg)" stroke-width="1.5" />
                        <text x=${mx} y=${a.y + 4} fill="var(--_edu-stage-fg)" font-size="12" font-weight="800" text-anchor="middle">✕</text>
                      </g>`
                    : ""}
              </g>
            `;
          })}

          ${NODE_LAYOUT.map((n, idx) => {
            const isActive = f.nodeId === n.id;
            const isDropped = isActive && f.status === "dropped";
            const isDelivered = isActive && f.status === "delivered";
            const isVisited = idx < reachedIndex;
            const fill = isDropped
              ? "var(--_edu-swap-soft)"
              : isDelivered
                ? "var(--_edu-done-soft)"
                : isActive
                  ? "var(--_edu-compare)"
                  : isVisited
                    ? "var(--_edu-range-soft)"
                    : "var(--_edu-surface-alt)";
            const stroke = isDropped
              ? "var(--_edu-swap)"
              : isDelivered
                ? "var(--_edu-done)"
                : isActive
                  ? "var(--_edu-compare)"
                  : isVisited
                    ? "var(--_edu-range)"
                    : "var(--_edu-muted)";
            const titleColor = isActive && !isDropped && !isDelivered ? "var(--_edu-on-accent)" : "var(--_edu-stage-fg)";
            const subColor = isActive && !isDropped && !isDelivered ? "var(--_edu-on-accent)" : "var(--_edu-muted)";
            return svg`
              <g data-node-id=${n.id}>
                ${idx > 0 && idx < 3 && res.steps.slice(0,this.frame+1).some(s=>s.nodeId===n.id && s.status==="forwarding")
                  ? svg`<text data-hop-ttl x=${n.x} y="42" text-anchor="middle" fill="var(--_edu-range)" font-size="13" font-weight="700">TTL ${res.steps.find(s=>s.nodeId===n.id)?.ttlLeft}</text>`
                  : ""}
                <rect
                  x=${n.x - 58}
                  y=${n.y - 28}
                  width="116"
                  height="56"
                  rx="11"
                  fill=${fill}
                  stroke=${stroke}
                  stroke-width=${isActive ? 2.5 : 1.5}
                />
                <text
                  x=${n.x}
                  y=${n.y - 4}
                  fill=${titleColor}
                  font-size="12.5"
                  font-weight="700"
                  text-anchor="middle"
                >
                  ${n.title}
                </text>
                <text
                  x=${n.x}
                  y=${n.y + 14}
                  fill=${subColor}
                  font-size="10.5"
                  font-family="monospace"
                  text-anchor="middle"
                >
                  ${n.sub}
                </text>
              </g>
            `;
          })}
        </svg>
      </div>

      ${renderLegend([
        { color: "var(--_edu-compare)", label: "当前处理节点" },
        { color: "var(--_edu-range)", label: "激活链路与分片流" },
        { color: "var(--_edu-swap)", label: "断路 / TTL 超时丢包" },
        { color: "var(--_edu-done)", label: "重组送达" },
      ])}

      <div class=${f.status === "dropped" ? "err" : "status"} data-net-status>
        <strong>${f.label}</strong>
        <span class="step-counter">分片数 ${res.packetCount} · 剩余 TTL=${f.ttlLeft}</span>
      </div>

      <div class="bar">
        <div class="group">
          <button ?disabled=${this.frame <= 0} @click=${() => this.seek(this.frame - 1)}>
            上一步
          </button>
          <button
            class="primary"
            ?disabled=${this.frame >= res.steps.length - 1}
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
        <span class="step-counter">第 ${this.frame + 1} / ${res.steps.length} 步</span>
      </div>
    </div>`;
  }
}

export function registerNetwork() {
  register("edu-network", NetworkPanel);
}
