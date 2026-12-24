import { PlaybackController } from "@cleverfengliang/core/playback";
import { withErrorCard } from "@cleverfengliang/core/error-card";
import { eduThemeVars } from "./tokens";
import { LitElement, css, html } from "lit";
import { register, type Mode } from "./base";
import { validateInput } from "./contracts";
import { renderSlotStrip } from "./slot-strip";
import {
  linkedListInsert,
  queueOp,
  stackOp,
  treeTraversal,
  type StructureKind,
  type TreeOrder,
} from "./structures";

export interface StructuresState {
  mode: "interactive" | "demo";
  frame: number;
  params: {
    kind: StructureKind;
    items: string[];
    wrongOrder: boolean;
    treeOrder: TreeOrder;
  };
}

export interface StructuresInput {
  version: 1;
  id: string;
  kind: "edu-structures";
  config: { mode?: "interactive" | "demo" };
  data: {
    kind?: StructureKind;
    items?: string[];
    wrongOrder?: boolean;
    treeOrder?: TreeOrder;
  };
  state?: StructuresState;
}

export class StructuresPanel extends withErrorCard(LitElement) {
  static properties = {
    mode: { reflect: true },
    frame: { state: true },
    playing: { state: true },
    kind: { state: true },
    items: { state: true },
    wrongOrder: { state: true },
    treeOrder: { state: true },
    errorText: { state: true },
  };

  declare mode: "interactive" | "demo";
  declare frame: number;
  declare playing: boolean;
  declare kind: StructureKind;
  declare items: string[];
  declare wrongOrder: boolean;
  declare treeOrder: TreeOrder;
  declare errorText: string;

