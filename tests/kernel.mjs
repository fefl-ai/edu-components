import { test } from "node:test";
import { evaluateExpression } from "../packages/it/src/expression.ts";
test("G01 lazy logic skips a whole subtree but still checks syntax", () => {
  for (const [formula, expected] of [
    ["a != 0 and 10 / a > 2", false],
    ["a == 0 or 10 / a > 2", true],
  ]) {
    const r = evaluateExpression(formula, { a: 0 });
    assert.equal(r.value, expected);
    assert.equal(
      r.steps.some((s) => s.node.token === "/"),
      false,
    );
    assert.ok(r.steps.at(-1).skipped.includes(formula.indexOf("/")));
    assert.deepEqual(r.steps.at(-2).skipped, []);
  }
  assert.equal(evaluateExpression("1 == 1 and 1/0").error.code, "ZERO");
  assert.equal(evaluateExpression("1 == 1 or (1 + )").error.code, "SYNTAX");
  assert.equal(
    evaluateExpression("not 2 + 1 <= 3 or 3 >= 2 and 0 != 1").value,
    true,
  );
  assert.equal(evaluateExpression("0 or 5").value, 5);
  assert.equal(evaluateExpression("1 < 2 < 3").error.code, "SYNTAX");
});
test("G01 branch selection, equality and skipped conditions", () => {
  for (const [x, scenario, expected] of [
    [59, 0, "低于"],
    [60, 0, "等于"],
    [61, 0, "高于"],
    [0, 1, "不满足"],
    [0, 2, "满足"],
    [4, 1, "满足"],
    [5, 2, "不满足"],
  ]) {
    const frames = branch(x, 60, scenario);
    assert.deepEqual(
      frames.flatMap((f) => f.out),
      [expected],
    );
    assert.equal(frames.at(-1).paths.filter((p) => p === "命中").length, 1);
    assert.equal(
      frames[0].paths.every((p) => p === "待判断"),
      true,
    );
  }
  assert.deepEqual(branch(61, 60).at(-1).paths, ["命中", "跳过", "跳过"]);
});
test("E01 precedence, left associativity, unary and independent snapshots", () => {
  const result = evaluateExpression("a + b * (c - 2)", { a: 2, b: 3, c: 6 });
  assert.equal(result.value, 14);
  assert.deepEqual(
    result.steps.map((s) => s.node.token),
    ["a", "b", "c", "2", "-", "*", "+"],
  );
  assert.equal(result.root.children[1].token, "*");
  assert.equal(Object.keys(result.steps[0].values).length, 1);
  assert.equal(evaluateExpression("8 / 2 / 2").value, 2);
  assert.equal(evaluateExpression("-(-3) + .5").value, 3.5);
  assert.equal(evaluateExpression('"a" + "b"').value, "ab");
});
test("E01 explicit failures and bounded grammar", () => {
  for (const [src, code, at] of [
    ['2 + "3"', "TYPE", 2],
    ["2 / (1 - 1)", "ZERO", 2],
    ["a + z", "NAME", 4],
    ["(2+3", "SYNTAX", 4],
    ["1 2", "SYNTAX", 2],
    ["x()", "SYNTAX", 1],
    ["a.foo", "SYNTAX", 1],
    ["2;alert(1)", "SYNTAX", 1],
    ["", "SYNTAX", 0],
  ]) {
    const r = evaluateExpression(src, { a: 2 });
    assert.equal(r.error?.code, code, src);
    assert.equal(r.error.at, at);
    assert.equal(r.value, undefined);
  }
  assert.equal(evaluateExpression("1".repeat(200)).error.code, "LIMIT");
  assert.equal(evaluateExpression("1+".repeat(24) + "1").error.code, "LIMIT");
});
import assert from "node:assert/strict";
import {
  sample,
  waveform,
  periodic,
  folded,
  expression,
  branch,
  loop,
  whileLoop,
  transport,
} from "../packages/it/src/kernels.ts";
test("H01 break retains j without activating a cell in the next row", () => {
  const frames = loop(2, 4, 2, 0);
  const next = frames.find((f) => f.line === 0 && f.values.i === 1);
  assert.deepEqual(next.values, { i: 1, j: 2 });
  assert.equal(next.cell, undefined);
  assert.deepEqual(next.cells.slice(0, 4), [
    "printed",
    "printed",
    "break",
    "blocked",
  ]);
  assert.deepEqual(next.out, ["0 0", "0 1"]);
  assert.deepEqual(frames.at(-1).out, ["0 0", "0 1", "1 0", "1 1"]);
  assert.equal(frames[0].values.j, undefined);
  assert.ok(frames[0].cells.every((x) => x === "pending"));
  const skip = loop(1, 3, 1, 1);
  assert.deepEqual(skip.at(-1).cells, ["printed", "continue", "printed"]);
  assert.deepEqual(skip.at(-1).out, ["0 0", "0 2"]);
});
test("H01 while checks termination before enforcing the iteration budget", () => {
  const exact = whileLoop(5, 2, 3);
  assert.deepEqual(exact.at(-1).out, ["0", "2", "4"]);
  assert.equal(exact.at(-1).values.i, 6);
  assert.equal(exact.at(-1).status, "done");
  assert.equal(whileLoop(0, 0, 1).at(-1).out.length, 0);
  const stuck = whileLoop(5, 0, 3);
  assert.equal(stuck.at(-1).status, "limited");
  assert.deepEqual(stuck.at(-1).out, ["0", "0", "0"]);
  assert.equal(stuck[1].out.length, 0);
  assert.equal(whileLoop(6, 1, 2).at(-1).status, "limited");
  assert.throws(() => whileLoop(1, 1, Infinity), RangeError);
});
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

