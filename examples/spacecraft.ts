import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { buildShip } from "./orbiter";
import { buildStation, stationPitch } from "./station";
import { cabins as shipCabins, stationCabins } from "./spacecraft-data";
import css from "./spacecraft.css?inline";

export class Spacecraft extends HTMLElement {
  private cleanup?: () => void;
  disconnectedCallback() {
    this.cleanup?.();
  }
  connectedCallback() {
    let cabins = stationCabins;
    const root = this.shadowRoot ?? this.attachShadow({ mode: "open" });
    root.innerHTML = `<style>${css}</style><main data-level="1">
<div class="sky"></div>
<header><a href="#gallery">‹ 剧场</a><strong>星舟一号</strong><div class="modes"><button id="station">空间站</button><button id="vehicle">载人飞船</button></div>
<div class="modes"><button id="free">自由观察</button><button id="tour">课堂演示</button></div>
<button id="reset">复位</button><button id="full">全屏</button></header>
<section class="stage"><canvas aria-label="飞船三维模型，拖动旋转，滚轮缩放，右键平移"></canvas>
${cabins.map((c, i) => `<button class="pin" aria-label="${c[0][0]}">0${i + 1}　${c[0][0]}</button>`).join("")}</section>
<aside><b id="path"></b><h2></h2><p></p><div class="parts"></div>
<dl></dl><small>教学模型 · 数量与结构均为示意</small><article><b>想一想</b><span></span></article></aside>
<nav><button id="join">聚合</button><button id="split">拆解</button><input type="range" min="0" max="100" value="100" aria-label="舱段间距"><button id="inside">二级拆解</button><button id="labels">标注</button></nav>
<footer><button id="play">▶ 讲解</button><div><b></b><p></p></div></footer></main>`;
    const el = (sel: string) => root.querySelector<HTMLElement>(sel)!;
    const canvas = root.querySelector("canvas")!,
      stage = el(".stage"),
      main = el("main"),
      slider = root.querySelector("input")!;
    const pins = Array.from(root.querySelectorAll<HTMLButtonElement>(".pin"));
    let renderer: T.WebGLRenderer;
    try {
      renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
    } catch {
      stage.textContent = "当前设备无法启用 WebGL，请开启硬件加速后重试。";
      return;
    }
    const scene = new T.Scene(),
      camera = new T.OrthographicCamera(-5, 5, 4, -4, 0.1, 100);
    camera.position.set(0, 0, 16);
    const orbit = new OrbitControls(camera, canvas);
    orbit.minZoom = 0.55;
    orbit.maxZoom = 4;
    const craft = new T.Group();
    const station = buildStation(),
      shipGroups = buildShip();
    let isStation = true,
      groups = station.groups;
    craft.add(station.ship);

    craft.rotation.set(0.66, 0.35, -0.09, "ZYX");
    craft.add(...groups);
    const sun = new T.DirectionalLight(0xfff5de, 3.2),
      rim = new T.DirectionalLight(0xa1ead8, 3);
    sun.position.set(-3, 6, 4);
    rim.position.set(3, 1, -4);
    scene.add(craft, sun, rim, new T.HemisphereLight(0xf5f4ec, 0x899693, 1.65));
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let cabin = 1,
      part = 0,
      level = 0,
      spread = 0,
      labels = true,
      touring = false,
      timer = 0,
      raf = 0,
      last = 0,
      disposed = false;
    let utter: SpeechSynthesisUtterance | undefined;
    const pressed = (s: string, v: boolean) =>
      el(s).setAttribute("aria-pressed", String(v));
    const projected = new T.Vector3();
    let w = 1,
      h = 1;
    function invalidate() {
      if (!raf && !disposed && !document.hidden)
        raf = requestAnimationFrame(draw);
    }
    // Retarget from current transforms, even during rapid reversal or slider input.
    function draw(now: number) {
      raf = 0;
      const dt = Math.min(0.064, last ? (now - last) / 1000 : 1 / 60);
      const k = reduced.matches ? 1 : 1 - Math.exp(-dt * 8);
      let moving = false;
      function approach(x: number, target: number) {
        if (Math.abs(x - target) < 0.001 || k === 1) return target;
        moving = true;
        return x + (target - x) * k;
      }
      station.ship.visible = isStation && level !== 2;
      station.ship.position.z = approach(
        station.ship.position.z,
        spread * 1.25,
      );
      groups.forEach((g, i) => {
        const isolated = level === 2;
        const size = approach(g.scale.x, isolated && i !== cabin ? 0 : 1);
        g.visible = size > 0;
        g.scale.setScalar(size);
        const x = (i - 1) * ((isStation ? stationPitch : 1.83) + spread * 1.32);
        g.position.x = approach(g.position.x, isolated ? (i - cabin) * 4 : x);
        g.children.forEach((obj, j) => {
          obj.position.x = approach(
            obj.position.x,
            isolated && i === cabin
              ? (j - 1) * (isStation ? (cabin === 1 ? 2.45 : 1.47) : 2.02)
              : 0,
          );
        });
      });
      craft.scale.setScalar(
        approach(
          craft.scale.x,
          isStation
            ? level === 2
              ? 0.72
              : 0.624 - spread * 0.079
            : level === 2 && cabin !== 2
              ? 1.29
              : 1,
        ),
      );
      craft.position.y = approach(
        craft.position.y,
        isStation && level === 2 && cabin === 1 ? -1.05 : 0,
      );
      renderer.render(scene, camera);
      const used: [number, number][] = [];
      pins.forEach((pin, i) => {
        pin.hidden = !labels;
        if (!labels) return;
        const obj = level === 2 ? groups[cabin].children[i] : groups[i];
        if (isStation && level === 2) {
          const mesh = obj as T.Mesh;
          if (!mesh.geometry.boundingSphere)
            mesh.geometry.computeBoundingSphere();
          projected.copy(mesh.geometry.boundingSphere!.center);
          projected.y += 1.35;
        } else projected.set(0, isStation ? 1.94 : 1.23, 0);
        projected.applyMatrix4(obj.matrixWorld).project(camera);
        const x = T.MathUtils.clamp(((1 + projected.x) * w) / 2, 58, w - 58);
        let y = T.MathUtils.clamp(((1 - projected.y) * h) / 2 - 15, 21, h - 21);
        // Keep labels independently selectable even when viewed end-on.
        const base = y;
        for (const offset of [0, 42, -42, 84, -84, 126, -126]) {
          const test = base + offset;
          if (
            test >= 21 &&
            test <= h - 21 &&
            used.every(
              ([u, v]) => Math.abs(x - u) > 126 || Math.abs(test - v) > 39,
            )
          ) {
            y = test;
            break;
          }
        }
        used.push([x, y]);
        pin.style.transform =
          "translate(" + x + "px," + y + "px) translate(-50%,-50%)";
      });
      main.dataset.rest = String(!moving);
      last = moving ? now : 0;
      if (moving) invalidate();
    }
    function resize() {
      w = stage.clientWidth;
      h = stage.clientHeight;
      if (!w || !h) return;
      const scale = Math.max(10.2 / w, 7.56 / h) / 2;
      camera.left = -w * scale;
      camera.right = w * scale;
      camera.top = h * scale;
      camera.bottom = -h * scale;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
      renderer.setSize(w, h, false);
      invalidate();
    }
    const observer = new ResizeObserver(resize);
    observer.observe(stage);
    orbit.addEventListener("change", invalidate);
    document.addEventListener("visibilitychange", invalidate);
    function silence() {
      if (utter) {
        utter = undefined;
        window.speechSynthesis.cancel();
      }
      el("#play").textContent = "▶ 讲解";
    }
    function speak() {
      silence();
      const fallback = () => {
        el("footer b").textContent = "当前语音不可用 · 请阅读字幕";
      };
      if (!window.speechSynthesis) {
        fallback();
        return;
      }
      const voice = new SpeechSynthesisUtterance(cabins[cabin][part][1]);
      voice.lang = "zh-CN";
      utter = voice;
      el("#play").textContent = "■ 停止";
      const finish = () => {
        if (utter === voice) {
          utter = undefined;
          el("#play").textContent = "▶ 讲解";
        }
      };
      voice.onend = finish;
      voice.onerror = () => {
        if (utter === voice) {
          finish();
          fallback();
        }
      };
      window.speechSynthesis.speak(voice);
    }
    function update() {
      main.dataset.level = String(level);
      main.dataset.rest = "false";
      const data = cabins[cabin],
        [title, desc, key, value, question] = data[part];
      el("#path").textContent =
        "部件档案　/　0" + (cabin + 1) + "　" + data[0][0];
      el("h2").textContent = title;
      el("aside p").textContent = desc;
      el("article span").textContent = question;
      el("dl").innerHTML =
        "<dt>" +
        key +
        "</dt><dd>" +
        value +
        "</dd><dt>所属舱段</dt><dd>" +
        data[0][0] +
        "</dd><dt>观察层级</dt><dd>" +
        ["整船", "舱段", "内部部件"][level] +
        "</dd>";
      el("footer b").textContent = title + "讲解";
      el("footer p").textContent = desc;
      el(".parts").replaceChildren();
      data.slice(1).forEach(([name], j) => {
        const btn = document.createElement("button");
        btn.textContent = name;
        btn.setAttribute("aria-pressed", String(part === j + 1));
        btn.onclick = () => select(cabin, j + 1);
        el(".parts").append(btn);
      });
      pins.forEach((pin, i) => {
        const name = level === 2 ? data[i + 1][0] : cabins[i][0][0];
        pin.textContent = "0" + (i + 1) + "　" + name;
        pin.setAttribute("aria-label", name);
        pin.setAttribute(
          "aria-pressed",
          String(level === 2 ? part === i + 1 : i === cabin),
        );
      });
      groups.forEach((g, i) =>
        g.children.forEach((obj, j) => {
          const mesh = obj as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
          mesh.material.emissive.set(
            i === cabin && (!part || part === j + 1) ? 0x00342a : 0,
          );
        }),
      );
      pressed("#station", isStation);
      pressed("#vehicle", !isStation);
      pressed("#join", level === 0);
      pressed("#split", level === 1);
      pressed("#inside", level === 2);
      pressed("#labels", labels);
      pressed("#tour", touring);
      pressed("#free", !touring);
      slider.value = String(spread * 100);
      slider.disabled = level === 2;
      invalidate();
    }
    function manual() {
      clearTimeout(timer);
      touring = false;
      silence();
    }
    function select(i: number, p: number) {
      const narrating = !!utter;
      manual();
      cabin = i;
      part = p;
      if (p) {
        if (level !== 2) orbit.reset();
        level = 2;
      }
      update();
      if (narrating) speak();
    }
    function separate(amount: number) {
      manual();
      level = amount ? 1 : 0;
      part = 0;
      spread = amount;
      update();
    }
    function tour(step: number) {
      if (step === 12) {
        separate(0);
        return;
      }
      touring = true;
      cabin = Math.floor(step / 4);
      part = step % 4;
      level = part ? 2 : 1;
      spread = 1;
      update();
      speak();
      timer = window.setTimeout(() => tour(step + 1), 15000);
    }
    pins.forEach(
      (pin, i) =>
        (pin.onclick = () =>
          level === 2 ? select(cabin, i + 1) : select(i, 0)),
    );
    function mode(showStation: boolean) {
      manual();
      orbit.reset();
      craft.remove(...groups);
      isStation = showStation;
      groups = isStation ? station.groups : shipGroups;
      cabins = isStation ? stationCabins : shipCabins;
      craft.add(...groups);
      if (isStation) craft.rotation.set(0.66, 0.35, -0.09, "ZYX");
      else craft.rotation.set(0.12, 0.32, -0.16, "ZYX");
      craft.scale.setScalar(isStation ? 0.624 : 1);
      groups.forEach((g, i) => {
        g.position.x = (i - 1) * (isStation ? stationPitch : 1.83);
        g.scale.setScalar(1);
        g.children.forEach((obj) => (obj.position.x = 0));
      });
      station.ship.position.z = 0;
      cabin = 1;
      labels = true;
      separate(0);
    }
    el("#station").onclick = () => mode(true);
    el("#vehicle").onclick = () => mode(false);
    el("#join").onclick = () => separate(0);
    el("#split").onclick = () => separate(1);
    slider.oninput = () => separate(+slider.value / 100);
    el("#inside").onclick = () => select(cabin, part || 1);
    el("#free").onclick = () => {
      manual();
      update();
    };
    el("#tour").onclick = () => {
      manual();
      orbit.reset();
      tour(0);
    };
    el("#reset").onclick = () => {
      orbit.reset();
      cabin = 1;
      labels = true;
      separate(0);
    };
    el("#labels").onclick = () => {
      labels = !labels;
      update();
    };
    el("#full").onclick = () => {
      void (
        document.fullscreenElement
          ? document.exitFullscreen()
          : this.requestFullscreen()
      ).catch(() => {
        el("#full").textContent = "无法全屏";
      });
    };
    el("#play").onclick = () => (utter ? silence() : speak());
    let startX = 0,
      startY = 0;
    canvas.onpointerdown = (e) => {
      startX = e.clientX;
      startY = e.clientY;
    };
    canvas.onclick = (e) => {
      if (Math.hypot(e.clientX - startX, e.clientY - startY) > 5) return;
      const rect = canvas.getBoundingClientRect(),
        ray = new T.Raycaster();
      ray.setFromCamera(
        new T.Vector2(
          (2 * (e.clientX - rect.left)) / w - 1,
          1 - (2 * (e.clientY - rect.top)) / h,
        ),
        camera,
      );
      const hit = ray.intersectObjects(
        level === 2
          ? [groups[cabin]]
          : isStation
            ? [...groups, station.ship]
            : groups,
        true,
      )[0];
      if (hit) {
        if (hit.object === station.ship) {
          mode(false);
          return;
        }
        const index = hit.object.userData.index;
        select(Math.floor(index / 3), level === 2 ? (index % 3) + 1 : 0);
      }
    };
    this.cleanup = () => {
      disposed = true;
      manual();
      cancelAnimationFrame(raf);
      observer.disconnect();
      orbit.dispose();
      document.removeEventListener("visibilitychange", invalidate);
      craft.add(...(isStation ? shipGroups : station.groups));
      craft.traverse((obj) => {
        if (obj instanceof T.Mesh) {
          obj.geometry.dispose();
          obj.material.dispose();
        }
      });
      renderer.dispose();
    };
    resize();
    mode(true);
  }
}
customElements.define("edu-spacecraft", Spacecraft);
