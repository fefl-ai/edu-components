import type { PhysicsForcesState } from "./forces-panel.ts";
import { css, html } from "lit";
import type { ForcesParams, ForcesResult } from "./forces.ts";

export const LAST_FRAME = 3;
const DEMO_CRITICAL_ANGLE = (Math.atan(0.5) * 180) / Math.PI;
export const DEMO_FRAMES: Array<{
  params: ForcesParams;
  title: string;
  detail: string;
}> = [
  {
    params: { massKg: 4, angleDeg: 20, staticFriction: 0.5, kineticFriction: 0.3 },
    title: "低于临界角：静摩擦按需取值",
    detail: "物块保持静止，f 与下滑分量平衡，并不等于 μsN。",
  },
  {
    params: {
      massKg: 4,
      angleDeg: DEMO_CRITICAL_ANGLE,
      staticFriction: 0.5,
      kineticFriction: 0.3,
    },
    title: "恰好达到临界角：最大静摩擦",
    detail: "θ = θc 时 f = mg sinθ = μsN，加速度仍为 0。",
  },
  {
    params: { massKg: 4, angleDeg: 35, staticFriction: 0.5, kineticFriction: 0.3 },
    title: "越过临界角：切换为滑动摩擦",
    detail: "摩擦由静摩擦需求值突变为 μkN，物块沿斜面下滑。",
  },
  {
    params: { massKg: 8, angleDeg: 35, staticFriction: 0.5, kineticFriction: 0.3 },
    title: "质量加倍对照：加速度不变",
    detail: "m 变为 2 倍时各力同比例增大，理想加速度保持不变。",
  },
];

export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

export function snap(value: number, limit: { min: number; max: number; step: number }) {
  const bounded = clamp(value, limit.min, limit.max);
  const steps = Math.round((bounded - limit.min) / limit.step);
  return Number(
    clamp(limit.min + steps * limit.step, limit.min, limit.max).toFixed(4),
  );
}

export function cloneState(state: PhysicsForcesState): PhysicsForcesState {
  return {
    mode: state.mode,
    frame: state.frame,
    params: { ...state.params },
  };
}

export function renderForcesMetrics(res: ForcesResult) {
  return html`<div class="metrics">
    <div class="metric normal">
      <small>支持力 N</small>
      <output data-forces-metric="normal" data-forces-value="normal">${res.normalN.toFixed(2)} N</output>
    </div>
    <div class="metric downslope">
      <small>下滑分量 mg sinθ</small>
      <output data-forces-metric="downslope" data-forces-value="downslope">${res.downslopeN.toFixed(2)} N</output>
    </div>
    <div class="metric max-static">
      <small>最大静摩擦 μsN</small>
      <output data-forces-metric="max-static" data-forces-value="max-static">${res.maxStaticFrictionN.toFixed(2)} N</output>
    </div>
    <div class="metric friction">
      <small>当前摩擦 f</small>
      <output data-forces-metric="friction" data-forces-value="friction">${res.frictionN.toFixed(2)} N</output>
    </div>
    <div class="metric acceleration">
      <small>加速度 a</small>
      <output data-forces-metric="acceleration" data-forces-value="acceleration">${res.accelerationMps2.toFixed(2)} m/s²</output>
    </div>
    <div class="metric critical">
      <small>临界角 θc</small>
      <output data-forces-metric="critical-angle" data-forces-value="critical-angle">${res.criticalAngleDeg.toFixed(1)}°</output>
    </div>
  </div>`;
}

