import { css } from "lit";

export const fieldPanelStyles = css`
  * {
    box-sizing: border-box;
  }
  :host {
    display: block;
    container-type: inline-size;
  }
  .panel {
    display: grid;
    gap: 12px;
    padding: 16px;
  }
  .topbar,
  .demo-bar,
  .toolbar,
  .toolbar-left,
  .toolbar-right,
  .legend {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 12px;
  }
  .title-group {
    display: grid;
    gap: 3px;
    min-width: 0;
  }
  h2 {
    margin: 0;
    font-size: 20px;
    line-height: 1.2;
    letter-spacing: 0;
  }
  .subtitle {
    color: var(--_edu-muted);
    font-size: var(--_edu-fs-sm);
    line-height: 1.45;
  }
  .group {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }
  .seg {
    display: inline-flex;
    flex-wrap: wrap;
    gap: 3px;
  }
  button {
    white-space: nowrap;
  }
  .controls {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 9px;
  }
  .control {
    display: grid;
    gap: 7px;
    align-content: start;
    padding: 10px 12px;
    border: 1px solid var(--_edu-border);
    border-radius: 12px;
    background: var(--_edu-control-bg);
    transition:
      border-color 160ms ease,
      background-color 160ms ease;
  }
  .control:focus-within {
    border-color: var(--_edu-accent-bright);
  }
  .control.direction {
    grid-column: 1 / -1;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 4px 12px;
  }
  .control-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
    color: var(--_edu-muted);
    font-size: var(--_edu-fs-sm);
  }
  .control-head output {
    font-size: var(--_edu-fs);
    color: var(--_edu-accent-text);
    white-space: nowrap;
  }
  .control input[type="range"] {
    width: 100%;
    min-width: 0;
    margin: 2px 0;
    accent-color: var(--_edu-accent-bright);
  }
  .control-limits {
    display: flex;
    justify-content: space-between;
    color: var(--_edu-muted);
    font-family: var(--_edu-mono);
    font-size: 10px;
    opacity: 0.72;
  }
  .direction-copy {
    display: grid;
    gap: 2px;
    min-width: 0;
  }
  .direction-copy strong {
    font-size: var(--_edu-fs-sm);
    color: var(--_edu-text);
    font-weight: 650;
  }
  .direction-copy span {
    color: var(--_edu-muted);
    font-size: var(--_edu-fs-sm);
    line-height: 1.35;
  }
  .direction-options button[aria-pressed="true"] {
    color: var(--_edu-on-accent);
    border-color: color-mix(in srgb, var(--_edu-warn) 64%, var(--_edu-border));
  }
  .demo-bar {
    padding: 10px 12px;
    border: 1px solid var(--_edu-border);
    border-radius: 12px;
    background:
      linear-gradient(90deg, var(--_edu-accent-soft), transparent 58%),
      var(--_edu-control-bg);
  }
  .demo-copy {
    display: grid;
    gap: 2px;
    min-width: 180px;
    flex: 1;
  }
  .demo-copy strong {
    font-size: var(--_edu-fs);
  }
  .demo-copy span {
    color: var(--_edu-muted);
    font-size: var(--_edu-fs-sm);
    line-height: 1.45;
  }
  .preset {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 34px;
    padding: 4px 10px;
    font-size: var(--_edu-fs-sm);
  }
  .preset::before {
    content: "";
    width: 7px;
    height: 7px;
    border-radius: 999px;
    background: currentColor;
    opacity: 0.62;
  }
  .legend {
    justify-content: flex-start;
    font-size: var(--_edu-fs-sm);
    color: var(--_edu-muted);
  }
  .legend-item {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    white-space: nowrap;
  }
  .legend-swatch {
    width: 17px;
    height: 3px;
    border-radius: 999px;
    background: var(--_edu-accent-text);
  }
  .legend-swatch.current {
    background: var(--_edu-warn);
  }
  .legend-swatch.radial {
    background: repeating-linear-gradient(
      90deg,
      var(--_edu-muted) 0 4px,
      transparent 4px 7px
    );
  }
  .stage-3d {
    position: relative;
    width: 100%;
    height: clamp(420px, 56vh, 560px);
    min-height: 420px;
    border: 1px solid var(--_edu-border);
    border-radius: 16px;
    overflow: hidden;
    background: var(--_edu-stage);
  }
  [data-edu-3d] {
    position: absolute;
    inset: 0;
  }
  .stage-2d {
    min-height: 0;
    border: 1px solid var(--_edu-border);
    border-radius: 16px;
    overflow: hidden;
    background: var(--_edu-stage);
  }
  .fallback-svg {
    display: block;
    width: 100%;
    height: auto;
    aspect-ratio: 1100 / 540;
  }
  .metrics {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
  .metric {
    min-width: 0;
    gap: 3px;
  }
  .metric small {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .metric output {
    font-size: var(--_edu-fs);
    white-space: nowrap;
  }
  .metric.accent {
    border-color: color-mix(
      in srgb,
      var(--_edu-accent-bright) 55%,
      var(--_edu-border)
    );
    background:
      linear-gradient(150deg, var(--_edu-accent-soft), transparent 78%),
      var(--_edu-control-bg);
  }
  .metric.accent output {
    color: var(--_edu-accent-text);
  }
  .compare {
    display: grid;
    gap: 8px;
    padding: 10px 12px;
    border: 1px solid var(--_edu-border);
    border-radius: 12px;
    background: var(--_edu-control-bg);
  }
  .compare-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 4px 12px;
    color: var(--_edu-muted);
    font-size: var(--_edu-fs-sm);
  }
  .compare-head strong {
    color: var(--_edu-text);
    font-weight: 650;
  }
  .compare-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }
  .compare-card {
    display: grid;
    gap: 2px;
    padding: 8px 10px;
    border: 1px solid var(--_edu-border);
    border-radius: 10px;
    background: color-mix(in srgb, var(--_edu-control-bg) 80%, transparent);
    opacity: 0.78;
  }
  .compare-card[data-active="true"] {
    opacity: 1;
    border-color: color-mix(
      in srgb,
      var(--_edu-accent-bright) 68%,
      var(--_edu-border)
    );
    background:
      linear-gradient(145deg, var(--_edu-accent-soft), transparent 82%),
      var(--_edu-control-bg);
  }
  .compare-card span {
    color: var(--_edu-muted);
    font-size: var(--_edu-fs-sm);
  }
  .compare-card strong {
    font-family: var(--_edu-mono);
    font-size: var(--_edu-fs);
    font-variant-numeric: tabular-nums;
  }
  .compare-card small {
    color: var(--_edu-muted);
    font-size: 11px;
  }
  .timeline {
    display: grid;
    grid-template-columns: auto minmax(140px, 1fr) auto;
    align-items: center;
    gap: 10px;
    padding: 9px 12px;
    border: 1px solid var(--_edu-border);
    border-radius: 12px;
    background: var(--_edu-control-bg);
  }
  .timeline-label {
    color: var(--_edu-muted);
    font-size: var(--_edu-fs-sm);
  }
  .timeline input {
    width: 100%;
    min-width: 0;
    accent-color: var(--_edu-accent-bright);
  }
  .timeline output {
    min-width: 76px;
    text-align: right;
    color: var(--_edu-accent-text);
  }
  .status {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 4px 12px;
    padding: 9px 12px;
    border: 1px solid var(--_edu-border);
    border-radius: 12px;
    background: var(--_edu-control-bg);
    font-size: var(--_edu-fs-sm);
    line-height: 1.45;
  }
  .status strong {
    color: var(--_edu-text);
  }
  .note {
    margin: 0;
    color: var(--_edu-muted);
    font-size: var(--_edu-fs-sm);
    line-height: 1.6;
  }
  .note strong {
    color: var(--_edu-text);
  }
  @container (min-width: 880px) {
    .panel {
      grid-template-columns: minmax(0, 1fr) minmax(380px, 36%);
      grid-template-areas:
        "head head"
        "demo demo"
        "toolbar toolbar"
        "stage controls"
        "stage metrics"
        "stage compare"
        "time time"
        "legend legend"
        "status status"
        "note note";
      gap: 9px 14px;
    }
    .topbar {
      grid-area: head;
    }
    .demo-bar {
      grid-area: demo;
    }
    .toolbar {
      grid-area: toolbar;
    }
    .stage-3d,
    .stage-2d {
      grid-area: stage;
      height: auto;
      min-height: 430px;
      position: relative;
    }
    .fallback-svg {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
    }
    .controls {
      grid-area: controls;
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .control {
      gap: 3px;
      padding: 7px 9px;
    }
    .control.direction {
      grid-column: 1 / -1;
    }
    .control-head {
      flex-wrap: wrap;
      gap: 2px;
    }
    .metrics {
      grid-area: metrics;
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .metric {
      padding: 7px 8px;
    }
    .compare {
      grid-area: compare;
    }
    .timeline {
      grid-area: time;
    }
    .legend {
      grid-area: legend;
    }
    .status {
      grid-area: status;
    }
    .note {
      grid-area: note;
    }
    :host([data-classroom]) .panel {
      gap: 6px;
      padding: 6px;
    }
    :host([data-classroom])
      :is(.note, .status, .legend, .topbar, .control-limits, .demo-copy span) {
      display: none;
    }
    :host([data-classroom]) .stage-3d,
    :host([data-classroom]) .stage-2d {
      min-height: clamp(300px, 45vh, 500px);
    }
    :host([data-classroom]) .control-head output {
      font-size: 15px;
    }
    :host([data-classroom]) .demo-bar {
      padding: 3px 8px;
    }
    :host([data-classroom]) .compare {
      padding: 6px 8px;
    }
    :host([data-classroom]) .compare-card {
      padding: 4px 7px;
    }
    :host([data-classroom]) .control {
      padding: 5px 8px;
    }
    :host([data-classroom]) .metric {
      padding: 5px 7px;
    }
    :host([data-classroom]) .timeline {
      padding: 6px 10px;
    }
  }
  @container (max-width: 879px) {
    .metrics {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
  @container (max-width: 680px) {
    .panel {
      padding: 12px;
    }
    .controls {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .control.direction {
      grid-column: 1 / -1;
    }
    .stage-3d {
      height: 410px;
      min-height: 410px;
    }
  }
  @container (max-width: 460px) {
    .panel {
      gap: 10px;
      padding: 10px;
    }
    .controls {
      grid-template-columns: 1fr;
    }
    .control.direction {
      grid-column: auto;
      grid-template-columns: 1fr;
      align-items: start;
    }
    .metrics {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .stage-3d {
      height: 380px;
      min-height: 380px;
    }
    .compare-grid {
      grid-template-columns: 1fr;
    }
    .timeline {
      grid-template-columns: minmax(0, 1fr) auto;
    }
    .timeline-label {
      grid-column: 1 / -1;
    }
    .toolbar-right {
      width: 100%;
      justify-content: flex-start;
    }
  }
`;
