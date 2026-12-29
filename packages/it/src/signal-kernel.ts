export function waveform(cycles: number, shape: number) {
  const phase = cycles - Math.floor(cycles);
  if (shape === 1) return 1 - 4 * Math.abs(((phase + 0.25) % 1) - 0.5);
  if (shape === 2) return phase < 0.5 ? 1 : -1;
  if (shape !== 0) throw RangeError("未知波形");
  return Math.sin(2 * Math.PI * phase);
}
export function folded(hz: number, rate: number) {
  return Math.abs(hz - rate * Math.round(hz / rate));
}
// One real Fourier series for a one-second period. DC and Nyquist occur once.
export function periodic(values: number[]) {
  const n = values.length;
  if (!n || !values.every(Number.isFinite)) throw RangeError("无效的样点序列");
  const harmonics = Array.from({ length: Math.floor(n / 2) + 1 }, (_, k) => {
    const w = 2 * Math.PI * k;
    const weight = (k === 0 || 2 * k === n ? 1 : 2) / n;
    let a = 0,
      b = 0;
    values.forEach((v, i) => {
      a += v * Math.cos((w * i) / n);
      b += v * Math.sin((w * i) / n);
    });
    return (t: number) => weight * (a * Math.cos(w * t) + b * Math.sin(w * t));
  });
  return (t: number) => harmonics.reduce((sum, f) => sum + f(t), 0);
}
export function sample(rate: number, bits: number, hz: number, shape = 0) {
  if (
    ![rate, bits, hz].every(Number.isInteger) ||
    rate < 1 ||
    rate > 128 ||
    bits < 1 ||
    bits > 12 ||
    hz < 1 ||
    hz > 32
  )
    throw RangeError("信号参数越界");
  const max = 2 ** bits - 1;
  return Array.from({ length: rate }, (_, i) => {
    const t = i / rate,
      value = waveform((hz * i) / rate, shape);
    const code = Math.round(((value + 1) * max) / 2 + 1e-10);
    return {
      t,
      value,
      quantized: (2 * code) / max - 1,
      binary: code.toString(2).padStart(bits, "0"),
    };
  });
}
