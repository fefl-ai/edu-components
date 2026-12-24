import { LitElement, css, html, svg } from "lit";
import { PlaybackController } from "@cleverfengliang/core/playback";
import { withErrorCard } from "@cleverfengliang/core/error-card";
import { rangeError } from "@cleverfengliang/core/errors";
import { mathTokensStyles, registerMathElement } from "./tokens.ts";
import { validateMathInput, type MathComponentInput } from "./contracts.ts";
import {
  applyBlockEdit,
  BLOCKS_CUBE_MAX,
  BLOCKS_DEFAULT_CUBES,
  BLOCKS_DEMO_FRAME_MAX,
  evaluateBlocks,
  validateBlockCubes,
  type BlocksCube,
  type BlocksEditAction,
  type BlocksParams,
  type BlocksResult,
  type BlocksView2D,
} from "./blocks.ts";
import type {
  Blocks3DStage,
  BlocksStageView,
} from "./blocks-3d.ts";

export interface MathBlocksState {
  mode: "interactive" | "demo";
  frame: number;
  params: BlocksParams;
}

export type MathBlocksInput = MathComponentInput<"edu-math-blocks">;

const DEFAULT_PARAMS: BlocksParams = {
  cubes: BLOCKS_DEFAULT_CUBES.map((cube) => ({ ...cube })),
};

const DEMO_STEPS = [
  { label: "原物", detail: "先观察完整搭法。" },
  { label: "正视", detail: "沿 y 轴投影到 xz 平面。" },
  { label: "侧视", detail: "沿 x 轴投影到 yz 平面。" },
  { label: "俯视", detail: "沿 z 轴投影到 xy 平面。" },
] as const;

const LAST_DEMO_FRAME = BLOCKS_DEMO_FRAME_MAX;
const GRID_LENGTH = 4;
const DEMO_VIEWS: readonly BlocksStageView[] = [
  "overview",
  "front",
  "side",
  "top",
];
const VIEW_INDEX: Record<BlocksStageView, number> = {
  overview: 0,
  front: 1,
  side: 2,
  top: 3,
};

function cloneCube(cube: BlocksCube): BlocksCube {
  return { x: cube.x, y: cube.y, z: cube.z };
}

function cloneCubes(cubes: readonly BlocksCube[]): BlocksCube[] {
  return cubes.map(cloneCube);
}

function cloneParams(params: BlocksParams): BlocksParams {
  return { cubes: cloneCubes(params.cubes) };
}

function cloneState(state: MathBlocksState): MathBlocksState {
  return {
    mode: state.mode,
    frame: state.frame,
    params: cloneParams(state.params),
  };
}

function clampInteger(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(value)));
}

function projectionLabel(view: BlocksView2D): string {
  if (view === "front") return "正视";
  if (view === "side") return "侧视";
  return "俯视";
}

interface PendingEdit {
  action: BlocksEditAction;
  cube: BlocksCube;
  candidate: BlocksCube[];
}

export class MathBlocksPanel extends withErrorCard(LitElement) {
  static styles = [
    mathTokensStyles,
    css`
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
    `,
  ];

  static properties = {
    mode: { type: String, reflect: true },
    frame: { state: true },
    cubes: { state: true },
    previewEdit: { state: true },
    tool: { state: true },
    viewKind: { state: true },
    projection: { state: true },
    hideOriginal: { state: true },
    webglFailed: { state: true },
  };

  declare mode: "interactive" | "demo";
  declare frame: number;
  declare cubes: BlocksCube[];
  declare previewEdit: PendingEdit | null;
  declare tool: BlocksEditAction;
  declare viewKind: BlocksStageView;
  declare projection: BlocksView2D;
  declare hideOriginal: boolean;
  declare webglFailed: boolean;

  private source: MathBlocksInput | null = null;
  private baseline: MathBlocksState = {
    mode: "interactive",
    frame: 0,
    params: cloneParams(DEFAULT_PARAMS),
  };
  private seq = 0;
  private waitingForHost = false;
  private pendingFrame: number | null = null;
  private stage?: Blocks3DStage;
  private stageLoading = false;
  private stageGeneration = 0;
  private themeObs?: MutationObserver;
  private lastCubesKey = "";
  private lastStageView?: number;
  private playback = new PlaybackController(this, {
    tick: () => this.advanceDemo(),
  });

