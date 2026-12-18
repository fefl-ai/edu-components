import assert from "node:assert/strict";
export async function checkWaveform(page) {
  await page.evaluate(() => {
    const w = document.createElement("edu-waveform");
    document.body.prepend(w);
    const input = {
      version: 1,
      id: "scope",
      kind: "edu-waveform",
      config: {},
      data: { samples: [0, 1, 0, -1], rate: 4 },
    };
    w.input = input;
    w.events = [];
    w.addEventListener("edu:intent", (e) => {
      w.events.push(e.detail.payload.frame);
      w.input = { ...input, state: e.detail.payload };
    });
    w.input = { ...input, state: w.snapshot() };
  });
  const w = page.locator("edu-waveform");
  const plot = w.getByRole("slider", { name: "波形测量游标" });
  await plot.waitFor();
  const { x, y, width, height } = await plot.boundingBox();
  const mouse = page.mouse;
  const pos = (i) => x + (width * (30 + (720 * i) / 4)) / 780;
  const frame = async (n) =>
    assert.equal(await w.evaluate((el) => el.frame), n);
  await mouse.click(pos(2), y + height / 2);
  await frame(2);
  assert.deepEqual(await w.evaluate((el) => el.events), [2]);
  await plot.press("ArrowLeft");
  await frame(1);
  await plot.press("End");
  await frame(3);
  await plot.press("Home");
  await frame(0);
  await mouse.move(pos(1), y + height / 2);
  await mouse.down();
  await mouse.move(x + width + 5, y + height / 2);
  await frame(3);
  await plot.press("Escape");
  await mouse.up();
  await frame(0);
  await mouse.move(pos(1), y + height / 2);
  await mouse.down();
  await mouse.move(pos(2), y + height / 2);
  await mouse.up();
  await frame(2);
  assert.equal(await page.locator("edu-signal").evaluate((el) => el.frame), 0);
  await w.evaluate((el) => {
    el.setMode("demo");
    el.play();
  });
  await page.waitForFunction(() => {
    const w = document.querySelector("edu-waveform");
    return w.frame === 3 && !w.playing;
  });
  const session = await page.context().newCDPSession(page);
  await session.send("Emulation.setTouchEmulationEnabled", {
    enabled: true,
    maxTouchPoints: 2,
  });
  const point = (i, id) => ({ x: pos(i), y: y + height / 2, id });
  const touch = (type, ...touchPoints) =>
    session.send("Input.dispatchTouchEvent", { type, touchPoints });
  await touch("touchStart", point(1, 1));
  await frame(1);
  await touch("touchStart", point(1, 1), point(0, 2));
  await frame(1);
  await touch("touchMove", point(2, 1), point(0, 2));
  await frame(2);
  await touch("touchCancel");
  await frame(3);
  await touch("touchStart", point(0, 1));
  await touch("touchEnd");
  await frame(0);
  await session.send("Emulation.setTouchEmulationEnabled", { enabled: false });
  await session.detach();
  assert.deepEqual(
    await w.evaluate((el) => {
      let code;
      el.addEventListener("edu:error", (e) => (code = e.detail.payload.code));
      el.input = {
        version: 1,
        id: "scope",
        kind: el.localName,
        config: {},
        data: { samples: [0, NaN], rate: 4 },
      };
      return [code, el.count, el.frame];
    }),
    ["SERIES", 4, 0],
  );
  await w.evaluate((el) => el.remove());
  const signal = page.locator("edu-signal");
  const chart = signal.getByRole("slider", { name: "波形测量游标" });
  await chart.click();
  assert.equal(await signal.evaluate((el) => el.frame), 12);
  await chart.press("Home");
  console.log("A02 standalone, controlled, pointer, keyboard and replay OK");
}
