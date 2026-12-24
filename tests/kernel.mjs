import { test } from "node:test";
import { evaluateExpression } from "../packages/it/src/expression.ts";
import { buildRecursionTrace } from "../packages/it/src/recursion.ts";

test("HF15 递归基例与调用栈：0! = 1，父调用等待子调用返回", () => {
  const zero = buildRecursionTrace({ algorithm: "factorial", n: 0 });
  assert.equal(zero.result, 1);
  assert.equal(zero.callCount, 1);
  const model = buildRecursionTrace({ algorithm: "factorial", n: 4 });
  assert.equal(model.result, 24);
  assert.equal(model.callCount, 5);
  assert.equal(model.frames[0].phase, "call");
  assert.deepEqual(model.frames.at(-1).stackIds, []);
  const waiting = model.frames.find((frame) => frame.activeId !== model.nodes[0].id && frame.stackIds.includes(model.nodes[0].id));
  assert.ok(waiting, "root remains on the stack while a child is active");
  assert.equal(model.frames.at(-1).result, 24);
});

test("HF15 斐波那契反例：fib(4)=3 但朴素递归需要 9 次调用", () => {
  const model = buildRecursionTrace({ algorithm: "fibonacci", n: 4 });
  assert.equal(model.result, 3);
  assert.equal(model.callCount, 9);
  assert.equal(model.frames.filter((frame) => frame.phase === "call").length, 9);
  assert.equal(model.frames.filter((frame) => frame.phase === "return").length, 9);
  assert.throws(() => buildRecursionTrace({ algorithm: "factorial", n: -1 }), RangeError);
});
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
  DEFAULT_LINKED_RECORDS,
  createAxisScale,
  analyzeRecords,
  clearSelection,
  clusterStep,
  clusterTrace,
  assignClusters,
  DEFAULT_BASKET_RECORDS,
  analyzeAssociation,
  DEFAULT_KNN_SAMPLES,
  DEFAULT_KNN_QUERY,
  classifyKnn,
  knnDecisionGrid,
  DEFAULT_CLEAN_RECORDS,
  cleanRecords,
  DEFAULT_STREAM_EVENTS,
  simulateStream,
  DEFAULT_PATH_NODES,
  DEFAULT_PATH_EDGES,
  dijkstraTrace,
  sequenceTrace,
  flowchartTrace,
  inspectUtf8,
  inspectBitmap,
  inspectBinary8421,
  SORTED_SEARCH_ARRAY,
  sortSearchTrace,
  stackOp,
  linkedListInsert,
  treeTraversal,
  isSameSubnet,
  simulateNetwork,
  simulateControlLoop,
  inspectSecurity,
  evaluateQaRules,
  evaluateLogicGate,
  cpuCycleTrace,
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
test("HF01 分拣臂的指垫中心跟随升降和横移，漏抓时不追箱子", async () => {
  const { Scene, Vector3 } = await import("three");
  const { ModelKit } = await import("../packages/it/src/machine-parts.ts");
  const { buildRobot } = await import("../packages/it/src/machine-robot.ts");
  const scene = new Scene();
  const kit = new ModelKit();
  try {
    const robot = buildRobot(kit, scene);
    for (const delay of [2.1, 2.3]) {
      for (let frame = 0; frame <= 350; frame += 5) {
        const state = sortingCycle(0.5, delay, frame / 50);
        robot.draw(state);
        for (const side of [-1, 1]) {
          const jaw = scene.getObjectByName(side < 0 ? "gripper-jaw-left" : "gripper-jaw-right");
          const pad = jaw.localToWorld(new Vector3(0, -0.084, -side * 0.018));
          assert.ok(Math.abs(pad.x - 1.05) < 1e-6);
          assert.ok(Math.abs(pad.z - state.z - side * state.gap / 2) < 1e-6);
          assert.ok(pad.y > state.lift && pad.y < state.lift + 0.14);
        }
      }
    }
  } finally {
    kit.dispose();
  }
});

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