  constructor() {
    super();
    this.mode = "interactive";
    this.frame = 0;
    this.cubes = cloneCubes(DEFAULT_PARAMS.cubes);
    this.previewEdit = null;
    this.tool = "add";
    this.viewKind = "overview";
    this.projection = "front";
    this.hideOriginal = false;
    this.webglFailed = false;
  }

  private get controlled() {
    return !!this.source?.state;
  }

  get playing() {
    return this.playback.playing || this.waitingForHost;
  }

  private get displayCubes(): BlocksCube[] {
    return this.previewEdit?.candidate ?? this.cubes;
  }

  private get desiredProjection(): BlocksView2D {
    if (this.mode === "demo") {
      if (this.frame === 1) return "front";
      if (this.frame === 2) return "side";
      if (this.frame === 3) return "top";
    }
    return this.projection;
  }

  private get showProjection(): boolean {
    if (this.mode === "interactive") return true;
    return this.frame > 0 || this.hideOriginal;
  }

  private get desiredView(): BlocksStageView {
    if (this.mode === "demo") {
      return DEMO_VIEWS[clampInteger(this.frame, 0, LAST_DEMO_FRAME)];
    }
    return this.viewKind;
  }

  private emit(
    kind: "intent" | "change" | "error",
    action: string,
    payload: unknown,
  ) {
    this.dispatchEvent(
      new CustomEvent(`edu:${kind}`, {
        bubbles: true,
        composed: true,
        detail: {
          version: 1,
          id: this.source?.id ?? this.id ?? "edu-math-blocks",
          kind: this.localName,
          seq: ++this.seq,
          action,
          payload,
        },
      }),
    );
  }

  snapshot(): MathBlocksState {
    return {
      mode: this.mode,
      frame: this.frame,
      params: { cubes: cloneCubes(this.cubes) },
    };
  }

  set input(value: MathBlocksInput) {
    const err = validateMathInput(value, this.localName);
    if (err) {
      if (this.waitingForHost) this.pause();
      this.stage?.cancelInteraction();
      this.clearPending();
      this.emit("error", "validate", err);
      return;
    }

    const params = cloneParams(
      (value.state?.params ?? value.data) as BlocksParams,
    );
    const range = validateBlockCubes(params.cubes, "data.cubes");
    if (range) {
      if (this.waitingForHost) this.pause();
      this.stage?.cancelInteraction();
      this.clearPending();
      this.emit("error", "range", range);
      return;
    }

    const nextMode = value.state?.mode ?? value.config.mode ?? "interactive";
    const nextFrame = value.state?.frame ?? 0;
    if (
      !Number.isInteger(nextFrame) ||
      nextFrame < 0 ||
      nextFrame > LAST_DEMO_FRAME
    ) {
      if (this.waitingForHost) this.pause();
      this.emit(
        "error",
        "validate",
        rangeError(
          "state.frame",
          `须为 0–${LAST_DEMO_FRAME} 的整数`,
          {
            expected: { min: 0, max: LAST_DEMO_FRAME },
            received: nextFrame,
            hint: "把 state.frame 调整为演示步骤 0–3",
          },
        ),
      );
      return;
    }

    const continuingControlledPlay =
      this.waitingForHost &&
      !!value.state &&
      this.pendingFrame === nextFrame &&
      nextMode === "demo";
    if (!continuingControlledPlay) {
      this.pause();
      this.stage?.cancelInteraction();
      this.clearPending();
    } else {
      this.waitingForHost = false;
      this.pendingFrame = null;
    }

    if (!this.source) {
      this.baseline = {
        mode: nextMode,
        frame: nextFrame,
        params: cloneParams(params),
      };
    }

    this.source = structuredClone(value);
    this.mode = nextMode;
    this.frame = nextFrame;
    this.cubes = params.cubes;
    this.previewEdit = null;

    if (continuingControlledPlay) {
      if (nextFrame < LAST_DEMO_FRAME) this.playback.play();
      else this.requestUpdate();
    }
  }

  private clearPending() {
    if (this.previewEdit) this.previewEdit = null;
  }

  private cancelPendingEdit() {
    if (!this.previewEdit) return;
    this.previewEdit = null;
    this.requestUpdate();
  }

