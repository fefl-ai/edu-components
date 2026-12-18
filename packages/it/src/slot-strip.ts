import { html } from "lit";

export interface SlotItem {
  index: number;
  value: string | number;
  role?: "compare" | "swap" | "active" | "range" | "done" | "normal";
  tag?: string;
}

export function renderSlotStrip(items: SlotItem[], label = "元素槽位") {
  const palette: Record<string, { bg: string; bd: string; fg: string }> = {
    compare: { bg: "#fef3c7", bd: "#d97706", fg: "#78350f" },
    swap: { bg: "#fee2e2", bd: "#dc2626", fg: "#7f1d1d" },
    active: { bg: "#edeaff", bd: "#5846d9", fg: "#312e81" },
    range: { bg: "#e0f2fe", bd: "#0284c7", fg: "#0c4a6e" },
    done: { bg: "#dcfce7", bd: "#16a34a", fg: "#14532d" },
    normal: { bg: "#f8fafc", bd: "#cbd5e1", fg: "#191e36" },
  };
  return html`<div
    style="display:flex;flex-wrap:wrap;gap:8px"
    role="list"
    aria-label=${label}
  >
    ${items.map((it) => {
      const st = palette[it.role ?? "normal"];
      return html`<div
        role="listitem"
        data-slot-idx=${it.index}
        style="min-width:48px;padding:6px 8px;border-radius:10px;border:2px solid ${st.bd};background:${st.bg};color:${st.fg};text-align:center"
      >
        <div style="font-size:15px;font-weight:700">${it.value}</div>
        <small style="font-size:11px;opacity:0.85">${it.tag ?? `#${it.index}`}</small>
      </div>`;
    })}
  </div>`;
}
