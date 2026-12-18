import { chromium } from "playwright";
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
  const click = (text) =>
    page.getByRole("button", { name: text, exact: true }).click();
  for (const [i, name] of [
    "signal",
    "expression",
    "branch",
    "loop",
    "sorter",
  ].entries()) {
    await page.locator("nav button").nth(i).click();
    const panel = page.locator("edu-" + name);
    await panel.waitFor();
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
  await page.locator("nav button").first().click();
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
      return [intent, a.frame, b.frame];
    }),
    [4, 2, 0],
  );
  await page.goto(new URL("../dist/preview.html", import.meta.url).href);
  await page.locator("edu-signal").waitFor();
  await page.locator("nav button").nth(4).click();
  await page.locator("edu-sorter canvas").waitFor();
  assert.ok(await page.locator("edu-sorter").evaluate((p) => !!p.draw));
  console.log("offline preview OK");
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  server.httpServer.close();
}
