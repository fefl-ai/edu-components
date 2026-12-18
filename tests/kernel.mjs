import { test } from "node:test";
import assert from "node:assert/strict";
import {
  sample,
  waveform,
  periodic,
  folded,
  expression,
  branch,
  loop,
  transport,
} from "../packages/it/src/kernels.ts";
test("A01 非正弦边界、混叠与临界采样", () => {
  assert.equal(waveform(0.25, 1), 1);
  assert.equal(waveform(0.5, 2), -1);
  assert.equal(folded(9, 12), 3);
  assert.ok(sample(12, 4, 6).every((p) => Math.abs(p.value) < 1e-12));
  const low = sample(12, 4, 3),
    high = sample(12, 4, 9);
  assert.ok(low.every((p, i) => Math.abs(p.value + high[i].value) < 1e-10));
  assert.deepEqual(
    sample(8, 3, 2).map((p) => p.binary),
    sample(8, 3, 10).map((p) => p.binary),
  );
});
test("A01 奇偶采样数的重建经过所有量化样点，带限原值可复原", () => {
  for (const n of [7, 8, 24]) {
    const pts = sample(n, 3, 2);
    const fit = periodic(pts.map((p) => p.quantized));
    for (const p of pts) assert.ok(Math.abs(fit(p.t) - p.quantized) < 1e-10);
    const exact = periodic(pts.map((p) => p.value));
    assert.ok(Math.abs(exact(0.071) - Math.sin(4 * Math.PI * 0.071)) < 1e-10);
  }
});
test("A", () => {
  for (const bits of [2, 3, 8]) {
    const points = sample(24, bits, 3);
    assert.equal(points.length, 24);
    assert.equal(points[0].binary, "1" + "0".repeat(bits - 1));
    for (const p of points)
      assert.ok(Math.abs(p.value - p.quantized) <= 1 / (2 ** bits - 1) + 1e-9);
  }
});
test("E", () => {
  assert.equal(expression(2, 3, 0).at(-1).values.c, 14);
  assert.equal(expression(2, 3, 1).at(-1).values.c, 20);
});
test("G", () => {
  assert.deepEqual(
    [1, 2, 3].map((x) => branch(x, 2).at(-1).line),
    [6, 4, 2],
  );
  assert.ok(!branch(3, 2).some((x) => x.line === 3));
});
test("H", () => {
  assert.equal(loop(2, 3, 3, 0).at(-1).out.length, 6);
  assert.equal(loop(2, 3, 1, 0).at(-1).out.length, 2);
  assert.equal(loop(2, 3, 1, 1).at(-1).out.length, 4);
});
test("Q", () => {
  for (const t of [2, 2.1, 2.2])
    assert.equal(transport(0.5, t, 3).status, "已捕获");
  assert.equal(transport(0.5, 2.3, 3).status, "漏抓");
  assert.equal(transport(0, 2, 3).status, "停带");
});
