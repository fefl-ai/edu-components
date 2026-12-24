import { c06, METALS } from "./c06.ts";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Build } from "./types.ts";

const matte = (color: number, roughness = 0.64, metalness = 0.05) =>
  new T.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    envMapIntensity: 0.3,
  });

const brass = () =>
  new T.MeshStandardMaterial({
    color: 0xb88a43,
    roughness: 0.46,
    metalness: 0.58,
    envMapIntensity: 0.32,
  });

const glass = (opacity = 0.14, color = 0xc5dce7) =>
  new T.MeshPhysicalMaterial({
    color,
    roughness: 0.38,
    metalness: 0,
    transparent: true,
    opacity,
    envMapIntensity: 0.22,
    specularIntensity: 0.16,
    clearcoat: 0,
    depthWrite: false,
    side: T.DoubleSide,
  });

const addMesh = (
  parent: T.Object3D,
  geometry: T.BufferGeometry,
  material: T.Material | T.Material[],
  x = 0,
  y = 0,
  z = 0,
) => {
  const mesh = new T.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
};

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

function glassTubeGeometry(height = 3.25) {
  const profile: [number, number][] = [
    [0.018, 0],
    [0.2, 0.02],
    [0.3, 0.09],
    [0.352, 0.23],
    [0.37, 0.4],
    [0.37, height - 0.08],
    [0.362, height - 0.01],
    [0.37, height + 0.012],
    [0.342, height + 0.012],
    [0.332, height - 0.035],
    [0.334, 0.42],
    [0.316, 0.25],
    [0.27, 0.145],
    [0.13, 0.085],
    [0.018, 0.07],
  ];
  return new T.LatheGeometry(
    profile.map(([radius, y]) => new T.Vector2(radius, y)),
    40,
  );
}