  interval = 650;
  private playback?: PlaybackController;
  private seq = 0;
  private epoch = 0;
  private source?: StructuresInput;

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
    button {
      font: inherit;
      font-size: 13px;
      min-height: 36px;
      padding: 4px 10px;
      border-radius: 9px;
      border: 1px solid var(--_edu-border);
      background: var(--_edu-surface-alt);
      color: inherit;
      cursor: pointer;
    }
    button[aria-pressed="true"] {
      background: var(--_edu-accent);
      color: var(--_edu-on-accent);
      border-color: var(--_edu-accent);
    }
    button:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }
    .status {
      background: var(--_edu-surface-alt);
      border-radius: 10px;
      padding: 10px 12px;
      font-size: 13px;
    }
    .err {
      padding: 8px 12px;
      border-radius: 8px;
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
    this.kind = "stack";
    this.items = ["A", "B"];
    this.wrongOrder = false;
    this.treeOrder = "preorder";
    this.errorText = "";
  }

  connectedCallback() {
    super.connectedCallback();
    if (!this.source) {
      const script = this.querySelector(':scope > script[type="application/json"]');
      if (script?.textContent) {
        try {
          this.input = JSON.parse(script.textContent) as StructuresInput;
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

  snapshot(): StructuresState {
    return {
      mode: this.mode,
      frame: this.frame,
      params: {
        kind: this.kind,
        items: this.items.slice(),
        wrongOrder: this.wrongOrder,
        treeOrder: this.treeOrder,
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

  set input(v: StructuresInput) {
    const err = validateInput(v, this.localName);
    if (err) {
      this.errorText = err.message;
      this.emit("error", "validate", err);
      return;
    }
    this.epoch++;
    const nextMode = v.state?.mode ?? v.config.mode ?? "interactive";
    if (nextMode !== this.mode || !v.state) this.pause();
    this.source = structuredClone(v);
    this.mode = nextMode;
    this.frame = v.state?.frame ?? 0;
    this.kind = v.state?.params.kind ?? v.data.kind ?? "stack";
    this.items = (v.state?.params.items ?? v.data.items ?? ["A", "B"]).slice();
    this.wrongOrder = v.state?.params.wrongOrder ?? v.data.wrongOrder ?? false;
    this.treeOrder = v.state?.params.treeOrder ?? v.data.treeOrder ?? "preorder";
    this.errorText = "";
    if (this.playing) this.schedule();
  }

  private commit(action: string, next: StructuresState) {
    this.errorText = "";
    if (this.controlled) {
      this.emit("intent", action, next);
      return;
    }
    this.mode = next.mode;
    this.frame = next.frame;
    this.kind = next.params.kind;
    this.items = next.params.items.slice();
    this.wrongOrder = next.params.wrongOrder;
    this.treeOrder = next.params.treeOrder;
    this.emit("change", action, this.snapshot());
  }

  setMode(mode: Mode) {
    if (mode !== "interactive" && mode !== "demo") return;
    this.pause();
    this.commit("mode", {
      mode,
      frame: 0,
      params:
        mode === "demo"
          ? { kind: "binary-tree", items: this.items, wrongOrder: false, treeOrder: "preorder" }
          : this.snapshot().params,
    });
  }

  seek(n: number) {
    if (!Number.isFinite(n)) return;
    const total = treeTraversal(this.treeOrder).length;
    const frame = Math.max(0, Math.min(Math.round(n), total - 1));
    this.commit("seek", { ...this.snapshot(), frame });
  }

  play() {
    if (this.mode !== "demo" || this.playing || !this.isConnected) return;
    this.playing = true;
    const total = treeTraversal(this.treeOrder).length;
    if (this.frame >= total - 1) this.advance(0, this.epoch);
    else this.schedule();
  }

  pause() {
    this.playback?.pause();
    this.playing = false;
  }

  private schedule() {
    this.playback?.pause();
    const total = treeTraversal(this.treeOrder).length;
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
    if (this.playing && !this.controlled && token === this.epoch) this.schedule();
  }

  reset() {
    this.epoch++;
    this.pause();
    this.errorText = "";
    this.commit("reset", {
      mode: this.source?.config.mode ?? "interactive",
      frame: 0,
      params: {
        kind: this.source?.data.kind ?? "stack",
        items: (this.source?.data.items ?? ["A", "B"]).slice(),
        wrongOrder: this.source?.data.wrongOrder ?? false,
        treeOrder: this.source?.data.treeOrder ?? "preorder",
      },
    });
  }

  dispose() {
    this.epoch++;
    this.pause();
  }

  render() {
    const ll = linkedListInsert(this.wrongOrder);
    const trav = treeTraversal(this.treeOrder);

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
          ${(
            [
              ["stack", "栈 (LIFO)"],
              ["queue", "队列 (FIFO)"],
              ["linked-list", "链表重连"],
              ["binary-tree", "二叉树遍历"],
            ] as const
          ).map(
            ([id, label]) => html`<button
              data-struct=${id}
              aria-pressed=${this.kind === id ? "true" : "false"}
              ?disabled=${this.mode !== "interactive"}
              @click=${() =>
                this.commit("kind", {
                  mode: this.mode,
                  frame: 0,
                  params: { ...this.snapshot().params, kind: id },
                })}
            >
              ${label}
            </button>`,
          )}
        </div>
        <button @click=${this.reset}>重置</button>
      </div>

      ${this.errorText ? html`<div class="err" role="alert" data-struct-error>${this.errorText}</div>` : ""}

      ${this.kind === "stack" || this.kind === "queue"
        ? html`<div class="group">
              <button
                data-op-push
                ?disabled=${this.mode !== "interactive"}
                @click=${() => {
                  const res =
                    this.kind === "stack"
                      ? stackOp(this.items, "push")
                      : queueOp(this.items, "enqueue");
                  if (res.error) {
                    this.errorText = res.error;
                    this.emit("error", "op", { code: "BOUND", path: "items", message: res.error });
                    return;
                  }
                  this.commit("push", {
                    mode: this.mode,
                    frame: this.frame,
                    params: { ...this.snapshot().params, items: res.items },
                  });
                }}
              >
                ${this.kind === "stack" ? "入栈 Push" : "入队 Enqueue"}
              </button>
              <button
                data-op-pop
                ?disabled=${this.mode !== "interactive"}
                @click=${() => {
                  const res =
                    this.kind === "stack"
                      ? stackOp(this.items, "pop")
                      : queueOp(this.items, "dequeue");
                  if (res.error) {
                    this.errorText = res.error;
                    this.emit("error", "op", { code: "BOUND", path: "items", message: res.error });
                    return;
                  }
                  this.commit("pop", {
                    mode: this.mode,
                    frame: this.frame,
                    params: { ...this.snapshot().params, items: res.items },
                  });
                }}
              >
                ${this.kind === "stack" ? "出栈 Pop" : "出队 Dequeue"}
              </button>
            </div>
            ${renderSlotStrip(
              this.items.map((v, i) => ({
                index: i,
                value: v,
                role:
                  this.kind === "stack" && i === this.items.length - 1
                    ? "active"
                    : this.kind === "queue" && i === 0
                      ? "active"
                      : "normal",
                tag:
                  this.kind === "stack" && i === this.items.length - 1
                    ? "栈顶"
                    : this.kind === "queue" && i === 0
                      ? "队首"
                      : undefined,
              })),
            )}
            <div class="status" data-struct-count>当前长度：${this.items.length} / 5</div>`
        : this.kind === "linked-list"
          ? html`<div class="group">
                <button
                  data-ll-order
                  aria-pressed=${this.wrongOrder ? "true" : "false"}
                  ?disabled=${this.mode !== "interactive"}
                  @click=${() =>
                    this.commit("order", {
                      mode: this.mode,
                      frame: this.frame,
                      params: { ...this.snapshot().params, wrongOrder: !this.wrongOrder },
                    })}
                >
                  ${this.wrongOrder ? "恢复正确指针顺序" : "反例：先改前驱 A.next = X"}
                </button>
              </div>
              ${renderSlotStrip(
                [
                  ...ll.reachable.map((v, i) => ({
                    index: i,
                    value: v,
                    role: (v === "X" ? "active" : "done") as "active" | "done",
                    tag: "可达",
                  })),
                  ...ll.lost.map((v, i) => ({
                    index: ll.reachable.length + i,
                    value: v,
                    role: "swap" as const,
                    tag: "断链丢失",
                  })),
                ],
                "链表可达与断链状态",
              )}
              <div class=${ll.lost.length ? "err" : "status"} data-ll-msg>${ll.message}</div>`
          : html`<div class="group">
                ${(
                  [
                    ["preorder", "前序"],
                    ["inorder", "中序"],
                    ["postorder", "后序"],
                    ["levelorder", "层序"],
                  ] as const
                ).map(
                  ([o, label]) => html`<button
                    data-tree-order=${o}
                    aria-pressed=${this.treeOrder === o ? "true" : "false"}
                    ?disabled=${this.mode !== "interactive"}
                    @click=${() =>
                      this.commit("tree", {
                        mode: this.mode,
                        frame: 0,
                        params: { ...this.snapshot().params, treeOrder: o },
                      })}
                  >
                    ${label}
                  </button>`,
                )}
              </div>
              ${renderSlotStrip(
                trav.map((v, i) => ({
                  index: i,
                  value: v,
                  role: i === this.frame ? "active" : i < this.frame ? "done" : "normal",
                  tag: `第${i + 1}步`,
                })),
                "二叉树遍历序列",
              )}
              <div class="bar">
                <div class="group">
                  <button ?disabled=${this.frame <= 0} @click=${() => this.seek(this.frame - 1)}>
                    上一步
                  </button>
                  <button
                    ?disabled=${this.frame >= trav.length - 1}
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
                <span data-tree-seq>序列：${trav.slice(0, this.frame + 1).join(" → ")}</span>
              </div>`}
    </div>`;
  }
}

export function registerStructures() {
  register("edu-structures", StructuresPanel);
}
