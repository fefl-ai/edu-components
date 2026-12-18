import { chromium } from "playwright";
import { checkControls } from "./controls.mjs";
import { checkQa } from "./qa.mjs";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({ preview: { host: "127.0.0.1", port: 0 } });
let browser;
try {
  browser = await chromium.launch({
    channel: "msedge",
    args: ["--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({
    viewport: { width: 1100, height: 840 },
  });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(server.resolvedUrls.local[0]);
  const open = async (name) => {
    await page.evaluate((id) => (location.hash = id), name);
    await page.locator("edu-" + name).waitFor();
  };
  assert.equal(await page.locator("#cards a").count(), 8);
  await page.getByRole("searchbox").fill("波形观察");
  assert.equal(await page.locator("#cards a").count(), 1);
  await page.locator("#cards a").click();
  await page.locator("edu-waveform").waitFor();
  await page.getByText("返回组件库").click();
  await page.getByRole("searchbox").clear();
  await page.getByRole("button", { name: "通用组件" }).click();
  assert.equal(await page.locator("#cards a").count(), 3);
  await page.getByRole("button", { name: "全部" }).click();
  await page.screenshot({ path: "dist/gallery.png", fullPage: true });
  await page.setViewportSize({ width: 375, height: 800 });
  assert.ok(
    await page.evaluate(() => document.documentElement.scrollWidth <= 375),
  );
  await page.setViewportSize({ width: 1100, height: 840 });
  await open("signal");
  await checkControls(page);
  const { checkWaveform } = await import("./waveform.mjs");
  await checkWaveform(page);
  const click = (text) =>
    page.getByRole("button", { name: text, exact: true }).click();
  for (const [i, name] of [
    "signal",
    "expression",
    "branch",
    "loop",
    "sorter",
  ].entries()) {
    await open(name);
    const panel = page.locator("edu-" + name);
    await panel.waitFor();
    if (name === "loop") {
      const end = () => panel.evaluate((el) => el.seek(el.count - 1));
      const output = () =>
        panel.locator('output[aria-label="标准输出"]').textContent();
      const cell = (i, j) =>
        panel.getByRole("button", { name: new RegExp("i=" + i + ", j=" + j) });
      await cell(0, 2).click();
      assert.equal(await output(), "0 0\n0 1");
      assert.ok(await cell(0, 3).isDisabled());
      await click("下一步");
      await panel.getByText(/暂时保留/).waitFor();
      assert.deepEqual(
        await panel.locator(".metric output").allTextContents(),
        ["1", "2"],
      );
      await click("for · continue");
      await cell(0, 3).click();
      assert.equal(await output(), "0 0\n0 1\n0 3");
      await click("上一步");
      assert.equal(await output(), "0 0\n0 1");
      await end();
      await page.screenshot({ path: "dist/loop-continue.png", fullPage: true });
      await click("while");
      await end();
      assert.equal(await output(), "0\n1\n2\n3\n4");
      await panel.getByText(/正常结束/).waitFor();
      await panel.getByRole("slider", { name: "步长" }).press("Home");
      await end();
      await panel.getByText(/保护停止/).waitFor();
      assert.equal(await output(), Array(8).fill("0").join("\n"));
      await page.screenshot({ path: "dist/while.png", fullPage: true });
      await click("重置");
    }
    if (name === "branch") {
      const end = () => panel.evaluate((el) => el.seek(el.count - 1));
      const output = () => panel.locator("output").textContent();
      await end();
      assert.equal(await output(), "等于");
      await click("and 短路");
      await end();
      assert.equal(await output(), "不满足");
      await panel.getByText(/未执行除法/).waitFor();
      await page.screenshot({ path: "dist/short-circuit.png", fullPage: true });
      await panel.evaluate((el) => el.seek(0));
      assert.equal(await panel.getByText(/未执行除法/).count(), 0);
      await click("or 短路");
      await end();
      assert.equal(await output(), "满足");
      await panel.getByRole("slider", { name: "输入 x" }).press("ArrowRight");
      await end();
      assert.equal(await panel.getByText(/未执行除法/).count(), 0);
      await click("重置");
    }
    if (name === "expression") {
      const editor = panel.getByRole("textbox");
      const parse = async (src) => {
        await editor.fill(src);
        await click("解析");
      };
      const end = async () => panel.evaluate((el) => el.seek(el.count - 1));
      const output = () => panel.locator("output").textContent();
      await end();
      assert.equal(await output(), "14");
      await click("括号示例");
      await end();
      assert.equal(await output(), "20");
      await parse("a + b * (c - 2)");
      await panel.locator("svg [role=button]").nth(4).click();
      assert.equal(await output(), "4");
      await click("上一步");
      assert.equal(await output(), "2");
      await end();
      assert.equal(await output(), "14");
      await parse("a != 0 and 10 / a > 2");
      await panel
        .getByRole("slider", { name: "变量 a", exact: true })
        .press("ArrowLeft");
      await panel
        .getByRole("slider", { name: "变量 a", exact: true })
        .press("ArrowLeft");
      await end();
      assert.equal(await output(), "False");
      assert.ok((await panel.locator("svg").getByText("已跳过").count()) > 0);
      await parse('2 + "3"');
      await end();
      assert.equal(await output(), "TYPE");
      await parse("2 / 0");
      await end();
      assert.equal(await output(), "ZERO");
      await parse("window.alert(1)");
      await panel.getByRole("alert").waitFor();
      assert.equal(await output(), "ZERO");
      await click("重置");
      assert.equal(await editor.inputValue(), "a + b * 4");
    }
    if (i === 0) {
      const sliders = panel.locator("section input");
      const set = async (index, value) =>
        sliders.nth(index).evaluate((el, v) => {
          el.value = String(v);
          el.dispatchEvent(new Event("input"));
        }, value);
      await set(0, 10);
      await set(1, 8);
      await set(2, 2);
      await panel.getByText(/方波与采样点/).waitFor();
      await panel.getByText(/基频折叠 2 Hz/).waitFor();
      assert.equal(await panel.locator("polyline").count(), 2);
      await click("下一步");
      const before = await panel.locator("output").allTextContents();
      await click("演示");
      assert.deepEqual(await panel.locator("output").allTextContents(), before);
      await click("交互");
      await click("重置");
    }
    await click("下一步");
    await click("演示");
    assert.equal(await panel.evaluate((p) => p.frame), 1);
    assert.ok(await panel.locator("section input").first().isDisabled());
    await click("播放");
    await page.waitForFunction(
      (n) => document.querySelector("edu-" + n).frame > 1,
      name,
    );
    await click("暂停");
    if (i === 4) {
      await click("检测");
      assert.ok(await panel.evaluate((el) => el.result.blocked));
      await click("横移");
      assert.equal(await panel.locator("output").textContent(), "横移");
      await panel.screenshot({ path: "dist/transfer.png" });
      await click("落料");
      assert.equal(await panel.locator("output").textContent(), "落料");
      await click("结束");
      assert.equal(await panel.locator("output").textContent(), "已入托");
      await click("交互");
      const delay = panel.getByRole("slider", { name: "夹取时刻 · s" });
      await delay.press("ArrowRight");
      await delay.press("ArrowRight");
      await click("夹取");
      assert.equal(await panel.locator("output").textContent(), "漏抓");
      await click("重置");
      await panel.getByRole("slider", { name: "光束位置 · m" }).press("End");
      await click("结束");
      assert.equal(await panel.locator("output").textContent(), "信号过晚");
      await click("重置");
      await click("漫游");
      await page.mouse.move(450, 430);
      await page.mouse.down();
      await page.mouse.move(570, 470, { steps: 6 });
      await page.mouse.up();
      await click("复位视角");
      assert.equal(await panel.locator("canvas").count(), 1);
      assert.ok(await panel.evaluate((p) => !!p.draw), await panel.innerText());
    }
    await click("交互");
    await click("重置");
    assert.equal(await panel.evaluate((p) => p.frame), 0);
    await page.setViewportSize({ width: 375, height: 800 });
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= 375),
    );
    await page.setViewportSize({ width: 1100, height: 840 });
    await page.screenshot({ path: "dist/" + name + ".png", fullPage: true });
    console.log(name, "OK");
  }
  await click("切换主题");
  await page.screenshot({ path: "dist/alternate.png" });
  await open("signal");
  assert.deepEqual(
    await page.evaluate(async () => {
      const a = document.querySelector("edu-signal"),
        b = document.createElement("edu-signal");
      document.body.append(b);
      let intent;
      b.addEventListener(
        "edu:intent",
        (e) => (intent = e.detail.payload.frame),
      );
      b.input = {
        version: 1,
        id: "b",
        kind: "edu-signal",
        config: {},
        data: {},
        state: b.snapshot(),
      };
      b.seek(4);
      a.seek(2);
      await b.updateComplete;
      const result = [intent, a.frame, b.frame];
      b.remove();
      return result;
    }),
    [4, 2, 0],
  );
  await checkQa(page, open);
  await page.goto(new URL("../dist/preview.html", import.meta.url).href);
  await open("signal");
  await open("sorter");
  await page.locator("edu-sorter canvas").waitFor();
  assert.ok(await page.locator("edu-sorter").evaluate((p) => !!p.draw));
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
  console.log("offline preview OK");
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  server.httpServer.close();
}
