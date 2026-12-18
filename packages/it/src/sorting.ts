export const station = {
  pick: 1.05,
  bin: -0.55,
  length: 0.15,
  width: 0.12,
  height: 0.14,
  pad: 0.05,
  stroke: 0.016,
  closure: 0.1,
  clearance: 0.24,
  release: 0.04,
  gravity: 9.81,
} as const;
const S = station,
  eps = 1e-9;
// Absolute-time sampling makes rewind and event boundaries independent of repaint frequency.
function ramp(t: number, duration: number) {
  const u = Math.min(1, Math.max(0, t / duration));
  return u * u * (3 - 2 * u);
}
export function beam(speed: number, sensor: number) {
  return speed > 0 ? Math.max(0, (sensor - S.length / 2) / speed) : null;
}
// Symmetric pads close along Z. Both pads must fit fully on the side walls.
export function contact(x: number, gap: number, lift: number) {
  return (
    Math.abs(x - S.pick) + S.pad / 2 <= S.length / 2 + eps &&
    Math.abs(gap - S.width) < eps &&
    lift >= 0 &&
    lift + 0.03 < S.height
  );
}
export function sortingCycle(
  speed: number,
  delay: number,
  time: number,
  sensor = 0.25,
  latency = 0.1,
) {
  if (
    ![speed, delay, time, sensor, latency].every(Number.isFinite) ||
    speed < 0 ||
    delay < 1 ||
    time < 0 ||
    sensor < 0 ||
    latency < 0
  )
    throw RangeError("分拣参数越界");
  const trigger = beam(speed, sensor);
  const ready = trigger === null ? null : trigger + latency;
  const armed = ready !== null && ready <= delay - 1 + eps;
  const dt = time - delay;
  const liftAt = (t: number) =>
    S.clearance * (1 - ramp(t + 1, 0.9) + ramp(t, 0.9));
  const gapAt = (t: number) =>
    S.width + 2 * S.stroke * (1 - ramp(t + S.closure, S.closure));
  const target = speed * delay;
  const hit = armed && contact(target, gapAt(0), liftAt(0));
  const captured = hit && dt >= -eps;
  const released = captured && dt >= 3 - eps;
  const held = captured && !released;
  const open = ramp(dt - 3, S.closure);
  const lift = !armed
    ? S.clearance
    : Math.min(
        S.clearance,
        Math.max(
          0,
          liftAt(dt) -
            (hit ? S.clearance - S.release : 0) * ramp(dt - 2.2, 0.8) +
            (hit ? S.clearance - S.release : 0) * ramp(dt - 3.1, 0.8),
        ),
      );
  const z = hit ? S.bin * ramp(dt - 0.9, 1.3) : 0;
  const gap = !armed
    ? S.width + 2 * S.stroke
    : gapAt(dt) + (hit ? open : ramp(dt, S.closure)) * 2 * S.stroke;
  const x = captured ? target : speed * time;
  // Tray inner half extents exclude the rim. Only supported loads settle on its floor.
  const supported =
    Math.abs(x - S.pick) + S.length / 2 <= 0.201 &&
    Math.abs(z - S.bin) + S.width / 2 <= 0.17;
  const bottom = held
    ? lift
    : released
      ? Math.max(
          supported ? 0 : -0.45,
          S.release - (S.gravity * (dt - 3) ** 2) / 2,
        )
      : 0;
  const sensed = trigger !== null && time + eps >= trigger;
  const phase =
    speed === 0
      ? "停带"
      : !armed && dt >= -1 - eps
        ? "信号过晚"
        : !sensed
          ? "等待检测"
          : dt < -1 - eps
            ? "已检测"
            : dt < -S.closure - eps
              ? "下降"
              : dt < -eps
                ? "夹爪闭合"
                : !hit
                  ? "漏抓"
                  : dt < 0.9
                    ? "提升"
                    : dt < 2.2
                      ? "横移"
                      : !released
                        ? "下放"
                        : bottom > 0
                          ? "落料"
                          : supported
                            ? "已入托"
                            : "偏离托盘";
  return {
    phase,
    x,
    lift,
    z,
    gap,
    bottom,
    held,
    parcelZ: captured ? z : 0,
    sensed,
    ready,
    trigger,
    blocked: Math.abs(x - sensor) <= S.length / 2 + eps && bottom < 0.08,
    visible: x <= 1.96,
  };
}
