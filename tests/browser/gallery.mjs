import assert from "node:assert/strict";
import {entries} from "../../gallery/catalog.ts";
import { checkControls } from "../controls.mjs";
import { checkQa } from "../qa.mjs";
export async function checkGallery({page, open, galleryTimeout, server, browser, latest, newLabs}) {
  await page.goto(server.resolvedUrls.local[0]);
  assert.equal(await page.locator("#mode-sandbox,#mode-corridor,#corridor-canvas").count(),0);
  const exhibit = page.locator("#museum-canvas canvas");
  await exhibit.waitFor({timeout:galleryTimeout});
  assert.equal(await page.locator("#fx-bg").count(), 0, "no animation on a permanently hidden canvas");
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
  assert.equal(await exhibit.count(),0,"离开展厅后旧画布应被移除");
  await page.locator("#detail a[href='#gallery']").click();
  await exhibit.waitFor({timeout:galleryTimeout});
  assert.equal(await page.locator("#museum-enter").getAttribute("href"),"#"+chosen);
  await page.locator('[data-hall="all"]').click();
  await page.locator("#jump-catalog").click();
  assert.equal(await page.locator("#cards a").count(), entries.length);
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
  assert.equal(await page.locator("#cards a").count(), entries.length);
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
    String(entries.length),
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
  const { checkWaveform } = await import("../waveform.mjs");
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
}
