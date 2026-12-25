import { css } from "lit";

export const blocksPanelStyles = css`
      * {
        box-sizing: border-box;
      }
      .panel-head {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px 14px;
      }
      .title-copy {
        display: grid;
        gap: 2px;
        min-width: 0;
      }
      .scene-title {
        font-size: 17px;
        line-height: 1.25;
      }
      .subtitle {
        color: var(--_edu-muted);
        font-size: var(--_edu-fs-sm);
        line-height: 1.4;
      }
      .demo-strip {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px 12px;
        padding: 8px 10px;
        border-radius: 10px;
        border: 1px solid var(--_edu-border);
        background: var(--_edu-accent-soft);
      }
      .demo-copy {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 4px 10px;
        min-width: 0;
      }
      .demo-copy strong {
        color: var(--_edu-text);
      }
      .demo-copy span {
        color: var(--_edu-muted);
        font-size: var(--_edu-fs-sm);
      }
      .workspace {
        display: grid;
        grid-template-columns: minmax(0, 1.48fr) minmax(310px, 0.82fr);
        gap: 12px;
        align-items: start;
      }
      .stage-column,
      .control-column {
        display: grid;
        gap: 10px;
        min-width: 0;
      }
      .stage-frame {
        position: relative;
        height: clamp(350px, 48vh, 560px);
        min-height: 310px;
        overflow: hidden;
        border-radius: 14px;
        border: 1px solid var(--_edu-border);
        background: var(--_edu-stage);
        box-shadow: var(--_edu-shadow);
      }
      .blocks-stage-host {
        width: 100%;
        height: 100%;
      }
      .stage-fallback {
        height: 100%;
        display: grid;
        place-items: center;
        padding: 20px;
        color: var(--_edu-muted);
        text-align: center;
      }
      .control-card {
        display: grid;
        gap: 8px;
        padding: 10px 12px;
        border-radius: 12px;
        border: 1px solid var(--_edu-border);
        background: var(--_edu-control-bg);
      }
      .control-head {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 6px 10px;
        color: var(--_edu-muted);
        font-size: var(--_edu-fs-sm);
      }
      .control-head strong {
        color: var(--_edu-text);
      }
      .tool-grid,
      .view-grid {
        display: grid;
        gap: 4px;
      }
      .tool-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      .view-grid {
        grid-template-columns: repeat(4, minmax(0, 1fr));
      }
      .button-row {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .button-row button {
        flex: 1 1 110px;
      }
      .projection-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 6px;
      }
      .projection-card {
        display: grid;
        gap: 5px;
        padding: 7px;
        min-width: 0;
        border-radius: 9px;
        border: 1px solid var(--_edu-border);
        background: var(--_edu-surface);
      }
      .projection-card[data-current="true"] {
        border-color: var(--_edu-accent-bright);
        background: var(--_edu-accent-soft);
      }
      .projection-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 4px;
        min-width: 0;
        font-size: var(--_edu-fs-sm);
      }
      .projection-head strong {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .projection-svg {
        display: block;
        width: 100%;
        height: auto;
        aspect-ratio: 1 / 1;
      }
      .mini-cell {
        fill: var(--_edu-control-bg);
        stroke: var(--_edu-border);
        stroke-width: 1;
      }
      .mini-cell.on {
        fill: var(--_edu-accent-soft);
        stroke: var(--_edu-accent-bright);
        stroke-width: 1.5;
      }
      .status .tag,
      .warn .tag,
      .err .tag {
        flex: none;
        padding: 2px 9px;
        border-radius: 999px;
        border: 1px solid currentColor;
        font-size: var(--_edu-fs-sm);
        font-weight: 800;
        color: var(--_edu-accent-text);
      }
      .status strong,
      .warn strong,
      .err strong {
        flex: 1 1 260px;
        line-height: 1.5;
      }
      :host([data-classroom]) .panel {
        padding: 10px 12px;
        gap: 8px;
      }
      :host([data-classroom]) .scene-title {
        font-size: 22px;
      }
      :host([data-classroom]) .subtitle,
      :host([data-classroom]) .demo-copy span {
        display: none;
      }
      :host([data-classroom]) .demo-strip {
        padding: 6px 8px;
      }
      :host([data-classroom]) .workspace {
        grid-template-columns: minmax(0, 1.55fr) minmax(300px, 0.78fr);
        gap: 10px;
      }
      :host([data-classroom]) .stage-column,
      :host([data-classroom]) .control-column {
        gap: 7px;
      }
      :host([data-classroom]) .stage-frame {
        height: min(46vh, 388px);
        min-height: 280px;
      }
      :host([data-classroom]) .control-card {
        padding: 7px 9px;
        gap: 6px;
      }
      :host([data-classroom]) .projection-card {
        padding: 5px;
        gap: 3px;
      }
      :host([data-classroom]) .projection-svg {
        width: min(100%, 78px);
        justify-self: center;
      }
      :host([data-classroom]) .status,
      :host([data-classroom]) .warn,
      :host([data-classroom]) .err {
        padding: 7px 10px;
      }
      @container (max-width: 900px) {
        .workspace {
          grid-template-columns: 1fr;
        }
        .stage-frame {
          height: clamp(300px, 52vh, 440px);
        }
      }
      @media (prefers-reduced-motion: reduce) {
        * {
          transition: none !important;
          animation: none !important;
        }
      }
`;
