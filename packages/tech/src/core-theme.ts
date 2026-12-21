// ⚠️ 由 scripts/sync-core.mjs 从 packages/core/src 生成，请勿手改；修改源文件后运行 node scripts/sync-core.mjs
import { css, html } from "lit";

/**
 * edu-components 唯一主题来源（单一事实源）。
 * 规则见 docs/component-standard.md：
 * - 组件样式只允许引用 `--_edu-*` 私有令牌，不得写十六进制颜色；
 * - 宿主只通过公开令牌 `--edu-*` 或 `theme="dark|light|projector"` 换肤；
 * - 新增令牌必须同时给出 dark / light / projector 三套取值。
 */

export interface LegendItem {
  color: string;
  label: string;
}

/** 统一演示步进间隔（毫秒），组件不得自行写死其他节奏，动画型组件除外并需在标准中登记。 */
export const EDU_STEP_INTERVAL = 650;

export const eduInteraction = css`
  :host {
    --_edu-focus: var(--edu-focus, #38bdf8);
    --_edu-feedback: var(--edu-feedback-duration, 180ms);
    --_edu-ease: cubic-bezier(0.22, 1, 0.36, 1);
  }
  :is(button, input, select, [tabindex]):focus-visible {
    outline: 3px solid var(--_edu-focus);
    outline-offset: 2px;
  }
  .status {
    font-variant-numeric: tabular-nums;
  }
  :host([data-classroom])
    :is(button, .status, .warn, .err, .metric, .legend, .stage-head, .bar-val, .bar-idx, .row, label.slider, .slider-field, output) {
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
      transform: none !important;
    }
  }
`;

