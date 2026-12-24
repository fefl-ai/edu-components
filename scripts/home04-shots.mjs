import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";

const out = "docs/home-redesign";
const url = process.env.HOME04_URL ?? "http://127.0.0.1:4173/";
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--enable-unsafe-swiftshader"],
});

try {
  const page = await browser.newPage({
    viewport: { width: 1600, height: 900 },
    deviceScaleFactor: 1,
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("response", (response) => {
    if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
  });

  await page.goto(url, { waitUntil: "networkidle" });
  await page.locator('#museum-canvas canvas[data-museum-scene="dark-tech"]').waitFor({
    timeout: 15000,
  });
  await page.waitForTimeout(1600);
  assert.equal(await page.locator("[data-exhibit]").count(), 14);
  assert.equal(await page.locator("#museum-canvas canvas").getAttribute("data-view-mode"), "curated");
  assert.equal(await page.locator("#museum-canvas canvas").getAttribute("data-focal-length"), "12");
  await page.screenshot({ path: `${out}/theater-1600.png` });

  const sceneState = await page.evaluate(async () => {
    const { ScienceMuseum3D } = await import("/museum-3d.ts");
    const host = document.createElement("div");
    host.style.cssText = "position:fixed;left:-10000px;top:0;width:320px;height:240px;pointer-events:none";
    document.body.appendChild(host);
    const museum = new ScienceMuseum3D(host);
    cancelAnimationFrame(museum.rafId);
    const homePosition = museum.pos.toArray();
    const heroYaw = museum.scene.getObjectByName("exhibit:phy-optics")?.rotation.y ?? null;
    const stageKinds = [...museum.stages.values()].map((stage) => stage.root.name);
    museum.step(0.016);
    museum.renderer.render(museum.scene, museum.camera);
    const renderCalls = museum.renderer.info.render.calls;
    const sorterTick = museum.ticks.find((state) => state.exhibit.name === "sorter");
    const readSorter = () => ({
      yaw: museum.scene.getObjectByName("robot-arm")?.rotation.y,
      shoulder: museum.scene.getObjectByName("upper-link")?.rotation.z,
      jaw: museum.scene.getObjectByName("gripper-jaw-left")?.position.z,
      roller: museum.scene.getObjectByName("end-roller")?.rotation.z,
      parcel: museum.scene.getObjectByName("parcel")?.position.toArray(),
    });
    sorterTick.tick(0);
    const sorterBefore = readSorter();
    sorterTick.tick(5);
    const sorterAfter = readSorter();
    const distances = {};
    const screenPositions = {};
    for (const focal of [10, 12, 15]) {
      museum.setFocalLength(focal);
      distances[focal] = Number(museum.renderer.domElement.dataset.imageDistance);
      const screen = museum.scene.getObjectByName("museum-optics-screen");
      screenPositions[focal] = screen?.position.x ?? null;
    }
    museum.setMotionPlaying(false);
    museum.step(100);
    const paused = museum.ticks.map((state) => state.sec);
    museum.step(100.05);
    const pausedAfter = museum.ticks.map((state) => state.sec);
    museum.setMotionPlaying(true);
    museum.step(100.1);
    const resumed = museum.ticks.map((state) => state.sec);
    museum.setTourPlaying(true);
    const first = museum.selected?.name;
    for (let i = 0; i < 145; i += 1) museum.step(101 + i * 0.05);
    const toured = museum.selected?.name;
    const tourRunning = museum.tourPlaying;
    museum.focusByName("phy-optics");
    const state = {
      fov: museum.camera.fov,
      roll: museum.camera.rotation.z,
      homePosition: museum.pos.toArray(),
      distances,
      screenPositions,
      paused,
      pausedAfter,
      resumed,
      first,
      toured,
      tourRunning,
      tourStopped: !museum.tourPlaying,
      mode: museum.viewMode,
      homePosition,
      heroYaw,
      stageKinds,
      renderCalls,
      sorterBefore,
      sorterAfter,
    };
    museum.dispose();
    host.remove();
    return state;
  });
  assert.equal(sceneState.fov, 44);
  assert.equal(sceneState.roll, 0);
  assert.equal(sceneState.heroYaw, 0);
  assert.deepEqual(sceneState.homePosition, [-2.4, 4.2, 14.8]);
  assert.equal(new Set(sceneState.stageKinds).size, 7);
  assert.ok(sceneState.renderCalls < 600, `首屏绘制调用应低于600，实际 ${sceneState.renderCalls}`);
  assert.notEqual(sceneState.sorterAfter.yaw, sceneState.sorterBefore.yaw);
  assert.notEqual(sceneState.sorterAfter.shoulder, sceneState.sorterBefore.shoulder);
  assert.notEqual(sceneState.sorterAfter.jaw, sceneState.sorterBefore.jaw);
  assert.notEqual(sceneState.sorterAfter.roller, sceneState.sorterBefore.roller);
  assert.notEqual(sceneState.sorterAfter.parcel[0], sceneState.sorterBefore.parcel[0]);
  assert.deepEqual(sceneState.distances, { 10: 15, 12: 20, 15: 30 });
  assert.equal(new Set(Object.values(sceneState.screenPositions)).size, 3);
  assert.deepEqual(sceneState.pausedAfter, sceneState.paused);
  assert.ok(sceneState.resumed.some((value, index) => value > sceneState.paused[index]));
  assert.notEqual(sceneState.toured, sceneState.first);
  assert.ok(sceneState.tourRunning && sceneState.tourStopped);
  assert.equal(sceneState.mode, "curated");

  await page.locator('[data-focal-length="10"]').click();
  assert.equal(await page.locator("#museum-canvas canvas").getAttribute("data-image-distance"), "15");
  await page.locator('[data-focal-length="15"]').click();
  assert.equal(await page.locator("#museum-canvas canvas").getAttribute("data-image-distance"), "30");
  await page.locator('[data-exhibit="phy-optics"]').click();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${out}/theater-optics.png` });

  await page.locator("#museum-motion").click();
  await page.waitForTimeout(200);
  const canvas = page.locator("#museum-canvas canvas");
  const pausedA = await canvas.screenshot();
  await page.waitForTimeout(500);
  const pausedB = await canvas.screenshot();
  assert.ok(pausedA.equals(pausedB), "暂停后连续画面应保持完全一致");
  await page.locator("#museum-motion").click();
  await page.waitForTimeout(500);
  const resumed = await canvas.screenshot();
  assert.ok(!pausedB.equals(resumed), "继续后真实场景动画应恢复");

  await page.locator("#museum-mode-roam").click();
  assert.equal(await canvas.getAttribute("data-view-mode"), "roam");
  await page.screenshot({ path: `${out}/theater-roam.png` });
  await page.locator("#museum-mode-curated").click();
  assert.equal(await canvas.getAttribute("data-view-mode"), "curated");

  await page.locator("#museum-tour").click();
  assert.equal(await canvas.getAttribute("data-tour-playing"), "true");
  await page.waitForTimeout(7400);
  assert.notEqual(await page.locator("#museum-enter").getAttribute("href"), "#phy-optics");
  await page.locator("#museum-next").click();
  assert.equal(await canvas.getAttribute("data-tour-playing"), "false");

  await page.locator('[data-hall="geography"]').click();
  await page.waitForTimeout(1200);
  assert.equal(await page.locator("[data-exhibit]").count(), 1);
  assert.equal(await page.locator("#museum-enter").getAttribute("href"), "#geo-graticule");
  assert.equal(await canvas.getAttribute("data-selected-exhibit"), "geo-graticule");
  await page.screenshot({ path: `${out}/theater-geography.png` });

  await page.locator('[data-hall="chemistry"]').click();
  assert.equal(await page.locator("[data-exhibit]").count(), 8);
  await page.locator('[data-exhibit="chem-water-electrolysis"]').click();
  await page.waitForTimeout(900);
  await page.locator("#museum-enter").click();
  await page.locator("edu-chem-water-electrolysis").waitFor();
  await page.locator("#detail a[href='#gallery']").click();
  await page.locator("#museum-canvas canvas").waitFor({ timeout: 15000 });
  assert.equal(await page.locator("#museum-enter").getAttribute("href"), "#chem-water-electrolysis");

  for (const [width, height] of [[1366, 768], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    await page.locator("#museum-reset").click();
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${out}/theater-${width}.png` });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    const layout = await page.evaluate(() => {
      const dock = document.querySelector(".museum-dock").getBoundingClientRect();
      const title = document.querySelector("#dock-title").getBoundingClientRect();
      return {
        dockInside: dock.left >= 0 && dock.right <= innerWidth && dock.bottom <= innerHeight,
        titleInside: title.left >= 0 && title.right <= innerWidth && title.top >= 54,
        titleAboveDock: title.bottom <= dock.top,
      };
    });
    assert.deepEqual(layout, { dockInside: true, titleInside: true, titleAboveDock: true });
  }

  await page.locator('[data-exhibit="phy-optics"]').focus();
  await page.keyboard.press("End");
  assert.equal(await page.locator("[data-exhibit][aria-current='true']").count(), 1);
  await page.keyboard.press("Home");
  assert.equal(await page.locator("[data-exhibit][aria-current='true']").getAttribute("data-exhibit"), "phy-optics");

  const reduced = await browser.newPage({
    viewport: { width: 1366, height: 768 },
    reducedMotion: "reduce",
  });
  await reduced.goto(url, { waitUntil: "networkidle" });
  await reduced.locator("#museum-canvas canvas").waitFor({ timeout: 15000 });
  await reduced.waitForTimeout(500);
  const reducedA = await reduced.locator("#museum-canvas canvas").screenshot();
  await reduced.waitForTimeout(400);
  const reducedB = await reduced.locator("#museum-canvas canvas").screenshot();
  assert.ok(reducedA.equals(reducedB), "减弱动态偏好下首页应保持静态可读");
  await reduced.close();

  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ url, errors, sceneState, screenshots: 6, layout: "1366/1600/1920 passed" }, null, 2));
} finally {
  await browser.close();
}
