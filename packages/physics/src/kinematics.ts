export interface KinematicsOptions {
  v0: number;
  a: number;
  duration: number;
  t: number;
}

export interface KinematicsPoint {
  t: number;
  x: number;
  v: number;
  a: number;
}

export interface KinematicsResult {
  v0: number;
  a: number;
  duration: number;
  t: number;
  velocity: number;
  displacement: number;
  distance: number;
  turnTime: number | null;
  isTurningPoint: boolean;
  series: KinematicsPoint[];
  summary: string;
}

/**
 * 匀变速直线运动计算：同步生成 x-t / v-t / a-t 曲线，并识别折返点（v=0 但 a!=0）与路程/位移差异。
 */
export function evaluateKinematics(opts: KinematicsOptions): KinematicsResult {
  const { v0, a, duration, t } = opts;
  if (!Number.isFinite(v0) || v0 < -20 || v0 > 20) {
    throw new RangeError("初速度 v0 须在 -20–20 m/s 之间");
  }
  if (!Number.isFinite(a) || a < -10 || a > 10) {
    throw new RangeError("加速度 a 须在 -10–10 m/s² 之间");
  }
  if (!Number.isInteger(duration) || duration < 4 || duration > 20) {
    throw new RangeError("总时长 duration 须为 4–20 s 的整数");
  }
  if (!Number.isFinite(t) || t < 0 || t > duration) {
    throw new RangeError(`时刻 t 须在 0–${duration} s 之间`);
  }

  const pos = (time: number) => v0 * time + 0.5 * a * time * time;
  const vel = (time: number) => v0 + a * time;

  const velocity = Number(vel(t).toFixed(4));
  const displacement = Number(pos(t).toFixed(4));

  const rawTurn = Math.abs(a) > 1e-9 ? -v0 / a : null;
  const turnTime =
    rawTurn !== null && rawTurn > 1e-6 && rawTurn < duration - 1e-6
      ? Number(rawTurn.toFixed(4))
      : null;

  let distance: number;
  if (turnTime !== null && t > turnTime) {
    const xTurn = pos(turnTime);
    distance = Math.abs(xTurn) + Math.abs(pos(t) - xTurn);
  } else {
    distance = Math.abs(pos(t));
  }
  distance = Number(distance.toFixed(4));

  const isTurningPoint = Math.abs(velocity) < 1e-4 && Math.abs(a) > 1e-6;

  const series: KinematicsPoint[] = [];
  for (let i = 0; i <= 40; i++) {
    const st = Number(((duration * i) / 40).toFixed(4));
    series.push({
      t: st,
      x: Number(pos(st).toFixed(4)),
      v: Number(vel(st).toFixed(4)),
      a,
    });
  }

  let summary: string;
  if (isTurningPoint) {
    summary = `反例命中（折返点 t=${t.toFixed(1)} s）：瞬时速度 v=0 m/s，但加速度 a=${a} m/s² ≠ 0，物体下一刻将反向运动。`;
  } else if (turnTime !== null && t > turnTime) {
    summary = `已过折返点（t_turn=${turnTime.toFixed(1)} s）：当前位移 ${displacement.toFixed(1)} m，总路程 ${distance.toFixed(1)} m（折返后路程继续累加）。`;
  } else {
    summary = `t=${t.toFixed(1)} s：速度 v=${velocity.toFixed(1)} m/s，位移 ${displacement.toFixed(1)} m，路程 ${distance.toFixed(1)} m。`;
  }

  return {
    v0,
    a,
    duration,
    t,
    velocity,
    displacement,
    distance,
    turnTime,
    isTurningPoint,
    series,
    summary,
  };
}