export const eduThemeVars = css`
  ${eduInteraction}
  :host {
    display: block;
    container-type: inline-size;
    --_edu-font: var(--edu-font, system-ui, -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif);
    --_edu-mono: var(--edu-mono, ui-monospace, "Cascadia Code", Consolas, monospace);
    --_edu-text: var(--edu-text, #f1f5f9);
    --_edu-muted: var(--edu-muted, #94a3b8);
    --_edu-surface: var(--edu-surface, #0b1324);
    --_edu-surface-alt: var(--edu-surface-alt, #111d35);
    --_edu-control-bg: var(--edu-control-bg, rgba(6, 11, 22, 0.55));
    --_edu-control-hover: var(--edu-control-hover, rgba(45, 212, 191, 0.16));
    --_edu-border: var(--edu-border, rgba(45, 212, 191, 0.24));
    --_edu-stage: var(--edu-stage, #060b16);
    --_edu-stage-fg: var(--edu-stage-fg, #f8fafc);
    --_edu-stage-grid: var(--edu-stage-grid, rgba(45, 212, 191, 0.08));
    --_edu-stage-glow: var(--edu-stage-glow, rgba(20, 184, 166, 0.16));
    --_edu-accent: var(--edu-accent, #0d9488);
    --_edu-accent-bright: var(--edu-accent-bright, #2dd4bf);
    --_edu-accent-soft: var(--edu-accent-soft, rgba(20, 184, 166, 0.18));
    --_edu-accent-text: var(--edu-accent-text, #5eead4);
    --_edu-on-accent: var(--edu-on-accent, #042f2e);
    --_edu-accent-gradient: var(
      --edu-accent-gradient,
      linear-gradient(135deg, var(--_edu-accent-bright) 0%, var(--_edu-range) 100%)
    );
    --_edu-compare: var(--edu-compare, #f59e0b);
    --_edu-compare-soft: var(--edu-compare-soft, rgba(245, 158, 11, 0.18));
    --_edu-swap: var(--edu-swap, #ef4444);
    --_edu-swap-soft: var(--edu-swap-soft, rgba(239, 68, 68, 0.18));
    --_edu-danger-fg: var(--edu-danger-fg, #fecaca);
    --_edu-done: var(--edu-done, #10b981);
    --_edu-done-soft: var(--edu-done-soft, rgba(16, 185, 129, 0.18));
    --_edu-range: var(--edu-range, #0ea5e9);
    --_edu-range-soft: var(--edu-range-soft, rgba(14, 165, 233, 0.18));
    /* 语义别名：数学/物理/通用技术沿用 warn/err 命名 */
    --_edu-warn: var(--_edu-compare);
    --_edu-warn-soft: var(--_edu-compare-soft);
    --_edu-err: var(--_edu-swap);
    --_edu-err-soft: var(--_edu-swap-soft);
    --_edu-radius: var(--edu-radius, 16px);
    --_edu-shadow: var(
      --edu-shadow,
      0 14px 36px -12px rgba(2, 6, 23, 0.72),
      0 0 0 1px rgba(45, 212, 191, 0.12)
    );
    --_edu-dur: 260ms;
    --_edu-step-interval: var(--edu-step-interval, 650ms);
    --_edu-fs: var(--edu-font-size, 14px);
    --_edu-fs-sm: calc(var(--_edu-fs) - 1px);
    color: var(--_edu-text);
    font-family: var(--_edu-font);
    font-size: var(--_edu-fs);
  }

  :host([theme="light"]) {
    --_edu-text: var(--edu-text, #161d36);
    --_edu-muted: var(--edu-muted, #5c6685);
    --_edu-surface: var(--edu-surface, #ffffff);
    --_edu-surface-alt: var(--edu-surface-alt, #f0fdfa);
    --_edu-control-bg: var(--edu-control-bg, #f8fafc);
    --_edu-control-hover: var(--edu-control-hover, #ccfbf1);
    --_edu-border: var(--edu-border, #cbd5e1);
    --_edu-stage: var(--edu-stage, #f8fafc);
    --_edu-stage-fg: var(--edu-stage-fg, #0f172a);
    --_edu-stage-grid: var(--edu-stage-grid, rgba(15, 23, 42, 0.07));
    --_edu-stage-glow: var(--edu-stage-glow, rgba(20, 184, 166, 0.1));
    --_edu-accent: var(--edu-accent, #0d9488);
    --_edu-accent-bright: var(--edu-accent-bright, #0d9488);
    --_edu-accent-soft: var(--edu-accent-soft, #ccfbf1);
    --_edu-accent-text: var(--edu-accent-text, #0f766e);
    --_edu-on-accent: var(--edu-on-accent, #ffffff);
    --_edu-danger-fg: var(--edu-danger-fg, #991b1b);
    --_edu-focus: var(--edu-focus, #0284c7);
    --_edu-shadow: var(--edu-shadow, 0 8px 24px -8px rgba(15, 23, 42, 0.12));
  }

  :host([theme="projector"]) {
    --_edu-surface: var(--edu-surface, #ffffff);
    --_edu-surface-alt: var(--edu-surface-alt, #ecfeff);
    --_edu-control-bg: var(--edu-control-bg, #ffffff);
    --_edu-control-hover: var(--edu-control-hover, #ccfbf1);
    --_edu-border: var(--edu-border, #0f172a);
    --_edu-stage: var(--edu-stage, #ffffff);
    --_edu-stage-fg: var(--edu-stage-fg, #090d16);
    --_edu-stage-grid: var(--edu-stage-grid, rgba(15, 23, 42, 0.14));
    --_edu-stage-glow: var(--edu-stage-glow, transparent);
    --_edu-text: var(--edu-text, #090d16);
    --_edu-muted: var(--edu-muted, #1e293b);
    --_edu-accent: var(--edu-accent, #0f766e);
    --_edu-accent-bright: var(--edu-accent-bright, #0f766e);
    --_edu-accent-soft: var(--edu-accent-soft, #ccfbf1);
    --_edu-accent-text: var(--edu-accent-text, #115e59);
    --_edu-on-accent: var(--edu-on-accent, #ffffff);
    --_edu-accent-gradient: var(--edu-accent-gradient, var(--_edu-accent));
    --_edu-danger-fg: var(--edu-danger-fg, #7f1d1d);
    --_edu-focus: var(--edu-focus, #0369a1);
    --_edu-shadow: var(--edu-shadow, 0 0 0 2px #0f172a);
    --_edu-fs: var(--edu-font-size, 17px);
  }
`;

