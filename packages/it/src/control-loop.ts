export type ControlMode = "open" | "closed";

export interface ControlPoint {
  step: number;
  temp: number;
  heaterOn: boolean;
  switches: number;
}

export interface ControlLoopResult {
  mode: ControlMode;
  target: number;
  hysteresis: number;
  switches: number;
  points: ControlPoint[];
}

export function simulateControlLoop(
  mode: ControlMode,
  target = 25,
  hysteresis = 0,
  steps = 20,
): ControlLoopResult {
  if (!Number.isFinite(target) || target < 15 || target > 35) {
    throw RangeError("目标温度须在 15–35℃ 之间");
  }
  if (!Number.isFinite(hysteresis) || hysteresis < 0 || hysteresis > 5) {
    throw RangeError("滞回区间须在 0–5℃ 之间");
  }
  let temp = target - 1;
  let heaterOn: boolean = true;
  let switches = 0;
  const points: ControlPoint[] = [];
  const noises = [0.3, -0.4, 0.25, -0.35, 0.2, -0.25];

  for (let step = 0; step < steps; step++) {
    const prevOn: boolean = heaterOn;
    if (mode === "open") {
      // Open-loop: fixed timer 3 steps on, 2 steps off, ignores sensor temperature.
      heaterOn = step % 5 < 3;
    } else {
      if (temp < target - hysteresis) heaterOn = true;
      else if (temp >= target + hysteresis) heaterOn = false;
    }
    if (step > 0 && heaterOn !== prevOn) switches++;
    points.push({
      step,
      temp: Number(temp.toFixed(2)),
      heaterOn,
      switches,
    });
    const noise = noises[step % noises.length];
    temp = temp + (heaterOn ? 0.65 : -0.55) + noise;
  }

  return { mode, target, hysteresis, switches, points };
}
