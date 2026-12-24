import { PlaybackController } from "@cleverfengliang/core/playback";
import { withErrorCard } from "@cleverfengliang/core/error-card";
import { LitElement, css, html } from "lit";
import { register, type Mode } from "./base";
import { validateInput } from "./contracts";
import {
  DEFAULT_SORT_ARRAY,
  SORTED_SEARCH_ARRAY,
  sortSearchTrace,
  type SortSearchAlgo,
} from "./sort-search";
import { designTokensStyles, renderLegend } from "./tokens";

export interface SortSearchState {
  mode: "interactive" | "demo";
  frame: number;
  params: {
    algo: SortSearchAlgo;
    array: number[];
    target: number;
  };
}

export interface SortSearchInput {
  version: 1;
  id: string;
  kind: "edu-sort-search";
  config: { mode?: "interactive" | "demo" };
  data: {
    algo?: SortSearchAlgo;
    array?: number[];
    target?: number;
  };
  state?: SortSearchState;
}

const ALGOS: { id: SortSearchAlgo; name: string }[] = [
  { id: "bubble", name: "冒泡排序" },
  { id: "selection", name: "选择排序" },
  { id: "insertion", name: "插入排序" },
  { id: "linear", name: "顺序查找" },
  { id: "binary", name: "二分查找" },
];

export class SortSearchPanel extends withErrorCard(LitElement) {
  static properties = {
    mode: { reflect: true },
    frame: { state: true },
    playing: { state: true },
    algo: { state: true },
    array: { state: true },
    target: { state: true },
  };

  declare mode: "interactive" | "demo";
  declare frame: number;
  declare playing: boolean;
  declare algo: SortSearchAlgo;
  declare array: number[];
  declare target: number;

  interval = 450;
  private playback?: PlaybackController;
  private seq = 0;
  private epoch = 0;
  private source?: SortSearchInput;
  private prevRects = new Map<number, DOMRect>();
  private lastAnimatedFrame = -1;
  private lastAnimatedAlgo: SortSearchAlgo = "bubble";

  static styles = [
    designTokensStyles,
    css`
      .bars-stage {
        display: grid;
        gap: 10px;
      }

      .stage-head {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        font-size: 12px;
        color: var(--_edu-muted);
      }

      .stage-pill {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 3px 10px;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.08);
        border: 1px solid rgba(148, 163, 184, 0.25);
        font-family: var(--_edu-mono);
      }

      .bars {
        display: grid;
        grid-auto-flow: column;
        grid-auto-columns: minmax(26px, 1fr);
        align-items: end;
        gap: clamp(3px, 1vw, 10px);
        min-height: 178px;
        padding: 18px 8px 6px;
      }

      .bar-slot {
        display: grid;
        justify-items: center;
        gap: 6px;
        position: relative;
        will-change: transform, opacity;
        transition: opacity 220ms ease, filter 220ms ease;
      }

      .bar-slot.is-excluded {
        opacity: 0.26;
        filter: saturate(0.25);
      }

      .bar-val {
        font-family: var(--_edu-mono);
        font-size: 14px;
        font-weight: 700;
        color: var(--_edu-stage-fg);
        line-height: 1;
      }

      .bar-col {
        box-sizing: border-box;
        width: 100%;
        max-width: 56px;
        height: var(--bar-h, 48px);
        border-radius: 10px 10px 6px 6px;
        background: var(--_edu-accent-gradient);
        border: 2px solid var(--_edu-accent-bright);
        box-shadow: 0 6px 16px var(--_edu-accent-soft);
        transition:
          background 180ms ease,
          border-color 180ms ease,
          box-shadow 180ms ease;
      }

      .bar-slot[data-role="compare"] .bar-col {
        background: var(--_edu-compare);
        border-color: var(--_edu-compare-soft);
        box-shadow: 0 0 18px var(--_edu-compare-soft);
      }

      .bar-slot[data-role="swap"] .bar-col {
        background: var(--_edu-swap);
        border-color: var(--_edu-swap-soft);
        box-shadow: 0 0 20px var(--_edu-swap-soft);
      }

      .bar-slot[data-role="range"] .bar-col {
        background: var(--_edu-range);
        border-color: var(--_edu-range-soft);
      }

      .bar-slot[data-role="done"] .bar-col {
        background: var(--_edu-done);
        border-color: var(--_edu-done-soft);
        box-shadow: 0 0 20px var(--_edu-done-soft);
      }

      .bar-idx {
        font-family: var(--_edu-mono);
        font-size: 11px;
        color: var(--_edu-muted);
        padding: 2px 6px;
        border-radius: 6px;
        background: var(--_edu-control-bg);
      }

      .bar-slot[data-role="compare"] .bar-idx,
      .bar-slot[data-role="swap"] .bar-idx,
      .bar-slot[data-role="done"] .bar-idx {
        color: var(--_edu-stage-fg);
        background: rgba(255, 255, 255, 0.14);
      }

      .counts-pill {
        font-family: var(--_edu-mono);
        font-size: 12px;
        font-weight: 600;
        color: var(--_edu-accent-text);
        background: var(--_edu-accent-soft);
        border: 1px solid var(--_edu-border);
        padding: 4px 10px;
        border-radius: 999px;
      }

      @media (prefers-reduced-motion: no-preference) {
        .bar-slot[data-role="compare"] .bar-col {
          animation: edu-pulse 420ms var(--_edu-ease);
        }
        .bar-slot.is-complete .bar-col {
          animation: edu-wave 520ms var(--_edu-ease) both;
          animation-delay: calc(var(--idx, 0) * 45ms);
        }
      }

      @keyframes edu-pulse {
        0% {
          transform: scale(1);
        }
        45% {
          transform: scale(1.06) translateY(-4px);
        }
        100% {
          transform: scale(1);
        }
      }

      @keyframes edu-wave {
        0% {
          transform: translateY(0);
        }
        45% {
          transform: translateY(-10px) scale(1.04);
        }
        100% {
          transform: translateY(0);
        }
      }
    `,
  ];

