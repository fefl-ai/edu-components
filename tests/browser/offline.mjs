import assert from "node:assert/strict";
export async function checkOffline({page, open}) {
  await page.goto(new URL("../../dist/preview.html", import.meta.url).href);
  await open("signal");
  await open("sorter");
  await page.locator("edu-sorter canvas").waitFor();
  assert.ok(await page.locator("edu-sorter").evaluate((p) => !!p.draw));
  const gantry = page.locator("#preview edu-sorter");
  await gantry.getByRole("button", { name: "横移", exact: true }).click();
  const carried = await gantry.evaluate((el) => el.snapshot());
  assert.ok(carried.frame > 0);
  await gantry.getByRole("button", { name: "复位视角" }).click();
  assert.deepEqual(await gantry.evaluate((el) => el.snapshot()), carried);
  await open("waveform");
  const scope = page.locator("edu-waveform");
  await scope.getByRole("slider", { name: "波形测量游标" }).click();
  assert.equal(await scope.evaluate((el) => el.frame), 16);
  await page.screenshot({ path: "dist/waveform.png", fullPage: true });
  await open("expression");
  const exp = page.locator("edu-expression");
  assert.deepEqual(
    await exp.evaluate(async (el) => {
      const input = {
        version: 1,
        id: "expr-test",
        kind: el.localName,
        config: { formula: "a + b * (c - 2)" },
        data: { a: 2, b: 3, c: 6 },
      };
      el.input = input;
      el.input = { ...input, state: el.snapshot() };
      let intents = 0;
      el.addEventListener("edu:intent", (e) => {
        intents++;
        el.input = { ...input, state: e.detail.payload };
      });
      el.seek(el.count - 1);
      await el.updateComplete;
      return [
        intents,
        el.snapshot().formula,
        el.shadowRoot.querySelector("output").textContent,
        el.shadowRoot.querySelector("aside p").textContent,
      ];
    }),
    [1, "a + b * (c - 2)", "14", "a + b * (c - 2)"],
  );
  await open("parameter");
  await page.getByRole("slider", { name: "增益" }).press("ArrowRight");
  assert.equal(
    await page.locator("edu-parameter").evaluate((el) => el.data.value),
    1.1,
  );
  await page.screenshot({ path: "dist/controls.png", fullPage: true });
  await open("loop");
  const offlineLoop = page.locator("edu-loop");
  assert.deepEqual(
    await offlineLoop.evaluate(async (el) => {
      const input = {
        version: 1,
        id: "controlled-loop",
        kind: "edu-loop",
        config: {},
        data: { kind: 1, limit: 4, increment: 2, budget: 2 },
      };
      el.input = input;
      el.input = { ...input, state: el.snapshot() };
      let state,
        events = 0;
      el.addEventListener("edu:intent", (e) => {
        state = e.detail.payload;
        events++;
      });
      el.seek(el.count - 1);
      const before = el.frame;
      await new Promise((resolve) => setTimeout(resolve, 60));
      el.input = { ...input, state };
      await el.updateComplete;
      return [
        before,
        events,
        el.shadowRoot.querySelector("output[aria-label]").textContent,
        el.trace()[el.frame].status,
      ];
    }),
    [0, 1, "0\n2", "done"],
  );
  await open("linked-analysis");
  const la = page.locator("edu-linked-analysis");
  await la.locator("[data-match-count]").waitFor();
  assert.equal(
    await la.locator("[data-match-count]").textContent().then((s) => s.trim()),
    "匹配 24 / 24 条",
  );
  await la.getByRole("button", { name: "对数" }).click();
  assert.equal(await la.evaluate((el) => el.snapshot().params.scale), "log");
  await page.locator("#gallery").evaluate(() => {});
  console.log("linked-analysis entry OK");

  await open("clustering");
  const cl = page.locator("edu-clustering");
  await cl.locator('circle[data-point-id="P1"]').click();
  await cl.getByRole("button", { name: "设为 C2" }).click();
  assert.equal(
    await cl.evaluate((el) => el.snapshot().params.points.find((p) => p.id === "P1").cluster),
    1,
  );
  await cl.getByRole("button", { name: /回退/ }).click();
  assert.equal(
    await cl.evaluate((el) => el.snapshot().params.points.find((p) => p.id === "P1").cluster),
    0,
  );
  // Drag center C1 and undo back to initial coordinates
  const c1Box = await cl.locator('g[data-center-id="C1"] circle').boundingBox();
  assert.ok(c1Box);
  await page.mouse.move(c1Box.x + c1Box.width / 2, c1Box.y + c1Box.height / 2);
  await page.mouse.down();
  await page.mouse.move(c1Box.x + c1Box.width / 2 + 60, c1Box.y + c1Box.height / 2 + 30);
  await page.mouse.up();
  const draggedC1 = await cl.evaluate((el) => el.snapshot().params.centers[0]);
  assert.notDeepEqual(draggedC1, { id: "C1", x: 20, y: 80 });
  await cl.getByRole("button", { name: /回退/ }).click();
  assert.deepEqual(await cl.evaluate((el) => el.snapshot().params.centers[0]), { id: "C1", x: 20, y: 80 });
  // Interactive step vs demo step consistency
  await cl.getByRole("button", { name: "执行一步" }).click();
  const interactiveStep1 = await cl.evaluate((el) => el.snapshot().params.centers);
  await cl.getByRole("button", { name: "演示" }).click();
  await cl.getByRole("button", { name: "下一步" }).click();
  const demoStep1 = await cl.evaluate((el) => el.snapshot().params.centers);
  assert.deepEqual(demoStep1, interactiveStep1);
  console.log("clustering entry OK");

  await open("association");
  const assoc = page.locator("edu-association");
  assert.equal(await assoc.locator("[data-support] output").textContent(), "30%");
  assert.equal(await assoc.locator("[data-confidence] output").textContent(), "75%");
  await assoc.locator('button[data-scope="antecedent"]').click();
  assert.equal(await assoc.locator("edu-record-table").evaluate((t) => t.records.length), 4);
  await assoc.locator('edu-record-table').locator('tr[data-record-id="T02"]').click();
  assert.equal(await assoc.evaluate((el) => el.snapshot().params.activeId), "T02");
  await assoc.getByRole("button", { name: "演示" }).click();
  await assoc.getByRole("button", { name: "下一步" }).click();
  assert.equal(await assoc.locator("edu-record-table").evaluate((t) => t.records.length), 4);
  console.log("association entry OK");

  await open("knn");
  const knn = page.locator("edu-knn");
  await knn.locator("button[data-k='5']").click();
  assert.equal(await knn.locator("button[data-k='5']").getAttribute("aria-pressed"), "true");
  await knn.locator("button[data-k='3']").click();
  assert.equal(await knn.locator("[data-knn-prediction]").textContent(), "预测结果：甲");
  assert.equal(await knn.locator("line[data-neighbor-line]").count(), 3);
  await knn.locator("button[data-bias-btn]").click();
  assert.equal(await knn.locator("[data-knn-prediction]").textContent(), "预测结果：乙");
  await knn.locator("button[data-bias-btn]").click();
  assert.equal(await knn.locator("[data-knn-prediction]").textContent(), "预测结果：甲");
  await knn.locator('circle[data-sample-id="A3"]').click();
  await knn.getByRole("button", { name: "设为乙" }).click();
  assert.equal(
    await knn.evaluate((el) => el.snapshot().params.samples.find((s) => s.id === "A3").label),
    "乙",
  );
  await knn.evaluate(async (el) => {
    const state = el.snapshot();
    const { samples, query } = state.params;
    state.params.k = 6;
    el.input = { version: 1, id: "controlled-board", kind: "edu-knn",
      config: {}, data: { samples, query }, state };
    await el.updateComplete;
  });
  assert.equal(await knn.locator("button[data-k='6']").getAttribute("aria-pressed"), "true");
  console.log("knn entry OK");

  await open("cleaning");
  const clean = page.locator("edu-cleaning");
  await clean.locator("button[data-clean-fill]").click();
  await clean.locator("button[data-clean-dedupe]").click();
  await clean.locator("button[data-clean-mask]").click();
  assert.match(await clean.locator("[data-provenance]").textContent(), /5 \/ 6 条/);
  const exported = await clean.locator("[data-clean-export]").textContent();
  assert.ok(!exported.includes("13800138001"));
  assert.ok(exported.includes("S05"));
  await clean.locator("button[data-clean-type]").click();
  assert.ok((await clean.locator("[data-clean-export]").textContent()).includes('"42"'));
  console.log("cleaning entry OK");

  await open("stream-sampling");
  const st = page.locator("edu-stream-sampling");
  assert.match(await st.locator("[data-stream-counts]").textContent(), /18 \/ 18/);
  await st.locator('button[data-policy="biased"]').click();
  assert.match(await st.locator("[data-stream-bias]").textContent(), /\+/);
  console.log("stream-sampling entry OK");

  await open("pathfinding");
  const pf = page.locator("edu-pathfinding");
  assert.match(await pf.locator("[data-path-result]").textContent(), /A → B → C，总代价 7/);
  await pf.locator('g[data-edge-id="E_AB"] rect').click();
  await pf.locator("button[data-break-edge]").click();
  assert.match(await pf.locator("[data-path-result]").textContent(), /A → D → C，总代价 8/);
  console.log("pathfinding entry OK");

  await open("sequence");
  const sq = page.locator("edu-sequence");
  for (let i = 0; i < 4; i++) await sq.getByRole("button", { name: "下一步" }).click();
  assert.match(await sq.locator("[data-seq-out]").textContent(), /123/);
  await sq.getByRole("button", { name: "上一步" }).click();
  assert.match(await sq.locator("[data-seq-out]").textContent(), /—/);
  await sq.locator("button[data-seq-convert]").click();
  for (let i = 0; i < 4; i++) await sq.getByRole("button", { name: "下一步" }).click();
  assert.match(await sq.locator("[data-seq-out]").textContent(), /15/);
  console.log("sequence entry OK");

  await open("flowchart");
  const fl = page.locator("edu-flowchart");
  await fl.locator("button[data-flow-missing]").click();
  assert.match(await fl.locator("[data-flow-error]").textContent(), /N3/);
  await fl.locator("button[data-flow-missing]").click();
  const flowNext = fl.getByRole("button", { name: "下一步" });
  while (await flowNext.isEnabled()) await flowNext.click();
  assert.match(await fl.locator("[data-flow-out]").textContent(), /6/);
  console.log("flowchart entry OK");

  await open("encoding");
  const enc = page.locator("edu-encoding");
  assert.match(await enc.locator("[data-utf8-count]").textContent(), /3 字节/);
  assert.match(await enc.locator("[data-utf8-error]").textContent(), /无法按单字节/);
  await enc.locator('button[data-adapter="bitmap"]').click();
  assert.match(await enc.locator("[data-bitmap-summary]").textContent(), /总字节 2 B/);
  console.log("encoding entry OK");

  await open("binary");
  const bin = page.locator("edu-binary");
  assert.equal(await bin.locator("[data-bin-dec]").textContent(), "十进制：42");
  await bin.locator("button[data-flip-1]").click();
  assert.match(await bin.locator("[data-parity-status]").textContent(), /奇偶校验报错/);
  await bin.locator("button[data-flip-2]").click();
  assert.match(await bin.locator("[data-parity-status]").textContent(), /漏检反例/);
  console.log("binary entry OK");

  await open("sort-search");
  const ss = page.locator("edu-sort-search");
  await ss.locator('button[data-algo="binary"]').click();
  await ss.locator("button[data-sort-end]").click();
  assert.match(await ss.locator("[data-sort-counts]").textContent(), /比较 [1-4] 次/);
  console.log("sort-search entry OK");

  await open("structures");
  const st2 = page.locator("edu-structures");
  await st2.locator("button[data-op-pop]").click();
  await st2.locator("button[data-op-pop]").click();
  await st2.locator("button[data-op-pop]").click();
  assert.match(await st2.locator("[data-struct-error]").textContent(), /栈空/);
  await st2.locator('button[data-struct="linked-list"]').click();
  await st2.locator("button[data-ll-order]").click();
  assert.match(await st2.locator("[data-ll-msg]").textContent(), /断链丢失/);
  console.log("structures entry OK");

  await open("network");
  const net = page.locator("edu-network");
  await net.locator("button[data-net-break]").click();
  assert.match(await net.locator("[data-net-status]").textContent(), /断开/);
  console.log("network entry OK");

  await open("control-loop");
  const cl2 = page.locator("edu-control-loop");
  const beforeSw = await cl2.locator("[data-ctrl-switches]").textContent();
  await cl2.locator("button[data-ctrl-hyst]").click();
  const afterSw = await cl2.locator("[data-ctrl-switches]").textContent();
  assert.notEqual(beforeSw, afterSw);
  console.log("control-loop entry OK");

  await open("security");
  const sec = page.locator("edu-security");
  await sec.locator("button[data-sec-tamper]").click();
  assert.match(await sec.locator("[data-sec-verify]").textContent(), /验签失败/);
  console.log("security entry OK");

  await open("qa-rules");
  const qa = page.locator("edu-qa-rules");
  await qa.locator("button[data-qa-counter]").click();
  assert.match(await qa.locator("[data-qa-answer]").textContent(), /已拒答/);
  await qa.locator("button[data-qa-unknown]").click();
  assert.match(await qa.locator("[data-qa-answer]").textContent(), /未命中任何/);
  console.log("qa-rules entry OK");

  await open("logic-cpu");
  const lc = page.locator("edu-logic-cpu");
  assert.match(await lc.locator("[data-gate-out]").textContent(), /和 S=0 · 进位 C=1/);
  await lc.locator('button[data-logic-tab="cpu"]').click();
  await lc.getByRole("button", { name: "下一步" }).click();
  await lc.getByRole("button", { name: "下一步" }).click();
  assert.match(await lc.locator("[data-cpu-status]").textContent(), /R1=8/);
  console.log("logic-cpu entry OK");
  console.log("offline preview OK");

  // O02: standalone edu-scatter & edu-record-table tests (brush transaction, cancel, keyboard, bidirectional, 2-instance isolation)
  await page.evaluate(async () => {
    const host = document.createElement("div");
    host.id = "o02-lab";
    document.body.append(host);
    const recordsA = [
      { id: "a1", category: "甲", x: 10, y: 20, label: "样本1" },
      { id: "a2", category: "甲", x: 50, y: 60, label: "样本2" },
      { id: "a3", category: "乙", x: 90, y: 90, label: "样本3" },
    ];
    const recordsB = [
      { id: "b1", category: "丙", x: 5, y: 15, label: "对照1" },
      { id: "b2", category: "丙", x: 80, y: 70, label: "对照2" },
    ];
    const s1 = document.createElement("edu-scatter");
    const s2 = document.createElement("edu-scatter");
    const t1 = document.createElement("edu-record-table");
    const t2 = document.createElement("edu-record-table");
    host.append(s1, t1, s2, t2);
    s1.input = { version: 1, id: "s1", kind: "edu-scatter", config: {}, data: { records: recordsA } };
    s2.input = { version: 1, id: "s2", kind: "edu-scatter", config: {}, data: { records: recordsB } };
    t1.input = { version: 1, id: "t1", kind: "edu-record-table", config: {}, data: { records: recordsA } };
    t2.input = { version: 1, id: "t2", kind: "edu-record-table", config: {}, data: { records: recordsB } };
    window.__o02Events = { s1: 0, s2: 0, t1: 0, t2: 0 };
    s1.addEventListener("edu:change", (e) => {
      window.__o02Events.s1++;
      t1.input = {
        version: 1,
        id: "t1",
        kind: "edu-record-table",
        config: {},
        data: { records: recordsA },
        state: { mode: "interactive", frame: 0, params: { activeId: e.detail.payload.params.activeId } },
      };
    });
    t1.addEventListener("edu:intent", (e) => {
      window.__o02Events.t1++;
      const activeId = e.detail.payload.params.activeId;
      t1.input = {
        version: 1,
        id: "t1",
        kind: "edu-record-table",
        config: {},
        data: { records: recordsA },
        state: { mode: "interactive", frame: 0, params: { activeId } },
      };
      s1.input = {
        version: 1,
        id: "s1",
        kind: "edu-scatter",
        config: {},
        data: { records: recordsA },
        state: { ...s1.snapshot(), params: { ...s1.snapshot().params, activeId } },
      };
    });
    s2.addEventListener("edu:change", () => window.__o02Events.s2++);
    t2.addEventListener("edu:change", () => window.__o02Events.t2++);
    await Promise.all([s1.updateComplete, s2.updateComplete, t1.updateComplete, t2.updateComplete]);
  });

  const scatter1Svg = page.locator("#o02-lab edu-scatter").first().locator("svg");
  await scatter1Svg.scrollIntoViewIfNeeded();
  const box = await scatter1Svg.boundingBox();
  assert.ok(box);
  // Drag brush on scatter 1: move should NOT commit, up commits once
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.65, box.y + box.height * 0.7);
  assert.equal(await page.evaluate(() => window.__o02Events.s1), 0);
  await page.mouse.up();
  assert.equal(await page.evaluate(() => window.__o02Events.s1), 1);
  assert.ok(
    await page.locator("#o02-lab edu-scatter").first().evaluate((el) => !!el.snapshot().params.brush),
  );
  // Esc during drag cancels without committing
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.3);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.8);
  await scatter1Svg.press("Escape");
  await page.mouse.up();
  assert.equal(await page.evaluate(() => window.__o02Events.s1), 1);

  // Keyboard stepping on scatter 1 syncs to record-table 1, leaving instance 2 untouched
  await scatter1Svg.press("ArrowRight");
  assert.equal(
    await page.locator("#o02-lab edu-record-table").first().evaluate((el) => el.snapshot().params.activeId),
    "a1",
  );
  // Click row a3 in record-table 1 syncs back to scatter 1
  await page.locator('#o02-lab edu-record-table').first().locator('tr[data-record-id="a3"]').click();
  assert.equal(
    await page.locator("#o02-lab edu-scatter").first().evaluate((el) => el.snapshot().params.activeId),
    "a3",
  );
  assert.deepEqual(await page.evaluate(() => [window.__o02Events.s2, window.__o02Events.t2]), [0, 0]);
  await page.evaluate(() => document.getElementById("o02-lab")?.remove());
  console.log("O02 scatter & record-table OK");

  // O03: edu-linked-analysis (same-frame consistency, controlled write-back, reset, remount & stale timer discard)
  await page.evaluate(async () => {
    const host = document.createElement("div");
    host.id = "o03-lab";
    document.body.append(host);
    const el = document.createElement("edu-linked-analysis");
    el.id = "o03-main";
    el.interval = 40;
    const baseInput = {
      version: 1,
      id: "o03-main",
      kind: "edu-linked-analysis",
      config: { mode: "interactive" },
      data: {
        records: [
          { id: "r1", category: "数码", x: 10, y: 100, label: "鼠标" },
          { id: "r2", category: "数码", x: 200, y: 20, label: "键盘" },
          { id: "r3", category: "文具", x: 15, y: 300, label: "笔记本" },
          { id: "r4", category: "文具", x: 500, y: 5, label: "钢笔" },
        ],
      },
    };
    host.append(el);
    el.input = baseInput;
    el.input = { ...baseInput, state: el.snapshot() };
    window.__o03 = { input: baseInput, intents: 0, childLeaks: 0 };
    el.addEventListener("edu:intent", (e) => {
      if (e.detail.kind !== "edu-linked-analysis") window.__o03.childLeaks++;
      window.__o03.intents++;
      el.input = { ...baseInput, state: e.detail.payload };
    });
    await el.updateComplete;
  });

  const o03 = page.locator("#o03-main");
  // Filter by 数码
  await o03.locator('button[data-category="数码"]').click();
  assert.equal(await o03.locator("[data-match-count]").textContent().then((s) => s.trim()), "匹配 2 / 4 条");
  assert.equal(await o03.locator("edu-record-table").evaluate((t) => t.records.length), 2);
  // Switch to log scale
  await o03.getByRole("button", { name: "对数" }).click();
  assert.equal(await o03.evaluate((el) => el.snapshot().params.scale), "log");
  // Select row r2 in table -> scatter activeId updates
  await o03.locator('edu-record-table').locator('tr[data-record-id="r2"]').click();
  assert.equal(await o03.locator("edu-scatter").evaluate((s) => s.snapshot().params.activeId), "r2");
  // No child edu:intent leaked to host
  assert.equal(await page.evaluate(() => window.__o03.childLeaks), 0);

  // Switch to demo, start play, immediately unmount & remount to verify stale timer is discarded
  const staleCheck = await o03.evaluate(async (el) => {
    const host = document.getElementById("o03-lab");
    el.setMode("demo");
    await el.updateComplete;
    el.play();
    const frameBeforeRemove = el.frame;
    el.remove();
    await new Promise((r) => setTimeout(r, 90));
    host.append(el);
    await el.updateComplete;
    const frameAfterRemount = el.frame;
    el.reset();
    await el.updateComplete;
    return {
      frameBeforeRemove,
      frameAfterRemount,
      afterResetMode: el.mode,
      afterResetMatched: el.shadowRoot.querySelector("[data-match-count]").textContent.trim(),
    };
  });
  assert.equal(staleCheck.frameBeforeRemove, 0);
  assert.equal(staleCheck.frameAfterRemount, 0);
  assert.equal(staleCheck.afterResetMode, "interactive");
  assert.equal(staleCheck.afterResetMatched, "匹配 4 / 4 条");
  await page.evaluate(() => document.getElementById("o03-lab")?.remove());
  console.log("O03 linked-analysis OK");
}