export const eduPrimitives = css`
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
    background: var(--_edu-control-bg);
    border: 1px solid var(--_edu-border);
  }
  .seg button {
    min-height: 30px;
    padding: 3px 10px;
    border-radius: 8px;
    border-color: transparent;
    background: transparent;
  }
  .divider {
    width: 1px;
    height: 22px;
    background: var(--_edu-border);
    margin: 0 2px;
  }
  button {
    appearance: none;
    font: inherit;
    font-size: var(--_edu-fs);
    font-weight: 500;
    min-height: 36px;
    padding: 5px 12px;
    border-radius: 10px;
    border: 1px solid var(--_edu-border);
    background: var(--_edu-control-bg);
    color: inherit;
    cursor: pointer;
    transition:
      background-color var(--_edu-feedback) ease,
      border-color var(--_edu-feedback) ease,
      color var(--_edu-feedback) ease,
      box-shadow var(--_edu-feedback) ease,
      transform 140ms var(--_edu-ease);
  }
  button:hover:not(:disabled):not([aria-pressed="true"]):not(.primary) {
    border-color: var(--_edu-accent-bright);
    background: var(--_edu-control-hover);
  }
  button:active:not(:disabled) {
    transform: translateY(1px) scale(0.98);
  }
  /* 选中态用实底；渐变只留给唯一主行动 .primary */
  button[aria-pressed="true"] {
    background: var(--_edu-accent-bright);
    color: var(--_edu-on-accent);
    border-color: var(--_edu-accent-bright);
    font-weight: 700;
  }
  button.primary {
    background: var(--_edu-accent-gradient);
    color: var(--_edu-on-accent);
    border-color: var(--_edu-accent-bright);
    font-weight: 700;
  }
  button.danger {
    background: var(--_edu-swap-soft);
    color: var(--_edu-danger-fg);
    border-color: var(--_edu-swap);
  }
  button:disabled {
    opacity: 0.42;
    cursor: not-allowed;
  }
  label.slider,
  .slider-field {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 4px 10px;
    min-height: 36px;
    border-radius: 10px;
    background: var(--_edu-control-bg);
    border: 1px solid var(--_edu-border);
    font-size: var(--_edu-fs-sm);
    font-weight: 500;
    color: var(--_edu-muted);
  }
  label.slider input[type="range"] {
    accent-color: var(--_edu-accent-bright);
  }
  .slider-field output {
    font-size: var(--_edu-fs-sm);
    font-weight: 700;
    color: var(--_edu-accent-text);
    min-width: 42px;
    text-align: right;
  }
  output {
    font-family: var(--_edu-mono);
    font-variant-numeric: tabular-nums;
    color: var(--_edu-text);
    font-weight: 600;
  }
  input[type="range"].edu-range {
    -webkit-appearance: none;
    appearance: none;
    width: 110px;
    height: 6px;
    border-radius: 999px;
    background: var(--_edu-accent-soft);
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
    border: 2px solid var(--_edu-surface);
  }
  input[type="range"].edu-range:disabled {
    opacity: 0.42;
    cursor: not-allowed;
  }
  .stage {
    background:
      radial-gradient(circle at 22% 14%, var(--_edu-stage-glow), transparent 46%),
      linear-gradient(var(--_edu-stage-grid) 1px, transparent 1px),
      linear-gradient(90deg, var(--_edu-stage-grid) 1px, transparent 1px),
      var(--_edu-stage);
    background-size: 100% 100%, 24px 24px, 24px 24px, 100% 100%;
    border-radius: 14px;
    border: 1px solid var(--_edu-border);
    padding: 14px;
    color: var(--_edu-stage-fg);
    overflow: hidden;
  }
  svg {
    display: block;
    width: 100%;
    height: auto;
  }
  .metrics {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
    gap: 8px;
  }
  .metric {
    background: var(--_edu-control-bg);
    border: 1px solid var(--_edu-border);
    border-radius: 10px;
    padding: 8px 10px;
    display: grid;
    gap: 2px;
  }
  .metric small {
    color: var(--_edu-muted);
    font-size: var(--_edu-fs-sm);
  }
  .status,
  .warn,
  .err {
    display: flex;
    flex-wrap: wrap;
    gap: 10px 16px;
    align-items: center;
    justify-content: space-between;
    padding: 10px 14px;
    border-radius: 10px;
    border: 1px solid var(--_edu-border);
    border-left: 4px solid var(--_edu-accent-bright);
    background: var(--_edu-control-bg);
    font-size: var(--_edu-fs);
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
  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: 10px 14px;
    align-items: center;
    font-size: var(--_edu-fs-sm);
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
    font-size: var(--_edu-fs-sm);
    font-weight: 600;
    color: var(--_edu-accent-text);
    background: var(--_edu-accent-soft);
    border: 1px solid var(--_edu-border);
    padding: 4px 10px;
    border-radius: 999px;
  }
`;

/** 组件默认样式：主题变量 + 交互规范 + 通用原语。 */
export const eduTheme = css`
  ${eduThemeVars}
  ${eduPrimitives}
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

export function registerEduElement(tag: string, ctor: CustomElementConstructor) {
  if (!customElements.get(tag)) customElements.define(tag, ctor);
}
