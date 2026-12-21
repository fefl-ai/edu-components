import * as THREE from "three";
import { art } from "./art";

export interface CorridorEntry {
  name: string;
  title: string;
  desc: string;
  tag: string;
}

export interface CorridorRoom {
  numeral: string;
  name: string;
  label: string;
}

export const CORRIDOR_ROOMS: CorridorRoom[] = [
  { numeral: "I", name: "Data", label: "数据与编码" },
  { numeral: "II", name: "Algo", label: "算法与控制" },
  { numeral: "III", name: "Systems", label: "系统与安全" },
  { numeral: "IV", name: "Core", label: "智能与基础" },
  { numeral: "V", name: "Cross", label: "跨学科实验" },
];

const ROOM_RANGES = [0, 7, 14, 20, 26, 34];

function damp(a: number, b: number, lambda: number, dt: number) {
  return a + (b - a) * (1 - Math.exp(-lambda * dt));
}

function wrapRel(baseZ: number, camZ: number, loopLen: number) {
  const raw = (((baseZ - camZ - 4) % loopLen) + loopLen) % loopLen;
  return raw - loopLen + 4;
}

function svgToImage(svgMarkup: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const blob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("SVG load error"));
    };
    img.src = url;
  });
}

async function createExhibitTexture(entry: CorridorEntry, index: number, room: CorridorRoom) {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  const grad = ctx.createLinearGradient(0, 0, 768, 512);
  grad.addColorStop(0, "#08142a");
  grad.addColorStop(1, "#0d2038");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 768, 512);

  // Subtle tech grid
  ctx.strokeStyle = "rgba(45, 212, 191, 0.09)";
  ctx.lineWidth = 1;
  for (let x = 0; x <= 768; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  for (let y = 0; y <= 512; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(768, y);
    ctx.stroke();
  }

  // Outer glowing cyan-teal frame + corner HUD brackets
  ctx.strokeStyle = "rgba(45, 212, 191, 0.35)";
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, 748, 492);
  ctx.strokeStyle = "#2dd4bf";
  ctx.lineWidth = 4;
  const b = 22;
  for (const [cx, cy, dx, dy] of [
    [10, 10, 1, 1],
    [758, 10, -1, 1],
    [10, 502, 1, -1],
    [758, 502, -1, -1],
  ]) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * b, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + dy * b);
    ctx.stroke();
  }

  // Top header bar
  ctx.fillStyle = "rgba(20, 184, 166, 0.16)";
  ctx.fillRect(28, 24, 712, 42);
  ctx.strokeStyle = "rgba(45, 212, 191, 0.55)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(28, 24, 712, 42);

  ctx.fillStyle = "#99f6e4";
  ctx.font = "700 18px Consolas, monospace";
  ctx.fillText(
    `${String(index + 1).padStart(2, "0")} // ROOM ${room.numeral} · ${room.label}`,
    44,
    51,
  );
  ctx.textAlign = "right";
  ctx.fillStyle = "#7dd3fc";
  ctx.fillText(`<${entry.tag}>`, 724, 51);
  ctx.textAlign = "left";

  // Render SVG artwork in center
  try {
    const rawSvg = art(entry.name)
      .replace(/currentColor/g, "#2dd4bf")
      .replace(/<svg\b/, '<svg xmlns="http://www.w3.org/2000/svg"');
    const img = await svgToImage(rawSvg);
    ctx.drawImage(img, 84, 86, 600, 274);
  } catch {
    ctx.strokeStyle = "#2dd4bf";
    ctx.lineWidth = 3;
    ctx.strokeRect(180, 120, 408, 200);
  }

  // Bottom title & high-contrast description
  ctx.fillStyle = "rgba(4, 10, 22, 0.88)";
  ctx.fillRect(28, 376, 712, 110);
  ctx.strokeStyle = "rgba(45, 212, 191, 0.42)";
  ctx.strokeRect(28, 376, 712, 110);

  ctx.fillStyle = "#ffffff";
  ctx.font = '700 32px "Microsoft YaHei", "Segoe UI", sans-serif';
  ctx.fillText(entry.title, 48, 422);

  ctx.fillStyle = "#cbd5e1";
  ctx.font = '400 19px "Microsoft YaHei", "Segoe UI", sans-serif';
  ctx.fillText(entry.desc.slice(0, 34), 48, 460);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createRoomTitleTexture(room: CorridorRoom, count: number) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 320;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, 1024, 320);

  ctx.textAlign = "center";
  ctx.fillStyle = "#5eead4";
  ctx.font = "700 26px Consolas, monospace";
  ctx.fillText(`ROOM ${room.numeral}  //  ${room.name.toUpperCase()} · ${count} LABS`, 512, 74);

  ctx.fillStyle = "#f8fafc";
  ctx.font = '700 92px "Microsoft YaHei", "Segoe UI", sans-serif';
  ctx.fillText(room.label, 512, 190);

  ctx.strokeStyle = "rgba(45, 212, 191, 0.45)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(280, 232);
  ctx.lineTo(744, 232);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface CorridorOptions {
  container: HTMLElement;
  entries: CorridorEntry[];
  onSelect: (entry: CorridorEntry) => void;
  onFocusChange: (info: {
    index: number;
    entry: CorridorEntry;
    room: CorridorRoom;
    progress: number;
  }) => void;
  onFallback: () => void;
}

