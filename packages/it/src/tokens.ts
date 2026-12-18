import { css, html } from "lit";

export interface LegendItem {
  color: string;
  label: string;
}

/**
 * Shared design tokens and component-level UI primitives.
 * Default theme: Dark Tech Cyan-Teal (`--edu-*` inherited across Shadow DOM via `--_edu-*`).
 */
export const interactionStyles = css`
  :host {
    --_edu-focus: var(--edu-focus, #0284c7);
    --_edu-feedback: var(--edu-feedback-duration, 180ms);
    --_edu-ease: cubic-bezier(0.22, 1, 0.36, 1);
  }
  :is(button, input, select, [tabindex]):focus-visible {
    outline: 3px solid var(--_edu-focus);
    outline-offset: 3px;
  }
  button {
    transition: background-color var(--_edu-feedback), border-color var(--_edu-feedback);
  }
  button:enabled:active { transform: translateY(1px); }
  .status { font-variant-numeric: tabular-nums; }
  :host([data-classroom]) :is(button, .status, .legend, .stage-head, .bar-val, .bar-idx, .row, output) {
    font-size: clamp(16px, 1.35vw, 22px);
  }
  :host([data-classroom]) button { min-height: 44px; }
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after {
      animation: none !important;
      transition: none !important;
    }
    button:enabled:active { transform: none; }
  }
`;