test("O01 线性与对数坐标可逆、含极值与全同重复值且对数拒收非正值", () => {
  for (const mode of ["linear", "log"]) {
    const s = createAxisScale([8, 8, 1200], mode);
    for (const v of [8, 120, 1200]) {
      const u = s.toUnit(v);
      assert.ok(Math.abs(s.fromUnit(u) - v) < 1e-9);
    }
    const flat = createAxisScale([42, 42, 42], mode);
    assert.equal(flat.toUnit(42), 0.5);
    assert.ok(Math.abs(flat.fromUnit(0.5) - 42) < 1e-9);
  }
  assert.throws(() => createAxisScale([0, 10], "log"), RangeError);
  assert.throws(() => createAxisScale([-5, 10], "log"), RangeError);
});

test("O01 筛选与闭区间刷选组合、聚合一致、空结果与清空恢复", () => {
  assert.equal(DEFAULT_LINKED_RECORDS.length, 24);
  const sample = [
    { id: "a", category: "甲", x: 10, y: 20, label: "边界点" },
    { id: "b", category: "甲", x: 10, y: 20, label: "重复坐标" },
    { id: "c", category: "乙", x: 10, y: 20, label: "不同类同坐标" },
    { id: "d", category: "甲", x: 50, y: 80, label: "区外点" },
  ];
  const sel = {
    scale: "linear",
    categories: ["甲"],
    brush: { x0: 25, y0: 30, x1: 10, y1: 20 }, // 反向拖拽且含边界 x=10, y=20
    activeId: "d",
  };
  const res = analyzeRecords(sample, sel);
  assert.deepEqual(
    res.brushed.map((r) => r.id),
    ["a", "b"],
  );
  assert.equal(res.activeId, null); // activeId 不在匹配集中自动清除
  assert.equal(
    res.bins.reduce((sum, bin) => sum + bin.count, 0),
    res.brushed.length,
  );
  assert.deepEqual(res.bins, [
    { category: "甲", count: 2, total: 3 },
    { category: "乙", count: 0, total: 1 },
  ]);

  const empty = analyzeRecords(sample, {
    scale: "log",
    categories: ["乙"],
    brush: { x0: 100, y0: 100, x1: 200, y1: 200 },
    activeId: "c",
  });
  assert.equal(empty.brushed.length, 0);
  assert.equal(empty.activeId, null);
  assert.equal(
    empty.bins.reduce((sum, bin) => sum + bin.count, 0),
    0,
  );

  const restored = analyzeRecords(sample, clearSelection("log"));
  assert.equal(restored.brushed.length, sample.length);
  assert.equal(
    restored.bins.reduce((sum, bin) => sum + bin.count, 0),
    sample.length,
  );

  assert.throws(
    () =>
      analyzeRecords(
        [
          { id: "dup", category: "甲", x: 1, y: 1 },
          { id: "dup", category: "乙", x: 2, y: 2 },
        ],
        clearSelection(),
      ),
    RangeError,
  );
});

test("M01 确定性聚类：单簇 0、4 新中心为 2，空簇保留原位，等距平票选最小索引", () => {
  const single = clusterStep(
    [
      { id: "p1", x: 0, y: 0 },
      { id: "p2", x: 4, y: 0 },
    ],
    [{ id: "c1", x: 10, y: 0 }],
  );
  assert.equal(single.centers[0].x, 2);
  assert.equal(single.centers[0].y, 0);
  assert.deepEqual(single.emptyCenters, []);

  const emptyCase = clusterStep(
    [
      { id: "p1", x: 0, y: 0 },
      { id: "p2", x: 2, y: 0 },
    ],
    [
      { id: "c1", x: 1, y: 0 },
      { id: "c2", x: 99, y: 99 },
    ],
  );
  assert.deepEqual(emptyCase.emptyCenters, ["c2"]);
  assert.deepEqual(emptyCase.centers[1], { id: "c2", x: 99, y: 99 });

  const tie = assignClusters(
    [{ id: "mid", x: 2, y: 0 }],
    [
      { id: "c1", x: 0, y: 0 },
      { id: "c2", x: 4, y: 0 },
    ],
  );
  assert.equal(tie[0].cluster, 0);

  const trace = clusterTrace(
    [
      { id: "a", x: 0, y: 0 },
      { id: "b", x: 4, y: 0 },
    ],
    [{ id: "c1", x: 10, y: 0 }],
  );
  assert.equal(trace.at(-1).converged, true);
  assert.equal(trace.at(-1).centers[0].x, 2);
});

