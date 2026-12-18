import { Panel, register, type Input } from "./base";

export class Playback extends Panel<{ frames: number }> {
  title = "播放控制";
  fields: Panel["fields"] = [];
  private frames = 10;
  reset() {
    this.pause();
    this.apply("reset", { mode: this.mode, frame: 0, params: {} });
  }
  get count() {
    return this.frames;
  }
  view() {
    return null;
  }
  set input(v: Input<{ frames: number }>) {
    if (!this.valid(v)) return;
    const n = v?.data?.frames;
    if (!Number.isSafeInteger(n) || n < 1) {
      this.emit("error", "validate", {
        path: "data.frames",
        code: "RANGE",
        message: "帧数须为正整数",
      });
      return;
    }
    if (this.acceptInput({ ...v, data: {} }, n)) {
      this.frames = n;
      this.requestUpdate();
    }
  }
}
type ParameterInput = Input<{ value: number }> & {
  config: { min?: number; max?: number; step?: number; label?: string };
};
export class Parameter extends Panel<{ value: number }> {
  title = "参数控制";
  fields: Panel["fields"] = [["value", "数值", 0, 100, 1, 0]];
  get count() {
    const [, , min, max, step] = this.fields[0];
    return Math.round((max - min) / step) + 1;
  }
  view() {
    return null;
  }
  set input(v: ParameterInput) {
    if (!this.valid(v)) return;
    const { min = 0, max = 100, step = 1, label = "数值" } = v?.config ?? {};
    const n = (max - min) / step;
    const value = v?.data?.value;
    const index = (value - min) / step;
    if (
      ![min, max, step, n, value].every(Number.isFinite) ||
      typeof label !== "string" ||
      !label.trim() ||
      step <= 0 ||
      n < 1 ||
      n > 100000 ||
      Math.abs(n - Math.round(n)) > 1e-6 ||
      value < min ||
      value > max ||
      Math.abs(index - Math.round(index)) > 1e-6
    ) {
      this.emit("error", "validate", {
        code: "RANGE",
        path: "input",
        message: "请检查参数范围、步长和初始值",
      });
      return;
    }
    const old = this.fields;
    this.fields = [["value", label, min, max, step, value]];
    const frame = v.state?.frame ?? Math.round(index);
    if (
      v.state &&
      (!Number.isInteger(frame) || v.state.params?.value !== this.at(frame))
    ) {
      this.fields = old;
      this.emit("error", "validate", {
        code: "STATE",
        path: "state",
        message: "帧与参数值不一致",
      });
      return;
    }
    if (!this.acceptInput(v)) {
      this.fields = old;
      return;
    }
    this.frame = frame;
    this.requestUpdate();
  }
  private at(frame: number) {
    const [, , min, max, step] = this.fields[0];
    if (frame === 0) return min;
    if (frame === this.count - 1) return max;
    const value = min + frame * step;
    return Math.abs(value) < step * 1e-10 ? 0 : Number(value.toPrecision(14));
  }
  protected changeParameter(_key: string, value: number) {
    const [, , min, , step] = this.fields[0];
    this.seek((value - min) / step);
  }
  seek(n: number) {
    if (!Number.isFinite(n)) return;
    const frame = Math.max(0, Math.min(this.count - 1, Math.round(n)));
    this.apply("seek", {
      frame,
      mode: this.mode,
      params: { value: this.at(frame) },
    });
  }
  reset() {
    this.pause();
    const [, , min, , step, value] = this.fields[0];
    this.apply("reset", {
      mode: this.mode,
      frame: Math.round((value - min) / step),
      params: { value },
    });
  }
}
export function registerPlayback() {
  register("edu-playback", Playback);
}
export function registerParameter() {
  register("edu-parameter", Parameter);
}
