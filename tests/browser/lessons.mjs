import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
export async function checkLessons({page}) {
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
}
