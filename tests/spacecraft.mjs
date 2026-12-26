import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({ preview: { host: "127.0.0.1", port: 0 } });
const browser = await chromium.launch({
  channel:
    process.env.EDU_BROWSER_CHANNEL === "chromium"
      ? undefined
      : process.env.EDU_BROWSER_CHANNEL || "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 850 },
  });
  page.setDefaultTimeout(Number(process.env.EDU_GALLERY_TIMEOUT_MS) || 30000);
  const errors = [],
    requests = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => requests.push(r.url()));
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForSelector("#museum-canvas canvas");
  assert(!requests.some((r) => r.includes("spacecraft")));
  assert.equal(
    await page.locator("#museum-canvas canvas").getAttribute("data-exhibits"),
    "15",
  );
  assert.equal(
    await page.locator("#museum-enter").getAttribute("href"),
    "#spacecraft",
  );
  assert.equal(
    await page
      .locator("#museum-canvas canvas")
      .getAttribute("data-selected-exhibit"),
    "spacecraft",
  );
  await page.locator('[data-exhibit="spacecraft"]').click();
  await page.locator('#museum-enter[href="#spacecraft"]').click();
  const ship = page.locator("edu-spacecraft");
  const click = (name) =>
    ship.getByRole("button", { name, exact: true }).click();
  await ship.locator("canvas").waitFor();
  assert.equal(await page.locator("#museum-canvas canvas").count(), 0);
  assert.equal(
    await ship
      .locator("#station")
      .evaluate((el) => getComputedStyle(el).backgroundColor),
    "rgb(45, 212, 191)",
  );
  for (const [mode, names] of [
    ["空间站", ["生命实验舱", "核心舱", "材料实验舱"]],
    ["载人飞船", ["轨道舱", "返回舱", "推进舱"]],
  ]) {
    await click(mode);
    for (const name of names) {
      await click(name);
      await click("二级拆解");
      await ship.locator('[data-level="2"][data-rest="true"]').waitFor();
      assert.equal(await ship.locator(".parts button").count(), 3);
      await ship.locator(".parts button").last().click();
      assert.equal(
        await ship.locator("h2").innerText(),
        await ship.locator(".parts button").last().innerText(),
      );
      await click("聚合");
      await click("拆解");
      await click("聚合");
      await ship.locator('[data-level="0"][data-rest="true"]').waitFor();
    }
  }
  await click("课堂演示");
  await click("自由观察");
  await ship.locator("a").click();
  await page.waitForSelector("#museum-canvas canvas");
  assert.equal(await ship.count(), 0);
  assert.deepEqual(errors, []);
  console.log("Spacecraft checks passed");
} finally {
  await browser.close();
  server.httpServer.close();
}
