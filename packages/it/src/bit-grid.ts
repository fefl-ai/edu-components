import { html } from "lit";

export interface ByteCell {
  index: number;
  byte: number;
  bits: string;
  label?: string;
}

export function renderByteCells(
  cells: ByteCell[],
  selectedIndex: number | null,
  onSelect: (index: number) => void,
) {
  return html`<div
    style="display:flex;flex-wrap:wrap;gap:8px"
    role="group"
    aria-label="字节与位格视图"
  >
    ${cells.map((c) => {
      const active = c.index === selectedIndex;
      const hex = c.byte.toString(16).toUpperCase().padStart(2, "0");
      return html`<button
        type="button"
        data-byte-idx=${c.index}
        aria-pressed=${active ? "true" : "false"}
        style="display:grid;gap:2px;min-width:92px;text-align:center;padding:6px 8px;border-radius:10px;border:1px solid ${active ? "var(--_edu-accent)" : "var(--_edu-border)"};background:${active ? "var(--_edu-accent-soft)" : "var(--_edu-surface-alt)"};color:var(--_edu-text);cursor:pointer"
        @click=${() => onSelect(c.index)}
      >
        <small style="font-size:11px;color:var(--_edu-muted)">字节 ${c.index} · 0x${hex}</small>
        <code style="font-size:12px;font-family:ui-monospace,Consolas,monospace">${c.bits}</code>
        ${c.label ? html`<small style="font-size:11px;color:var(--_edu-muted)">${c.label}</small>` : ""}
      </button>`;
    })}
  </div>`;
}