  private commit(action: string, next: MathBlocksState): boolean {
    if (
      !Number.isInteger(next.frame) ||
      next.frame < 0 ||
      next.frame > LAST_DEMO_FRAME
    ) {
      this.emit(
        "error",
        action,
        rangeError("frame", `须为 0–${LAST_DEMO_FRAME} 的整数`, {
          expected: { min: 0, max: LAST_DEMO_FRAME },
          received: next.frame,
          hint: "把 frame 调整为演示步骤 0–3",
        }),
      );
      return false;
    }

    const range = validateBlockCubes(
      next.params.cubes,
      "params.cubes",
    );
    if (range) {
      this.emit("error", action, range);
      return false;
    }
    try {
      evaluateBlocks(next.params);
    } catch (error) {
      this.emit(
        "error",
        action,
        rangeError(
          "params",
          error instanceof Error ? error.message : "积木参数无效",
          {
            received: next.params,
            hint: "检查 cubes 是否为 1–24 个 0–3 格点上的不重复整数坐标",
          },
        ),
      );
      return false;
    }

    this.clearEduError();
    if (this.controlled) {
      this.emit("intent", action, cloneState(next));
      return true;
    }

    this.mode = next.mode;
    this.frame = next.frame;
    this.cubes = cloneCubes(next.params.cubes);
    this.previewEdit = null;
    this.emit("change", action, this.snapshot());
    return true;
  }

  private commitEdit(
    action: string,
    nextCubes: readonly BlocksCube[],
  ): boolean {
    this.pause();
    return this.commit(action, {
      mode: "interactive",
      frame: 0,
      params: { cubes: cloneCubes(nextCubes) },
    });
  }

  private setWaitingForHost(frame: number | null) {
    if (
      this.pendingFrame === frame &&
      this.waitingForHost === (frame !== null)
    ) {
      return;
    }
    this.pendingFrame = frame;
    this.waitingForHost = frame !== null;
    this.requestUpdate();
  }

  private advanceDemo(): boolean {
    if (this.mode !== "demo" || this.frame >= LAST_DEMO_FRAME) return false;
    const nextFrame = this.frame + 1;
    const next: MathBlocksState = {
      mode: "demo",
      frame: nextFrame,
      params: { cubes: cloneCubes(this.cubes) },
    };
    if (this.controlled) {
      this.setWaitingForHost(nextFrame);
      this.emit("intent", "seek", cloneState(next));
      return false;
    }
    this.commit("seek", next);
    return nextFrame < LAST_DEMO_FRAME;
  }

  setMode(mode: "interactive" | "demo") {
    if (
      (mode !== "interactive" && mode !== "demo") ||
      mode === this.mode
    ) {
      return;
    }
    this.pause();
    this.stage?.cancelInteraction();
    this.clearPending();
    this.commit("mode", {
      mode,
      frame: 0,
      params: { cubes: cloneCubes(this.cubes) },
    });
  }

  seek(frame: number) {
    if (!Number.isFinite(frame) || this.mode !== "demo") return;
    this.pause();
    this.commit("seek", {
      mode: "demo",
      frame: clampInteger(frame, 0, LAST_DEMO_FRAME),
      params: { cubes: cloneCubes(this.cubes) },
    });
  }

  play() {
    if (this.mode !== "demo" || !this.isConnected || this.playing) return;
    if (this.controlled) {
      if (this.frame >= LAST_DEMO_FRAME) {
        this.setWaitingForHost(0);
        this.emit("intent", "seek", {
          mode: "demo",
          frame: 0,
          params: { cubes: cloneCubes(this.cubes) },
        });
        return;
      }
      this.playback.play();
      return;
    }
    if (this.frame >= LAST_DEMO_FRAME) this.seek(0);
    this.playback.play();
  }

  pause() {
    this.playback.pause();
    if (this.waitingForHost || this.pendingFrame !== null) {
      this.waitingForHost = false;
      this.pendingFrame = null;
      this.requestUpdate();
    }
  }

  reset() {
    this.pause();
    this.stage?.cancelInteraction();
    this.clearPending();
    if (this.controlled) {
      this.emit("intent", "reset", cloneState(this.baseline));
      return;
    }
    this.commit("reset", cloneState(this.baseline));
  }

  setTool(tool: BlocksEditAction) {
    if (this.mode !== "interactive" || tool === this.tool) return;
    this.tool = tool;
  }

  selectView(view: BlocksStageView) {
    if (this.mode !== "interactive") return;
    this.viewKind = view;
    if (view !== "overview") this.projection = view;
    const index = VIEW_INDEX[view];
    this.lastStageView = index;
    this.stage?.focusView(view);
    this.requestUpdate();
  }

  resetView() {
    if (this.mode !== "interactive") return;
    this.viewKind = "overview";
    this.lastStageView = 0;
    this.stage?.focusView("overview");
    this.requestUpdate();
  }

