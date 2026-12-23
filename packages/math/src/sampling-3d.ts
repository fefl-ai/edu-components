import * as T from "three";
import { Edu3DStage, type Edu3DTheme } from "./core-3d.ts";
import type { SamplingResult } from "./sampling.ts";

const DISPLAY_MAX = 110;

function signalStandard(params: T.MeshStandardMaterialParameters) {
  const mat = new T.MeshStandardMaterial(params);
  mat.userData.signal = true;
  return mat;
}

function makeLineSegments(
  points: number[],
  color: number,
  opacity: number,
): T.LineSegments {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  const material = new T.LineBasicMaterial({
    color,
    transparent: opacity < 1,
    opacity,
    depthWrite: false,
    toneMapped: false,
  });
  const lines = new T.LineSegments(geometry, material);
  lines.userData.noShadow = true;
  return lines;
}

/**
 * 抽样与大数定律 3D 舞台：
 * - 两排五列透明磨砂分箱承载频率柱，箱内每个样本留下一个小标签片；
 * - 总体均值 μ 使用指针式游标，样本均值 x̄ 使用滑旗式游标，两者共用前侧刻度梁；
 * - 柱、标签片与均值尺都读取同一帧样本，偏置时由偏差桥直接显示系统偏移。
 */
export class Sampling3DStage extends Edu3DStage {
  constructor(container: HTMLElement, theme: Edu3DTheme = "dark", on2D?: () => void) {
    super(container, {
      theme,
      on2D,
      cameraPos: [0, 4.9, 9.2],
      target: [0, 1.3, 0],
      gridSize: 16,
      floorRadius: 9,
      hint: "拖拽旋转 · 对照指针 μ 与滑旗 x̄",
      views: [
        { label: "俯视", pos: [0, 8.5, 1.0], target: [0, 0.5, 0] },
        { label: "正视", pos: [0, 2.0, 9.2], target: [0, 1.0, 0] },
      ],
    });
  }