export const designTokensStyles = css`
  ${interactionStyles}
  :host {
    display: block;
    container-type: inline-size;
    --_edu-font: var(--edu-font, system-ui, -apple-system, "Segoe UI", sans-serif);
    --_edu-mono: var(--edu-mono, ui-monospace, "Cascadia Code", Consolas, monospace);
    --_edu-text: var(--edu-text, #f1f5f9);
    --_edu-muted: var(--edu-muted, #94a3b8);
    --_edu-surface: var(--edu-surface, #0b1324);
    --_edu-surface-alt: var(--edu-surface-alt, #111d35);
    --_edu-border: var(--edu-border, rgba(45, 212, 191, 0.24));
    --_edu-stage: var(--edu-stage, #060b16);
    --_edu-stage-grid: var(--edu-stage-grid, rgba(45, 212, 191, 0.08));
    --_edu-accent: var(--edu-accent, #0d9488);
    --_edu-accent-bright: var(--edu-accent-bright, #2dd4bf);
    --_edu-accent-soft: var(--edu-accent-soft, rgba(20, 184, 166, 0.18));
    --_edu-accent-text: var(--edu-accent-text, #5eead4);
    --_edu-on-accent: var(--edu-on-accent, #042f2e);
    --_edu-compare: var(--edu-compare, #f59e0b);
    --_edu-compare-soft: var(--edu-compare-soft, rgba(245, 158, 11, 0.18));
    --_edu-swap: var(--edu-swap, #ef4444);
    --_edu-swap-soft: var(--edu-swap-soft, rgba(239, 68, 68, 0.18));
    --_edu-done: var(--edu-done, #10b981);
    --_edu-done-soft: var(--edu-done-soft, rgba(16, 185, 129, 0.18));
    --_edu-range: var(--edu-range, #0ea5e9);
    --_edu-range-soft: var(--edu-range-soft, rgba(14, 165, 233, 0.18));
    --_edu-radius: var(--edu-radius, 16px);
    --_edu-shadow: var(
      --edu-shadow,
      0 14px 36px -12px rgba(2, 6, 23, 0.72), 0 0 0 1px rgba(45, 212, 191, 0.12)
    );
    --_edu-ease: cubic-bezier(0.22, 1, 0.36, 1);
    --_edu-dur: 260ms;
    color: var(--_edu-text);
    font-family: var(--_edu-font);
  }

  :host([theme="light"]) {
    --_edu-text: #161d36;
    --_edu-muted: #5c6685;
    --_edu-surface: #ffffff;
    --_edu-surface-alt: #f0fdfa;
    --_edu-border: #cbd5e1;
    --_edu-accent: #0d9488;
    --_edu-accent-bright: #14b8a6;
    --_edu-accent-soft: #ccfbf1;
    --_edu-accent-text: #0f766e;
    --_edu-on-accent: #ffffff;
    --_edu-shadow: 0 8px 24px -8px rgba(15, 23, 42, 0.08);
  }

  :host([theme="projector"]) {
    --_edu-surface: #ffffff;
    --_edu-surface-alt: #ecfeff;
    --_edu-border: #0f172a;
    --_edu-text: #090d16;
    --_edu-muted: #1e293b;
    --_edu-accent: #0f766e;
    --_edu-accent-bright: #0d9488;
    --_edu-accent-soft: #ccfbf1;
    --_edu-accent-text: #115e59;
    --_edu-on-accent: #ffffff;
    --_edu-shadow: 0 0 0 2px #0f172a;
    font-size: 17px;
  }

  .panel {
    background: linear-gradient(180deg, var(--_edu-surface) 0%, var(--_edu-surface-alt) 100%);
    border: 1px solid var(--_edu-border);
    border-radius: var(--_edu-radius);
    box-shadow: var(--_edu-shadow);
    padding: 16px;
    display: grid;
    gap: 12px;
  }

  .bar {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;
    justify-content: space-between;
  }

  .group {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
  }

  .seg {
    display: inline-flex;
    flex-wrap: wrap;
    gap: 3px;
    padding: 3px;
    border-radius: 11px;
    background: rgba(6, 11, 22, 0.55);
    border: 1px solid var(--_edu-border);
  }

  :host([theme="light"]) .seg,
  :host([theme="projector"]) .seg {
    background: var(--_edu-surface-alt);
  }

  .seg button {
    min-height: 30px;
    padding: 3px 10px;
    border-radius: 8px;
    border-color: transparent;
    background: transparent;
  }

  .seg button:hover:not(:disabled):not([aria-pressed="true"]) {
    background: rgba(45, 212, 191, 0.14);
  }

  .divider {
    width: 1px;
    height: 22px;
    background: var(--_edu-border);
    margin: 0 2px;
  }

  button {
    font: inherit;
    font-size: 13px;
    font-weight: 500;
    min-height: 34px;
    padding: 5px 12px;
    border-radius: 10px;
    border: 1px solid var(--_edu-border);
    background: rgba(17, 29, 53, 0.9);
    color: inherit;
    cursor: pointer;
    transition:
      background-color 150ms ease,
      border-color 150ms ease,
      color 150ms ease,
      box-shadow 150ms ease;
  }

  :host([theme="light"]) button,
  :host([theme="projector"]) button {
    background: var(--_edu-surface-alt);
  }

  button:hover:not(:disabled) {
    border-color: var(--_edu-accent-bright);
    background: rgba(20, 184, 166, 0.18);
  }

  @media (prefers-reduced-motion: no-preference) {
    button {
      transition:
        background-color 150ms ease,
        border-color 150ms ease,
        color 150ms ease,
        box-shadow 150ms ease,
        transform 140ms var(--_edu-ease);
    }
    button:active:not(:disabled) {
      transform: translateY(1px) scale(0.98);
    }
  }

  button[aria-pressed="true"],
  button.primary {
    background: linear-gradient(135deg, #2dd4bf 0%, #0ea5e9 100%);
    color: var(--_edu-on-accent);
    border-color: #5eead4;
    font-weight: 700;
    box-shadow: 0 2px 12px rgba(45, 212, 191, 0.34);
  }

  button.danger {
    background: var(--_edu-swap-soft);
    color: #fecaca;
    border-color: #f87171;
  }

  :host([theme="light"]) button.danger,
  :host([theme="projector"]) button.danger {
    color: #991b1b;
  }

  button:disabled {
    opacity: 0.42;
    cursor: not-allowed;
  }

  button:focus-visible,
  input[type="range"]:focus-visible {
    outline: 2px solid var(--_edu-accent-bright);
    outline-offset: 2px;
  }

  .slider-field {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 4px 10px;
    border-radius: 10px;
    background: rgba(6, 11, 22, 0.55);
    border: 1px solid var(--_edu-border);
    font-size: 13px;
    font-weight: 500;
  }

  .slider-field output {
    font-family: var(--_edu-mono);
    font-size: 12px;
    font-weight: 700;
    color: var(--_edu-accent-text);
    min-width: 42px;
    text-align: right;
  }

  input[type="range"].edu-range {
    -webkit-appearance: none;
    appearance: none;
    width: 110px;
    height: 6px;
    border-radius: 999px;
    background: rgba(45, 212, 191, 0.25);
    accent-color: var(--_edu-accent-bright);
    cursor: pointer;
  }

  input[type="range"].edu-range::-webkit-slider-thumb {
    -webkit-appearance: none;
    appearance: none;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: var(--_edu-accent-bright);
    border: 2px solid #042f2e;
    box-shadow: 0 0 8px rgba(45, 212, 191, 0.6);
  }

  input[type="range"].edu-range:disabled {
    opacity: 0.42;
    cursor: not-allowed;
  }

  .stage {
    background:
      radial-gradient(circle at 22% 14%, rgba(20, 184, 166, 0.16), transparent 46%),
      radial-gradient(circle at 82% 86%, rgba(14, 165, 233, 0.12), transparent 44%),
      linear-gradient(var(--_edu-stage-grid) 1px, transparent 1px),
      linear-gradient(90deg, var(--_edu-stage-grid) 1px, transparent 1px),
      var(--_edu-stage);
    background-size: 100% 100%, 100% 100%, 24px 24px, 24px 24px, 100% 100%;
    border-radius: 14px;
    border: 1px solid rgba(45, 212, 191, 0.22);
    padding: 14px;
    color: #f8fafc;
    overflow: hidden;
  }

  .status {
    background: rgba(6, 11, 22, 0.65);
    border: 1px solid var(--_edu-border);
    border-left: 4px solid var(--_edu-accent-bright);
    border-radius: 10px;
    padding: 10px 14px;
    font-size: 13px;
    display: flex;
    flex-wrap: wrap;
    gap: 10px 16px;
    align-items: center;
    justify-content: space-between;
  }

  :host([theme="light"]) .status,
  :host([theme="projector"]) .status {
    background: var(--_edu-surface-alt);
  }

  .err {
    background: rgba(127, 29, 29, 0.35);
    border: 1px solid rgba(248, 113, 113, 0.5);
    border-left: 4px solid var(--_edu-swap);
    color: #fecaca;
    border-radius: 10px;
    padding: 10px 14px;
    font-size: 13px;
    display: flex;
    flex-wrap: wrap;
    gap: 10px 16px;
    align-items: center;
    justify-content: space-between;
  }

  :host([theme="light"]) .err,
  :host([theme="projector"]) .err {
    background: #fee2e2;
    color: #7f1d1d;
  }

  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: 10px 14px;
    align-items: center;
    font-size: 12px;
    color: var(--_edu-muted);
  }

  .legend-item {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  .legend-dot {
    width: 10px;
    height: 10px;
    border-radius: 999px;
    display: inline-block;
    flex-shrink: 0;
  }

  .step-counter {
    font-family: var(--_edu-mono);
    font-size: 12px;
    font-weight: 600;
    color: var(--_edu-accent-text);
    background: var(--_edu-accent-soft);
    border: 1px solid var(--_edu-border);
    padding: 4px 10px;
    border-radius: 999px;
  }
`;

export function renderLegend(items: LegendItem[], ariaLabel = "状态图例") {
  return html`<div class="legend" role="note" aria-label=${ariaLabel}>
    ${items.map(
      (it) => html`<span class="legend-item">
        <span class="legend-dot" style="background:${it.color}"></span>
        <span>${it.label}</span>
      </span>`,
    )}
  </div>`;
}