  toggleHideOriginal() {
    this.hideOriginal = !this.hideOriginal;
    this.requestUpdate();
  }

  private readonly onStagePreview = (
    action: BlocksEditAction,
    cube: BlocksCube,
  ): boolean => {
    if (this.mode !== "interactive") return false;
    const result = applyBlockEdit(this.cubes, action, cube);
    if (!result.ok) {
      if (result.error) this.emit("error", "edit", result.error);
      return false;
    }
    this.clearEduError();
    this.previewEdit = {
      action,
      cube: cloneCube(cube),
      candidate: result.cubes,
    };
    this.requestUpdate();
    return true;
  };

  private readonly onStageCommit = (
    action: BlocksEditAction,
    cube: BlocksCube,
  ) => {
    const pending = this.previewEdit;
    if (!pending) return;
    if (
      pending.action !== action ||
      pending.cube.x !== cube.x ||
      pending.cube.y !== cube.y ||
      pending.cube.z !== cube.z
    ) {
      this.cancelPendingEdit();
      return;
    }
    this.previewEdit = null;
    this.commitEdit(action, pending.candidate);
  };

  private readonly onStageCancel = () => {
    this.cancelPendingEdit();
  };

  private readonly cancelOnWindowBlur = () => {
    this.cancelPendingEdit();
  };

  private readonly cancelOnEscape = (event: KeyboardEvent) => {
    if (event.key === "Escape") this.cancelPendingEdit();
  };

  private stageTheme(): "dark" | "light" | "projector" {
    const theme = this.getAttribute("theme");
    return theme === "light" || theme === "projector" ? theme : "dark";
  }

  private ensureStage() {
    if (
      this.stage ||
      this.stageLoading ||
      this.webglFailed ||
      !this.isConnected
    ) {
      return;
    }
    const host = this.renderRoot.querySelector<HTMLElement>(
      "[data-blocks-stage]",
    );
    if (!host) return;
    this.stageLoading = true;
    const generation = ++this.stageGeneration;
    void import("./blocks-3d.ts")
      .then(({ Blocks3DStage }) => {
        if (generation !== this.stageGeneration || !this.isConnected) return;
        const currentHost = this.renderRoot.querySelector<HTMLElement>(
          "[data-blocks-stage]",
        );
        if (!currentHost) return;
        try {
          this.stage = new Blocks3DStage(
            currentHost,
            this.stageTheme(),
            {
              onCubePreview: this.onStagePreview,
              onCubeCommit: this.onStageCommit,
              onCubeCancel: this.onStageCancel,
            },
          );
        } catch {
          this.webglFailed = true;
          return;
        }
        this.lastCubesKey = "";
        this.lastStageView = undefined;
        this.syncStage();
      })
      .catch(() => {
        if (generation === this.stageGeneration) {
          this.webglFailed = true;
        }
      })
      .finally(() => {
        if (generation === this.stageGeneration) {
          this.stageLoading = false;
        }
      });
  }

  private syncStage() {
    if (!this.stage) return;
    const cubes = this.displayCubes;
    const key = JSON.stringify(cubes);
    if (key !== this.lastCubesKey) {
      this.stage.setData(cubes);
      this.lastCubesKey = key;
    }
    this.stage.setProjection(
      this.showProjection ? this.desiredProjection : null,
    );
    this.stage.setOriginalVisible(!this.hideOriginal);
    this.stage.setTool(this.tool);
    this.stage.setPickingEnabled(this.mode === "interactive");

    const desiredView = this.desiredView;
    const desiredIndex = VIEW_INDEX[desiredView];
    if (desiredIndex !== this.lastStageView) {
      this.lastStageView = desiredIndex;
      this.stage.focusView(desiredView, desiredIndex === 0 ? 760 : 680);
    }
  }

  protected firstUpdated() {
    this.ensureStage();
  }

  protected updated() {
    this.ensureStage();
    this.syncStage();
  }

  connectedCallback() {
    super.connectedCallback();
    if (!this.themeObs) {
      this.themeObs = new MutationObserver(() => {
        this.stage?.setTheme(this.stageTheme());
      });
      this.themeObs.observe(this, {
        attributes: true,
        attributeFilter: ["theme"],
      });
    }
    window.addEventListener("blur", this.cancelOnWindowBlur);
    window.addEventListener("keydown", this.cancelOnEscape);
    void this.updateComplete.then(() => this.ensureStage());
  }

