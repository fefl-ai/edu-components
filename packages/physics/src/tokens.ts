import { css } from "lit";

export const physicsTokensStyles = css`
  :host {
    display: block;
    container-type: inline-size;
    --_edu-focus: var(--edu-focus, #0284c7);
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
    --_edu-on-accent: var(--edu-on-accent, #042f2e);
    --_edu-warn: var(--edu-compare, #f59e0b);
    --_edu-warn-soft: var(--edu-compare-soft, rgba(245, 158, 11, 0.18));
    --_edu-err: var(--edu-swap, #ef4444);
    --_edu-err-soft: var(--edu-swap-soft, rgba(239, 68, 68, 0.18));
    --_edu-done: var(--edu-done, #10b981);
    --_edu-range: var(--edu-range, #0ea5e9);
    --_edu-radius: var(--edu-radius, 16px);
    --_edu-shadow: var(
      --edu-shadow,
      0 14px 36px -12px rgba(2, 6, 23, 0.72), 0 0 0 1px rgba(45, 212, 191, 0.12)
    );
    color: var(--_edu-text);
    font-family: var(--_edu-font);
  }

  :host([theme="light"]) {
    --_edu-text: #161d36;
    --_edu-muted: #5c6685;
    --_edu-surface: #ffffff;
    --_edu-surface-alt: #f0fdfa;
    --_edu-border: #cbd5e1;
    --_edu-stage: #f8fafc;
    --_edu-stage-grid: rgba(15, 23, 42, 0.08);
    --_edu-accent: #0d9488;
    --_edu-accent-bright: #14b8a6;
    --_edu-accent-soft: #ccfbf1;
    --_edu-on-accent: #ffffff;
    --_edu-shadow: 0 8px 24px -8px rgba(15, 23, 42, 0.08);
  }

  :host([theme="projector"]) {
    --_edu-surface: #ffffff;
    --_edu-surface-alt: #ecfeff;
    --_edu-border: #0f172a;
    --_edu-stage: #ffffff;
    --_edu-stage-grid: rgba(15, 23, 42, 0.14);
    --_edu-text: #090d16;
    --_edu-muted: #1e293b;
    --_edu-accent: #0f766e;
    --_edu-accent-bright: #0d9488;
    --_edu-accent-soft: #ccfbf1;
    --_edu-on-accent: #ffffff;
    --_edu-shadow: 0 0 0 2px #0f172a;
    font-size: 17px;
  }

  :is(button, input, select, [tabindex]):focus-visible {
    outline: 3px solid var(--_edu-focus);
    outline-offset: 3px;
  }

  .panel {
    background: linear-gradient(180deg, var(--_edu-surface) 0%, var(--_edu-surface-alt) 100%);
    border: 1px solid var(--_edu-border);
    border-radius: var(--_edu-radius);
    box-shadow: var(--_edu-shadow);
    padding: 14px;
    display: grid;
    gap: 10px;
  }

  .bar {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
  }

  .group {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
  }

  button {
    appearance: none;
    border: 1px solid var(--_edu-border);
    background: var(--_edu-surface-alt);
    color: var(--_edu-text);
    border-radius: 10px;
    padding: 6px 12px;
    min-height: 36px;
    font: inherit;
    font-size: 13px;
    cursor: pointer;
    transition: background-color 180ms ease, border-color 180ms ease;
  }

  button:enabled:active {
    transform: translateY(1px);
  }

  button:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  button[aria-pressed="true"],
  button.primary {
    background: var(--_edu-accent-bright);
    color: var(--_edu-on-accent);
    border-color: var(--_edu-accent-bright);
    font-weight: 700;
  }

  label.slider {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-size: 13px;
    color: var(--_edu-muted);
    background: var(--_edu-surface-alt);
    border: 1px solid var(--_edu-border);
    border-radius: 10px;
    padding: 4px 10px;
    min-height: 36px;
  }

  label.slider input[type="range"] {
    accent-color: var(--_edu-accent-bright);
  }

  output {
    font-family: var(--_edu-mono);
    font-variant-numeric: tabular-nums;
    color: var(--_edu-text);
    font-weight: 600;
  }

  .stage {
    background: var(--_edu-stage);
    border: 1px solid var(--_edu-border);
    border-radius: 12px;
    padding: 10px;
    overflow: hidden;
  }

  svg {
    display: block;
    width: 100%;
    height: auto;
  }

  .metrics {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(125px, 1fr));
    gap: 8px;
  }

  .metric {
    background: var(--_edu-surface-alt);
    border: 1px solid var(--_edu-border);
    border-radius: 10px;
    padding: 6px 10px;
    display: grid;
    gap: 2px;
  }

  .metric small {
    color: var(--_edu-muted);
    font-size: 12px;
  }

  .status,
  .warn,
  .err {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 8px 12px;
    border-radius: 10px;
    border: 1px solid var(--_edu-border);
    background: var(--_edu-surface-alt);
    font-size: 14px;
    font-variant-numeric: tabular-nums;
  }

  .warn {
    border-color: var(--_edu-warn);
    background: var(--_edu-warn-soft);
  }

  .err {
    border-color: var(--_edu-err);
    background: var(--_edu-err-soft);
  }

  :host([data-classroom]) :is(button, .status, .warn, .err, .metric, label.slider, output) {
    font-size: clamp(16px, 1.35vw, 22px);
  }

  :host([data-classroom]) button {
    min-height: 44px;
  }

  @media (prefers-reduced-motion: reduce) {
    *,
    *::before,
    *::after {
      animation: none !important;
      transition: none !important;
    }
    button:enabled:active {
      transform: none;
    }
  }
`;

export function registerPhysicsElement(
  tag: string,
  ctor: CustomElementConstructor,
) {
  if (!customElements.get(tag)) {
    customElements.define(tag, ctor);
  }
}
