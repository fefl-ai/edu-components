// ⚠️ 由 scripts/sync-core.mjs 从 packages/core/src 生成，请勿手改；修改源文件后运行 node scripts/sync-core.mjs
import type { ReactiveController, ReactiveControllerHost } from "lit";
import { EDU_STEP_INTERVAL } from "./core-theme.ts";

/**
 * 统一演示播放控制器。组件不得自行 setInterval/setTimeout 驱动步进。
 * - `tick()` 返回 false 表示到达末帧，控制器自动暂停；
 * - 宿主断开时自动停止，避免计时器泄漏；
 * - `playing` 变化会触发宿主重渲染。
 */
export interface PlaybackOptions {
  /** 步进回调；返回 false 停止播放 */
  tick: () => boolean;
  /** 毫秒；默认 EDU_STEP_INTERVAL。连续动画型组件可登记更短间隔 */
  interval?: number;
}

export class PlaybackController implements ReactiveController {
  playing = false;
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(
    private host: ReactiveControllerHost & HTMLElement,
    private options: PlaybackOptions,
  ) {
    host.addController(this);
  }

  get interval() {
    return this.options.interval ?? EDU_STEP_INTERVAL;
  }

  play() {
    if (this.playing || !this.host.isConnected) return;
    this.playing = true;
    this.host.requestUpdate();
    this.timer = setInterval(() => {
      if (!this.playing) return;
      if (!this.options.tick()) this.pause();
    }, this.interval);
  }

  pause() {
    if (this.timer !== undefined) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
    if (this.playing) {
      this.playing = false;
      this.host.requestUpdate();
    }
  }

  toggle() {
    if (this.playing) this.pause();
    else this.play();
  }

  hostDisconnected() {
    this.pause();
  }
}
