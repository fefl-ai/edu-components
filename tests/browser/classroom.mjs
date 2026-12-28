import assert from "node:assert/strict";
import {entries} from "../../gallery/catalog.ts";
import {checkChemDrag} from '../chem-drag.mjs';
export async function checkClassroom({page, open, newLabs}) {
  // The offline preview is a fresh document. Exercise its lazy catalog too.
  assert.equal(await page.locator("#cards *").count(), 0);
  await page.locator("#jump-catalog").click();
  await page.locator('#cards a[href="#math-section"] svg').waitFor();
  const labs = await page.locator("#cards a").evaluateAll(links => links.map(link => link.hash.slice(1)));
  assert.equal(new Set(labs).size, entries.length);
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
  const pf = page.locator("edu-pathfinding");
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
}