test("L01 关联规则：10 笔中同时含甲乙 3 笔支持度 30%，含甲 4 笔置信度 75%，分母 0 与同项报错", () => {
  const res = analyzeAssociation(DEFAULT_BASKET_RECORDS, "甲", "乙", "antecedent", "T05");
  assert.equal(res.totalCount, 10);
  assert.equal(res.antecedentCount, 4);
  assert.equal(res.bothCount, 3);
  assert.ok(Math.abs(res.support - 0.3) < 1e-12);
  assert.ok(Math.abs(res.confidence - 0.75) < 1e-12);
  assert.deepEqual(res.matrix, { both: 3, antOnly: 1, consOnly: 2, neither: 4 });
  assert.equal(res.shownRecords.length, 4);
  assert.equal(res.activeId, null); // T05 不含甲，脱离筛选范围后清除 activeId

  const rev = analyzeAssociation(DEFAULT_BASKET_RECORDS, "乙", "甲", "both", "T01");
  assert.equal(rev.antecedentCount, 5);
  assert.ok(Math.abs(rev.confidence - 0.6) < 1e-12);
  assert.equal(rev.activeId, "T01");

  const zeroDenom = analyzeAssociation(
    [{ id: "x1", items: ["丙"] }],
    "甲",
    "乙",
  );
  assert.equal(zeroDenom.confidence, null);
  assert.throws(() => analyzeAssociation(DEFAULT_BASKET_RECORDS, "甲", "甲"), RangeError);
});

test("N01 近邻分类：三近邻两甲一乙判甲、平票取最近邻、样本偏见翻转预测", () => {
  const res = classifyKnn(DEFAULT_KNN_SAMPLES, DEFAULT_KNN_QUERY, 3);
  assert.equal(res.predicted, "甲");
  assert.equal(res.tied, false);
  assert.deepEqual(res.votes, { 甲: 2, 乙: 1 });

  // 平票（k=2，1 甲 1 乙）：取最近邻
  const tie = classifyKnn(
    [
      { id: "a", x: 10, y: 0, label: "甲" },
      { id: "b", x: 16, y: 0, label: "乙" },
    ],
    { x: 12, y: 0 },
    2,
  );
  assert.equal(tie.tied, true);
  assert.equal(tie.predicted, "甲");
  assert.match(tie.tieRule, /最近邻/);

  // 制造样本偏见（只保留乙与远端甲1）导致原“甲”点被判为“乙”
  const biased = classifyKnn(
    DEFAULT_KNN_SAMPLES.filter((s) => s.label === "乙" || s.id === "A1"),
    DEFAULT_KNN_QUERY,
    3,
  );
  assert.equal(biased.predicted, "乙");

  const grid = knnDecisionGrid(DEFAULT_KNN_SAMPLES, 3, 0, 100, 0, 100, 6, 4);
  assert.equal(grid.length, 24);
  assert.throws(() => classifyKnn(DEFAULT_KNN_SAMPLES, DEFAULT_KNN_QUERY, 99), RangeError);
});

test("K01 记录清洗：缺失填充、去重保留全部来源 ID、前导零对照与脱敏导出不含原值", () => {
  const res = cleanRecords(DEFAULT_CLEAN_RECORDS, {
    fillMissing: true,
    dedupe: true,
    codeType: "text",
    mask: true,
  });
  assert.equal(res.rows.length, 5);
  const merged = res.rows.find((r) => r.code === "0007");
  assert.deepEqual(merged.sourceIds, ["S02", "S05"]);
  assert.equal(merged.score, res.fillValue);
  assert.ok(!res.exportedText.includes("13800138001"));
  assert.ok(!res.exportedText.includes("张敏"));

  const num = cleanRecords(DEFAULT_CLEAN_RECORDS, {
    fillMissing: false,
    dedupe: false,
    codeType: "number",
    mask: false,
  });
  assert.equal(num.rows[0].code, "42");
});

