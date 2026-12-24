import { PlaybackController } from "@cleverfengliang/core/playback";
import { withErrorCard } from "@cleverfengliang/core/error-card";
import { eduThemeVars } from "./tokens";
import { LitElement, css, html } from "lit";
import { DEFAULT_LINKED_RECORDS, type LinkedRecord } from "./analysis";
import { register, type Mode } from "./base";
import { validateInput } from "./contracts";

export interface RecordTableState {
  mode: "interactive" | "demo";
  frame: number;
  params: {
    records?: LinkedRecord[];
    activeId: string | null;
  };
}

export interface RecordTableInput {
  version: 1;
  id: string;
  kind: "edu-record-table";
  config: {
    mode?: "interactive" | "demo";
    xLabel?: string;
    yLabel?: string;
    categoryLabel?: string;
  };
  data: {
    records: LinkedRecord[];
  };
  state?: RecordTableState;
}

export class RecordTable extends withErrorCard(LitElement) {
  static properties = {
    mode: { reflect: true },
    frame: { state: true },
    playing: { state: true },
    records: { state: true },
    activeId: { state: true },
    xLabel: { state: true },
    yLabel: { state: true },
    categoryLabel: { state: true },
  };

  declare mode: "interactive" | "demo";
  declare frame: number;
  declare playing: boolean;
  declare records: LinkedRecord[];
  declare activeId: string | null;
  declare xLabel: string;
  declare yLabel: string;
  declare categoryLabel: string;

  interval = 650;
  private playback?: PlaybackController;
  private seq = 0;
  private source?: RecordTableInput;

  static styles = [eduThemeVars, css`
    :host {
      display: block;
      color: var(--_edu-text);
      font-family: var(--_edu-font);
    }
    .wrap {
      background: var(--_edu-surface);
      border: 1px solid var(--_edu-border);
      border-radius: var(--_edu-radius);
      overflow: auto;
      max-height: 280px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 13px;
    }
    th,
    td {
      text-align: left;
      padding: 8px 10px;
      border-bottom: 1px solid var(--_edu-border);
    }
    th {
      position: sticky;
      top: 0;
      background: var(--_edu-surface-alt);
      font-weight: 600;
    }
    tbody tr {
      cursor: pointer;
    }
    tbody tr:hover {
      background: var(--_edu-surface-alt);
    }
    tbody tr[aria-selected="true"] {
      background: var(--_edu-accent-soft);
      outline: 2px solid var(--_edu-accent);
      outline-offset: -2px;
      font-weight: 600;
    }
    .empty {
      padding: 20px;
      text-align: center;
      color: var(--_edu-muted);
      font-size: 13px;
    }
  `];

  constructor() {
    super();
    this.mode = "interactive";
    this.frame = 0;
    this.playing = false;
    this.records = DEFAULT_LINKED_RECORDS.slice();
    this.activeId = null;
    this.xLabel = "x";
    this.yLabel = "y";
    this.categoryLabel = "分类";
  }

