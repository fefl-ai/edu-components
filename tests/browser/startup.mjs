import assert from "node:assert/strict";
import { entries, has3D } from "../../gallery/catalog.ts";
import { integrationFor } from "../../gallery/integration.ts";

async function checkManualCopy(page, entry) {
  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", { value: undefined });
  });
  await page.locator("#detail summary").click();
  await page.locator('[data-code-tab="npm"]').click();
  await page.locator("#copy-ai").click();
  assert.equal(
    await page.locator('[data-code-tab="ai"]').getAttribute("aria-pressed"),
    "true",
  );
  assert.equal(
    await page.evaluate(() => getSelection().toString()),
    integrationFor(entry).snippets.ai,
  );
}

// 组合面板还需要注册自己的基础件。
const children = new Map([
  ["linked-analysis", ["edu-scatter", "edu-record-table"]],
  ["association", ["edu-record-table"]],
  ["cleaning", ["edu-record-table"]],
]);

// 扣住主入口。如果依旧能请求路由模块，说明没有等主入口下载和执行。
export async function checkParallel(browser, base, timeout) {
  const assets = new URL("assets/", base).pathname;
  for (const [hash, expected] of [
    ["#gallery", ["museum-3d", "three-runtime"]],
    ["#binary", ["binary-panel", "lesson"]],
  ]) {
    const page = await browser.newPage();
    try {
      let blocked = false;
      await page.route("**/assets/index-*.js", (route) => {
        blocked = true;
        return route.abort();
      });
      await Promise.all([
        ...expected.map((name) =>
          page.waitForRequest(
            (req) =>
              new URL(req.url()).pathname.startsWith(assets + name + "-"),
            { timeout },
          ),
        ),
        page.goto(base + hash, { timeout }),
      ]);
      assert.ok(blocked, hash + " 主入口拦截未生效");
    } finally {
      await page.close();
    }
  }
}

export async function checkDeepLinks(browser, base, timeout) {
  const tags = entries.map((entry) => entry.tag);
  for (const entry of entries) {
    const { name, tag } = entry;
    const model = has3D(entry);
    if (
      model &&
      !["math-cylinder", "math-section", "phy-circuit", "sorter"].includes(name)
    )
      continue;
    // 同一页只改 hash 会沿用已注册的元素、模块缓存和请求记录。
    const page = await browser.newPage();
    const errors = [];
    const scripts = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("request", (request) => {
      const path = new URL(request.url()).pathname;
      if (path.endsWith(".js")) scripts.push(path);
    });
    try {
      await page.goto(base + "#" + name);
      const panel = page.locator(tag);
      await panel.waitFor({ timeout });
      if (name === "binary") await checkManualCopy(page, entry);
      if (model) await panel.locator("canvas").first().waitFor({ timeout });
      const registered = await page.evaluate(
        (names) => names.filter((n) => customElements.get(n)),
        tags,
      );
      assert.deepEqual(
        registered.sort(),
        [tag, ...(children.get(name) ?? [])].sort(),
        name + " 只应注册自身和实际使用的基础件",
      );
      assert.equal(await page.locator("#cards *").count(), 0);
      assert.equal(
        new Set(scripts).size,
        scripts.length,
        name + " 重复下载模块",
      );
      if (name === "signal" || name === "binary")
        assert.ok(
          scripts.length <= 7,
          name + " 依赖过于分散 " + scripts.join(","),
        );
      assert.ok(!scripts.some((s) => s.includes("/museum-3d-")), name);
      if (!model) {
        assert.ok(
          !scripts.some((s) =>
            /\/(?:three[.-]|core-3d-|exhibit-models-)/.test(s),
          ),
          name,
        );
      }
      const bytes = await page.evaluate(() =>
        performance
          .getEntriesByType("resource")
          .filter((r) => r.name.endsWith(".js"))
          .reduce((sum, r) => sum + r.decodedBodySize, 0),
      );
      assert.ok(
        bytes > 0 && bytes <= (model ? 975000 : 400000),
        name + " 深链 JS 体积异常 " + bytes,
      );
      assert.deepEqual(errors, [], name);
    } finally {
      await page.close();
    }
  }
}
