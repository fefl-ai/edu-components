import {checkChemDrag} from './chem-drag.mjs';
import { chromium } from "playwright";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { checkControls } from "./controls.mjs";
import { checkQa } from "./qa.mjs";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({ preview: { host: "127.0.0.1", port: 0 } });
let browser;
try {
  const channel =
    process.env.EDU_BROWSER_CHANNEL ??
    (process.env.CI ? "chromium" : "msedge");
  browser = await chromium.launch({
    ...(channel ? { channel } : {}),
    args: ["--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({
    viewport: { width: 1100, height: 840 },
  });
  // Software WebGL can compile the full chemistry gallery on its first reveal.
  const galleryTimeout = Number(process.env.EDU_GALLERY_TIMEOUT_MS) || 15000;
  page.setDefaultTimeout(galleryTimeout);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(server.resolvedUrls.local[0]);
  assert.equal(await page.locator("#mode-sandbox,#mode-corridor,#corridor-canvas").count(),0);
  const exhibit = page.locator("#museum-canvas canvas");
  await exhibit.waitFor({timeout:galleryTimeout});
  assert.equal(await page.locator("#fx-bg").count(), 0, "no animation on a permanently hidden canvas");
  const latest = ["math-section", "tech-crank", "phy-field"];
  const newLabs = [...latest, "math-cone", "tech-gears", "phy-pendulum"];
  assert.equal(await page.locator("#cards *").count(), 0, "keep the closed catalog off the startup path");
  assert.ok(await page.evaluate(names => names.every(n => !customElements.get("edu-"+n)),newLabs),
    "The museum should not register all subject panels at startup");
  const standalone = await browser.newPage();
  for (const [name, unrelated] of [
    ["signal", "linked-analysis"], ["math-cylinder", "math-section"],
    ["tech-control", "tech-crank"], ["phy-circuit", "phy-field"],
    ["sci-heat", "sci-moon"], ["geo-climate", "geo-seasons"],
  ]) {
    await standalone.goto(server.resolvedUrls.local[0] + "#" + name);
    await standalone.locator("edu-" + name).waitFor();
    assert.equal(await standalone.evaluate(id => !!customElements.get("edu-" + id), unrelated), false,
      name + " should not register unrelated panels");
    assert.equal(await standalone.locator("#cards *").count(), 0);
  }
  await standalone.close();
  // A blocked WebGL context must leave each new panel usable without a canvas.
  const fallback = await browser.newPage();
  await fallback.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type,...args) {
      if (type === "webgl2" || type === "webgl") return null;
      return getContext.call(this,type,...args);
    };
  });
  for (const [name, diagram] of [
    ["math-section","[data-section-fallback] svg"],
    ["phy-field","[data-field-stage='2d'] svg"],
    ["tech-crank","[data-crank-stage='2d'] svg"],
    ["math-cone",".stage-host > svg"],
    ["tech-gears","[data-gears-diagram] svg"],
    ["phy-pendulum","[data-pendulum-stage='2d'] svg"],
  ]) {
    await fallback.goto(server.resolvedUrls.local[0]+"#"+name);
    const panel = fallback.locator("edu-"+name);
    await panel.locator(diagram).first().waitFor();
    await panel.evaluate(e => {e.setMode("demo");e.seek(1);});
    assert.equal(await panel.evaluate(e=>e.frame),1,name+" fallback playback");
    assert.equal(await panel.locator("canvas").count(),0);
  }
  await fallback.close();
  const exhibits = page.locator("[data-exhibit]");
  assert.equal(await exhibits.count(),15);
  await page.locator('[data-hall="tech"]').click();
  assert.equal(await exhibits.count(),2);
  await page.locator('[data-exhibit="spacecraft"]').click();
  assert.equal(await page.locator("#museum-enter").getAttribute("href"),"#spacecraft");
  assert.equal(await page.locator(".museum-hint").count(),0);
  assert.equal(await page.locator(".main-nav").getByText("科学剧场",{exact:true}).count(),1);
  for (const id of ["museum-reset","museum-zoom-out","museum-zoom-in","museum-fullscreen"]) {
    assert.equal(await page.locator("#"+id).count(),1,id);
  }
  await page.locator('[data-hall="chemistry"]').click();
  assert.equal(await exhibits.count(),8);
  await page.locator('[data-hall="geography"]').click();
  assert.equal(await exhibits.count(),1);
  assert.equal(await page.locator("#museum-enter").getAttribute("href"),"#geo-graticule");
  await page.locator('[data-hall="all"]').click();
  await page.locator("#museum-zoom-in").click();
  await page.locator("#museum-zoom-out").click();
  await page.locator("#museum-reset").click();
  assert.equal(await page.locator("#museum-enter").getAttribute("href"),"#spacecraft");
  await page.locator("#museum-fullscreen").click();
  await page.waitForFunction(() => document.fullscreenElement === document.documentElement);
  await page.locator("#museum-fullscreen").click();
  await page.waitForFunction(() => !document.fullscreenElement);
  await page.locator('[data-hall="chemistry"]').click();
  await page.locator("#museum-next").click();
  const chosen=await page.locator("[data-exhibit][aria-current=true]").getAttribute("data-exhibit");
  assert.equal(await page.locator("#museum-enter").getAttribute("href"),"#"+chosen);
  await page.locator("#museum-enter").click();
  await page.locator("edu-"+chosen).waitFor();
  await page.locator("#detail a[href='#gallery']").click();
  await exhibit.waitFor({timeout:galleryTimeout});
  assert.equal(await page.locator("#museum-enter").getAttribute("href"),"#"+chosen);
  await page.locator('[data-hall="all"]').click();
  const open = async (name) => {
    await page.evaluate((id) => (location.hash = id), name);
    await page.locator("edu-" + name).waitFor();
  };
  await page.locator("#jump-catalog").click();
  assert.equal(await page.locator("#cards a").count(), 72);
  await page.locator('#cards a[href="#math-section"] svg').waitFor();
  assert.deepEqual(await page.locator("#cards a").evaluateAll(nodes =>
    nodes.slice(0,3).map(node => node.hash.slice(1))), latest);
  const firstCard = await page.locator("#cards a").first().elementHandle();
  await page.getByRole("searchbox").fill("物理  磁场");
  assert.deepEqual(await page.locator("#cards a").evaluateAll(nodes => nodes.map(n => n.hash)), ["#phy-field"]);
  await page.getByRole("searchbox").fill("不存在的教学实验");
  assert.ok(await page.locator("#empty").isVisible());
  await page.locator("#empty button").click();
  assert.ok(await firstCard.evaluate(node => node === document.querySelector("#cards a")), "reuse card SVGs on filter changes");
  await page.locator(".subject-filters").getByRole("button", { name: "化学" }).click();
  assert.equal(await page.locator("#cards a").count(),8);
  await page.locator(".subject-filters").getByRole("button", { name: "数学" }).click();
  assert.equal(await page.locator("#cards a").count(), 9);
  await page.locator(".subject-filters").getByRole("button", { name: "通用技术" }).click();
  assert.equal(await page.locator("#cards a").count(), 6);
  await page.locator(".subject-filters").getByRole("button", { name: "物理" }).click();
  assert.equal(await page.locator("#cards a").count(), 9);
  await page.locator(".subject-filters").getByRole("button", { name: "科学" }).click();
  assert.equal(await page.locator("#cards a").count(), 5);
  await page.locator(".subject-filters").getByRole("button", { name: "地理" }).click();
  assert.equal(await page.locator("#cards a").count(), 6);
  await page.locator(".subject-filters").getByRole("button", { name: "全学科" }).click();
  assert.equal(await page.locator("#cards a").count(), 72);
  await page.locator(".filters").getByRole("button",{name:"3D",exact:true}).click();
  assert.equal(await page.locator("#cards a").count(),26);
  for (const name of newLabs) {
    assert.equal(await page.locator(`#cards a[href="#${name}"] .art svg`).count(),1,name);
  }
  await page.locator(".filters").getByRole("button",{name:"全部",exact:true}).click();
  await page.getByRole("searchbox").fill("波形观察");
  assert.equal(await page.locator("#cards a").count(), 1);
  await page.locator("#cards a").click();
  await page.locator("edu-waveform").waitFor();
  await page.getByText("返回组件库").click();
  await page.locator("#jump-catalog").click();
  await page.getByRole("searchbox").clear();
  await page.getByRole("button", { name: "通用组件" }).click();
  assert.equal(await page.locator("#cards a").count(), 3);
  await page.getByRole("button", { name: "全部" }).click();
  await page.locator("#close-index").click();
  assert.ok(await page.locator("#jump-catalog").evaluate(node => node === document.activeElement));
  await page.locator("#open-inquiry").click();
  const inquiryDialog = page.locator("#inquiry-dialog");
  await inquiryDialog.waitFor({ state: "visible" });
  assert.equal(await page.locator(".inquiry-tab").count(), 7);
  assert.equal(await page.locator(".inquiry-tab").first().getAttribute("aria-pressed"), "true");
  assert.match(await page.locator("#inquiry-question").textContent(), /太阳高度/);
  const catalogHrefs = new Set(
    await page.locator("#cards a").evaluateAll((links) =>
      links.map((link) => link.hash),
    ),
  );
  const guideIds = ["earth-light", "data-evidence", "circuit-feedback", "force-balance", "terrain-climate", "solid-geometry", "rotary-motion"];
  let guideSteps = 0;
  for (const id of guideIds) {
    await page.locator(`.inquiry-tab[data-guide="${id}"]`).click();
    const links = await page.locator("#inquiry-steps a").evaluateAll((items) => items.map((item) => item.hash));
    assert.ok(links.length >= 3, id);
    guideSteps += links.length;
    for (const href of links) assert.ok(catalogHrefs.has(href), `${id}: ${href}`);
  }
  assert.equal(guideSteps, 23);
  await page.locator('.inquiry-tab[data-guide="data-evidence"]').click();
  assert.match(await page.locator("#inquiry-question").textContent(), /样本更多/);
  await page.locator('#inquiry-steps a[href="#signal"]').click();
  await page.locator("edu-signal").waitFor();
  assert.equal(await inquiryDialog.isVisible(), false);
  assert.equal(await page.locator("#inquiry-links").isVisible(), true);
  assert.match(await page.locator("#inquiry-links").innerText(), /从样本到结论/);
  await page.locator('#inquiry-links button[data-guide="data-evidence"]').click();
  await inquiryDialog.waitFor({ state: "visible" });
  assert.equal(await page.locator('.inquiry-tab[data-guide="data-evidence"]').getAttribute("aria-pressed"), "true");
  assert.match(await page.locator("#inquiry-progress-label").textContent(), /1 \/ 3/);
  assert.equal(await page.locator('#inquiry-steps .inquiry-step[data-visited="true"]').count(), 1);
  await page.locator("#close-inquiry").click();
  await inquiryDialog.waitFor({ state: "hidden" });
  await page.locator("#detail a[href='#gallery']").click();
  await exhibit.waitFor({ timeout: galleryTimeout });
  await page.screenshot({ path: "dist/gallery.png", fullPage: true });
  await page.setViewportSize({ width: 375, height: 800 });
  await page.reload();
  await exhibit.waitFor({ timeout: galleryTimeout });
  assert.ok(
    await page.evaluate(() => document.documentElement.scrollWidth <= 375),
  );
  const museumMobileMetrics = () =>
    page.evaluate(() => {
      const box = (selector) => {
        const el = document.querySelector(selector);
        if (!el) return null;
        const rect = el.getBoundingClientRect();
        return {
          left: rect.left,
          right: rect.right,
          top: rect.top,
          bottom: rect.bottom,
          width: rect.width,
          height: rect.height,
        };
      };
      return {
        scrollWidth: document.documentElement.scrollWidth,
        viewport: [innerWidth, innerHeight],
        brand: box(".brand"),
        catalog: box("#jump-catalog"),
        guide: box("#guide"),
        tools: box(".tools"),
        card: box(".exhibit-copy"),
        controls: box(".stage-controls"),
        chapters: box(".chapter-nav"),
        dock: box(".museum-dock"),
        rightDisplay: getComputedStyle(
          document.querySelector(".right-stack"),
        ).display,
        chapterDisplay: getComputedStyle(
          document.querySelector(".chapter-nav"),
        ).display,
        roamDisplay: getComputedStyle(
          document.querySelector("#museum-mode-roam"),
        ).display,
        zoomDisplay: getComputedStyle(
          document.querySelector("#museum-zoom-in"),
        ).display,
      };
    });
  const mobileHome = await museumMobileMetrics();
  assert.equal(mobileHome.scrollWidth, 375);
  assert.ok(
    mobileHome.brand.right <= mobileHome.catalog.left &&
      mobileHome.guide.right <= mobileHome.tools.left + 1 &&
      mobileHome.tools.right <= 375,
    "mobile header actions must stay on one row",
  );
  assert.ok(
    mobileHome.card.bottom <= mobileHome.controls.top + 1 &&
      mobileHome.chapters.bottom <= mobileHome.dock.top + 1,
    "portrait museum HUD regions must not overlap",
  );
  assert.equal(mobileHome.rightDisplay, "none");
  assert.equal(mobileHome.roamDisplay, "none");
  assert.equal(mobileHome.zoomDisplay, "grid");
  assert.ok(
    await exhibit.evaluate((canvas) => canvas.width <= 500),
    "mobile museum should cap its backing-store pixel ratio",
  );
  await page.screenshot({ path: "dist/mobile-home.png" });
  const beforeMobileStep = await page.locator("#museum-enter").getAttribute("href");
  await page.locator("#museum-next").click();
  assert.notEqual(
    await page.locator("#museum-enter").getAttribute("href"),
    beforeMobileStep,
  );
  await page.setViewportSize({ width: 320, height: 700 });
  const compactHome = await museumMobileMetrics();
  assert.equal(compactHome.scrollWidth, 320);
  assert.ok(
    compactHome.card.bottom <= compactHome.controls.top + 1 &&
      compactHome.chapters.bottom <= compactHome.dock.top + 1,
  );
  await page.setViewportSize({ width: 844, height: 390 });
  const landscapeHome = await museumMobileMetrics();
  assert.equal(landscapeHome.scrollWidth, 844);
  assert.equal(landscapeHome.chapterDisplay, "none");
  assert.ok(
    landscapeHome.card.right <= landscapeHome.controls.left &&
      landscapeHome.controls.right <= 844,
    "landscape museum controls should sit beside the compact exhibit card",
  );
  await page.setViewportSize({ width: 375, height: 800 });
  await page.locator("#guide").click();
  const usage = page.locator("#usage-dialog");
  await usage.waitFor({ state: "visible" });
  assert.equal(
    await usage.locator(".desktop-guide").evaluate((el) => getComputedStyle(el).display),
    "none",
  );
  assert.ok(await usage.locator(".mobile-guide").isVisible());
  assert.equal(
    (await page.locator("#usage-count-mobile").textContent()).trim(),
    "72",
  );
  await page.locator("#close").click();
  await page.locator("#jump-catalog").click();
  assert.equal(
    await page.locator("#cards").evaluate((el) =>
      getComputedStyle(el).gridTemplateColumns.split(" ").length,
    ),
    1,
  );
  await page.locator("#drawer-inquiry").click();
  await inquiryDialog.waitFor({ state: "visible" });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 375));
  const inquiryBox = await inquiryDialog.boundingBox();
  assert.ok(inquiryBox && inquiryBox.width <= 375);
  await page.locator("#close-inquiry").click();
  await open("sci-moon");
  const moonMobile = page.locator("edu-sci-moon");
  await moonMobile.locator(".instruments").waitFor();
  assert.ok(
    await moonMobile.evaluate((el) => {
      const root = el.shadowRoot;
      const rect = (selector) => root.querySelector(selector).getBoundingClientRect();
      const instruments = rect(".instruments");
      const orbit = rect(".orbit");
      const ground = rect(".ground");
      const deck = rect(".deck");
      return (
        Math.abs(instruments.bottom - deck.top) <= 1 &&
        Math.abs(orbit.bottom - ground.top) <= 1 &&
        Math.abs(ground.bottom - deck.top) <= 1
      );
    }),
    "portrait moon instrument panels must stack before the phase deck",
  );
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 375));
  await open("signal");
  await page.locator("#teach").click();
  await page.locator("#lesson-start").click();
  assert.ok(await page.locator("#classroom").evaluate((el) => el.scrollWidth <= 375));
  assert.equal(
    await page.locator("#lesson small").evaluate((el) => getComputedStyle(el).display),
    "none",
  );
  await page.locator("#lesson-close").click();
  await open("expression");
  await open("signal");
  await page.setViewportSize({ width: 1100, height: 840 });
  await open("signal");
  page.setDefaultTimeout(15000);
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
      await click("方波");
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

  // The offline preview is a fresh document. Exercise its lazy catalog too.
  assert.equal(await page.locator("#cards *").count(), 0);
  await page.locator("#jump-catalog").click();
  await page.locator('#cards a[href="#math-section"] svg').waitFor();
  const labs = await page.locator("#cards a").evaluateAll(links => links.map(link => link.hash.slice(1)));
  assert.equal(new Set(labs).size, 72);
  await page.locator("#close-index").click();
  const setRange = (loc, value) => loc.evaluate((el, v) => {
    el.value = String(v);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, value);
  for (const [name, register] of [
    ["recursion", "registerRecursion"],
    ["phy-wave", "registerPhysicsWave"],
    ["phy-forces", "registerPhysicsForces"],
    ["geo-seasons", "registerGeographySeasons"],
    ["math-fraction", "registerMathFraction"],
    ["phy-lever", "registerPhysicsLever"],
    ["math-transform", "registerMathTransform"],
    ["phy-buoyancy", "registerPhysicsBuoyancy"],
    ["sci-heat", "registerScienceHeat"],
    ["math-cylinder", "registerMathCylinder"],
    ["math-section", "registerMathSection"],
    ["tech-crank", "registerTechCrank"],
    ["phy-field", "registerPhysicsField"],
    ["math-cone", "registerMathCone"],
    ["phy-pendulum", "registerPhysicsPendulum"],
    ["tech-gears", "registerTechGears"],
    ["sci-moon", "registerScienceMoon"],
    ["math-blocks", "registerMathBlocks"],
    ["geo-contour", "registerGeographyContour"],
    ["geo-graticule", "registerGeographyGraticule"],
    ["sci-foodweb", "registerScienceFoodweb"],
  ]) {
    await open(name);
    const panel = page.locator("edu-" + name);
    assert.ok((await page.locator("#snippet").textContent()).includes(register));
    assert.equal(await panel.locator("[data-edu-error]").count(), 0);
    if (name === "recursion") {
      await panel.evaluate(e => { e.seek(1000); });
      await panel.evaluate(e => e.updateComplete);
      assert.equal((await panel.locator("[data-recursion-result]").textContent()).trim(), "24");
      await panel.locator('[data-recursion-algorithm="fibonacci"]').click();
      await panel.evaluate(e => { e.seek(1000); });
      await panel.evaluate(e => e.updateComplete);
      assert.equal((await panel.locator("[data-recursion-result]").textContent()).trim(), "3");
      assert.equal(await panel.evaluate(e => e.model.callCount), 9);
    } else if (name === "phy-wave") {
      await panel.locator("[data-wave-superpose]").check();
      await setRange(panel.locator('[data-wave-control="phaseDifferenceDeg"]'), 180);
      await panel.evaluate(e => e.updateComplete);
      assert.equal((await panel.locator("[data-wave-amplitude]").textContent()).trim(), "0.00 cm");
      assert.equal((await panel.locator("[data-wave-probe-x]").textContent()).trim(), "1.0 m");
      await setRange(panel.locator('[data-wave-control="phaseDifferenceDeg"]'), 0);
      await panel.evaluate(e => e.updateComplete);
      assert.equal((await panel.locator("[data-wave-amplitude]").textContent()).trim(), "8.00 cm");
      const before = (await panel.locator("[data-wave-probe-y]").textContent()).trim();
      await setRange(panel.locator('[data-wave-control="timeS"]'), 0.25);
      await panel.evaluate(e => e.updateComplete);
      assert.notEqual((await panel.locator("[data-wave-probe-y]").textContent()).trim(), before);
      assert.equal((await panel.locator("[data-wave-probe-x]").textContent()).trim(), "1.0 m");
    } else if (name === "phy-forces") {
      assert.equal(await panel.locator("[data-forces-status]").getAttribute("data-forces-regime"), "static");
      await panel.locator('[data-forces-preset="critical"]').click();
      await panel.evaluate(e => e.updateComplete);
      assert.equal(await panel.locator("[data-forces-status]").getAttribute("data-forces-critical"), "true");
      await setRange(panel.locator('[data-forces-control="angleDeg"]'), 35);
      await panel.evaluate(e => e.updateComplete);
      assert.equal(await panel.locator("[data-forces-status]").getAttribute("data-forces-regime"), "sliding");
      assert.ok(parseFloat(await panel.locator('[data-forces-metric="acceleration"]').textContent()) > 0);
      await panel.locator('[data-forces-view="2d"]').click();
      assert.equal(await panel.locator('[data-forces-stage="2d"]').isVisible(), true);
    } else if (name === "geo-seasons") {
      assert.ok(parseFloat(await panel.locator("[data-seasons-daylight]").getAttribute("data-seasons-daylight")) > 14);
      await panel.locator('[data-seasons-tilt="upright"]').click();
      await panel.evaluate(e => e.updateComplete);
      assert.equal(await panel.locator("[data-seasons-declination]").getAttribute("data-seasons-declination"), "0.00");
      assert.equal(await panel.locator("[data-seasons-daylight]").getAttribute("data-seasons-daylight"), "12.000");
      await panel.locator('[data-seasons-tilt="earth"]').click();
      await setRange(panel.locator('[data-seasons-input="latitude"]'), -40);
      await panel.evaluate(e => e.updateComplete);
      assert.ok(parseFloat(await panel.locator("[data-seasons-daylight]").getAttribute("data-seasons-daylight")) < 10);
      await panel.locator('[data-seasons-view="2d"]').click();
      assert.equal(await panel.locator("[data-seasons-2d]").isVisible(), true);
    } else if (name === "math-fraction") {
      const status = panel.locator("[data-fraction-status]");
      assert.equal(await status.getAttribute("data-relation"), "equal");
      await panel.locator('[data-fraction-cell="right:0"]').click();
      assert.equal(await status.getAttribute("data-relation"), "left-greater");
      await panel.locator("[data-fraction-preset=denominator-trap]").click();
      assert.equal(await status.getAttribute("data-fraction-counterexample"), "true");
    } else if (name === "phy-lever") {
      const status = panel.locator("[data-lever-status]");
      assert.equal(await status.getAttribute("data-balanced"), "true");
      const handle = panel.locator("[data-lever-handle=right]");
      await handle.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
      await handle.hover();
      const box = await handle.boundingBox();
      const x = box.x + box.width / 2, y = box.y + box.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x - 100, y, { steps: 6 });
      await page.mouse.up();
      assert.ok(await panel.evaluate(e => e.snapshot().params.rightArm < 1.6));
      assert.equal(await status.getAttribute("data-balanced"), "false");
      await panel.locator("[data-lever-preset=inverse-balance]").click();
      assert.equal(await status.getAttribute("data-balanced"), "true");
    } else if (name === "math-transform") {
      const preserved = panel.locator("[data-transform-area-preserved]");
      assert.equal(await preserved.getAttribute("data-transform-area-preserved"), "true");
      const firstRow = panel.locator('[data-transform-correspondence="0"]');
      const before = await firstRow.textContent();
      await panel.locator('[data-transform-center="5:5"]').click();
      await panel.evaluate(e => e.updateComplete);
      assert.notEqual(await firstRow.textContent(), before);
      assert.equal(await preserved.getAttribute("data-transform-area-preserved"), "true");
      await panel.locator('[data-transform-angle="180"]').click();
      await panel.evaluate(e => e.updateComplete);
      assert.equal(await preserved.getAttribute("data-transform-area-preserved"), "true");
    } else if (name === "phy-buoyancy") {
      const buoyant = panel.locator('[data-buoyancy-metric="buoyant"] output');
      assert.equal((await buoyant.textContent()).trim(), "0.98 N");
      const depth = panel.locator('[data-buoyancy-control="immersionDepthCm"]');
      await setRange(depth, 10);
      await panel.evaluate(e => e.updateComplete);
      assert.equal((await buoyant.textContent()).trim(), "1.96 N");
      await setRange(depth, 14);
      await panel.evaluate(e => e.updateComplete);
      assert.equal((await buoyant.textContent()).trim(), "1.96 N");
      await panel.locator('[data-buoyancy-liquid="saltwater"]').click();
      await panel.evaluate(e => e.updateComplete);
      assert.equal((await buoyant.textContent()).trim(), "2.16 N");
    } else if (name === "sci-heat") {
      assert.ok(await panel.evaluate(e => {
        const p = e.shadowRoot.querySelector('[data-heat-curve="0:copper"]');
        return !!p && p.namespaceURI === "http://www.w3.org/2000/svg" && p.getBoundingClientRect().width > 100;
      }), "heat curve must render as SVG");
      const copper = panel.locator('[data-heat-temperature="copper"]');
      const wood = panel.locator('[data-heat-temperature="wood"]');
      assert.ok(parseFloat(await copper.textContent()) > parseFloat(await wood.textContent()));
      assert.equal(await panel.locator("[data-heat-equilibrium]").getAttribute("data-heat-equilibrium"), "false");
      await setRange(panel.locator('[data-heat-control="time"]'), 30);
      await panel.evaluate(e => e.updateComplete);
      assert.equal(await panel.locator("[data-heat-equilibrium]").getAttribute("data-heat-equilibrium"), "true");
      await panel.locator('[data-heat-mode="demo"]').click();
      await panel.evaluate(e => e.updateComplete);
      for (let i = 0; i < 3; i++) {
        await panel.locator('[data-heat-step="next"]').click();
        await panel.evaluate(e => e.updateComplete);
      }
      assert.equal(await panel.locator("[data-heat-final-relation]").getAttribute("data-heat-final-relation"), "equal");
    } else if (name === "math-cylinder") {
      await panel.locator("[data-edu-3d] canvas").first().waitFor();
      const total = panel.locator("[data-total]");
      assert.match(await total.innerText(), /87.96/);
      await panel.getByRole("button",{name:"完全展平"}).click();
      assert.equal(await panel.evaluate(e=>e.params.progress),100);
      assert.match(await total.innerText(), /87.96/);
      await panel.getByRole("button",{name:"完整圆柱"}).click();
      assert.equal(await panel.evaluate(e=>e.params.progress),0);
      await panel.getByRole("button",{name:"重置",exact:true}).click();
      assert.equal(await panel.evaluate(e=>e.params.progress),65);
    } else if (name === "math-cone") {
      await panel.locator("canvas").first().waitFor();
      const angle=panel.locator("[data-angle]");
      assert.match(await angle.innerText(),/216.0°/);
      await panel.getByRole("button",{name:"完全展平"}).click();
      assert.equal(await panel.evaluate(e=>e.params.progress),100);
      assert.match(await panel.locator("[data-total]").innerText(),/75.40/);
      await setRange(panel.getByRole("slider",{name:"圆锥高 h"}),8);
      assert.match(await angle.innerText(),/126.4°/);
      assert.match(await panel.locator("[data-arc]").innerText(),/18.85/);
      await panel.getByRole("button",{name:"重置",exact:true}).click();
      assert.equal(await panel.evaluate(e=>e.params.progress),0);
    } else if (name === "math-section") {
      await panel.locator("canvas").first().waitFor();
      const count = panel.locator("[data-section-count]");
      assert.equal(await count.getAttribute("data-section-regular"), "true");
      assert.equal(await count.getAttribute("data-section-count"), "6");
      assert.match(await panel.locator("[data-section-area]").innerText(), /20\.78/);
      for (const [label, n] of [["五边形",5],["三角形",3],["四边形",4]]) {
        await panel.getByRole("button", {name:label,exact:true}).click();
        assert.equal(await count.getAttribute("data-section-count"),String(n));
      }
      assert.match(await panel.locator("[data-section-area]").innerText(), /16\.00/);
      await panel.getByRole("button",{name:"重置",exact:true}).click();
      const slider = label => panel.getByRole("slider",{name:label});
      await setRange(slider("方位角"),39);
      await setRange(slider("倾角"),36);
      assert.ok(await panel.evaluate(el => {
        const stage = el.stage;
        stage.plane.updateMatrixWorld(true);
        const extent = stage.planeSheet.geometry.parameters;
        return stage.sectionVertices.filter(v => v.visible).every(v => {
          const p = stage.plane.worldToLocal(v.getWorldPosition(v.position.clone()));
          return Math.abs(p.z) < 1e-6 && Math.abs(p.x) <= extent.width/2 && Math.abs(p.y) <= extent.height/2;
        });
      }), "oblique section vertices must stay inside the drawn cutting plane");
      await panel.getByRole("button",{name:"重置",exact:true}).click();
      await setRange(slider("平移"),1.9);
      assert.equal(await count.getAttribute("data-section-count"),"3");
    } else if (name === "phy-field") {
      await panel.locator("canvas").first().waitFor();
      const status = panel.locator("[data-field-status]");
      const strength = panel.locator('[data-field-metric="magnitude"]');
      assert.match(await strength.innerText(), /1\.00/);
      assert.equal(await status.getAttribute("data-field-sense"), "counterclockwise");
      const tangent = () => panel.evaluate(e => [e.stage3d.fieldDirection.x, e.stage3d.fieldDirection.z]);
      const up = await tangent();
      await panel.locator('[data-field-direction="down"]').click();
      await panel.evaluate(e => e.updateComplete);
      const down = await tangent();
      assert.ok(Math.abs(up[0] + down[0]) < 1e-8 && Math.abs(up[1] + down[1]) < 1e-8, "reverse flips field tangent");
      assert.equal(await status.getAttribute("data-field-sense"), "clockwise");
      assert.match(await strength.innerText(), /1\.00/);
      await setRange(panel.locator('[data-field-control="distanceM"] input'),2);
      assert.match(await strength.innerText(), /0\.50/);
      await panel.locator('[data-field-preset="off"]').click();
      assert.equal(await status.getAttribute("data-field-sense"), "none");
      assert.ok(await panel.evaluate(e => {
        const scene = e.stage3d;
        return !scene.currentArrow.visible && !scene.particles.visible &&
          !scene.fieldArrow.visible && !scene.activeRing.visible &&
          scene.guideRings.every(r => !r.visible);
      }), "no current or magnetic field indicators when switched off");
      await panel.locator('[data-field-view="2d"]').click();
      await panel.locator("[data-field-diagram]").waitFor();
      assert.equal(await panel.locator("[data-field-tangent]").count(),0);
      assert.doesNotMatch(await panel.locator("[data-field-diagram]").textContent(),/导线电流 [⊙⊗]/);
      await panel.locator('[data-field-preset="default"]').click();
      assert.equal(await panel.locator("[data-field-tangent]").count(),1);
      await panel.locator('[data-field-view="3d"]').click();
      await panel.locator("canvas").first().waitFor();
      const replay = await panel.evaluate(e => {
        const data = { ...e.snapshot().params, currentA: 7, distanceM: 3, direction: "down", angleDeg: 140 };
        const input = { version: 1, id: "replay", kind: e.localName, config: { mode: "demo" }, data };
        e.input = input;
        e.seek(70);
        const saved = e.snapshot();
        e.reset();
        e.restore(saved);
        e.seek(80);
        const resumed = e.snapshot().params;
        e.input = { ...input, data: saved.params, state: saved };
        const echo = event => {
          const state = event.detail.payload;
          e.input = { ...input, data: state.params, state };
        };
        e.addEventListener("edu:intent", echo);
        e.seek(20);
        const rewound = e.snapshot().params;
        e.seek(80);
        e.removeEventListener("edu:intent", echo);
        return [resumed, rewound, e.snapshot().params];
      });
      const last = { currentA: 7, direction: "up", distanceM: 1.5, angleDeg: 230, timeS: 4 };
      assert.deepEqual(replay, [last, { ...last, direction: "down", distanceM: 3, angleDeg: 140, timeS: 1 }, last],
        "restore and controlled seeking must preserve the original field experiment");
    } else if (name === "tech-crank") {
      await panel.locator("canvas").first().waitFor();
      assert.match(await panel.locator('[data-crank-metric="midpoint"]').innerText(), /偏左 1\.72 cm/);
      assert.equal(await panel.locator("[data-crank-insight]").getAttribute("data-crank-insight"), "counterexample");
      assert.ok(await panel.evaluate(e=>e.stage3d.velocityArrow.visible),"90° crank has nonzero slider velocity");
      await panel.locator('[data-crank-preset="outer-dead-center"]').click();
      await panel.evaluate(e=>e.updateComplete);
      assert.match(await panel.locator('[data-crank-metric="midpoint"]').innerText(), /偏右 10\.00 cm/);
      assert.match(await panel.locator('[data-crank-metric="velocity"]').innerText(), /0\.000 m\/s/);
      assert.ok(await panel.evaluate(e=>!e.stage3d.velocityArrow.visible),"dead center hides velocity arrow");
      await setRange(panel.locator("[data-crank-angle]"),90);
      await panel.evaluate(e=>e.updateComplete);
      assert.equal(await panel.locator("[data-crank-insight]").getAttribute("data-crank-insight"), "counterexample");
      assert.match(await panel.locator('[data-crank-metric="right-angle"]').innerText(), /1\.72 cm/);
      assert.ok(Math.abs(Number(await panel.locator("[data-crank-stroke]").getAttribute("data-current-percent"))-41.421)<0.01);
      await panel.locator('[data-crank-preset="short-rod"]').click();
      await panel.evaluate(e=>e.updateComplete);
      assert.match(await panel.locator('[data-crank-metric="right-angle"]').innerText(), /3\.22 cm/);
      await panel.evaluate(e=>{e.setMode("demo");e.seek(18);});
      await panel.evaluate(e=>e.updateComplete);
      assert.equal(await panel.evaluate(e=>e.frame),18);
      assert.match(await panel.locator('[data-crank-metric="velocity"]').innerText(), /-0\.377 m\/s/);
      await panel.locator('[data-crank-view="2d"]').click();
      await panel.locator("[data-crank-stage='2d'] svg").waitFor();
      assert.equal(await panel.locator("canvas").count(),0);
    } else if (name === "phy-pendulum") {
      await panel.locator("canvas").first().waitFor();
      assert.ok(await panel.evaluate(e=>!e.stage3d.velocityArrow.visible),"no velocity arrow at rest");
      await setRange(panel.locator("[data-pendulum-time]"),0.40);
      assert.ok(await panel.evaluate(e=>e.stage3d.velocityArrow.visible),"moving bob has a tangent vector");
      await panel.locator('[data-pendulum-preset="small-angle"]').click();
      const period=panel.locator('[data-pendulum-metric="period"]');
      assert.match(await period.innerText(), /2.008/);
      await panel.locator('[data-pendulum-preset="large-angle"]').click();
      assert.ok(parseFloat(await period.innerText())>2.08);
      await panel.locator('[data-pendulum-preset="moon"]').click();
      assert.ok(parseFloat(await period.innerText())>4.9);
      await panel.locator('[data-pendulum-view="2d"]').click();
      await panel.locator('[data-pendulum-stage="2d"]').waitFor();
    } else if (name === "tech-gears") {
      await panel.locator("canvas").first().waitFor();
      await setRange(panel.getByRole("slider",{name:"输入转速"}),0);
      assert.ok(await panel.evaluate(e=>[...e.stage.arrows.values()].every(arrow=>!arrow.visible)));
      await panel.evaluate(e=>{e.setMode("demo");e.seek(1);});
      const summary = panel.locator("[data-gears-summary]");
      assert.equal(await summary.getAttribute("data-gear-output-rpm"),"-45.0000");
      assert.equal(await panel.evaluate(e=>e.snapshot().params.idlerEnabled),false);
      await panel.evaluate(e=>e.seek(2));
      assert.equal(await panel.evaluate(e=>e.snapshot().params.idlerEnabled),true);
      assert.equal(await summary.getAttribute("data-gear-output-rpm"),"45.0000");
    } else if (name === "sci-moon") {
      await page.waitForFunction(()=>document.querySelector("edu-sci-moon")?.stage);
      await panel.getByRole("button",{name:"下弦月"}).click();
      assert.equal(await panel.evaluate(e=>e.params.angleDeg),270);
      assert.match(await panel.locator(".numbers").innerText(), /50.0%/);
      await panel.getByRole("button",{name:"俯视"}).click();
      await panel.getByRole("button",{name:"满月"}).click();
      assert.match(await panel.locator(".numbers").innerText(), /100.0%/);
      await panel.getByRole("button",{name:"重置",exact:true}).click();
      assert.equal(await panel.evaluate(e=>e.params.angleDeg),90);
    } else if (name === "math-blocks") {
      assert.ok(await panel.locator("[data-blocks-cell]").count() > 0);
      const frontCells = await panel.locator("[data-blocks-cell]").count();
      await panel.locator('[data-blocks-view="top"]').click();
      await panel.evaluate(e => e.updateComplete);
      assert.ok(await panel.locator("[data-blocks-cell]").count() > 0);
      assert.ok(frontCells > 0);
    } else if (name === "geo-contour") {
      const slope = panel.locator("[data-contour-slope]");
      const before = (await slope.textContent()).trim();
      const countBefore = (await panel.locator("[data-contour-contour-count]").textContent()).trim();
      await panel.locator('[data-contour-interval="200"]').click();
      await panel.evaluate(e => e.updateComplete);
      assert.equal((await slope.textContent()).trim(), before);
      assert.notEqual((await panel.locator("[data-contour-contour-count]").textContent()).trim(), countBefore);
    } else if (name === "geo-graticule") {
      assert.equal(await panel.locator("[data-graticule-longitude-diff]").getAttribute("data-graticule-longitude-diff"), "2");
      assert.equal(await panel.locator("[data-graticule-direct-diff]").getAttribute("data-graticule-direct-diff"), "358");
    } else if (name === "sci-foodweb") {
      await panel.locator("[data-foodweb-target]").selectOption("small-fish");
      await panel.evaluate(e => e.updateComplete);
      assert.equal((await panel.locator("[data-foodweb-path-count]").textContent()).trim(), "3");
      await panel.locator('[data-foodweb-remove-species="phytoplankton"]').check();
      await panel.evaluate(e => e.updateComplete);
      assert.equal((await panel.locator("[data-foodweb-path-count]").textContent()).trim(), "0");
    }
    if (newLabs.includes(name)) {
      await page.setViewportSize({width:375,height:812});
      await panel.evaluate(async el => {
        await el.updateComplete;
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      });
      assert.ok(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1),name+" mobile width");
      if (["tech-crank","phy-field"].includes(name)) {
        assert.ok(await panel.evaluate(el => {
          const stage = el.shadowRoot.querySelector(".stage-3d, .stage-2d");
          return stage.getBoundingClientRect().top < el.shadowRoot.querySelector(".controls").getBoundingClientRect().top;
        }),name+" show model before sliders on narrow screens");
      }
      await page.setViewportSize({width:1280,height:800});
    }
    if ([...newLabs, "recursion", "phy-wave", "phy-forces", "geo-seasons", "sci-moon", "math-cylinder"].includes(name)) {
      assert.ok(await panel.evaluate(async e => {
        const state = e.snapshot();
        const input = { version: 1, id: "controlled", kind: e.localName, config: { mode: state.mode }, data: state.params };
        e.input = { ...input, state };
        await e.updateComplete;
        let intent = null;
        e.addEventListener("edu:intent", event => { intent = event.detail.payload; }, { once: true });
        e.setMode(state.mode === "demo" ? "interactive" : "demo");
        await e.updateComplete;
        const controlled = !!intent && e.mode === state.mode;
        e.input = { ...input, data: { invalid: true } };
        await e.updateComplete;
        const visibleError = !!e.shadowRoot.querySelector("[data-edu-error]");
        e.input = { ...input, state };
        await e.updateComplete;
        return controlled && visibleError && !e.shadowRoot.querySelector("[data-edu-error]");
      }), name + " controlled intent and recovery");
    }
    assert.ok(await panel.evaluate(async e => {
      await e.updateComplete;
      const state = e.snapshot();
      e.reset();
      await e.updateComplete;
      const base = e.snapshot();
      if (!base || !base.params) return false;
      const input = { version: 1, id: "restore", kind: e.localName, config: {}, data: base.params };
      e.input = { ...input, data: { invalid: true } };
      await e.updateComplete;
      if (!e.shadowRoot.querySelector("[data-edu-error]")) return false;
      e.input = { ...input, state };
      await e.updateComplete;
      return !e.shadowRoot.querySelector("[data-edu-error]") &&
        JSON.stringify(e.snapshot()) === JSON.stringify(state);
    }), name + " snapshot round trip");
  }
  for (const [name, lastFrame] of [
    ["geo-seasons", 3], ["geo-contour", 3], ["phy-circuit", 2],
    ["math-section", 3], ["tech-crank", 72], ["phy-field", 80],
  ]) {
    await open(name);
    const panel = page.locator("edu-" + name);
    const playback = await panel.evaluate(async (el, target) => {
      el.pause();
      const params = el.snapshot().params;
      const input = {
        version: 1,
        id: "controlled-playback",
        kind: el.localName,
        config: { mode: "demo" },
        data: params,
      };
      let intents = 0;
      const echo = (event) => {
        if (event.detail.action !== "seek") return;
        intents += 1;
        el.input = { ...input, state: event.detail.payload };
      };
      if (["edu-math-section", "edu-tech-crank", "edu-phy-field"].includes(el.localName)) {
        el.input = input;
        el.seek(0);
        el.input = { ...input, state: el.snapshot() };
      } else {
        el.input = { ...input, state: { mode: "demo", frame: 0, params } };
      }
      el.addEventListener("edu:intent", echo);
      el.play();
      const deadline = Date.now() + 8000 + target * 180;
      while ((el.frame < target || el.playing) && Date.now() < deadline) {
        await new Promise((resolve) => setTimeout(resolve, 80));
      }
      const result = { frame: el.frame, intents, playing: el.playing };
      if (["edu-math-section", "edu-tech-crank", "edu-phy-field"].includes(el.localName)) {
        el.play();
        if (el.frame !== 0 || !el.playing) throw Error("controlled playback cannot restart");
      }
      el.removeEventListener("edu:intent", echo);
      el.pause();
      return result;
    }, lastFrame);
    assert.deepEqual(
      playback,
      { frame: lastFrame, intents: lastFrame, playing: false },
      name + " controlled demo follows synchronous host write-back",
    );
  }
  await open("tech-structure");
  const cards = page.locator("edu-tech-structure .e3d-card:visible");
  await cards.nth(2).waitFor({ timeout: 15000 });
  assert.ok((await page.locator("edu-tech-structure .e3d-hint svg").boundingBox()).width <= 16);
  assert.ok(await cards.evaluateAll(nodes => {
    const boxes = nodes.map(node => node.getBoundingClientRect());
    return boxes.every((a,i) => boxes.slice(i+1).every(b =>
      a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top));
  }), "Structure labels must remain separate at the upper edge");
  for(const name of labs.filter(n=>n.startsWith("chem-"))){
    await open(name);
    const lab=page.locator("edu-"+name);
    await lab.locator("canvas[data-ready]").waitFor({timeout:15000});
    assert.equal(await lab.locator("[data-edu-error]").count(),0,name);
    await checkChemDrag(page,lab,name);const initial=await lab.evaluate(e=>e.snapshot());
    const trials=lab.locator("[data-trial]");
    assert.ok(await trials.count()>=2,name);
    await trials.nth(1).click();
    const changed=await lab.evaluate(e=>e.snapshot());
    assert.equal(changed.progress,initial.progress,name);
    assert.notDeepEqual(changed.params,initial.params,name);
    const readings=lab.locator("[data-readings]");
    assert.doesNotMatch(await readings.innerText(),/NaN|undefined|Infinity/,name);
    await lab.locator("[data-restore]").click();
    assert.deepEqual(await lab.evaluate(e=>e.snapshot()),initial,name);
    if(name==="chem-water-electrolysis"){
      const canvas=lab.locator("canvas[data-ready]");
      await canvas.scrollIntoViewIfNeeded();
      const box=await canvas.boundingBox();
      await canvas.click({position:{x:box.width*.5,y:box.height*.185}});
      assert.equal(await lab.evaluate(e=>e.snapshot().params.polarity),1);
      await lab.evaluate(el=>{const parent=el.parentElement;el.remove();parent.append(el)});
      await canvas.waitFor();
    }
    const check=await lab.evaluate(async e=>{
      const get=()=>e.shadowRoot.querySelector('output').textContent;
      e.seek(0);await e.updateComplete;
      const start=get();
      e.seek(2);await e.updateComplete;
      const end=get();
      const state=e.snapshot();
      const input={version:1,id:'demo',kind:e.localName,data:{}};
      e.input={...input,state};
      let intent;
      e.addEventListener('edu:intent',event=>intent=event.detail.payload,{once:true});
      e.seek(0);
      const controlled=e.frame===2&&intent.frame===0;
      e.input={...input,data:{unknown:1}};
      await e.updateComplete;
      const error=!!e.shadowRoot.querySelector('[data-edu-error]');
      e.input=input;
      return [!!start,!!end,controlled,error];
    });
    assert.deepEqual(check,[true,true,true,true],name);
    await lab.locator("button").getByText("重置",{exact:true}).click();
    assert.equal(await lab.evaluate(e=>e.mode),"interactive");
  }
  for (const width of [375, 390, 768, 1280, 1366, 1920]) {
    await page.setViewportSize({ width, height: 720 });
    for (const name of labs) {
      await open(name);
      const lab = page.locator("edu-" + name);
      await lab.evaluate(e => e.updateComplete);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, name);
      assert.ok(await lab.evaluate(e => getComputedStyle(e).getPropertyValue("--_edu-focus").trim()), name);
      if (["binary", "sort-search"].includes(name))
        assert.ok(await lab.evaluate(e => Array.from(e.shadowRoot.querySelectorAll(".weights,.bars-stage")).every(x => x.scrollWidth <= x.clientWidth + 1)));

    }
  }
  await open("pathfinding");
  await pf.evaluate(e => { e.setMode("demo"); e.seek(1); });
  assert.equal(await pf.locator(".edge-pulse").count(), 1);
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(await pf.locator(".edge-pulse").evaluate(e => getComputedStyle(e).animationName), "none");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const pilots = ["sort-search", "network", "logic-cpu", "knn", "waveform"];
  for (const name of labs.filter((n) => !["scatter", "record-table"].includes(n))) {
    await open(name);
    const panel = page.locator("edu-" + name);
    await page.locator("#teach").click();
    await page.locator("#lesson-start").click();
    if (pilots.includes(name) || [...newLabs, "recursion", "phy-wave", "phy-forces", "geo-seasons", "math-fraction", "phy-lever", "math-transform", "phy-buoyancy", "sci-heat", "math-blocks", "geo-contour", "geo-graticule", "sci-foodweb", "sci-moon", "math-cylinder"].includes(name)) for (const [width, height] of [[1280, 720], [1366, 768], [1920, 1080]]) {
      await page.setViewportSize({width, height});
      const size = await page.locator("#classroom").evaluate(e => [e.scrollWidth, e.scrollHeight]);
      assert.deepEqual(size, [width, height], name + " classroom " + width);
    }
    if (name === "network") {
      await page.locator("#lesson-full").click();
      await page.waitForFunction(() => document.fullscreenElement?.id === "classroom");
      await page.locator("#lesson-full").click();
      await page.waitForFunction(() => !document.fullscreenElement);
    }
    await page.setViewportSize({width: 1280, height: 720});
    if (!pilots.includes(name)) {
      await page.keyboard.press("ArrowRight");
    } else {
      await page.keyboard.press("Space");
    }
    const stop = name === "waveform" ? 4 : name === "network" ? 2 : 1;
    await page.locator("#lesson-card[data-question]").waitFor();
    assert.deepEqual(await panel.evaluate(e => [e.frame, e.playing]), [stop, false], name);
    assert.match(await page.locator("#lesson-card").innerText(), /？/, name);
    assert.equal(await page.locator("#classroom").evaluate(e => e.scrollHeight), 720, name + " pause height");
    if (name === "branch")
      assert.ok(await panel.locator("pre div").first().evaluate(e => !e.textContent.includes("\n")));
    if (pilots.includes(name)) {
      if (name === "waveform") assert.equal(await panel.locator("[data-sample-window]").getAttribute("width"),"22.5");
      if (name === "network") assert.equal(await panel.locator("[data-hop-ttl]").first().textContent(),"TTL 3");
      if (name === "knn") assert.equal(await panel.locator("[data-neighbor-rank]").count(),2);
      const reveal = page.locator("#lesson-reveal");
      assert.equal(await page.locator("#lesson-answer").isVisible(), false);
      await reveal.click();
      assert.equal(await page.locator("#classroom").evaluate(e=>e.scrollHeight),720,name+" answer height");
      const expected = {"sort-search":/5.*2/,network:/TTL.*3/,"logic-cpu":/3.*5.*8/,knn:/平票/,waveform:/31.25/};
      assert.match(await page.locator("#lesson-answer").innerText(), expected[name]);
    }
    await page.keyboard.press("ArrowLeft");
    assert.equal(await panel.evaluate(e => e.frame), stop - 1);
    await page.keyboard.press("ArrowRight");
    assert.equal(await panel.evaluate(e => e.frame), stop);
    if (pilots.includes(name)) {
      assert.equal(await page.locator("#lesson-answer").isVisible(), false);
      await page.locator("#lesson-end").click();
      const final = {"sort-search":/1 · 2 · 3 · 4 · 5 · 7 · 8 · 9/,network:/重组/,"logic-cpu":/R1.*8/,knn:/乙/,waveform:/968.75/};
      assert.match(await page.locator("#lesson-result").innerText(), final[name]);
      assert.equal(await page.locator("#classroom").evaluate(e => e.scrollHeight),720,name);
      if (name === "logic-cpu") assert.equal(await panel.locator("[data-writeback]").count(),1);
      if (name === "sort-search") {
        const heights = await panel.locator(".bar-col").evaluateAll(bars=>bars.map(b=>b.offsetHeight));
        assert.deepEqual(heights,[...heights].sort((a,b)=>a-b));
        assert.equal(new Set(heights).size,8);
        await panel.evaluate(e=>e.seek(14));
        assert.ok(await panel.locator("[data-settled]").count()>0);
        await panel.evaluate(e=>e.seek(0));
        assert.equal(await panel.locator("[data-settled]").count(),0);
      }
      await page.locator("#lesson-back").click();
      assert.equal(await panel.evaluate(e => e.frame), stop);
    }
    await page.locator("#lesson-close").click();
    assert.equal(await page.locator("#lesson").isVisible(), false);
  }
  await page.locator("#teach").click();
  await page.locator("#lesson-start").click();
  await open("network");
  assert.equal(await page.locator("#lesson").isVisible(), false);
  assert.equal(await page.locator("#share-link").count(), 0);
  assert.equal(await page.locator("#theme").evaluate(e => e.parentElement.inert), false);
  await page.goto(pathToFileURL(resolve("dist/demos/micro-lessons.html")).href);
  await page.locator("edu-signal").waitFor();
  await page.getByRole("button", { name: "欠采样反例（基频折叠）" }).click();
  await page.locator("edu-signal").getByText(/基频折叠 2 Hz/).waitFor();
  await page.getByRole("button", { name: "网络分包与 TTL" }).click();
  await page.locator("edu-network").waitFor();
  await page.getByRole("button", { name: "TTL=1 归零丢包反例" }).click();
  assert.match(
    await page.locator("edu-network [data-net-status]").textContent(),
    /剩余 TTL=0/,
  );
  await page.getByRole("button", { name: "顺序 vs 二分查找" }).click();
  await page.locator("edu-sort-search").waitFor();
  await page.getByRole("button", { name: "二分查找（最多 4 次比较）" }).click();
  await page.locator("edu-sort-search button[data-sort-end]").click();
  assert.match(
    await page.locator("edu-sort-search [data-sort-counts]").textContent(),
    /比较 [1-4] 次/,
  );
  await page.locator("#btn-theme").click();
  await page.locator("#btn-theme").click();
  await page.locator("#btn-classroom").click();
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  );
  console.log("DM01 micro-lessons OK");
  await page.route("**/*", (route) =>
    route.request().url().startsWith("file:") ? route.continue() : route.abort(),
  );
  await page.goto(pathToFileURL(resolve("dist/demos/offline-starter.html")).href);
  await page.locator("edu-binary").waitFor();
  await page.getByRole("button", { name: "双位翻转漏检反例" }).click();
  assert.match(
    await page.locator("edu-binary [data-parity-status]").textContent(),
    /漏检/,
  );
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  );
  await page.unrouteAll();
  console.log("OF01 offline starter OK");
  await page.route("**/*", (route) =>
    route.request().url().startsWith("file:") ? route.continue() : route.abort(),
  );
  await page.goto(pathToFileURL(resolve("dist/demos/math-lessons.html")).href);
  await page.locator("edu-math-sampling").waitFor();
  await page.locator("#preset-buttons").getByRole("button", { name: "偏置抽样反例" }).click();
  assert.match(
    await page.locator("edu-math-sampling [data-sampling-status]").textContent(),
    /偏置抽样反例/,
  );
  await page.getByRole("button", { name: "辛普森悖论" }).click();
  await page.locator("edu-math-simpson").waitFor();
  assert.match(
    await page.locator("edu-math-simpson [data-simpson-status]").textContent(),
    /触发辛普森悖论/,
  );
  await page.locator("#preset-buttons").getByRole("button", { name: "均衡权重对照" }).click();
  assert.match(
    await page.locator("edu-math-simpson [data-simpson-status]").textContent(),
    /未触发反转/,
  );
  await page.getByRole("button", { name: "函数变换与切线极值" }).click();
  await page.locator("edu-math-function").waitFor();
  assert.match(
    await page.locator("edu-math-function [data-fn-status]").textContent(),
    /驻点/,
  );
  await page.getByRole("button", { name: "正弦函数原点斜率 (x0=0)" }).click();
  assert.match(
    await page.locator("edu-math-function [data-fn-status]").textContent(),
    /斜率为正/,
  );
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  );
  await page.unrouteAll();
  console.log("MTH03 math lessons OK");
  await page.route("**/*", (route) =>
    route.request().url().startsWith("file:") ? route.continue() : route.abort(),
  );
  await page.goto(pathToFileURL(resolve("dist/demos/tech-lessons.html")).href);
  await page.locator("edu-tech-structure").waitFor();
  assert.match(
    await page.locator("edu-tech-structure [data-structure-status]").textContent(),
    /失稳倾倒/,
  );
  await page.locator("#preset-buttons").getByRole("button", { name: "加宽支撑 + 三角形桁架稳定" }).click();
  assert.match(
    await page.locator("edu-tech-structure [data-structure-status]").textContent(),
    /结构稳定/,
  );
  await page.getByRole("button", { name: "流程优化与关键路径" }).click();
  await page.locator("edu-tech-workflow").waitFor();
  assert.match(
    await page.locator("edu-tech-workflow [data-workflow-status]").textContent(),
    /总工期 19 分钟/,
  );
  await page.locator("#preset-buttons").getByRole("button", { name: "缩短非关键工序反例 (仍19分)" }).click();
  assert.match(
    await page.locator("edu-tech-workflow [data-workflow-status]").textContent(),
    /总工期 19 分钟/,
  );
  await page.locator("#preset-buttons").getByRole("button", { name: "串行低效流程 (22分)" }).click();
  assert.match(
    await page.locator("edu-tech-workflow [data-workflow-status]").textContent(),
    /总工期 22 分钟/,
  );
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  );
  await page.unrouteAll();
  console.log("TCH03 tech lessons OK");
  await page.route("**/*", (route) =>
    route.request().url().startsWith("file:") ? route.continue() : route.abort(),
  );
  await page.goto(pathToFileURL(resolve("dist/demos/physics-lessons.html")).href);
  await page.locator("edu-phy-kinematics").waitFor();
  assert.match(
    await page.locator("edu-phy-kinematics [data-kin-status]").textContent(),
    /反例命中/,
  );
  await page.getByRole("button", { name: "闭合电路与最大功率" }).click();
  await page.locator("edu-phy-circuit").waitFor();
  assert.match(
    await page.locator("edu-phy-circuit [data-circuit-status]").textContent(),
    /达到最大输出功率/,
  );
  await page.locator("#preset-buttons").getByRole("button", { name: "外阻增大功率反降反例 (R1=20Ω)" }).click();
  assert.match(
    await page.locator("edu-phy-circuit [data-circuit-status]").textContent(),
    /5\.00 W/,
  );
  await page.getByRole("button", { name: "透镜成像与遮挡反例" }).click();
  await page.locator("edu-phy-optics").waitFor();
  const optics = page.locator("edu-phy-optics");
  await optics.locator("[data-edu-3d] canvas").first().waitFor();
  await page.locator("#preset-buttons").getByRole("button", { name: "遮挡半透镜反例" }).click();
  assert.ok(await optics.evaluate((el) => el.stage3d.shutter.visible));
  assert.match(
    await page.locator("edu-phy-optics [data-optics-status]").textContent(),
    /亮度减半为 50%/,
  );
  await page.locator("#preset-buttons").getByRole("button", { name: "焦平面不成像 (u=f)" }).click();
  assert.equal(await optics.evaluate((el) => el.stage3d.screen.root.visible), true);
  assert.equal(await optics.evaluate((el) => el.stage3d.screen.image.visible), false);
  assert.match(
    await page.locator("edu-phy-optics [data-optics-status]").textContent(),
    /不成像/,
  );
  await optics.getByRole("button", { name: "u=2f 等大实像" }).click();
  await optics.locator("[data-optics-screen]").evaluate((el) => {
    el.value = "25";
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await optics.locator("[data-optics-defocus]").waitFor();
  assert.ok(await optics.evaluate((el) => el.stage3d.screen.blur.visible));
  await optics.locator("[data-optics-focus]").click();
  await optics.locator("[data-optics-defocus]").waitFor({ state: "detached" });
  assert.equal(await optics.locator("[data-optics-screen]").inputValue(), "20");
  assert.equal(await optics.evaluate((el) => el.stage3d.screen.blur.visible), false);
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  );
  await page.unrouteAll();
  console.log("PHY03 physics lessons OK");

  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  server.httpServer.close();
}