  constructor() {
    super();
    this.mode = "interactive";
    this.frame = 0;
    this.playing = false;
    this.algo = "bubble";
    this.array = DEFAULT_SORT_ARRAY.slice();
    this.target = 7;
  }

  connectedCallback() {
    super.connectedCallback();
    if (!this.source) {
      const script = this.querySelector(':scope > script[type="application/json"]');
      if (script?.textContent) {
        try {
          this.input = JSON.parse(script.textContent) as SortSearchInput;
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

  snapshot(): SortSearchState {
    return {
      mode: this.mode,
      frame: this.frame,
      params: { algo: this.algo, array: this.array.slice(), target: this.target },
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

  set input(v: SortSearchInput) {
    const err = validateInput(v, this.localName);
    if (err) {
      this.emit("error", "validate", err);
      return;
    }
    const nextAlgo = v.state?.params.algo ?? v.data.algo ?? "bubble";
    const nextArr = v.state?.params.array ?? v.data.array ?? DEFAULT_SORT_ARRAY;
    const nextTarget = v.state?.params.target ?? v.data.target ?? 7;
    const trace = sortSearchTrace(nextArr, nextAlgo, nextTarget);
    const nextMode = v.state?.mode ?? v.config.mode ?? "interactive";
    const nextFrame = v.state?.frame ?? 0;
    if (nextFrame >= trace.length) {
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
    this.algo = nextAlgo;
    this.array = nextArr.slice();
    this.target = nextTarget;
    if (this.playing) this.schedule(trace.length);
  }

  private commit(action: string, next: SortSearchState) {
    if (this.controlled) {
      this.emit("intent", action, next);
      return;
    }
    this.mode = next.mode;
    this.frame = next.frame;
    this.algo = next.params.algo;
    this.array = next.params.array.slice();
    this.target = next.params.target;
    this.emit("change", action, this.snapshot());
  }

  setMode(mode: Mode) {
    if (mode !== "interactive" && mode !== "demo") return;
    this.pause();
    this.commit("mode", { ...this.snapshot(), mode, frame: 0 });
  }

  seek(n: number) {
    if (!Number.isFinite(n)) return;
    const trace = sortSearchTrace(this.array, this.algo, this.target);
    const frame = Math.max(0, Math.min(Math.round(n), trace.length - 1));
    this.commit("seek", { ...this.snapshot(), frame });
  }

  play() {
    if (this.mode !== "demo" || this.playing || !this.isConnected) return;
    const total = sortSearchTrace(this.array, this.algo, this.target).length;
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
    const total = sortSearchTrace(this.array, this.algo, this.target).length;
    if (this.playing && !this.controlled && token === this.epoch) this.schedule(total);
  }

  reset() {
    this.epoch++;
    this.pause();
    this.commit("reset", {
      mode: this.source?.config.mode ?? "interactive",
      frame: 0,
      params: {
        algo: this.source?.data.algo ?? "bubble",
        array: (this.source?.data.array ?? DEFAULT_SORT_ARRAY).slice(),
        target: this.source?.data.target ?? 7,
      },
    });
  }

  dispose() {
    this.epoch++;
    this.pause();
  }

  willUpdate() {
    this.prevRects.clear();
    this.renderRoot.querySelectorAll<HTMLElement>("[data-slot-idx]").forEach((el) => {
      const idx = Number(el.dataset.slotIdx);
      this.prevRects.set(idx, el.getBoundingClientRect());
    });
  }

  updated() {
    if (this.lastAnimatedFrame !== this.frame) {
      this.renderRoot.querySelectorAll<HTMLElement>(".bar-slot").forEach(slot => {
        slot.getAnimations().forEach(animation => {
          if (!("animationName" in animation) && !("transitionProperty" in animation)) animation.cancel();
        });
      });
    }
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      this.lastAnimatedFrame = this.frame;
      this.lastAnimatedAlgo = this.algo;
      return;
    }
    if (
      this.lastAnimatedAlgo === this.algo &&
      this.frame !== this.lastAnimatedFrame &&
      Math.abs(this.frame - this.lastAnimatedFrame) === 1
    ) {
      const trace = sortSearchTrace(this.array, this.algo, this.target);
      const f = trace[Math.min(this.frame, trace.length - 1)];
      // Reversing a swap moves the pair from the frame being left.
      const moved = this.frame < this.lastAnimatedFrame ? trace[this.lastAnimatedFrame] : f;
      if (moved?.swap.length === 2) {
        const [a, b] = moved.swap;
        const elA = this.renderRoot.querySelector<HTMLElement>(`[data-slot-idx="${a}"]`);
        const elB = this.renderRoot.querySelector<HTMLElement>(`[data-slot-idx="${b}"]`);
        const rectA = this.prevRects.get(a);
        const rectB = this.prevRects.get(b);
        if (elA && elB && rectA && rectB) {
          const dx = rectB.left - rectA.left;
          elA.animate(
            [
              { transform: `translate(${dx}px, 0)` },
              { transform: `translate(${dx * 0.5}px, -18px)`, offset: 0.5 },
              { transform: "translate(0, 0)" },
            ],
            { duration: 300, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
          );
          elB.animate(
            [
              { transform: `translate(${-dx}px, 0)` },
              { transform: `translate(${-dx * 0.5}px, 12px)`, offset: 0.5 },
              { transform: "translate(0, 0)" },
            ],
            { duration: 300, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
          );
        }
      }
    }
    this.lastAnimatedFrame = this.frame;
    this.lastAnimatedAlgo = this.algo;
  }

  render() {
    const trace = sortSearchTrace(this.array, this.algo, this.target);
    const f = trace[Math.min(this.frame, trace.length - 1)];
    // A bubble pass fixes its rightmost element after the last comparison or swap.
    let settledFrom = f.array.length;
    if (this.algo === "bubble") {
      for (let i = 1; i <= this.frame && i < trace.length; i++) {
        const step = trace[i];
        const right = step.swap[1] ?? step.compare[1];
        if (right === settledFrom - 1 && (step.swap.length || !trace[i+1]?.swap.length))
          settledFrom--;
      }
    }
    const maxVal = Math.max(1, ...f.array);
    const isComplete =
      this.frame === trace.length - 1 &&
      (this.algo === "bubble" || this.algo === "selection" || this.algo === "insertion");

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
          <div class="seg" role="group" aria-label="算法选择">
            ${ALGOS.map(
              (a) => html`<button
                data-algo=${a.id}
                aria-pressed=${this.algo === a.id ? "true" : "false"}
                ?disabled=${this.mode !== "interactive"}
                @click=${() => {
                  const nextArr =
                    a.id === "binary" ? SORTED_SEARCH_ARRAY.slice() : this.array;
                  this.commit("algo", {
                    mode: this.mode,
                    frame: 0,
                    params: { algo: a.id, array: nextArr, target: this.target },
                  });
                }}
              >
                ${a.name}
              </button>`,
            )}
          </div>
        </div>
        <div class="group">
          <button
            data-preset-sorted
            ?disabled=${this.mode !== "interactive"}
            @click=${() =>
              this.commit("preset", {
                mode: this.mode,
                frame: 0,
                params: {
                  algo: this.algo,
                  array: SORTED_SEARCH_ARRAY.slice(),
                  target: this.target,
                },
              })}
          >
            使用有序数组
          </button>
          <button @click=${this.reset}>重置</button>
        </div>
      </div>

      <div class="stage bars-stage">
        <div class="stage-head">
          <span class="stage-pill">
            ${ALGOS.find((a) => a.id === this.algo)?.name ?? this.algo}
            ${this.algo === "linear" || this.algo === "binary" ? ` · 目标 ${this.target}` : ""}
          </span>
          ${f.range
            ? html`<span class="stage-pill">有效区间 [${f.range[0]} .. ${f.range[1]}]</span>`
            : html`<span class="stage-pill">数组长度 ${f.array.length}</span>`}
        </div>

        <div class="bars" role="list" aria-label="排序与查找数组高度条">
          ${f.array.map((v, idx) => {
            const role =
              f.foundIndex === idx || isComplete || (idx >= settledFrom && !f.swap.includes(idx))
                ? "done"
                : f.swap.includes(idx)
                  ? "swap"
                  : f.compare.includes(idx)
                    ? "compare"
                    : f.range && idx >= f.range[0] && idx <= f.range[1]
                      ? "range"
                      : "normal";
            const excluded =
              !!f.range && (idx < f.range[0] || idx > f.range[1]) && f.foundIndex !== idx;
            const h = Math.round(28 + (v / maxVal) * 108);
            return html`<div
              role="listitem"
              data-slot-idx=${idx}
              ?data-settled=${idx >= settledFrom || isComplete}
              data-role=${role}
              class="bar-slot ${excluded ? "is-excluded" : ""} ${isComplete ? "is-complete" : ""}"
              style="--bar-h:${h}px;--idx:${idx}"
            >
              <span class="bar-val">${v}</span>
              <div class="bar-col"></div>
              <span class="bar-idx">${idx >= settledFrom || isComplete ? "✓ " : ""}#${idx}</span>
            </div>`;
          })}
        </div>
      </div>

      ${renderLegend([
        { color: "var(--_edu-compare)", label: "比较中" },
        { color: "var(--_edu-swap)", label: "交换中" },
        { color: "var(--_edu-range)", label: "搜索区间" },
        { color: "var(--_edu-done)", label: "已命中 / 完成" },
      ])}

      <div class="status">
        <strong data-sort-label>${f.label}</strong>
        <span class="counts-pill" data-sort-counts>
          比较 ${f.comparisons} 次 · 交换 ${f.swaps} 次
        </span>
      </div>

      <div class="bar">
        <div class="group">
          <button ?disabled=${this.frame <= 0} @click=${() => this.seek(this.frame - 1)}>
            上一步
          </button>
          <button
            class="primary"
            ?disabled=${this.frame >= trace.length - 1}
            @click=${() => this.seek(this.frame + 1)}
          >
            下一步
          </button>
          <button
            data-sort-end
            ?disabled=${this.frame >= trace.length - 1}
            @click=${() => this.seek(trace.length - 1)}
          >
            直达终点
          </button>
          ${this.mode === "demo"
            ? html`<button @click=${() => (this.playing ? this.pause() : this.play())}>
                ${this.playing ? "暂停" : "播放"}
              </button>`
            : ""}
        </div>
        <span class="step-counter">第 ${this.frame + 1} / ${trace.length} 步</span>
      </div>
    </div>`;
  }
}

export function registerSortSearch() {
  register("edu-sort-search", SortSearchPanel);
}
