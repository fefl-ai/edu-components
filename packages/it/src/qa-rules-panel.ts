import { PlaybackController } from "@cleverfengliang/core/playback";
import { withErrorCard } from "@cleverfengliang/core/error-card";
import { eduThemeVars } from "./tokens";
import { LitElement, css, html } from "lit";
import { register, type Mode } from "./base";
import { validateInput } from "./contracts";
import { DEFAULT_QA_RULES, evaluateQaRules } from "./qa-rules";

export interface QaRulesState {
  mode: "interactive" | "demo";
  frame: number;
  params: {
    query: string;
    counterexample: boolean;
  };
}

export interface QaRulesInput {
  version: 1;
  id: string;
  kind: "edu-qa-rules";
  config: { mode?: "interactive" | "demo" };
  data: {
    query?: string;
    counterexample?: boolean;
  };
  state?: QaRulesState;
}

const DEMO_QUERIES = [
  { query: "空调不制冷且指示灯闪烁", counterexample: false },
  { query: "空调不制冷且指示灯闪烁", counterexample: true },
  { query: "空调能用来烤面包吗", counterexample: false },
];

export class QaRulesPanel extends withErrorCard(LitElement) {
  static properties = {
    mode: { reflect: true },
    frame: { state: true },
    playing: { state: true },
    query: { state: true },
    counterexample: { state: true },
  };

  declare mode: "interactive" | "demo";
  declare frame: number;
  declare playing: boolean;
  declare query: string;
  declare counterexample: boolean;

  interval = 900;
  private playback?: PlaybackController;
  private seq = 0;
  private epoch = 0;
  private source?: QaRulesInput;

  static styles = [eduThemeVars, css`
    :host {
      display: block;
      color: var(--_edu-text);
      font-family: var(--_edu-font);
    }
    .panel {
      background: var(--_edu-surface);
      border: 1px solid var(--_edu-border);
      border-radius: var(--_edu-radius);
      padding: 16px;
      display: grid;
      gap: 12px;
    }
    .bar {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
      justify-content: space-between;
    }
    .group {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      align-items: center;
    }
    button,
    input {
      font: inherit;
      font-size: 13px;
      min-height: 36px;
      padding: 4px 10px;
      border-radius: 9px;
      border: 1px solid var(--_edu-border);
      background: var(--_edu-surface-alt);
      color: inherit;
    }
    button {
      cursor: pointer;
    }
    button[aria-pressed="true"] {
      background: var(--_edu-accent);
      color: var(--_edu-on-accent);
      border-color: var(--_edu-accent);
    }
    button:disabled,
    input:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }
    .rules {
      display: grid;
      gap: 8px;
    }
    .rule {
      background: var(--_edu-surface-alt);
      border: 1px solid var(--_edu-border);
      border-radius: 10px;
      padding: 10px 12px;
      font-size: 13px;
    }
    .rule.is-hit {
      border-color: var(--_edu-accent);
      background: var(--_edu-accent-soft);
    }
    .rule .evidence {
      display: block;
      margin-top: 4px;
      color: var(--_edu-accent-text);
      font-weight: 600;
    }
    .status {
      background: var(--_edu-surface-alt);
      border-radius: 10px;
      padding: 10px 12px;
      font-size: 13px;
      display: grid;
      gap: 4px;
    }
    .err {
      padding: 10px 12px;
      border-radius: 10px;
      background: var(--_edu-err-soft);
      color: var(--_edu-danger-fg);
      font-size: 13px;
    }
  `];

  constructor() {
    super();
    this.mode = "interactive";
    this.frame = 0;
    this.playing = false;
    this.query = "空调不制冷且指示灯闪烁";
    this.counterexample = false;
  }

