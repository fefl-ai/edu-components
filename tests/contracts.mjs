import assert from "node:assert/strict";
import { test } from "node:test";
import { schemas, validateInput } from "../packages/it/src/contracts.ts";

const samples = {
  "edu-recursion": {
    data: { algorithm: "factorial", n: 4 },
    snapshot: {
      frame: 3,
      mode: "demo",
      params: { algorithm: "factorial", n: 4 },
    },
  },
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
  "edu-scatter": {
    data: {
      records: [
        { id: "r1", category: "甲", x: 10, y: 20, label: "A" },
        { id: "r2", category: "乙", x: 30, y: 40, label: "B" },
      ],
    },
    snapshot: {
      frame: 0,
      mode: "interactive",
      params: { scale: "linear", brush: null, activeId: "r1" },
    },
  },
  "edu-record-table": {
    data: {
      records: [{ id: "r1", category: "甲", x: 10, y: 20, label: "A" }],
    },
    snapshot: {
      frame: 0,
      mode: "interactive",
      params: { activeId: "r1" },
    },
  },
  "edu-linked-analysis": {
    data: {
      records: [
        { id: "r1", category: "甲", x: 10, y: 20, label: "A" },
        { id: "r2", category: "乙", x: 30, y: 40, label: "B" },
      ],
    },
    snapshot: {
      frame: 0,
      mode: "interactive",
      params: { scale: "linear", categories: ["甲"], brush: null, activeId: "r1" },
    },
  },
  "edu-clustering": {
    data: {
      points: [
        { id: "p1", x: 0, y: 0 },
        { id: "p2", x: 4, y: 0 },
      ],
      centers: [{ id: "c1", x: 10, y: 0 }],
    },
    snapshot: {
      frame: 1,
      mode: "demo",
      params: {
        points: [
          { id: "p1", x: 0, y: 0, cluster: 0 },
          { id: "p2", x: 4, y: 0, cluster: 0 },
        ],
        centers: [{ id: "c1", x: 2, y: 0 }],
        activeId: null,
      },
    },
  },
  "edu-association": {
    data: {
      records: [
        { id: "t1", items: ["甲", "乙"] },
        { id: "t2", items: ["甲"] },
      ],
    },
    snapshot: {
      frame: 0,
      mode: "interactive",
      params: { antecedent: "甲", consequent: "乙", scope: "antecedent", activeId: "t1" },
    },
  },
  "edu-knn": {
    data: {
      samples: [
        { id: "s1", x: 10, y: 20, label: "甲" },
        { id: "s2", x: 80, y: 80, label: "乙" },
      ],
      query: { x: 40, y: 40 },
      k: 1,
    },
    snapshot: {
      frame: 0,
      mode: "interactive",
      params: {
        k: 1,
        query: { x: 40, y: 40 },
        samples: [
          { id: "s1", x: 10, y: 20, label: "甲" },
          { id: "s2", x: 80, y: 80, label: "乙" },
        ],
        activeId: null,
      },
    },
  },
  "edu-cleaning": {
    data: {
      records: [
        { id: "s1", code: "0042", name: "张敏", phone: "13800138001", score: null },
      ],
    },
    snapshot: {
      frame: 0,
      mode: "interactive",
      params: {
        fillMissing: true,
        dedupe: false,
        codeType: "text",
        mask: true,
        activeId: "s1",
      },
    },
  },
  "edu-stream-sampling": {
    data: {
      events: [
        { id: "e1", group: "A", value: 90 },
        { id: "e2", group: "B", value: 20 },
      ],
      rate: 2,
      capacity: 1,
      policy: "uniform",
    },
    snapshot: {
      frame: 1,
      mode: "interactive",
      params: { rate: 2, capacity: 1, policy: "biased" },
    },
  },
  "edu-pathfinding": {
    data: {
      nodes: [
        { id: "A", label: "起点", x: 50, y: 100 },
        { id: "C", label: "终点", x: 200, y: 100 },
      ],
      edges: [{ id: "e1", from: "A", to: "C", weight: 9 }],
      startId: "A",
      goalId: "C",
    },
    snapshot: {
      frame: 0,
      mode: "interactive",
      params: {
        edges: [{ id: "e1", from: "A", to: "C", weight: 9 }],
        selectedEdgeId: "e1",
      },
    },
  },
  "edu-sequence": {
    data: { first: "12", second: "3", convertInt: false },
    snapshot: {
      frame: 2,
      mode: "interactive",
      params: { first: "12", second: "3", convertInt: true },
    },
  },
  "edu-flowchart": {
    data: { limit: 3, budget: 16, missingFalseBranch: false },
    snapshot: {
      frame: 1,
      mode: "interactive",
      params: { limit: 3, budget: 16, missingFalseBranch: false },
    },
  },
  "edu-encoding": {
    data: { adapter: "utf8", text: "中", width: 4, height: 4, bitDepth: 1 },
    snapshot: {
      frame: 0,
      mode: "interactive",
      params: {
        adapter: "utf8",
        text: "中",
        width: 4,
        height: 4,
        bitDepth: 1,
        selectedByte: 0,
      },
    },
  },
  "edu-binary": {
    data: { bits: [0, 0, 1, 0, 1, 0, 1, 0], flipped: [] },
    snapshot: {
      frame: 0,
      mode: "interactive",
      params: { bits: [0, 0, 1, 0, 1, 0, 1, 0], flipped: [7] },
    },
  },
  "edu-sort-search": {
    data: { algo: "bubble", array: [5, 2, 8, 1], target: 8 },
    snapshot: {
      frame: 0,
      mode: "interactive",
      params: { algo: "binary", array: [1, 2, 5, 8], target: 8 },
    },
  },
  "edu-structures": {
    data: { kind: "stack", items: ["A", "B"], wrongOrder: false, treeOrder: "preorder" },
    snapshot: {
      frame: 0,
      mode: "interactive",
      params: { kind: "binary-tree", items: ["A"], wrongOrder: false, treeOrder: "inorder" },
    },
  },
  "edu-network": {
    data: { dataBytes: 1500, mtu: 600, ttl: 4, linkBroken: false },
    snapshot: {
      frame: 2,
      mode: "interactive",
      params: { dataBytes: 1500, mtu: 600, ttl: 1, linkBroken: true },
    },
  },
  "edu-control-loop": {
    data: { controlMode: "closed", target: 25, hysteresis: 0 },
    snapshot: {
      frame: 5,
      mode: "interactive",
      params: { controlMode: "open", target: 25, hysteresis: 1.5 },
    },
  },
  "edu-security": {
    data: { plaintext: "Hello", shift: 3, tampered: false, password: "Abc@2026" },
    snapshot: {
      frame: 0,
      mode: "interactive",
      params: { plaintext: "Hello", shift: 3, tampered: true, password: "Abc@2026" },
    },
  },
  "edu-qa-rules": {
    data: { query: "空调不制冷且指示灯闪烁", counterexample: false },
    snapshot: {
      frame: 1,
      mode: "interactive",
      params: { query: "空调不制冷且指示灯闪烁", counterexample: true },
    },
  },
  "edu-logic-cpu": {
    data: { tab: "gates", gate: "HALF_ADDER", a: 1, b: 1 },
    snapshot: {
      frame: 2,
      mode: "demo",
      params: { tab: "cpu", gate: "HALF_ADDER", a: 1, b: 1 },
    },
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
      kind === "edu-parameter"
        ? "state.params.value"
        : kind === "edu-scatter"
          ? "state.params.scale"
          : kind === "edu-record-table"
            ? "state.params.activeId"
            : kind === "edu-linked-analysis"
              ? "state.params.scale"
              : kind === "edu-clustering"
                ? "state.params.points"
                : kind === "edu-association"
                  ? "state.params.antecedent"
                  : kind === "edu-knn"
                    ? "state.params.k"
                    : kind === "edu-cleaning"
                      ? "state.params.fillMissing"
                      : kind === "edu-stream-sampling"
                        ? "state.params.rate"
                        : kind === "edu-pathfinding"
                          ? "state.params.edges"
                          : kind === "edu-sequence"
                            ? "state.params.first"
                            : kind === "edu-flowchart"
                              ? "state.params.limit"
                              : kind === "edu-encoding"
                                ? "state.params.adapter"
                                : kind === "edu-binary"
                                  ? "state.params.bits"
                                  : kind === "edu-sort-search"
                                    ? "state.params.algo"
                                    : kind === "edu-structures"
                                      ? "state.params.kind"
                                      : kind === "edu-network"
                                        ? "state.params.dataBytes"
                                        : kind === "edu-control-loop"
                                          ? "state.params.controlMode"
                                          : kind === "edu-security"
                                            ? "state.params.plaintext"
                                            : kind === "edu-qa-rules"
                                              ? "state.params.query"
                                              : kind === "edu-logic-cpu"
                                                ? "state.params.tab"
                                                : kind === "edu-recursion"
                                                  ? "state.params.algorithm"
                                                  : undefined,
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
  const rootErr = validateInput(null);
  assert.equal(rootErr?.code, "KIND");
  assert.equal(rootErr?.path, "kind");
  assert.ok(rootErr?.message && rootErr?.hint);
  const wrongKind = validateInput(
    {
      version: 1,
      id: "demo",
      kind: "edu-signal",
      config: {},
      data: {},
    },
    "edu-loop",
  );
  assert.equal(wrongKind?.code, "KIND");
  assert.equal(wrongKind?.expected?.[0], "edu-loop");
  assert.equal(wrongKind?.received, "edu-signal");
  assert.ok(wrongKind?.hint?.includes("edu-loop"));
});

test("UI03 structured error payload includes expected/received/hint", () => {
  const badRange = validateInput({
    version: 1,
    id: "station",
    kind: "edu-sorter",
    config: {},
    data: { speed: 99 },
  });
  assert.equal(badRange?.code, "SCHEMA");
  assert.equal(badRange?.path, "data.speed");
  assert.equal(badRange?.received, 99);
  assert.ok(badRange?.expected && typeof badRange.expected === "object");
  assert.ok(badRange?.hint && badRange.hint.includes("data.speed"));

  const unknownKey = validateInput({
    version: 1,
    id: "demo",
    kind: "edu-signal",
    config: { badKey: 1 },
    data: {},
  });
  assert.equal(unknownKey?.path, "config.badKey");
  assert.ok(unknownKey?.hint?.includes("config.badKey"));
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
