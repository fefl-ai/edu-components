import assert from "node:assert/strict";
import { test } from "node:test";
import { schemas, validateInput } from "../packages/it/src/contracts.ts";

const samples = {
  "edu-signal": {
    data: {},
    snapshot: {
      frame: 3,
      mode: "interactive",
      params: { hz: 2, rate: 8, shape: 0, bits: 3 },
    },
  },
  "edu-expression": {
    data: {},
    snapshot: {
      frame: 1,
      mode: "demo",
      params: { a: 2, b: 3, c: 6 },
      formula: '"a" + "b"',
    },
  },
  "edu-loop": {
    data: {},
    snapshot: {
      frame: 0,
      mode: "interactive",
      params: {
        rows: 3,
        cols: 4,
        stop: 2,
        skip: 0,
        kind: 0,
        limit: 5,
        increment: 1,
        budget: 8,
      },
    },
  },
  "edu-branch": {
    data: {},
    snapshot: {
      frame: 0,
      mode: "interactive",
      params: { x: 60, threshold: 60, scenario: 0 },
    },
  },
  "edu-sorter": {
    data: { speed: 0.55 },
    snapshot: {
      frame: 12,
      mode: "roam",
      params: { sensor: 0.25, latency: 0.1, speed: 0.55, delay: 2.1 },
    },
  },
  "edu-parameter": {
    data: { value: 1 },
    config: { label: "增益", min: 0, max: 2, step: 0.1 },
    snapshot: { frame: 10, mode: "interactive", params: { value: 1 } },
  },
  "edu-playback": {
    data: { frames: 12 },
    snapshot: { frame: 4, mode: "demo", params: {} },
  },
  "edu-waveform": {
    data: { samples: [0, 1], rate: 2 },
    snapshot: { frame: 1, mode: "interactive", params: {} },
  },
};

test("QA01 every component has a strict input envelope", () => {
  assert.deepEqual(Object.keys(schemas).sort(), Object.keys(samples).sort());
  for (const [kind, sample] of Object.entries(samples)) {
    const config = sample.config ?? {};
    const input = {
      version: 1,
      id: "demo",
      kind,
      config,
      data: sample.data,
    };
    assert.equal(validateInput(input), null, kind);
    assert.equal(
      validateInput({
        ...input,
        state: {
          frame: 0,
          params: {},
          mode: "demo",
        },
      })?.path,
      kind === "edu-parameter" ? "state.params.value" : undefined,
    );
    assert.equal(
      validateInput({ ...input, state: sample.snapshot }),
      null,
      kind + " snapshot",
    );

    for (const [patch, path] of [
      [{ config: { ...config, oops: 1 } }, "config.oops"],
      [{ version: 2 }, "version"],
      [{ data: { ...sample.data, bad: 1 } }, "data.bad"],
      [
        {
          state: {
            frame: -1,
            params:
              kind === "edu-parameter" ? { value: 1 } : sample.snapshot.params,
            mode: "demo",
          },
        },
        "state.frame",
      ],
    ]) {
      assert.equal(validateInput({ ...input, ...patch })?.path, path);
    }
  }
});

test("QA01 rejects malformed roots and wrong component kinds", () => {
  assert.deepEqual(validateInput(null), {
    code: "KIND",
    path: "kind",
    message: "组件类型不匹配",
  });
  assert.equal(
    validateInput(
      {
        version: 1,
        id: "demo",
        kind: "edu-signal",
        config: {},
        data: {},
      },
      "edu-loop",
    )?.code,
    "KIND",
  );
});

test("QA01 range and material validation", () => {
  const input = {
    version: 1,
    id: "station",
    kind: "edu-sorter",
    config: {},
    data: {},
  };
  assert.equal(
    validateInput({ ...input, data: { speed: 0.31 } })?.path,
    "data.speed",
  );
  assert.equal(
    validateInput({ ...input, materials: { belt: { roughness: 2 } } })?.path,
    "materials.belt.roughness",
  );
  assert.equal(
    validateInput({
      ...input,
      materials: { belt: { color: "#ffaa00", metalness: 0 } },
    }),
    null,
  );
});