test("I01 数据流采样：无积压结束保留加丢弃等于总数，偏置采样拉高均值", () => {
  const uniform = simulateStream(DEFAULT_STREAM_EVENTS, 3, 1, "uniform");
  const uLast = uniform.at(-1);
  assert.equal(uLast.drained, true);
  assert.equal(uLast.keptCount + uLast.droppedCount, DEFAULT_STREAM_EVENTS.length);

  const biased = simulateStream(DEFAULT_STREAM_EVENTS, 3, 1, "biased");
  const bLast = biased.at(-1);
  assert.equal(bLast.drained, true);
  assert.equal(bLast.keptCount + bLast.droppedCount, DEFAULT_STREAM_EVENTS.length);
  assert.ok(bLast.biasDelta > 15);
});

test("C01 路径搜索：直达 9 经停 3+4 选 7、断路不可达、禁止负权", () => {
  const trace = dijkstraTrace(DEFAULT_PATH_NODES, DEFAULT_PATH_EDGES, "A", "C");
  const last = trace.at(-1);
  assert.equal(last.reachable, true);
  assert.equal(last.totalCost, 7);
  assert.deepEqual(last.pathNodes, ["A", "B", "C"]);

  const broken = dijkstraTrace(
    DEFAULT_PATH_NODES,
    DEFAULT_PATH_EDGES.map((e) => (e.to === "C" ? { ...e, weight: null } : e)),
    "A",
    "C",
  );
  assert.equal(broken.at(-1).reachable, false);
  assert.equal(broken.at(-1).totalCost, null);

  assert.throws(
    () =>
      dijkstraTrace(
        DEFAULT_PATH_NODES,
        [{ id: "neg", from: "A", to: "C", weight: -1 }],
        "A",
        "C",
      ),
    RangeError,
  );
});

test("F01 顺序执行：输入消费、字符串拼接与数值相加、回退不重复输出", () => {
  const strTrace = sequenceTrace(["12", "3"], false);
  assert.deepEqual(strTrace[0].remainingInputs, ["12", "3"]);
  assert.deepEqual(strTrace[1].remainingInputs, ["3"]);
  assert.deepEqual(strTrace.at(-1).out, ["123"]);
  assert.deepEqual(strTrace[3].out, []);

  const intTrace = sequenceTrace(["12", "3"], true);
  assert.deepEqual(intTrace.at(-1).out, ["15"]);

  const badInt = sequenceTrace(["abc", "3"], true);
  assert.ok(badInt.at(-1).error);
});

test("D01 流程图执行器：缺出口定位具体节点、单步回退、循环超限保护停止", () => {
  const missing = flowchartTrace(3, 16, true);
  assert.equal(missing[0].status, "invalid");
  assert.equal(missing[0].errorNodeId, "N3");

  const ok = flowchartTrace(3, 20, false);
  assert.equal(ok.at(-1).status, "done");
  assert.deepEqual(ok.at(-1).out, ["6"]);

  const limited = flowchartTrace(6, 5, false);
  assert.equal(limited.at(-1).status, "limited");
});

test("B01 媒体编码：UTF-8“中”占 3 字节且禁单字节解码，位图字节计算准确", () => {
  const utf8 = inspectUtf8("中", 0);
  assert.equal(utf8.byteCount, 3);
  assert.deepEqual(utf8.hex, ["E4", "B8", "AD"]);
  assert.equal(utf8.singleByteDecodeOk, false);
  assert.ok(utf8.singleByteError);

  const ascii = inspectUtf8("A", 0);
  assert.equal(ascii.byteCount, 1);
  assert.equal(ascii.singleByteDecodeOk, true);

  const bmp1 = inspectBitmap(4, 4, 1);
  assert.equal(bmp1.totalBytes, 2);
  const bmp24 = inspectBitmap(8, 8, 24);
  assert.equal(bmp24.totalBytes, 192);
});

