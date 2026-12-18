import { test } from "node:test";
import assert from "node:assert/strict";
import {
  sample,
  expression,
  branch,
  loop,
  transport,
} from "../packages/it/src/kernels.ts";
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
