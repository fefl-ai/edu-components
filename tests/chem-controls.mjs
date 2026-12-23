import { experiments } from "../packages/chemistry/src/kernels.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("化学控件默认值、步长、边界和清单与内核一致", () => {
  const manifest = JSON.parse(
    readFileSync("packages/chemistry/manifest.json", "utf8"),
  );
  assert.equal(manifest.length, 8);
  for (const [name, experiment] of Object.entries(experiments)) {
    const { controls, evaluate } = experiment;
    assert.deepEqual(
      manifest.find((entry) => entry.kind === "edu-" + name).controls,
      controls,
    );
    const defaults = Object.fromEntries(controls.map((c) => [c.key, c.value]));
    for (const c of controls) {
      assert.ok(c.value >= c.min && c.value <= c.max && c.step > 0, c.key);
      for (const value of [c.min, c.value, c.max]) {
        const steps = (value - c.min) / c.step;
        assert.ok(
          Math.abs(Math.round(steps) - steps) < 1e-6,
          name + " " + c.key,
        );
        for (const t of [0, 0.5, 1]) {
          const result = evaluate({ ...defaults, [c.key]: value }, t);
          assert.ok(result.observation && result.explanation);
          assert.ok(
            Object.values(result.values).every(Number.isFinite),
            name + " " + c.key,
          );
        }
      }
    }
  }
});