test("R01 二进制与校验码：8421 同步、1 位翻转报错、2 位翻转漏检反例", () => {
  const ok = inspectBinary8421([0, 0, 1, 0, 1, 0, 1, 0], []);
  assert.equal(ok.decimal, 42);
  assert.equal(ok.hex, "0x2A");
  assert.equal(ok.parityOk, true);

  const flip1 = inspectBinary8421([0, 0, 1, 0, 1, 0, 1, 0], [7]);
  assert.equal(flip1.parityOk, false);

  const flip2 = inspectBinary8421([0, 0, 1, 0, 1, 0, 1, 0], [6, 7]);
  assert.equal(flip2.parityOk, true);
});

test("S01 排序与查找：长度 8 二分最多 4 次比较，有序数组插入优于选择", () => {
  const bin = sortSearchTrace(SORTED_SEARCH_ARRAY, "binary", 9);
  assert.ok(bin.at(-1).comparisons <= 4);
  assert.equal(bin.at(-1).foundIndex, 7);

  const ins = sortSearchTrace(SORTED_SEARCH_ARRAY, "insertion");
  const sel = sortSearchTrace(SORTED_SEARCH_ARRAY, "selection");
  assert.ok(ins.at(-1).comparisons < sel.at(-1).comparisons);
});

test("T01 线性结构与二叉树：栈空/满报错不变、断链反例、四种遍历", () => {
  const emptyPop = stackOp([], "pop");
  assert.ok(emptyPop.error);
  assert.deepEqual(emptyPop.items, []);

  const llBad = linkedListInsert(true);
  assert.deepEqual(llBad.lost, ["B", "C"]);

  assert.deepEqual(treeTraversal("preorder"), ["A", "B", "D", "E", "C", "F", "G"]);
  assert.deepEqual(treeTraversal("inorder"), ["D", "B", "E", "A", "F", "C", "G"]);
  assert.deepEqual(treeTraversal("levelorder"), ["A", "B", "C", "D", "E", "F", "G"]);
});

test("U01 网络分包与路由：子网判断、TTL=1 丢弃、断链不可达", () => {
  assert.equal(isSameSubnet("192.168.1.10", "192.168.1.25", "255.255.255.0"), true);
  assert.equal(isSameSubnet("192.168.1.10", "203.0.113.10", "255.255.255.0"), false);
  const ok = simulateNetwork({ dataBytes: 1500, mtu: 600, ttl: 4, linkBroken: false });
  assert.equal(ok.delivered, true);
  assert.equal(ok.packetCount, 3);
  assert.deepEqual(ok.steps.map(s=>s.ttlLeft), [4,4,3,2,2]);
  const minimum = simulateNetwork({ dataBytes: 1500, mtu: 600, ttl: 3, linkBroken: false });
  assert.equal(minimum.steps.at(-1).ttlLeft, 1);
  const ttlDrop = simulateNetwork({ dataBytes: 1500, mtu: 600, ttl: 1, linkBroken: false });
  assert.equal(ttlDrop.delivered, false);
});

test("V01 过程与控制：滞回防抖显著减少切换次数", () => {
  const jitter = simulateControlLoop("closed", 25, 0, 20);
  const smooth = simulateControlLoop("closed", 25, 1.5, 20);
  assert.ok(smooth.switches < jitter.switches);
});

test("W01 密码与安全：1 字符篡改摘要雪崩验签失败，仅公钥不可解", () => {
  const clean = inspectSecurity("Hello", 3, false);
  assert.equal(clean.signatureValid, true);
  assert.equal(clean.publicKeyCanDecrypt, false);
  const bad = inspectSecurity("Hello", 3, true);
  assert.equal(bad.signatureValid, false);
  assert.notEqual(bad.digestHex, bad.tamperedDigestHex);
});