export function mountCorridor(opts: CorridorOptions) {
  const { container, entries, onSelect, onFocusChange, onFallback } = opts;
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
  } catch {
    onFallback();
    return null;
  }

  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  const scene = new THREE.Scene();
  const bg = new THREE.Color("#040812");
  scene.background = bg;
  scene.fog = new THREE.Fog("#040812", 10, 40);

  const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 80);
  camera.position.set(0, 0, 0);

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(bg, 1);
  container.replaceChildren(renderer.domElement);

  const spacing = 3.5;
  const roomGap = 5.5;
  const totalWorks = entries.length;
  const loopLen = totalWorks * spacing + CORRIDOR_ROOMS.length * roomGap;

  // Architectural depth: floor perspective grid + corridor portal ribs
  const floorY = -1.48;
  const ceilY = 2.25;
  const archHalfW = 3.2;

  const railMat = new THREE.LineBasicMaterial({
    color: "#2dd4bf",
    transparent: true,
    opacity: 0.28,
  });
  const gridMat = new THREE.LineBasicMaterial({
    color: "#0ea5e9",
    transparent: true,
    opacity: 0.16,
  });

  // Longitudinal floor & ceiling light rails
  const railPts: THREE.Vector3[] = [];
  for (const x of [-archHalfW, -1.05, 1.05, archHalfW]) {
    railPts.push(new THREE.Vector3(x, floorY, 8), new THREE.Vector3(x, floorY, -46));
  }
  for (const x of [-archHalfW, archHalfW]) {
    railPts.push(new THREE.Vector3(x, ceilY, 8), new THREE.Vector3(x, ceilY, -46));
  }
  const rails = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(railPts), railMat);
  scene.add(rails);

  // Wrapping floor cross-ribs & portal frames
  const ribGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-archHalfW, floorY, 0),
    new THREE.Vector3(archHalfW, floorY, 0),
    new THREE.Vector3(-archHalfW, floorY, 0),
    new THREE.Vector3(-archHalfW, ceilY, 0),
    new THREE.Vector3(archHalfW, floorY, 0),
    new THREE.Vector3(archHalfW, ceilY, 0),
    new THREE.Vector3(-archHalfW, ceilY, 0),
    new THREE.Vector3(archHalfW, ceilY, 0),
  ]);
  const ribStep = loopLen / 18;
  const ribs: { mesh: THREE.LineSegments; baseZ: number }[] = [];
  for (let i = 0; i < 18; i++) {
    const baseZ = -i * ribStep;
    const mesh = new THREE.LineSegments(ribGeo, i % 3 === 0 ? railMat : gridMat);
    mesh.position.z = baseZ;
    scene.add(mesh);
    ribs.push({ mesh, baseZ });
  }

  const workItems: {
    index: number;
    entry: CorridorEntry;
    roomIndex: number;
    baseZ: number;
    baseX: number;
    baseY: number;
    group: THREE.Group;
    plane: THREE.Mesh;
    mat: THREE.ShaderMaterial;
    hover: number;
    dim: number;
    reveal: number;
  }[] = [];

  const xPattern = [-1.72, 1.62, -1.52, 1.78, -1.6, 1.54, -1.66];
  const yPattern = [0.06, -0.14, 0.14, -0.1, 0.04, -0.16, 0.08];

  const vertexShader = `
    uniform float uBend;
    uniform float uWidth;
    varying vec2 vUv;
    varying float vDepth;
    void main() {
      vUv = uv;
      vec3 pos = position;
      pos.z += sin(uv.x * 3.14159265) * uBend * uWidth * 0.22;
      vec4 mv = modelViewMatrix * vec4(pos, 1.0);
      vDepth = -mv.z;
      gl_Position = projectionMatrix * mv;
    }
  `;

  const fragmentShader = `
    uniform sampler2D uTex;
    uniform float uReveal;
    uniform float uDim;
    uniform float uHover;
    uniform vec3 uFogColor;
    uniform float uFogNear;
    uniform float uFogFar;
    varying vec2 vUv;
    varying float vDepth;
    void main() {
      vec4 tex = texture2D(uTex, vUv);
      vec3 col = tex.rgb * uDim * (1.0 + uHover * 0.16);
      float fogFactor = smoothstep(uFogNear, uFogFar, vDepth);
      col = mix(col, uFogColor, fogFactor);
      gl_FragColor = vec4(col, tex.a * uReveal);
    }
  `;

  const photoW = 2.4;
  const photoH = 1.6;
  const frameGeo = new THREE.PlaneGeometry(photoW + 0.08, photoH + 0.08);
  const frameMat = new THREE.MeshBasicMaterial({ color: "#0b1a30" });
  const frameEdgeGeo = new THREE.EdgesGeometry(frameGeo);
  const frameEdgeMat = new THREE.LineBasicMaterial({
    color: "#2dd4bf",
    transparent: true,
    opacity: 0.48,
  });

  const roomTitles: THREE.Mesh[] = [];
  let cursorZ = -7;
  for (let r = 0; r < CORRIDOR_ROOMS.length; r++) {
    const start = ROOM_RANGES[r];
    const end = ROOM_RANGES[r + 1];
    // Elevated arch header above the corridor so it never occludes exhibits
    const titleTex = createRoomTitleTexture(CORRIDOR_ROOMS[r], end - start);
    const titleMat = new THREE.MeshBasicMaterial({
      map: titleTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.9,
    });
    const titleMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.75), titleMat);
    titleMesh.position.set(0, 1.38, cursorZ + 2.8);
    titleMesh.userData = { baseZ: cursorZ + 2.8 };
    scene.add(titleMesh);
    roomTitles.push(titleMesh);

    for (let i = start; i < end; i++) {
      const k = i - start;
      const baseZ = cursorZ - k * spacing;
      const baseX = xPattern[k % xPattern.length];
      const baseY = yPattern[k % yPattern.length];

      const group = new THREE.Group();
      group.position.set(baseX, baseY, baseZ);
      group.rotation.y = -Math.sign(baseX) * 0.16;

      const frame = new THREE.Mesh(frameGeo, frameMat);
      frame.position.z = -0.015;
      group.add(frame);

      const frameEdge = new THREE.LineSegments(frameEdgeGeo, frameEdgeMat);
      frameEdge.position.z = -0.01;
      group.add(frameEdge);

      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uTex: { value: null },
          uReveal: { value: reduced ? 1 : 0 },
          uDim: { value: 1 },
          uHover: { value: 0 },
          uBend: { value: 0 },
          uWidth: { value: photoW },
          uFogColor: { value: bg },
          uFogNear: { value: 10 },
          uFogFar: { value: 40 },
        },
        vertexShader,
        fragmentShader,
        transparent: true,
      });

      const geo = new THREE.PlaneGeometry(photoW, photoH, 20, 1);
      const plane = new THREE.Mesh(geo, mat);
      plane.userData = { workIndex: i };
      group.add(plane);
      scene.add(group);

      const item = {
        index: i,
        entry: entries[i],
        roomIndex: r,
        baseZ,
        baseX,
        baseY,
        group,
        plane,
        mat,
        hover: 0,
        dim: 1,
        reveal: reduced ? 1 : 0,
      };
      workItems.push(item);

      void createExhibitTexture(entries[i], i, CORRIDOR_ROOMS[r]).then((tex) => {
        mat.uniforms.uTex.value = tex;
      });
    }
    cursorZ -= (end - start) * spacing + roomGap;
  }

  // Cyan-teal dust particles
  const dustCount = 480;
  const dustPositions = new Float32Array(dustCount * 3);
  const dustBaseZ = new Float32Array(dustCount);
  const dustBaseY = new Float32Array(dustCount);
  for (let i = 0; i < dustCount; i++) {
    dustPositions[i * 3] = (Math.random() - 0.5) * 10;
    dustBaseY[i] = (Math.random() - 0.5) * 4.5;
    dustPositions[i * 3 + 1] = dustBaseY[i];
    dustBaseZ[i] = -Math.random() * loopLen;
    dustPositions[i * 3 + 2] = dustBaseZ[i];
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = new THREE.PointsMaterial({
    color: "#2dd4bf",
    size: 0.03,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  scene.add(dust);

  // Camera & walk state
  let targetS = 0;
  let posP = 0;
  let velV = 0;
  let panX = 0;
  let panTarget = 0;
  let pointerX = 0;
  let pointerY = 0;
  const pointerNdc = new THREE.Vector2(9, 9);
  let lastInputTime = performance.now();
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let movedDist = 0;
  let hoveredIndex = -1;
  let lastFocusIndex = -1;
  let flying = false;
  let disposed = false;

  const raycaster = new THREE.Raycaster();
  const planes = workItems.map((w) => w.plane);

  const resize = () => {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, w < 900 ? 1.75 : 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    const mobile = camera.aspect < 0.8;
    camera.fov = mobile ? 56 : 46;
    camera.updateProjectionMatrix();
    const scale = mobile ? 0.68 : 1;
    for (const item of workItems) {
      item.group.position.x = item.baseX * (mobile ? 0.36 : 1);
      item.group.scale.set(scale, scale, 1);
    }
    for (const t of roomTitles) {
      t.scale.setScalar(mobile ? 0.5 : 1);
      t.position.y = mobile ? 1.25 : 1.38;
    }
  };
  resize();
  window.addEventListener("resize", resize);

  const onWheel = (e: WheelEvent) => {
    if (flying) return;
    e.preventDefault();
    const modeMul = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1;
    targetS += e.deltaY * modeMul * 0.009;
    lastInputTime = performance.now();
  };

  const onPointerDown = (e: PointerEvent) => {
    if (flying) return;
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    movedDist = 0;
    lastInputTime = performance.now();
  };

  const onPointerMove = (e: PointerEvent) => {
    const rect = renderer.domElement.getBoundingClientRect();
    pointerX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    pointerY = -(((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);
    pointerNdc.set(pointerX, pointerY);

    if (dragging && !flying) {
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      movedDist += Math.hypot(dx, dy);
      targetS += dy * (e.pointerType === "touch" ? 0.028 : 0.016);
      panTarget = Math.max(-0.9, Math.min(0.9, panTarget - dx * 0.003));
      lastX = e.clientX;
      lastY = e.clientY;
      lastInputTime = performance.now();
    }
  };

  const onPointerUp = (e: PointerEvent) => {
    if (!dragging) return;
    dragging = false;
    if (movedDist < 7 && !flying) {
      const rect = renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
        -(((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1),
      );
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(planes, false);
      if (hits[0]) {
        const idx = hits[0].object.userData.workIndex as number;
        flyToAndOpen(idx);
      }
    }
  };

  const flyToAndOpen = (idx: number) => {
    const item = workItems[idx];
    if (!item || flying) return;
    flying = true;
    const startPos = camera.position.clone();
    const relZ = wrapRel(item.baseZ, camera.position.z, loopLen);
    const targetZ = camera.position.z + relZ + 2.75;
    const targetX = item.group.position.x * 0.85;
    const targetY = item.baseY;
    const baseFov = camera.fov;
    const t0 = performance.now();
    const dur = reduced ? 180 : 750;

    const step = (now: number) => {
      if (disposed) return;
      const t = Math.min(1, (now - t0) / dur);
      const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      camera.position.x = startPos.x + (targetX - startPos.x) * ease;
      camera.position.y = startPos.y + (targetY - startPos.y) * ease;
      camera.position.z = startPos.z + (targetZ - startPos.z) * ease;
      if (!reduced) {
        camera.fov = baseFov + 7 * Math.sin(Math.PI * t);
        camera.updateProjectionMatrix();
      }
      renderer.render(scene, camera);
      if (t < 1) {
        requestAnimationFrame(step);
      } else {
        camera.fov = baseFov;
        camera.updateProjectionMatrix();
        flying = false;
        onSelect(item.entry);
      }
    };
    requestAnimationFrame(step);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (document.activeElement?.tagName === "INPUT" || location.hash.length > 1) return;
    if (e.key === "ArrowDown" || e.key === "PageDown" || e.key === "s" || e.key === "S") {
      targetS += spacing;
      lastInputTime = performance.now();
    } else if (e.key === "ArrowUp" || e.key === "PageUp" || e.key === "w" || e.key === "W") {
      targetS -= spacing;
      lastInputTime = performance.now();
    } else if (e.key === "Enter" && lastFocusIndex >= 0) {
      flyToAndOpen(lastFocusIndex);
    }
  };

  renderer.domElement.addEventListener("wheel", onWheel, { passive: false });
  renderer.domElement.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("keydown", onKeyDown);

  let prevTime = performance.now();
  const startTime = prevTime;
  let rafId = 0;

  const animate = (now: number) => {
    if (disposed) return;
    rafId = requestAnimationFrame(animate);
    if (document.hidden) {
      prevTime = now;
      return;
    }

    const dt = Math.min(0.05, (now - prevTime) / 1000);
    prevTime = now;
    const elapsed = (now - startTime) / 1000;

    if (!flying) {
      if (!reduced && !dragging && now - lastInputTime > 4500 && location.hash.length <= 1) {
        targetS += 0.35 * dt;
      }
      const prevP = posP;
      posP = damp(posP, targetS, reduced ? 14 : 5, dt);
      velV = dt > 0 ? (posP - prevP) / dt : 0;
      panTarget = damp(panTarget, 0, 1.8, dt);
      panX = damp(panX, panTarget, 6, dt);

      camera.position.z = -posP;
      camera.position.x = panX + (reduced ? 0 : pointerX * 0.22);
      camera.position.y = reduced ? 0 : pointerY * 0.12;
      camera.rotation.y = reduced ? 0 : -pointerX * 0.035;
      camera.rotation.x = reduced ? 0 : pointerY * 0.02;
    }

    // Keep longitudinal rails centered on camera Z
    rails.position.z = camera.position.z;
    for (const r of ribs) {
      const rel = wrapRel(r.baseZ, camera.position.z, loopLen);
      r.mesh.position.z = camera.position.z + rel;
    }

    // Raycast hover
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(planes, false);
    hoveredIndex = hits[0] ? (hits[0].object.userData.workIndex as number) : -1;
    renderer.domElement.style.cursor = hoveredIndex >= 0 ? "pointer" : dragging ? "grabbing" : "grab";

    const bend = reduced ? 0 : Math.max(-0.3, Math.min(0.3, velV * 0.022));

    // Wrap room titles (fade out before -5.5 so they never overlap exhibits/HUD)
    for (const t of roomTitles) {
      const rel = wrapRel(t.userData.baseZ as number, camera.position.z, loopLen);
      t.position.z = camera.position.z + rel;
      const m = t.material as THREE.MeshBasicMaterial;
      const alpha =
        rel < -26 ? 0 : rel < -13 ? (rel + 26) / 13 : rel < -6 ? 0.92 : Math.max(0, (rel + 4.2) / -1.8);
      m.opacity = Math.max(0, Math.min(0.92, alpha));
    }

    // Update works & find closest work ahead of camera
    let closestIdx = 0;
    let closestDist = Infinity;
    const baseScale = camera.aspect < 0.8 ? 0.68 : 1;
    for (let i = 0; i < workItems.length; i++) {
      const item = workItems[i];
      const rel = wrapRel(item.baseZ, camera.position.z, loopLen);
      item.group.position.z = camera.position.z + rel;

      const distToFocus = Math.abs(rel + 4.2);
      if (distToFocus < closestDist) {
        closestDist = distToFocus;
        closestIdx = i;
      }

      if (!reduced) {
        const delay = Math.min(1.5, i * 0.045);
        if (elapsed > delay) {
          item.reveal = damp(item.reveal, 1, 6, dt);
        }
      }
      const isHover = hoveredIndex === i ? 1 : 0;
      item.hover = damp(item.hover, isHover, 8, dt);
      const targetDim = hoveredIndex >= 0 && hoveredIndex !== i ? 0.52 : 1;
      item.dim = damp(item.dim, targetDim, 6, dt);
      const sScale = baseScale * (1 + item.hover * 0.038);
      item.group.scale.set(sScale, sScale, 1);

      item.mat.uniforms.uReveal.value = item.reveal;
      item.mat.uniforms.uHover.value = item.hover;
      item.mat.uniforms.uDim.value = item.dim;
      item.mat.uniforms.uBend.value = bend;
    }

    // Wrap dust
    const posAttr = dustGeo.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < dustCount; i++) {
      const rel = wrapRel(dustBaseZ[i], camera.position.z, loopLen);
      posAttr.setZ(i, camera.position.z + rel);
      if (!reduced) {
        posAttr.setY(i, dustBaseY[i] + Math.sin(elapsed * 0.3 + i) * 0.05);
      }
    }
    posAttr.needsUpdate = true;

    const progress = (((posP % loopLen) + loopLen) % loopLen) / loopLen;
    const item = workItems[closestIdx];
    lastFocusIndex = closestIdx;
    onFocusChange({
      index: closestIdx,
      entry: item.entry,
      room: CORRIDOR_ROOMS[item.roomIndex],
      progress,
    });

    renderer.render(scene, camera);
  };

  rafId = requestAnimationFrame(animate);

  return {
    jumpToRoom(roomIdx: number) {
      const startWork = ROOM_RANGES[Math.max(0, Math.min(3, roomIdx))];
      const item = workItems[startWork];
      if (!item) return;
      targetS = -item.baseZ - 4.5;
      lastInputTime = performance.now();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("keydown", onKeyDown);
      renderer.dispose();
    },
  };
}