  connectedCallback() {
    super.connectedCallback();
    if (!this.source) {
      const script = this.querySelector(':scope > script[type="application/json"]');
      if (script?.textContent) {
        try {
          this.input = JSON.parse(script.textContent) as QaRulesInput;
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

  snapshot(): QaRulesState {
    return {
      mode: this.mode,
      frame: this.frame,
      params: { query: this.query, counterexample: this.counterexample },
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

  set input(v: QaRulesInput) {
    const err = validateInput(v, this.localName);
    if (err) {
      this.emit("error", "validate", err);
      return;
    }
    this.epoch++;
    const nextMode = v.state?.mode ?? v.config.mode ?? "interactive";
    if (nextMode !== this.mode || !v.state) this.pause();
    this.source = structuredClone(v);
    this.mode = nextMode;
    this.frame = v.state?.frame ?? 0;
    this.query = v.state?.params.query ?? v.data.query ?? "空调不制冷且指示灯闪烁";
    this.counterexample = v.state?.params.counterexample ?? v.data.counterexample ?? false;
    if (this.playing) this.schedule();
  }

  private commit(action: string, next: QaRulesState) {
    if (this.controlled) {
      this.emit("intent", action, next);
      return;
    }
    this.mode = next.mode;
    this.frame = next.frame;
    this.query = next.params.query;
    this.counterexample = next.params.counterexample;
    this.emit("change", action, this.snapshot());
  }

  setMode(mode: Mode) {
    if (mode !== "interactive" && mode !== "demo") return;
    this.pause();
    this.commit("mode", { ...this.snapshot(), mode, frame: 0 });
  }

  seek(n: number) {
    if (!Number.isFinite(n)) return;
    const frame = Math.max(0, Math.min(Math.round(n), DEMO_QUERIES.length - 1));
    const params = this.mode === "demo" ? DEMO_QUERIES[frame] : this.snapshot().params;
    this.commit("seek", { mode: this.mode, frame, params });
  }

  play() {
    if (this.mode !== "demo" || this.playing || !this.isConnected) return;
    this.playing = true;
    if (this.frame >= DEMO_QUERIES.length - 1) this.advance(0, this.epoch);
    else this.schedule();
  }

  pause() {
    this.playback?.pause();
    this.playing = false;
  }

  private schedule() {
    this.playback?.pause();
    if (this.frame >= DEMO_QUERIES.length - 1) {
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
    if (this.playing && !this.controlled && token === this.epoch) this.schedule();
  }

  reset() {
    this.epoch++;
    this.pause();
    this.commit("reset", {
      mode: this.source?.config.mode ?? "interactive",
      frame: 0,
      params: {
        query: this.source?.data.query ?? "空调不制冷且指示灯闪烁",
        counterexample: this.source?.data.counterexample ?? false,
      },
    });
  }

  dispose() {
    this.epoch++;
    this.pause();
  }

  render() {
    const res = evaluateQaRules(this.query, this.counterexample);
    const hitsByRule = new Map(res.hits.map((hit) => [hit.ruleId, hit]));

    return html`<div class="panel" part="panel">
      <div class="bar">
        <div class="group">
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
          <input
            data-qa-input
            size="24"
            ?disabled=${this.mode !== "interactive"}
            .value=${this.query}
            @change=${(e: Event) =>
              this.commit("query", {
                mode: this.mode,
                frame: this.frame,
                params: {
                  query: (e.target as HTMLInputElement).value,
                  counterexample: this.counterexample,
                },
              })}
          />
          <button
            data-qa-counter
            aria-pressed=${this.counterexample ? "true" : "false"}
            ?disabled=${this.mode !== "interactive"}
            @click=${() =>
              this.commit("counter", {
                mode: this.mode,
                frame: this.frame,
                params: { query: this.query, counterexample: !this.counterexample },
              })}
          >
            ${this.counterexample ? "撤销反例前提" : "注入反例（电源未插）"}
          </button>
          <button
            data-qa-unknown
            ?disabled=${this.mode !== "interactive"}
            @click=${() =>
              this.commit("query", {
                mode: this.mode,
                frame: this.frame,
                params: { query: "今天天气怎么样", counterexample: false },
              })}
          >
            测试超范围问句
          </button>
        </div>
        <button @click=${this.reset}>重置</button>
      </div>

      <div class="rules">
        ${DEFAULT_QA_RULES.map((r) => {
          const hit = hitsByRule.get(r.id);
          return html`<div
            class="rule ${hit ? "is-hit" : ""}"
            data-qa-rule=${r.id}
            data-qa-slots=${hit ? hit.matchedSlots.join(",") : ""}
          >
            <strong>${r.id}</strong> · 条件：${r.condition} · 失效反例：${r.invalidWhen}
            ${hit ? html`<span class="evidence" data-qa-evidence>${hit.evidence}</span>` : ""}
          </div>`;
        })}
      </div>

      <div
        class=${res.refused ? "err" : "status"}
        data-qa-answer
        data-qa-hits=${res.hits.length}
        data-qa-hit-ids=${res.hits.map((hit) => hit.ruleId).join(",")}
      >
        <strong>${res.answerText}</strong>
        <span>${res.disclaimer}</span>
      </div>
    </div>`;
  }
}

export function registerQaRules() {
  register("edu-qa-rules", QaRulesPanel);
}