export const build: Build = (root, bind) => {
  const ivory = matte(0xe6dfd0, 0.6, 0.04);
  const graphite = matte(0x252b31, 0.74, 0.14);
  const rubber = matte(0x15191d, 0.86, 0.02);
  const brassMat = brass();
  const glassMat = glass(0.2, 0xcbdde4);
  const lipMat = glass(0.38, 0xd9e7eb);
  const bubbleMat = new T.MeshStandardMaterial({
    color: 0xe8f5f8,
    roughness: 0.26,
    metalness: 0,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
  });

  addMesh(root, new T.BoxGeometry(7.45, 0.26, 2.82), ivory, 0, 0.13, 0);
  addMesh(root, new T.BoxGeometry(7.08, 0.07, 2.46), ivory, 0, 0.29, 0);
  for (const x of [-3.25, 3.25]) {
    for (const z of [-0.92, 0.92]) {
      addMesh(
        root,
        new T.CylinderGeometry(0.13, 0.16, 0.09, 18),
        x > 0 || z > 0 ? brassMat : rubber,
        x,
        0.045,
        z,
      );
    }
  }

  const rack = addMesh(
    root,
    new T.BoxGeometry(5.72, 0.18, 1.42),
    graphite,
    -0.42,
    0.37,
    0,
  );
  addMesh(
    root,
    new T.BoxGeometry(5.52, 0.065, 0.14),
    matte(0x343b42, 0.62, 0.22),
    -0.42,
    0.49,
    0.58,
  );

  const posts: T.Mesh[] = [];
  for (const x of [-2.76, 2.38]) {
    const post = addMesh(
      root,
      new T.CylinderGeometry(0.09, 0.105, 3.18, 18),
      graphite,
      x,
      1.9,
      0,
    );
    posts.push(post);
    addMesh(
      root,
      new T.CylinderGeometry(0.14, 0.14, 0.17, 20),
      brassMat,
      x,
      3.6,
      0,
    );
    addMesh(
      root,
      new T.CylinderGeometry(0.12, 0.12, 0.1, 20),
      brassMat,
      x,
      1.72,
      0,
    );
    addMesh(
      root,
      new T.CylinderGeometry(0.12, 0.12, 0.08, 20),
      brassMat,
      x,
      2.78,
      0,
    );
  }
  const topBar = addMesh(
    root,
    new T.BoxGeometry(5.65, 0.11, 0.16),
    graphite,
    -0.19,
    3.08,
    0,
  );

  const tubeXs = [-1.98, -0.66, 0.66, 1.98];
  const metalDefs = [0, 2, 3, 4];
  const colors = [0xc5ccd0, 0xdfe4e6, 0x8f9ca4, 0x4e565c, 0xb8663d, 0xe9eef0];
  const liquids: T.MeshPhysicalMaterial[] = [];
  const stripMats: T.MeshStandardMaterial[] = [];
  const stripGroups: T.Group[] = [];
  const deposits: T.Mesh[] = [];
  const bubbleMeshes: T.InstancedMesh[] = [];
  const depositGeo = new RoundedBoxGeometry(0.225, 1.0, 0.07, 2, 0.028);
  depositGeo.translate(0, 0.5, 0);
  const stripGeo = new RoundedBoxGeometry(0.24, 1.92, 0.08, 2, 0.035);
  const cuso4Strong = new T.Color(0x1782c7);
  const cuso4Weak = new T.Color(0x9bbfd4);
  const agno3Pale = new T.Color(0xc9dce4);
  const agno3Blue = new T.Color(0x9bc6dd);

  tubeXs.forEach((x, idx) => {
    const tube = addMesh(
      root,
      glassTubeGeometry(),
      glassMat,
      x,
      0.515,
      0,
    );
    tube.name = `c06-tube-${idx}`;
    tube.renderOrder = 3;
    const cradle = addMesh(
      root,
      new T.CylinderGeometry(0.3, 0.33, 0.07, 24),
      graphite,
      x,
      0.485,
      0,
    );
    cradle.name = `c06-cradle-${idx}`;
    const cradleLip = addMesh(
      root,
      new T.TorusGeometry(0.305, 0.012, 8, 26),
      brassMat,
      x,
      0.526,
      0,
    );
    cradleLip.name = `c06-cradle-lip-${idx}`;
    cradleLip.rotation.x = Math.PI / 2;
    const fluid = glass(0.2, 0xb7dce6);
    fluid.emissive = new T.Color(0x102b34);
    fluid.emissiveIntensity = 0.05;
    liquids.push(fluid);
    const liquid = addMesh(
      root,
      new T.CylinderGeometry(0.334, 0.334, 1.96, 36),
      fluid,
      x,
      1.52,
      0,
    );
    liquid.name = `c06-liquid-${idx}`;
    liquid.renderOrder = 2;
    const meniscus = addMesh(
      root,
      new T.TorusGeometry(0.334, 0.012, 8, 34),
      fluid,
      x,
      2.5,
      0,
    );
    meniscus.name = `c06-meniscus-${idx}`;
    meniscus.rotation.x = Math.PI / 2;
    meniscus.renderOrder = 3;
    const lip = addMesh(
      root,
      new T.TorusGeometry(0.37, 0.032, 10, 38),
      lipMat,
      x,
      3.79,
      0,
    );
    lip.name = `c06-lip-${idx}`;
    lip.rotation.x = Math.PI / 2;
    addMesh(
      root,
      new T.TorusGeometry(0.39, 0.028, 8, 32),
      graphite,
      x,
      3.02,
      0,
    ).rotation.x = Math.PI / 2;

    const stripMat = new T.MeshStandardMaterial({
      color: colors[metalDefs[idx]],
      roughness: 0.42,
      metalness: 0.72,
      envMapIntensity: 0.52,
    });
    stripMats.push(stripMat);
    const group = new T.Group();
    group.name = `c06-strip-group-${idx}`;
    group.position.set(x, 0.72, 0.04);
    group.rotation.z = (idx % 2 === 0 ? -1 : 1) * 0.09;
    const strip = addMesh(group, stripGeo, stripMat, 0, 0.96, 0);
    strip.name = `c06-metal-strip-${idx}`;
    root.add(group);
    stripGroups.push(group);

    const depositMat = matte(0xb96a44, 0.56, 0.58);
    const deposit = addMesh(group, depositGeo, depositMat, 0, 0.02, 0.052);
    deposit.name = `c06-deposit-${idx}`;
    deposit.scale.y = 0.001;
    deposit.visible = false;
    deposits.push(deposit);

    const bubbles = new T.InstancedMesh(
      new T.SphereGeometry(0.03, 8, 6),
      bubbleMat,
      16,
    );
    bubbles.instanceMatrix.setUsage(T.DynamicDrawUsage);
    bubbles.frustumCulled = false;
    bubbles.name = `c06-bubbles-${idx}`;
    root.add(bubbles);
    bubbleMeshes.push(bubbles);

    for (let i = 0; i < 6; i++) {
      const tick = addMesh(
        root,
        new T.BoxGeometry(0.12, 0.015, 0.022),
        graphite,
        x + 0.315,
        1.0 + i * 0.42,
        0.21,
      );
      tick.rotation.y = Math.PI / 2;
    }
  });

  const selectionRingMat = new T.MeshStandardMaterial({
    color: 0xffc35f,
    emissive: 0xff941f,
    emissiveIntensity: 0.95,
    roughness: 0.32,
    metalness: 0.34,
  });
  const selectionRing = addMesh(
    root,
    new T.TorusGeometry(0.405, 0.022, 10, 44),
    selectionRingMat,
    tubeXs[2],
    3.82,
    0,
  );
  selectionRing.name = "c06-selection-ring";
  selectionRing.rotation.x = Math.PI / 2;
  selectionRing.renderOrder = 6;

  // 右侧硫酸铜烧杯与琥珀隔热垫
  addMesh(
    root,
    new T.CylinderGeometry(0.58, 0.58, 0.09, 28),
    matte(0xd69a3d, 0.54, 0.12),
    3.02,
    0.34,
    0.3,
  );
  const beakerGroup = new T.Group();
  beakerGroup.position.set(3.02, 0, 0.3);
  const beakerProfile: [number, number][] = [
    [0.018, 0.015],
    [0.42, 0.015],
    [0.49, 0.035],
    [0.51, 0.085],
    [0.52, 0.2],
    [0.52, 1.17],
    [0.53, 1.245],
    [0.55, 1.28],
    [0.523, 1.275],
    [0.502, 1.215],
    [0.492, 0.2],
    [0.472, 0.12],
    [0.415, 0.07],
    [0.018, 0.07],
  ];
  const beaker = addMesh(
    beakerGroup,
    new T.LatheGeometry(
      beakerProfile.map(([radius, y]) => new T.Vector2(radius, y)),
      40,
    ),
    glass(0.21, 0xcbdde4),
    0,
    0.39,
    0,
  );
  beaker.name = "c06-beaker";
  beaker.renderOrder = 3;
  const beakerRim = addMesh(
    beakerGroup,
    new T.TorusGeometry(0.548, 0.026, 10, 40),
    glass(0.36, 0xd9e7eb),
    0,
    1.672,
    0,
  );
  beakerRim.name = "c06-beaker-rim";
  beakerRim.rotation.x = Math.PI / 2;
  const spout = addMesh(
    beakerGroup,
    new T.TubeGeometry(
      new T.QuadraticBezierCurve3(
        new T.Vector3(-0.5, 1.235, -0.1),
        new T.Vector3(-0.66, 1.31, 0),
        new T.Vector3(-0.54, 1.35, 0.11),
      ),
      14,
      0.03,
      8,
      false,
    ),
    glass(0.34, 0xd9e7eb),
    0,
    0,
    0,
  );
  spout.name = "c06-beaker-spout";
  spout.renderOrder = 4;
  const solutionMat = new T.MeshPhysicalMaterial({
    color: 0x1688c9,
    roughness: 0.28,
    metalness: 0,
    transparent: true,
    opacity: 0.42,
    envMapIntensity: 0.2,
    specularIntensity: 0.12,
    clearcoat: 0,
    depthWrite: false,
  });
  const solution = addMesh(
    beakerGroup,
    new T.CylinderGeometry(0.465, 0.448, 0.8, 32),
    solutionMat,
    0,
    0.88,
    0,
  );
  solution.name = "c06-beaker-solution";
  solution.renderOrder = 2;
  const solutionTopMat = glass(0.36, 0x8dd3ea);
  const solutionTop = addMesh(
    beakerGroup,
    new T.CylinderGeometry(0.466, 0.466, 0.022, 32),
    solutionTopMat,
    0,
    1.28,
    0,
  );
  solutionTop.name = "c06-beaker-meniscus";
  solutionTop.renderOrder = 2;
  for (let i = 0; i < 4; i++) {
    const tick = addMesh(
      beakerGroup,
      new T.BoxGeometry(0.14, 0.012, 0.008),
      glass(0.58, 0xe5f0f3),
      0.29,
      0.64 + i * 0.19,
      0.425,
    );
    tick.rotation.y = -0.6;
    tick.renderOrder = 5;
  }
  root.add(beakerGroup);

  const tempKnob = addMesh(
    root,
    new T.CylinderGeometry(0.12, 0.12, 0.24, 18),
    brassMat,
    2.38,
    2.0,
    0.16,
  );
  tempKnob.rotation.x = Math.PI / 2;
  const concKnob = addMesh(
    root,
    new T.CylinderGeometry(0.1, 0.1, 0.24, 18),
    brassMat,
    -2.76,
    2.0,
    0.16,
  );
  concKnob.rotation.x = Math.PI / 2;

  stripGroups.forEach((strip, i) => bind(strip, "metal:" + i));
  bind(beakerGroup, "liquid");
  bind(concKnob, "concentration");
  bind(tempKnob, "temperature");
  bind(rack, "immersion");
  bind(topBar, "contactTime");

  const dummy = new T.Object3D();
  const dummyColor = new T.Color();
  const whiteColor = new T.Color(0xffffff);
  return (p, t, values) => {
    const liquidIndex = clamp(Math.round(p.liquid ?? 1), 0, 2);
    const immersion = clamp(p.immersion ?? 80, 0, 100);
    const selectedIndex = Math.round(p.metal);
    const productColor = liquidIndex === 2 ? 0xc7d0d4 : 0xb96a44;
    let selectedTube = 2;
    metalDefs.forEach((base, idx) => {
      const index =
        idx === 0 && selectedIndex === 1
          ? 1
          : idx === 3 && selectedIndex === 5
            ? 5
            : base;
      const metal = METALS[index];
      const { extent, deposit, solutionColor } = c06.evaluate(
        { ...p, metal: index },
        t,
      ).values;
      const canReact = extent > 0;
      const depth = immersion < 8 ? 0 : (1.92 * immersion) / 100;
      stripGroups[idx].position.y = 2.5 - depth + (depth ? 0 : 0.05);
      stripMats[idx].color.setHex(colors[index]);
      if (liquidIndex === 1) {
        const strength = clamp(solutionColor ?? 1, 0, 1);
        dummyColor.copy(cuso4Weak).lerp(cuso4Strong, strength);
        liquids[idx].color.copy(dummyColor);
        liquids[idx].opacity = 0.22 + 0.26 * strength;
        liquids[idx].emissive.copy(dummyColor).multiplyScalar(0.08);
      } else if (liquidIndex === 2) {
        const strength = clamp(solutionColor ?? 0.08, 0.08, 0.58);
        const mixed = (strength - 0.08) / 0.5;
        dummyColor.copy(agno3Pale).lerp(agno3Blue, mixed);
        liquids[idx].color.copy(dummyColor);
        liquids[idx].opacity = 0.2 + 0.12 * mixed;
        liquids[idx].emissive.copy(dummyColor).multiplyScalar(0.03);
      } else {
        liquids[idx].color.setHex(0xb5dce8);
        liquids[idx].opacity = 0.2;
        liquids[idx].emissive.setHex(0x102b34);
      }
      liquids[idx].emissiveIntensity = 0.08;
      const depositAmount = (deposit * depth) / 1.75;
      deposits[idx].visible = depositAmount > 0.015;
      deposits[idx].scale.y = Math.max(0.03, 1.75 * depositAmount);
      (deposits[idx].material as T.MeshStandardMaterial).color.setHex(
        productColor,
      );

      const selected = index === selectedIndex;
      const stripMat = stripMats[idx];
      stripMat.emissive.setHex(selected ? 0x4d3b1a : 0x000000);
      stripMat.emissiveIntensity = selected ? 0.36 : 0;
      if (selected) {
        selectedTube = idx;
        selectionRingMat.emissiveIntensity =
          extent > 0.001 && extent < 0.999 ? 1.35 : 0.8;
      }

      const bubbles = bubbleMeshes[idx];
      if (
        liquidIndex !== 0 ||
        !canReact ||
        extent <= 0.001 ||
        extent >= 0.999
      ) {
        bubbles.count = 0;
        return;
      }
      bubbles.count = Math.max(4, Math.round(5 + metal.acidRate * 11));
      const topY = 2.46;
      for (let i = 0; i < bubbles.count; i++) {
        const lane = (i % 4) - 1.5;
        const phase =
          (i / bubbles.count +
            t * (0.45 + metal.acidRate * 0.32) +
            idx * 0.13) %
          1;
        dummy.position.set(
          tubeXs[idx] + lane * 0.08 + Math.sin((t + i + idx) * 5.1) * 0.02,
          topY - depth * (1 - phase) * 0.94,
          Math.cos(i * 1.9 + idx) * 0.18,
        );
        dummy.scale.setScalar(0.6 + ((i + idx) % 4) * 0.12);
        dummy.updateMatrix();
        bubbles.setMatrixAt(i, dummy.matrix);
      }
      bubbles.instanceMatrix.needsUpdate = true;
    });
    selectionRing.position.x = tubeXs[selectedTube];

    if (liquidIndex === 0) {
      solutionMat.color.setHex(0x1688c9);
      solutionMat.opacity = 0.42;
      solutionTopMat.color.setHex(0x8dd3ea);
      solutionTopMat.opacity = 0.36;
    } else if (liquidIndex === 1) {
      const strength = clamp(values.solutionColor ?? 1, 0.1, 1);
      dummyColor.setRGB(
        0.04 + 0.05 * strength,
        0.25 + 0.38 * strength,
        0.47 + 0.34 * strength,
      );
      solutionMat.color.copy(dummyColor);
      solutionMat.opacity = 0.25 + 0.22 * strength;
      solutionTopMat.color.copy(dummyColor).lerp(whiteColor, 0.18);
      solutionTopMat.opacity = 0.28 + 0.12 * strength;
    } else {
      const strength = clamp(values.solutionColor ?? 0.2, 0.08, 0.6);
      dummyColor.setRGB(
        0.48 + strength * 0.25,
        0.7 + strength * 0.2,
        0.82 + strength * 0.12,
      );
      solutionMat.color.copy(dummyColor);
      solutionMat.opacity = 0.18 + strength * 0.18;
      solutionTopMat.color.copy(dummyColor);
      solutionTopMat.opacity = 0.22;
    }
  };
};