test("P01 规则问答：命中规则给证据、反例失效拒答、无匹配拒答", () => {
  const hit = evaluateQaRules("空调不制冷且指示灯闪烁", false);
  assert.equal(hit.refused, false);
  assert.equal(hit.matchedRule.id, "R1");

  const counter = evaluateQaRules("空调不制冷且指示灯闪烁", true);
  assert.equal(counter.refused, true);

  const miss = evaluateQaRules("今天天气怎么样", false);
  assert.equal(miss.refused, true);
  assert.equal(miss.matchedRule, null);
});

test("X01 逻辑门与指令周期：半加器 1+1 和 0 进位 1，取指译码执行更新 R1", () => {
  const ha = evaluateLogicGate("HALF_ADDER", 1, 1);
  assert.equal(ha.out, 0);
  assert.equal(ha.carry, 1);

  const cpu = cpuCycleTrace(3, 5);
  assert.equal(cpu.length, 3);
  assert.equal(cpu[2].r1, 8);
});

test("P02 规则问答：多条规则同时命中时 hits 保留全部规则、匹配槽与各自证据", () => {
  const res = evaluateQaRules("空调不制冷且指示灯闪烁，同时无法开机", false);
  assert.equal(res.refused, false);
  assert.equal(res.matchedRule?.id, "R1");
  assert.deepEqual(res.matchedKeywords, ["不制冷", "闪烁"]);
  assert.equal(res.hits.length, 2);
  assert.deepEqual(
    res.hits.map((hit) => hit.rule.id),
    ["R1", "R2"],
  );
  assert.deepEqual(res.hits[0].matchedKeywords, ["不制冷", "闪烁"]);
  assert.deepEqual(res.hits[0].matchedSlots, [0, 1]);
  assert.match(res.hits[0].evidence, /不制冷/);
  assert.match(res.hits[0].evidence, /闪烁/);
  assert.deepEqual(res.hits[1].matchedKeywords, ["无法开机"]);
  assert.deepEqual(res.hits[1].matchedSlots, [0]);
  assert.match(res.hits[1].evidence, /无法开机/);
  assert.deepEqual(evaluateQaRules("今天天气怎么样", false).hits, []);
});

test("I02 数据流采样：偏置策略逐事件暴露 retainedIds/discardedIds，且最终守恒", () => {
  const events = [
    { id: "A1", group: "A", value: 10 },
    { id: "A2", group: "A", value: 20 },
    { id: "B1", group: "B", value: 40 },
    { id: "B2", group: "B", value: 50 },
  ];
  const biased = simulateStream(events, 2, 1, "biased").at(-1);
  assert.deepEqual(biased.retainedIds, ["A2", "A1", "B2"]);
  assert.deepEqual(biased.discardedIds, ["B1"]);
  assert.equal(biased.retainedIds.length + biased.discardedIds.length, events.length);
  assert.deepEqual(
    biased.eventStates.map((state) => [state.id, state.status]),
    [
      ["A1", "retained"],
      ["A2", "retained"],
      ["B1", "discarded"],
      ["B2", "retained"],
    ],
  );

  const uniform = simulateStream(events, 2, 1, "uniform").at(-1);
  assert.deepEqual(uniform.discardedIds, ["B2"]);
  assert.equal(uniform.retainedIds.length + uniform.discardedIds.length, events.length);
});

test("S01 场景快照：scenes-3d normalize 读取自定义 records 而非回退默认数据", async () => {
  const { normalizeIt3DSnapshot, normalizeIt3DRecords } = await import(
    "../packages/it/src/scenes-3d.ts"
  );
  const records = [
    { id: "CUSTOM-1", category: "测试类", x: 17, y: 230, label: "自定义记录" },
    { id: "CUSTOM-2", category: "测试类", x: 41, y: 90, label: "第二条" },
    { id: "CUSTOM-3", category: "测试类", x: 9, y: 12 },
  ];
  const snapshot = {
    mode: "interactive",
    frame: 1,
    params: { activeId: "CUSTOM-2", records },
  };
  const normalized = normalizeIt3DSnapshot(snapshot);
  assert.equal(normalized.frame, 1);
  assert.deepEqual(normalized.params.records, records);
  assert.deepEqual(normalizeIt3DRecords(snapshot), records);
});