  connectedCallback() {
    super.connectedCallback();
    if (!this.source) {
      const script = this.querySelector(':scope > script[type="application/json"]');
      if (script?.textContent) {
        try {
          this.input = JSON.parse(script.textContent) as RecordTableInput;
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

  snapshot(): RecordTableState {
    return {
      mode: this.mode,
      frame: this.frame,
      params: {
        records: this.records.map((record) => ({ ...record })),
        activeId: this.activeId,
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

  set input(v: RecordTableInput) {
    const err = validateInput(v, this.localName);
    if (err) {
      this.emit("error", "validate", err);
      return;
    }
    const ids = new Set<string>();
    for (const r of v.data.records) {
      if (!r.id.trim() || ids.has(r.id)) {
        this.emit("error", "validate", {
          code: "DUPLICATE_ID",
          path: "data.records",
          message: `记录 ID 无效或重复: ${r.id}`,
        });
        return;
      }
      ids.add(r.id);
    }

    const nextMode = v.state?.mode ?? v.config.mode ?? "interactive";
    const nextFrame = v.state?.frame ?? 0;
    const total = Math.max(1, v.data.records.length);
    if (nextFrame >= total) {
      this.emit("error", "validate", {
        code: "RANGE",
        path: "state.frame",
        message: "帧超出范围",
      });
      return;
    }

    if (nextMode !== this.mode || !v.state) this.pause();
    this.source = structuredClone(v);
    this.records = v.data.records.slice();
    this.xLabel = v.config.xLabel ?? "x";
    this.yLabel = v.config.yLabel ?? "y";
    this.categoryLabel = v.config.categoryLabel ?? "分类";
    this.mode = nextMode;
    this.frame = nextFrame;
    this.activeId =
      v.state?.params.activeId && ids.has(v.state.params.activeId)
        ? v.state.params.activeId
        : null;
    if (this.playing) this.schedule();
  }

  private commit(action: string, next: RecordTableState) {
    if (this.controlled) {
      this.emit("intent", action, next);
      return;
    }
    this.mode = next.mode;
    this.frame = next.frame;
    this.activeId = next.params.activeId;
    this.emit("change", action, this.snapshot());
  }

  setMode(mode: Mode) {
    if (mode !== "interactive" && mode !== "demo") return;
    this.pause();
    const firstId = mode === "demo" ? (this.records[0]?.id ?? null) : this.activeId;
    this.commit("mode", { mode, frame: 0, params: { activeId: firstId } });
  }

  seek(n: number) {
    if (!Number.isFinite(n) || !this.records.length) return;
    const frame = Math.max(0, Math.min(Math.round(n), this.records.length - 1));
    this.commit("seek", {
      mode: this.mode,
      frame,
      params: { activeId: this.records[frame].id },
    });
  }

  play() {
    if (this.mode !== "demo" || this.playing || !this.isConnected || !this.records.length)
      return;
    this.playing = true;
    if (this.frame >= this.records.length - 1) this.advance(0);
    else this.schedule();
  }

  pause() {
    this.playback?.pause();
    this.playing = false;
  }

  private schedule() {
    this.playback?.pause();
    if (this.frame >= this.records.length - 1) {
      this.pause();
      return;
    }
    this.playback ??= new PlaybackController(this, {
      tick: () => {
        this.advance(this.frame + 1);
        return this.playing && !this.controlled;
      },
      interval: this.interval,
    });
    this.playback.play();
  }

  private advance(frame: number) {
    this.seek(frame);
    if (this.playing && !this.controlled) this.schedule();
  }

  reset() {
    this.pause();
    this.commit("reset", {
      mode: this.source?.config.mode ?? "interactive",
      frame: 0,
      params: { activeId: null },
    });
  }

  dispose() {
    this.pause();
  }

  private selectRow(id: string) {
    if (this.mode !== "interactive") return;
    const nextId = this.activeId === id ? null : id;
    this.commit("select", {
      mode: this.mode,
      frame: this.frame,
      params: { activeId: nextId },
    });
  }

  private onKeyDown(e: KeyboardEvent, idx: number) {
    if (this.mode !== "interactive" || !this.records.length) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      this.selectRow(this.records[idx].id);
      return;
    }
    let nextIdx = -1;
    if (e.key === "ArrowDown") nextIdx = Math.min(this.records.length - 1, idx + 1);
    else if (e.key === "ArrowUp") nextIdx = Math.max(0, idx - 1);
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = this.records.length - 1;
    else return;
    e.preventDefault();
    const row = this.shadowRoot?.querySelectorAll("tbody tr")[nextIdx] as
      | HTMLElement
      | undefined;
    row?.focus();
    this.commit("select", {
      mode: this.mode,
      frame: this.frame,
      params: { activeId: this.records[nextIdx].id },
    });
  }

  render() {
    if (!this.records.length) {
      return html`<div class="wrap" part="table"><div class="empty">暂无匹配记录</div></div>`;
    }
    return html`<div class="wrap" part="table">
      <table role="grid" aria-label="记录明细表">
        <thead>
          <tr>
            <th>ID</th>
            <th>名称</th>
            <th>${this.categoryLabel}</th>
            <th>${this.xLabel}</th>
            <th>${this.yLabel}</th>
          </tr>
        </thead>
        <tbody>
          ${this.records.map(
            (r, idx) => html`<tr
              data-record-id=${r.id}
              tabindex="0"
              aria-selected=${r.id === this.activeId ? "true" : "false"}
              @click=${() => this.selectRow(r.id)}
              @keydown=${(e: KeyboardEvent) => this.onKeyDown(e, idx)}
            >
              <td>${r.id}</td>
              <td>${r.label ?? "—"}</td>
              <td>${r.category}</td>
              <td>${r.x}</td>
              <td>${r.y}</td>
            </tr>`,
          )}
        </tbody>
      </table>
    </div>`;
  }
}

export function registerRecordTable() {
  register("edu-record-table", RecordTable);
}