  disconnectedCallback() {
    window.removeEventListener("blur", this.cancelOnWindowBlur);
    window.removeEventListener("keydown", this.cancelOnEscape);
    this.stageGeneration += 1;
    this.stageLoading = false;
    this.themeObs?.disconnect();
    this.themeObs = undefined;
    this.pause();
    this.previewEdit = null;
    this.stage?.dispose();
    this.stage = undefined;
    this.lastCubesKey = "";
    this.lastStageView = undefined;
    super.disconnectedCallback();
  }

  private projectionCard(
    view: BlocksView2D,
    result: BlocksResult,
    current: BlocksView2D | null,
  ) {
    const occupied = new Set<string>();
    if (view === "front") {
      result.front.forEach((cell) => occupied.add(`${cell.x},${cell.z}`));
    } else if (view === "side") {
      result.side.forEach((cell) => occupied.add(`${cell.y},${cell.z}`));
    } else {
      result.top.forEach((cell) => occupied.add(`${cell.x},${cell.y}`));
    }
    const count = result.counts[view];
    const label = projectionLabel(view);
    return html`
      <div
        class="projection-card"
        data-blocks-projection=${view}
        data-current=${String(current === view)}
      >
        <div class="projection-head">
          <strong>${label}</strong>
          <output data-blocks-count=${view}>${count}</output>
        </div>
        <svg
          class="projection-svg"
          data-blocks-grid=${view}
          viewBox="0 0 64 64"
          role="img"
          aria-label=${`${label}投影占据 ${count} 格`}
        >
          ${Array.from({ length: GRID_LENGTH }, (_, row) =>
            Array.from({ length: GRID_LENGTH }, (_, column) => {
              const vertical = GRID_LENGTH - 1 - row;
              const key = `${column},${vertical}`;
              return svg`
                <rect
                  class=${occupied.has(key) ? "mini-cell on" : "mini-cell"}
                  data-blocks-cell=${key}
                  x=${column * 16 + 2}
                  y=${row * 16 + 2}
                  width="12"
                  height="12"
                  rx="2"
                />
              `;
            }),
          )}
        </svg>
      </div>
    `;
  }

