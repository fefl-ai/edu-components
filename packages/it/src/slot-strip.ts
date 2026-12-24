import { html } from "lit";

export interface SlotItem {
  index: number;
  value: string | number;
  role?: "compare" | "swap" | "active" | "range" | "done" | "normal";
  tag?: string;
}

export function renderSlotStrip(items: SlotItem[], label = "元素槽位") {
  const palette: Record<string, { bg: string; bd: string; fg: string }> = {
    compare: { bg: "var(--_edu-compare-soft)", bd: "var(--_edu-compare)", fg: "var(--_edu-text)" },
    swap: { bg: "var(--_edu-swap-soft)", bd: "var(--_edu-swap)", fg: "var(--_edu-danger-fg)" },
    active: { bg: "var(--_edu-accent-soft)", bd: "var(--_edu-accent)", fg: "var(--_edu-accent-text)" },
    range: { bg: "var(--_edu-range-soft)", bd: "var(--_edu-range)", fg: "var(--_edu-text)" },
    done: { bg: "var(--_edu-done-soft)", bd: "var(--_edu-done)", fg: "var(--_edu-text)" },
    normal: { bg: "var(--_edu-surface-alt)", bd: "var(--_edu-border)", fg: "var(--_edu-text)" },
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