import { sortingCycle, contact, beam } from "../packages/it/src/sorting.ts";
test("Q01 光束前缘与控制延迟、停带和错过窗口", () => {
  assert.equal(beam(0, 0.25), null);
  assert.ok(Math.abs(beam(0.5, 0.25) - 0.35) < 1e-9);
  assert.equal(sortingCycle(0, 2.1, 6).phase, "停带");
  assert.equal(sortingCycle(0.5, 2.1, 6, 1).phase, "信号过晚");
  assert.equal(sortingCycle(0.5, 2.3, 6).phase, "漏抓");
  for (const t of [2, 2.1, 2.2])
    assert.equal(sortingCycle(0.5, t, 6).phase, "已入托");
});
test("Q01 双侧接触、垂直限位、落料与回放", () => {
  assert.ok(contact(1, 0.12, 0));
  assert.ok(!contact(1, 0.121, 0));
  assert.ok(!contact(0.999, 0.12, 0));
  assert.ok(!contact(1, 0.12, 0.2));
  const at = (t) => sortingCycle(0.5, 2.1, t);
  assert.equal(at(2.04).held, false);
  assert.equal(at(2.1).held, true);
  assert.equal(at(2.1).x, 1.05);
  assert.ok(at(5.14).bottom > 0 && at(5.14).bottom < 0.04);
  assert.equal(at(6).bottom, 0);
  assert.equal(at(6).parcelZ, -0.55);
  for (let i = 0; i <= 350; i++) {
    const s = at(i / 50);
    assert.ok(
      s.bottom >= 0 &&
        s.lift >= 0 &&
        s.lift <= 0.24 &&
        s.gap >= 0.12 &&
        s.gap <= 0.152,
    );
    if (s.held) {
      assert.equal(s.bottom, s.lift);
      assert.equal(s.parcelZ, s.z);
    }
  }
  const snapshots = Array.from({ length: 351 }, (_, i) => at(i / 50));
  for (const fps of [25, 50, 100]) {
    for (let k = 0; k <= 175; k++)
      assert.deepEqual(at((k * fps) / 25 / fps), snapshots[k * 2]);
  }
  for (const axis of ["lift", "z"]) {
    const velocity = snapshots
      .slice(1)
      .map((s, i) => (s[axis] - snapshots[i][axis]) * 50);
    assert.ok(velocity.every((v) => Math.abs(v) <= 1));
    assert.ok(
      velocity.slice(1).every((v, i) => Math.abs(v - velocity[i]) * 50 <= 2),
    );
  }
});