export const forcesPanelStyles = css`
      * {
        box-sizing: border-box;
      }
      .panel {
        display: grid;
        gap: 10px;
        padding: 14px;
      }
      .topbar,
      .demo-bar,
      .toolbar,
      .toolbar-left,
      .toolbar-right {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px 12px;
      }
      .title-group {
        display: grid;
        gap: 2px;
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
        gap: 8px;
      }
      .control {
        display: grid;
        gap: 6px;
        min-width: 0;
        padding: 8px 10px;
        border: 1px solid var(--_edu-border);
        border-radius: 10px;
        background: var(--_edu-control-bg);
      }
      .control-head {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 8px;
        color: var(--_edu-muted);
        font-size: var(--_edu-fs-sm);
      }
      .control-head strong {
        color: var(--_edu-text);
        font-weight: 600;
      }
      .control input[type="range"] {
        width: 100%;
        min-width: 0;
        margin: 0;
        accent-color: var(--_edu-accent-bright);
        cursor: pointer;
      }
      .control input[type="range"]:disabled {
        opacity: 0.42;
        cursor: not-allowed;
      }
      .control output {
        color: var(--_edu-accent-text);
        font: 700 var(--_edu-fs-sm) var(--_edu-mono);
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
      }
      .toolbar {
        min-height: 36px;
      }
      .toolbar-left,
      .toolbar-right {
        justify-content: flex-start;
      }
      .legend {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px 10px;
        color: var(--_edu-muted);
        font-size: var(--_edu-fs-sm);
      }
      .legend-item {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        white-space: nowrap;
      }
      .legend-swatch {
        display: inline-block;
        width: 18px;
        height: 3px;
        border-radius: 999px;
        background: var(--_edu-accent-bright);
      }
      .legend-swatch.warn {
        background: var(--_edu-warn);
      }
      .legend-swatch.range {
        background: var(--_edu-range);
      }
      .legend-swatch.dashed {
        height: 0;
        border-radius: 0;
        border-top: 2px dashed var(--_edu-warn);
        background: transparent;
      }
      .fallback {
        padding: 2px 8px;
        border: 1px solid var(--_edu-warn);
        border-radius: 999px;
        color: var(--_edu-warn);
        background: var(--_edu-warn-soft);
        font-size: var(--_edu-fs-sm);
      }
      .demo-bar {
        padding: 7px 10px;
        border: 1px solid var(--_edu-border);
        border-radius: 10px;
        background: var(--_edu-control-bg);
      }
      .demo-copy {
        display: grid;
        gap: 1px;
        min-width: 0;
        flex: 1 1 320px;
      }
      .demo-copy strong {
        font-size: var(--_edu-fs-sm);
      }
      .demo-copy span {
        color: var(--_edu-muted);
        font-size: var(--_edu-fs-sm);
      }
      .stage-3d {
        position: relative;
        height: clamp(300px, 42vh, 440px);
        overflow: hidden;
        border: 1px solid var(--_edu-border);
        border-radius: 12px;
        background: var(--_edu-stage);
      }
      .stage-2d {
        padding: 6px 8px;
      }
      .forces-svg {
        display: block;
        width: 100%;
        height: clamp(300px, 36vh, 370px);
      }
      .svg-label {
        fill: var(--_edu-stage-fg);
        font: 700 13px var(--_edu-mono);
      }
      .svg-label.muted {
        fill: var(--_edu-muted);
        font-size: 12px;
        font-weight: 500;
      }
      .svg-inset-title {
        fill: var(--_edu-stage-fg);
        font: 700 13px var(--_edu-font);
      }
      .svg-inset-note {
        fill: var(--_edu-muted);
        font: 12px var(--_edu-mono);
      }
      .metrics {
        grid-template-columns: repeat(6, minmax(0, 1fr));
      }
      .metric {
        padding: 7px 9px;
        border-left: 3px solid var(--_edu-border);
      }
      .metric.normal {
        border-left-color: var(--_edu-accent-bright);
      }
      .metric.downslope {
        border-left-color: var(--_edu-warn);
      }
      .metric.max-static {
        border-left-color: var(--_edu-err);
      }
      .metric.friction {
        border-left-color: var(--_edu-range);
      }
      .metric.acceleration {
        border-left-color: var(--_edu-done);
      }
      .metric.critical {
        border-left-color: var(--_edu-muted);
      }
      .metric output {
        font-size: 14px;
      }
      .status,
      .warn {
        display: grid;
        grid-template-columns: minmax(0, 1.25fr) minmax(260px, 0.75fr);
        gap: 8px 14px;
        align-items: start;
      }
      .summary-wrap {
        display: grid;
        gap: 4px;
      }
      .tag {
        width: max-content;
        padding: 1px 8px;
        border: 1px solid var(--_edu-border);
        border-radius: 999px;
        color: var(--_edu-accent-text);
        background: var(--_edu-accent-soft);
        font-size: var(--_edu-fs-sm);
        font-weight: 700;
      }
      .warn .tag {
        color: var(--_edu-warn);
        border-color: var(--_edu-warn);
        background: var(--_edu-warn-soft);
      }
      .status[data-forces-critical="true"] .tag {
        color: var(--_edu-done);
        border-color: var(--_edu-done);
        background: var(--_edu-done-soft);
      }
      .counterexample {
        display: grid;
        gap: 2px;
        padding-left: 12px;
        border-left: 1px solid var(--_edu-border);
        color: var(--_edu-muted);
        font-size: var(--_edu-fs-sm);
        line-height: 1.4;
      }
      .counterexample strong {
        color: var(--_edu-text);
      }
      :host([data-classroom]) .panel {
        gap: 7px;
        padding: 10px 12px;
      }
      :host([data-classroom]) h2 {
        font-size: 22px;
      }
      :host([data-classroom]) .subtitle {
        display: none;
      }
      :host([data-classroom]) .controls {
        gap: 6px;
      }
      :host([data-classroom]) .control {
        gap: 3px;
        padding: 5px 8px;
      }
      :host([data-classroom]) .control-head {
        font-size: 15px;
      }
      :host([data-classroom]) .control output {
        font-size: 15px;
      }
      :host([data-classroom]) .stage-3d {
        height: 250px;
      }
      :host([data-classroom]) .forces-svg {
        height: 250px;
      }
      :host([data-classroom][mode="demo"]) .controls {
        display: none;
      }
      :host([data-classroom]) .metrics {
        gap: 6px;
      }
      :host([data-classroom]) .metric {
        padding: 5px 7px;
      }
      :host([data-classroom]) .metric small {
        font-size: 13px;
      }
      :host([data-classroom]) .metric output {
        font-size: 15px;
      }
      :host([data-classroom]) .status,
      :host([data-classroom]) .warn {
        gap: 4px 10px;
        padding: 7px 10px;
      }
      :host([data-classroom]) .status strong,
      :host([data-classroom]) .warn strong,
      :host([data-classroom]) .counterexample {
        font-size: 14px;
      }
      @container (max-width: 940px) {
        .controls {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
        .metrics {
          grid-template-columns: repeat(3, minmax(0, 1fr));
        }
        .status,
        .warn {
          grid-template-columns: 1fr;
        }
        .counterexample {
          padding-left: 0;
          padding-top: 6px;
          border-left: 0;
          border-top: 1px solid var(--_edu-border);
        }
        :host([data-classroom]) .metrics {
          grid-template-columns: repeat(6, minmax(0, 1fr));
        }
        :host([data-classroom]) .status,
        :host([data-classroom]) .warn {
          grid-template-columns: minmax(0, 1fr) minmax(250px, 0.72fr);
        }
        :host([data-classroom]) .counterexample {
          padding-top: 0;
          padding-left: 10px;
          border-top: 0;
          border-left: 1px solid var(--_edu-border);
        }
      }
      @container (max-width: 580px) {
        .controls {
          grid-template-columns: 1fr;
        }
        .metrics {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
        :host([data-classroom]) .metrics {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
        :host([data-classroom]) .status,
        :host([data-classroom]) .warn {
          grid-template-columns: 1fr;
        }
      }
`;
