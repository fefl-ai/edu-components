import { css } from "lit";

export const pendulumPanelStyles = css`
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
  .controls {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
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
  .demo-bar {
    padding: 10px 12px;
    border: 1px solid var(--_edu-border);
    border-radius: 12px;
    background:
      linear-gradient(90deg, var(--_edu-accent-soft), transparent 55%),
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
  button {
    white-space: nowrap;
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
    width: 16px;
    height: 3px;
    border-radius: 999px;
    background: var(--_edu-accent-bright);
  }
  .legend-swatch.amplitude {
    background: var(--_edu-warn, rgb(217 119 6));
  }
  .legend-swatch.vector {
    background: var(--_edu-accent-text);
  }
  .legend-swatch.muted {
    background: var(--_edu-muted);
  }
  .stage-3d {
    width: 100%;
    height: clamp(390px, 54vh, 500px);
    min-height: 390px;
    border: 1px solid var(--_edu-border);
    border-radius: 16px;
    overflow: hidden;
    background: var(--_edu-stage);
  }
  .stage-2d {
    padding: 8px;
  }
  .fallback-svg {
    width: 100%;
    height: auto;
    aspect-ratio: 1000 / 450;
    border-radius: 10px;
    overflow: hidden;
  }
  .metrics {
    grid-template-columns: repeat(6, minmax(0, 1fr));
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
  .energy {
    display: grid;
    gap: 8px;
    padding: 10px 12px;
    border: 1px solid var(--_edu-border);
    border-radius: 12px;
    background: var(--_edu-control-bg);
  }
  .energy-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 4px 12px;
    color: var(--_edu-muted);
    font-size: var(--_edu-fs-sm);
  }
  .energy-head strong {
    color: var(--_edu-text);
    font-weight: 650;
  }
  .energy-track {
    display: flex;
    height: 10px;
    overflow: hidden;
    border-radius: 999px;
    background: var(--_edu-border);
  }
  .energy-kinetic {
    background: var(--_edu-accent-bright);
    transition: width 50ms linear;
  }
  .energy-potential {
    background: var(--_edu-warn, rgb(217 119 6));
    transition: width 50ms linear;
  }
  .energy-key {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 4px 16px;
    font-size: var(--_edu-fs-sm);
    color: var(--_edu-muted);
  }
  .energy-key b {
    color: var(--_edu-text);
    font-family: var(--_edu-mono);
    font-variant-numeric: tabular-nums;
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
  @container (min-width: 860px) {
    .panel {
      grid-template-columns: minmax(0, 1fr) minmax(375px, 36%);
      grid-template-areas:
        "head head"
        "demo demo"
        "toolbar toolbar"
        "stage controls"
        "stage metrics"
        "stage energy"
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
      min-height: 390px;
      position: relative;
    }
    [data-edu-3d],
    .fallback-svg {
      position: absolute;
      inset: 0;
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
    .control-head {
      flex-wrap: wrap;
      gap: 2px;
    }
    .metrics {
      grid-area: metrics;
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
    .metric {
      padding: 7px 8px;
    }
    .energy {
      grid-area: energy;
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
      gap: 8px;
      padding: 8px;
    }
    :host([data-classroom])
      :is(.note, .status, .legend, .topbar, .control-limits, .demo-copy span) {
      display: none;
    }
    :host([data-classroom]) .stage-3d,
    :host([data-classroom]) .stage-2d {
      min-height: clamp(320px, 48vh, 520px);
    }
    :host([data-classroom]) .control-head output {
      font-size: 15px;
    }
    :host([data-classroom]) .demo-bar {
      padding: 4px 8px;
    }
  }
  @container (max-width: 859px) {
    .metrics {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
  @container (max-width: 680px) {
    .panel {
      padding: 12px;
    }
    .controls {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .stage-3d {
      height: 420px;
      min-height: 420px;
    }
  }
  @container (max-width: 460px) {
    .metrics {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .stage-3d {
      height: 390px;
      min-height: 390px;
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
  @container (max-width: 330px) {
    .controls {
      grid-template-columns: 1fr;
    }
  }
`;