  setData(res: SamplingResult, policy: "uniform" | "biased", frame: number) {
    this.clearWorld();
    const p = this.palette;
    const all = res.steps.map((s) => s.value);
    const shown = all.slice(0, Math.max(1, Math.min(frame + 1, all.length)));
    const currentValue = shown[shown.length - 1];
    const clampDisplay = (value: number) =>
      Math.max(0, Math.min(DISPLAY_MAX, value));

    const bins = 10;
    const counts = new Array<number>(bins).fill(0);
    const binCursor = new Array<number>(bins).fill(0);
    const samples: Array<{ bin: number; slot: number }> = [];
    for (const v of shown) {
      const idx = Math.max(
        0,
        Math.min(bins - 1, Math.floor((clampDisplay(v) / DISPLAY_MAX) * bins)),
      );
      counts[idx]++;
      samples.push({ bin: idx, slot: binCursor[idx]++ });
    }
    const maxCount = Math.max(1, ...counts);
    const spanX = 8.0;
    const toX = (val: number) => (clampDisplay(val) / DISPLAY_MAX - 0.5) * spanX;
    const binX = (idx: number) => -spanX / 2 + (idx + 0.5) * (spanX / bins);
    const rowZ = (idx: number) => (idx < bins / 2 ? -0.56 : 0.48);

    // 仪器底座与两排磨砂分箱
    const base = new T.Mesh(
      new T.BoxGeometry(spanX + 1.0, 0.16, 3.0),
      new T.MeshStandardMaterial({
        color: p.muted,
        roughness: 0.55,
        metalness: 0.3,
        envMapIntensity: 0.32,
      }),
    );
    base.position.set(0, 0.08, 0.14);
    this.world.add(base);

    const brushedMat = new T.MeshPhysicalMaterial({
      color: this.theme === "dark" ? 0xaab5bf : 0x8996a4,
      roughness: 0.43,
      metalness: 0.55,
      clearcoat: 0.04,
      clearcoatRoughness: 0.5,
      envMapIntensity: 0.34,
    });
    const frostedMat = new T.MeshPhysicalMaterial({
      color: this.theme === "dark" ? 0xa9c8d6 : 0xcbdce6,
      roughness: 0.3,
      metalness: 0,
      transparent: true,
      opacity: 0.22,
      envMapIntensity: 0.12,
      specularIntensity: 0.1,
      depthWrite: false,
      side: T.DoubleSide,
    });
    const boxW = spanX / bins - 0.08;
    const boxH = 3.25;
    const boxD = 0.92;
    const wallThickness = 0.04;
    const panelMesh = new T.InstancedMesh(
      new T.BoxGeometry(1, 1, 1),
      frostedMat,
      bins * 5,
    );
    const panelDummy = new T.Object3D();
    let panelCursor = 0;
    const addPanel = (
      x: number,
      y: number,
      z: number,
      sx: number,
      sy: number,
      sz: number,
    ) => {
      panelDummy.position.set(x, y, z);
      panelDummy.scale.set(sx, sy, sz);
      panelDummy.updateMatrix();
      panelMesh.setMatrixAt(panelCursor++, panelDummy.matrix);
    };
    for (let i = 0; i < bins; i++) {
      const x = binX(i);
      const z = rowZ(i);
      const cy = 0.16 + boxH / 2;
      addPanel(x, 0.175, z, boxW, 0.03, boxD);
      addPanel(x, cy, z - boxD / 2 + wallThickness / 2, boxW, boxH, wallThickness);
      addPanel(x, cy, z + boxD / 2 - wallThickness / 2, boxW, boxH, wallThickness);
      addPanel(x - boxW / 2 + wallThickness / 2, cy, z, wallThickness, boxH, boxD);
      addPanel(x + boxW / 2 - wallThickness / 2, cy, z, wallThickness, boxH, boxD);
    }
    panelMesh.instanceMatrix.needsUpdate = true;
    panelMesh.computeBoundingSphere();
    this.world.add(panelMesh);

    const rimPoints: number[] = [];
    const topY = 0.16 + boxH;
    for (let i = 0; i < bins; i++) {
      const x = binX(i);
      const z = rowZ(i);
      const hw = boxW / 2;
      const hd = boxD / 2;
      rimPoints.push(
        x - hw, topY, z - hd, x + hw, topY, z - hd,
        x + hw, topY, z - hd, x + hw, topY, z + hd,
        x + hw, topY, z + hd, x - hw, topY, z + hd,
        x - hw, topY, z + hd, x - hw, topY, z - hd,
        x - hw, 0.16, z - hd, x - hw, topY, z - hd,
        x + hw, 0.16, z - hd, x + hw, topY, z - hd,
        x + hw, 0.16, z + hd, x + hw, topY, z + hd,
        x - hw, 0.16, z + hd, x - hw, topY, z + hd,
      );
    }
    const rimLines = makeLineSegments(rimPoints, p.muted, 0.55);
    this.world.add(rimLines);

    // 3D 直方柱塔留在透明分箱内部
    const barW = boxW - 0.16;
    const barColor = policy === "biased" ? p.warn : p.accent;
    counts.forEach((c, i) => {
      const h = Math.max(0.08, (c / maxCount) * 2.75);
      const mat = signalStandard({
        color: barColor,
        roughness: 0.25,
        metalness: 0.18,
        emissive: barColor,
        emissiveIntensity: c > 0 ? 0.18 : 0,
      });
      const bar = new T.Mesh(new T.BoxGeometry(barW, h, 0.36), mat);
      bar.position.set(binX(i), 0.18 + h / 2, rowZ(i) - 0.21);
      this.world.add(bar);
    });

    // 每个样本在落格内留下实例化小标签片，数量与当前步完全一致
    if (samples.length) {
      const tagGeo = new T.BoxGeometry(0.15, 0.028, 0.18);
      const tagMat = new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
      tagMat.userData.signal = true;
      const tagMesh = new T.InstancedMesh(tagGeo, tagMat, samples.length);
      const dummy = new T.Object3D();
      const tagBase = new T.Color(p.object);
      const tagTint = new T.Color(barColor);
      const tagColors = [
        tagBase.clone().lerp(tagTint, 0.34),
        tagBase.clone().lerp(tagTint, 0.62),
      ];
      samples.forEach((sample, index) => {
        const layer = Math.floor(sample.slot / 6);
        const within = sample.slot % 6;
        const col = within % 3;
        const row = Math.floor(within / 3);
        dummy.position.set(
          binX(sample.bin) - 0.21 + col * 0.21,
          0.205 + layer * 0.071,
          rowZ(sample.bin) + 0.15 + row * 0.19,
        );
        dummy.rotation.set(0, index % 2 === 0 ? -0.06 : 0.06, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        tagMesh.setMatrixAt(index, dummy.matrix);
        tagMesh.setColorAt(index, tagColors[index % 2]);
      });
      tagMesh.instanceMatrix.needsUpdate = true;
      if (tagMesh.instanceColor) tagMesh.instanceColor.needsUpdate = true;
      tagMesh.computeBoundingSphere();
      tagMesh.userData.noShadow = true;
      this.world.add(tagMesh);
    }

    // 前侧刻度梁：两把不同形态的均值尺共用同一横坐标
    const railY = 3.24;
    const railZ = 1.28;
    const meanRail = new T.Mesh(
      new T.BoxGeometry(spanX + 1.0, 0.07, 0.11),
      brushedMat,
    );
    meanRail.position.set(0, railY, railZ);
    this.world.add(meanRail);
    for (const x of [-4.2, 4.2]) {
      const support = new T.Mesh(
        new T.BoxGeometry(0.08, railY - 0.16, 0.09),
        brushedMat,
      );
      support.position.set(x, (railY + 0.16) / 2, railZ);
      this.world.add(support);
    }

    const railTickPoints: number[] = [];
    for (let i = 0; i <= 20; i++) {
      const x = -spanX / 2 + (spanX * i) / 20;
      const half = i % 5 === 0 ? 0.062 : 0.034;
      railTickPoints.push(
        x, railY + half, railZ + 0.062,
        x, railY - half, railZ + 0.062,
      );
    }
    const railTicks = makeLineSegments(
      railTickPoints,
      this.theme === "dark" ? 0xc2d0db : 0x334155,
      0.88,
    );
    this.world.add(railTicks);

    // 指针式总体均值尺 μ
    const trueX = toX(res.populationMean);
    const pointerMat = signalStandard({
      color: p.done,
      emissive: p.done,
      emissiveIntensity: 0.45,
      roughness: 0.2,
    });
    const pointerStem = new T.Mesh(
      new T.CylinderGeometry(0.04, 0.04, railY - 0.18, 14),
      pointerMat,
    );
    pointerStem.position.set(trueX, (railY + 0.18) / 2, railZ + 0.05);
    this.world.add(pointerStem);

    const pointerHeadY = railY + 0.2;
    const pointerRing = new T.Mesh(
      new T.TorusGeometry(0.16, 0.025, 8, 24),
      pointerMat,
    );
    pointerRing.position.set(trueX, pointerHeadY, railZ + 0.075);
    this.world.add(pointerRing);

    const pointerTip = new T.Mesh(new T.ConeGeometry(0.075, 0.2, 3), pointerMat);
    pointerTip.rotation.z = Math.PI;
    pointerTip.position.set(trueX, pointerHeadY - 0.06, railZ + 0.15);
    this.world.add(pointerTip);

    // 滑旗式当前样本均值尺 x̄
    const sampleMean = shown.reduce((a, b) => a + b, 0) / shown.length;
    const sampleX = toX(sampleMean);
    const biasedAlert = policy === "biased";
    const sampleColor = biasedAlert ? p.err : p.accent2;
    const sampleMat = signalStandard({
      color: sampleColor,
      emissive: sampleColor,
      emissiveIntensity: 0.6,
      roughness: 0.2,
    });
    const flagHeadY = railY + 0.22;
    const sampleMast = new T.Mesh(
      new T.CylinderGeometry(0.05, 0.05, flagHeadY - 0.18, 16),
      sampleMat,
    );
    sampleMast.position.set(sampleX, (flagHeadY + 0.18) / 2, railZ + 0.01);
    this.world.add(sampleMast);

    const hub = new T.Mesh(
      new T.CylinderGeometry(0.095, 0.095, 0.13, 20),
      brushedMat,
    );
    hub.rotation.x = Math.PI / 2;
    hub.position.set(sampleX, railY + 0.09, railZ + 0.075);
    this.world.add(hub);

    const flagDir = sampleX > spanX / 2 - 0.8 ? -1 : 1;
    const flag = new T.Mesh(new T.BoxGeometry(0.55, 0.24, 0.05), sampleMat);
    flag.position.set(
      sampleX + flagDir * 0.3,
      flagHeadY,
      railZ + 0.08,
    );
    this.world.add(flag);

    // 最新一次抽样的精确落点：与当前直方柱同帧显示，便于对照 2D 面板读数
    const currentBin = Math.max(
      0,
      Math.min(bins - 1, Math.floor((clampDisplay(currentValue) / DISPLAY_MAX) * bins)),
    );
    const currentBarH = Math.max(0.08, (counts[currentBin] / maxCount) * 2.75);
    const currentX = toX(currentValue);
    const currentZ = rowZ(currentBin) + 0.42;
    const currentRangeNote =
      currentValue > DISPLAY_MAX
        ? ` · 超出 ${DISPLAY_MAX} 显示上限`
        : currentValue < 0
          ? " · 低于 0 显示下限"
          : "";
    const currentMarker = new T.Mesh(
      new T.OctahedronGeometry(0.14, 0),
      signalStandard({
        color: p.object,
        emissive: p.object,
        emissiveIntensity: 0.55,
        roughness: 0.3,
      }),
    );
    currentMarker.position.set(currentX, 0.18 + currentBarH + 0.22, currentZ);
    this.world.add(currentMarker);

    // 偏差桥直接连在刻度梁下方
    if (Math.abs(sampleX - trueX) > 0.12) {
      const bridge = new T.Mesh(
        new T.BoxGeometry(Math.abs(sampleX - trueX), 0.055, 0.055),
        signalStandard({
          color: sampleColor,
          emissive: sampleColor,
          emissiveIntensity: 0.65,
        }),
      );
      bridge.position.set((sampleX + trueX) / 2, railY - 0.07, railZ + 0.075);
      this.world.add(bridge);
    }

    const signedBias = sampleMean - res.populationMean;
    const signedBiasText = `${signedBias >= 0 ? "+" : ""}${signedBias.toFixed(2)}`;
    this.labels = [
      {
        pos: new T.Vector3(trueX, 3.86, railZ + 0.08),
        title: `总体均值 μ`,
        sub: res.populationMean.toFixed(1),
        accent: p.doneCss,
      },
      {
        pos: new T.Vector3(sampleX, 4.26, railZ + 0.08),
        title: `样本均值 (n=${shown.length})`,
        sub: biasedAlert
          ? `偏置抽样 · μ 偏差 ${signedBiasText} · ${sampleMean.toFixed(2)}`
          : `${sampleMean.toFixed(2)} · 偏离 μ ${signedBiasText}`,
        accent: biasedAlert ? p.errCss : p.accentCss,
        alert: biasedAlert,
      },
      {
        pos: new T.Vector3(currentX, 0.18 + currentBarH + 0.58, currentZ),
        title: `本次抽样落点 #${shown.length}`,
        sub: `${currentValue.toFixed(1)}${currentRangeNote}`,
        accent: p.warnCss,
      },
    ];
  }
}