  render() {
    const result = evaluateBlocks({ cubes: this.displayCubes });
    const demoStage =
      this.mode === "demo"
        ? DEMO_STEPS[clampInteger(this.frame, 0, LAST_DEMO_FRAME)]
        : null;
    const activeProjection = this.showProjection
      ? this.desiredProjection
      : null;
    const activeView = this.desiredView;
    const hiddenCopy =
      this.hideOriginal && activeProjection
        ? `原物已隐藏，仅显示${projectionLabel(activeProjection)}投影轮廓。`
        : `三视图格数均不超过 ${result.counts.cubes} 块方块。`;
    const previewCopy = this.previewEdit
      ? `正在预览${this.previewEdit.action === "add" ? "添加" : "移除"} (${this.previewEdit.cube.x}, ${this.previewEdit.cube.y}, ${this.previewEdit.cube.z})。`
      : "";
    const summary = `${result.counts.cubes} 块方块；正视 ${result.counts.front} 格、侧视 ${result.counts.side} 格、俯视 ${result.counts.top} 格。${previewCopy || hiddenCopy}`;

    return html`
      <div class="panel" part="panel" data-blocks-root>
        <div class="panel-head">
          <div class="title-copy">
            <strong class="scene-title">积木三视图</strong>
            <span class="subtitle">在 4×4×4 格点中观察正面、侧面与俯面投影。</span>
          </div>
          <div class="seg" role="group" aria-label="显示模式">
            <button
              data-blocks-mode="interactive"
              aria-pressed=${String(this.mode === "interactive")}
              @click=${() => this.setMode("interactive")}
            >
              交互
            </button>
            <button
              data-blocks-mode="demo"
              aria-pressed=${String(this.mode === "demo")}
              @click=${() => this.setMode("demo")}
            >
              演示
            </button>
          </div>
        </div>

        ${this.mode === "demo" && demoStage
          ? html`
              <div class="demo-strip" data-blocks-demo>
                <div class="demo-copy">
                  <span class="step-counter" data-blocks-step-label>
                    步骤 ${this.frame + 1} / ${DEMO_STEPS.length}
                  </span>
                  <strong>${demoStage.label}</strong>
                  <span>${demoStage.detail}</span>
                </div>
                <div class="group">
                  <button
                    data-blocks-step="prev"
                    ?disabled=${this.frame <= 0}
                    @click=${() => this.seek(this.frame - 1)}
                  >
                    上一步
                  </button>
                  <button
                    class="primary"
                    data-blocks-step="play"
                    aria-pressed=${String(this.playing)}
                    @click=${() => (this.playing ? this.pause() : this.play())}
                  >
                    ${this.playing ? "暂停" : "播放"}
                  </button>
                  <button
                    data-blocks-step="next"
                    ?disabled=${this.frame >= LAST_DEMO_FRAME}
                    @click=${() => this.seek(this.frame + 1)}
                  >
                    下一步
                  </button>
                </div>
              </div>
            `
          : null}

        <div class="workspace">
          <div class="stage-column">
            <div class="stage-frame">
              ${this.webglFailed
                ? html`
                    <div class="stage-fallback">
                      当前环境未启用 WebGL，右侧保留三视图投影读数。
                    </div>
                  `
                : html`<div
                    class="blocks-stage-host"
                    data-blocks-stage
                  ></div>`}
            </div>
          </div>

          <div class="control-column">
            <section class="control-card" aria-label="积木编辑">
              <div class="control-head">
                <strong>积木编辑</strong>
                <span>${result.counts.cubes} / ${BLOCKS_CUBE_MAX} 块</span>
              </div>
              <div class="seg tool-grid" role="group" aria-label="编辑工具">
                <button
                  data-blocks-tool="add"
                  aria-pressed=${String(this.tool === "add")}
                  ?disabled=${this.mode !== "interactive"}
                  @click=${() => this.setTool("add")}
                >
                  添加
                </button>
                <button
                  data-blocks-tool="remove"
                  aria-pressed=${String(this.tool === "remove")}
                  ?disabled=${this.mode !== "interactive"}
                  @click=${() => this.setTool("remove")}
                >
                  移除
                </button>
              </div>
              <div class="button-row">
                <button
                  data-blocks-hide-original=${String(this.hideOriginal)}
                  aria-pressed=${String(this.hideOriginal)}
                  @click=${() => this.toggleHideOriginal()}
                >
                  隐藏原物
                </button>
                <button
                  data-blocks-reset-structure
                  ?disabled=${this.mode !== "interactive"}
                  @click=${() => this.reset()}
                >
                  恢复结构
                </button>
              </div>
            </section>

            <section class="control-card" aria-label="视角与投影">
              <div class="control-head">
                <strong>视角与投影</strong>
                <span>${projectionLabel(activeProjection ?? this.desiredProjection)}</span>
              </div>
              <div class="seg view-grid" role="group" aria-label="视角预设">
                <button
                  data-blocks-view="overview"
                  aria-pressed=${String(activeView === "overview")}
                  ?disabled=${this.mode !== "interactive"}
                  @click=${() => this.selectView("overview")}
                >
                  全景
                </button>
                <button
                  data-blocks-view="front"
                  aria-pressed=${String(activeView === "front")}
                  ?disabled=${this.mode !== "interactive"}
                  @click=${() => this.selectView("front")}
                >
                  正视
                </button>
                <button
                  data-blocks-view="side"
                  aria-pressed=${String(activeView === "side")}
                  ?disabled=${this.mode !== "interactive"}
                  @click=${() => this.selectView("side")}
                >
                  侧视
                </button>
                <button
                  data-blocks-view="top"
                  aria-pressed=${String(activeView === "top")}
                  ?disabled=${this.mode !== "interactive"}
                  @click=${() => this.selectView("top")}
                >
                  俯视
                </button>
              </div>
              <div class="button-row">
                <button
                  data-blocks-reset-view
                  ?disabled=${this.mode !== "interactive"}
                  @click=${() => this.resetView()}
                >
                  复位视角
                </button>
              </div>
            </section>

            <section class="control-card" aria-label="三视图投影">
              <div class="control-head">
                <strong>三视图</strong>
                <span>去重后的占据格</span>
              </div>
              <div class="projection-grid">
                ${this.projectionCard("front", result, activeProjection)}
                ${this.projectionCard("side", result, activeProjection)}
                ${this.projectionCard("top", result, activeProjection)}
              </div>
            </section>
          </div>
        </div>

        <div
          class=${result.projectionsWithinCubeCount ? "status" : "err"}
          data-blocks-status
          aria-live="polite"
        >
          <span class="tag">投影判据</span>
          <strong>${summary}</strong>
        </div>
      </div>
    `;
  }
}

export function registerMathBlocks() {
  registerMathElement("edu-math-blocks", MathBlocksPanel);
}
