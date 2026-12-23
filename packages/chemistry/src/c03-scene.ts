import * as T from "three";
import type { Build } from "./types.ts";

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));

function roundedRectShape(width: number, depth: number, radius: number) {
  const x = -width / 2;
  const y = -depth / 2;
  const r = Math.min(radius, width / 2, depth / 2);
  const shape = new T.Shape();
  shape.moveTo(x + r, y);
  shape.lineTo(x + width - r, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + r);
  shape.lineTo(x + width, y + depth - r);
  shape.quadraticCurveTo(x + width, y + depth, x + width - r, y + depth);
  shape.lineTo(x + r, y + depth);
  shape.quadraticCurveTo(x, y + depth, x, y + depth - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  return shape;
}

function roundedSlab(
  width: number,
  height: number,
  depth: number,
  radius: number,
  material: T.Material,
  name: string,
) {
  const geometry = new T.ExtrudeGeometry(
    roundedRectShape(width, depth, radius),
    {
      depth: height,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.025,
      bevelSegments: 3,
      curveSegments: 8,
    },
  );
  geometry.translate(0, 0, -height / 2);
  geometry.rotateX(-Math.PI / 2);
  const mesh = new T.Mesh(geometry, material);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function addMesh(
  parent: T.Object3D,
  geometry: T.BufferGeometry,
  material: T.Material,
  name: string,
  position: [number, number, number],
) {
  const mesh = new T.Mesh(geometry, material);
  mesh.name = name;
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function horizontalRing(
  radius: number,
  tube: number,
  material: T.Material,
  zScale = 1,
) {
  const geometry = new T.TorusGeometry(radius, tube, 10, 72);
  geometry.scale(1, zScale, 1);
  geometry.rotateX(Math.PI / 2);
  const mesh = new T.Mesh(geometry, material);
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  return mesh;
}

function control(
  params: Record<string, number>,
  key: string,
  fallback: number,
) {
  const value = params[key];
  return Number.isFinite(value) ? value : fallback;
}

export const build: Build = (root, bind) => {
  root.name = "c03-combustion-conditions";

  const ivory = new T.MeshPhysicalMaterial({
    color: 0xd8cfb9,
    roughness: 0.56,
    metalness: 0.08,
    clearcoat: 0.1,
    clearcoatRoughness: 0.56,
    envMapIntensity: 0.32,
    specularIntensity: 0.45,
  });
  const graphite = new T.MeshStandardMaterial({
    color: 0x303235,
    roughness: 0.62,
    metalness: 0.45,
    envMapIntensity: 0.27,
  });
  const rubber = new T.MeshStandardMaterial({
    color: 0x121416,
    roughness: 0.9,
    metalness: 0.03,
    envMapIntensity: 0.25,
  });
  const brass = new T.MeshStandardMaterial({
    color: 0xa8894c,
    roughness: 0.46,
    metalness: 0.72,
    envMapIntensity: 0.3,
  });
  const copper = new T.MeshStandardMaterial({
    color: 0xb96d4b,
    roughness: 0.48,
    metalness: 0.62,
    envMapIntensity: 0.28,
  });
  const domeGlass = new T.MeshPhysicalMaterial({
    color: 0xf3fbf7,
    roughness: 0.15,
    metalness: 0,
    transmission: 0.93,
    ior: 1.45,
    thickness: 0.035,
    clearcoat: 0,
    envMapIntensity: 0.16,
    specularIntensity: 0.22,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const beakerGlass = new T.MeshPhysicalMaterial({
    color: 0xf1faf6,
    roughness: 0.16,
    metalness: 0,
    transmission: 0.9,
    ior: 1.46,
    thickness: 0.035,
    clearcoat: 0,
    envMapIntensity: 0.16,
    specularIntensity: 0.22,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const water = new T.MeshPhysicalMaterial({
    color: 0xd2b363,
    roughness: 0.25,
    metalness: 0,
    transmission: 0.2,
    ior: 1.33,
    thickness: 0.5,
    attenuationColor: new T.Color(0x8c6620),
    attenuationDistance: 1.8,
    clearcoat: 0.02,
    envMapIntensity: 0.18,
    specularIntensity: 0.24,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const waterSurface = new T.MeshStandardMaterial({
    color: 0xffdf92,
    emissive: 0x6c430c,
    emissiveIntensity: 0.16,
    roughness: 0.3,
    metalness: 0,
    envMapIntensity: 0.16,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
  });
  const waterMeniscus = new T.MeshBasicMaterial({
    color: 0xffe3a2,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    toneMapped: false,
  });
  const amberGlass = new T.MeshPhysicalMaterial({
    color: 0xc37720,
    roughness: 0.34,
    metalness: 0.08,
    transmission: 0.28,
    transparent: true,
    opacity: 0.9,
    clearcoat: 0.05,
    envMapIntensity: 0.26,
    specularIntensity: 0.4,
    emissive: 0x3f1e04,
    emissiveIntensity: 0.2,
  });
  const shutterMaterial = new T.MeshPhysicalMaterial({
    color: 0xa6d0cb,
    roughness: 0.2,
    metalness: 0,
    transmission: 0.84,
    clearcoat: 0,
    transparent: true,
    opacity: 0.24,
    envMapIntensity: 0.16,
    specularIntensity: 0.22,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const lowSampleMaterial = new T.MeshStandardMaterial({
    color: 0xef8546,
    emissive: 0xff5a14,
    emissiveIntensity: 0.06,
    roughness: 0.7,
    metalness: 0.04,
    envMapIntensity: 0.25,
    transparent: true,
    opacity: 1,
  });
  const redSampleMaterial = new T.MeshStandardMaterial({
    color: 0xb74c54,
    roughness: 0.72,
    metalness: 0.03,
    envMapIntensity: 0.25,
    transparent: true,
    opacity: 1,
  });
  const submergedMaterial = new T.MeshStandardMaterial({
    color: 0x958d7d,
    roughness: 0.76,
    metalness: 0.03,
    envMapIntensity: 0.25,
    transparent: true,
    opacity: 1,
  });
  const haloMaterial = new T.MeshBasicMaterial({
    color: 0xff8a2e,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: T.AdditiveBlending,
    toneMapped: false,
  });
  const heaterMaterial = new T.MeshStandardMaterial({
    color: 0xb07a35,
    emissive: 0x6d360f,
    emissiveIntensity: 0.25,
    roughness: 0.5,
    metalness: 0.22,
    envMapIntensity: 0.25,
  });
  const indicatorMaterial = new T.MeshStandardMaterial({
    color: 0xa77534,
    emissive: 0x4d2707,
    emissiveIntensity: 0.16,
    roughness: 0.52,
    metalness: 0.18,
    envMapIntensity: 0.25,
  });
  const bubbleMaterial = new T.MeshBasicMaterial({
    color: 0xf0d9a0,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
    toneMapped: false,
  });

  const base = roundedSlab(7.35, 0.32, 3.34, 0.22, ivory, "c03-ivory-base");
  base.position.y = 0.27;
  root.add(base);

  for (const x of [-3.02, 3.02]) {
    for (const z of [-1.24, 1.24]) {
      addMesh(
        root,
        new T.CylinderGeometry(0.18, 0.2, 0.14, 24),
        rubber,
        `c03-foot-${x}-${z}`,
        [x, 0.07, z],
      );
    }
  }

  const plinth = addMesh(
    root,
    new T.CylinderGeometry(2.82, 2.87, 0.14, 72),
    graphite,
    "c03-graphite-plinth",
    [0, 0.5, 0],
  );
  plinth.scale.z = 0.6;

  const indicatorRing = horizontalRing(2.66, 0.032, indicatorMaterial, 0.6);
  indicatorRing.name = "c03-indicator-ring";
  indicatorRing.position.y = 0.585;
  root.add(indicatorRing);

  const boltPositions: [number, number][] = [
    [-2.35, -0.62],
    [-2.35, 0.62],
    [-0.95, -1.28],
    [-0.95, 1.28],
    [0.95, -1.28],
    [0.95, 1.28],
    [2.35, -0.62],
    [2.35, 0.62],
  ];
  boltPositions.forEach(([x, z], index) => {
    addMesh(
      root,
      new T.CylinderGeometry(0.105, 0.12, 0.14, 20),
      brass,
      `c03-bolt-${index}`,
      [x, 0.61, z],
    );
  });

  for (const side of [-1, 1]) {
    addMesh(
      root,
      new T.CylinderGeometry(0.27, 0.3, 0.12, 32),
      brass,
      `c03-post-foot-${side}`,
      [side * 2.48, 0.66, 0],
    );
    addMesh(
      root,
      new T.BoxGeometry(0.22, 2.14, 0.27),
      graphite,
      `c03-post-${side}`,
      [side * 2.48, 1.76, 0],
    );
    addMesh(
      root,
      new T.BoxGeometry(0.09, 1.82, 0.04),
      brass,
      `c03-post-inlay-${side}`,
      [side * 2.48, 1.76, 0.15],
    );
    addMesh(
      root,
      new T.BoxGeometry(0.44, 0.18, 0.46),
      brass,
      `c03-post-cap-${side}`,
      [side * 2.48, 2.9, 0],
    );
  }

  addMesh(
    root,
    new T.BoxGeometry(4.62, 0.06, 0.4),
    copper,
    "c03-copper-strip",
    [0, 2.975, 0],
  );

  const heaterRing = horizontalRing(1.22, 0.032, heaterMaterial);
  heaterRing.name = "c03-heater-ring";
  heaterRing.position.y = 0.59;
  root.add(heaterRing);

  const beaker = addMesh(
    root,
    new T.CylinderGeometry(1.38, 1.24, 2.27, 64, 1, true),
    beakerGlass,
    "c03-beaker-glass",
    [0, 1.815, 0],
  );
  beaker.renderOrder = 2;
  addMesh(
    root,
    new T.CylinderGeometry(1.25, 1.25, 0.05, 64),
    beakerGlass,
    "c03-beaker-bottom",
    [0, 0.705, 0],
  );
  const rim = horizontalRing(1.38, 0.036, beakerGlass);
  rim.name = "c03-beaker-rim";
  rim.position.y = 2.95;
  rim.renderOrder = 3;
  root.add(rim);
  const lip = addMesh(
    root,
    new T.SphereGeometry(0.24, 24, 12),
    beakerGlass,
    "c03-beaker-lip",
    [0, 2.965, 1.34],
  );
  lip.scale.set(1.55, 0.24, 0.65);
  lip.renderOrder = 3;

  const waterBody = addMesh(
    root,
    new T.CylinderGeometry(1.2, 1.2, 2.23, 64),
    water,
    "c03-hot-water",
    [0, 1.835, 0],
  );
  waterBody.renderOrder = 1;
  const waterSurfaceDisc = addMesh(
    root,
    new T.CylinderGeometry(1.19, 1.19, 0.024, 64),
    waterSurface,
    "c03-water-surface",
    [0, 2.95, 0],
  );
  waterSurfaceDisc.castShadow = false;
  waterSurfaceDisc.renderOrder = 2;
  const meniscus = horizontalRing(1.2, 0.03, waterMeniscus);
  meniscus.name = "c03-water-meniscus";
  meniscus.position.y = 2.95;
  meniscus.renderOrder = 2;
  root.add(meniscus);

  const bubbleGroup = new T.Group();
  bubbleGroup.name = "c03-water-bubbles";
  root.add(bubbleGroup);
  const bubbles: { mesh: T.Mesh; phase: number; radius: number }[] = [];
  for (let index = 0; index < 16; index++) {
    const angle = index * 2.39996;
    const radius = 0.2 + ((index * 37) % 75) / 100;
    const bubble = addMesh(
      bubbleGroup,
      new T.SphereGeometry(0.015 + (index % 4) * 0.004, 10, 8),
      bubbleMaterial,
      `c03-bubble-${index}`,
      [Math.cos(angle) * radius, 0.85, Math.sin(angle) * radius],
    );
    bubble.castShadow = false;
    bubbles.push({ mesh: bubble, phase: (index * 0.173) % 1, radius });
  }

  const lowSample = addMesh(
    root,
    new T.CylinderGeometry(0.23, 0.27, 0.16, 32),
    lowSampleMaterial,
    "c03-low-ignition-sample",
    [-0.82, 3.1, 0],
  );
  const lowHalo = addMesh(
    root,
    new T.SphereGeometry(0.28, 24, 16),
    haloMaterial,
    "c03-low-ignition-halo",
    [-0.82, 3.13, 0],
  );
  lowHalo.scale.set(1.1, 0.62, 1.1);
  lowHalo.castShadow = false;
  lowHalo.renderOrder = 5;
  const lowLight = new T.PointLight(0xff7b28, 0, 2.5, 2);
  lowLight.position.set(-0.82, 3.22, 0.16);
  root.add(lowLight);

  const redSample = addMesh(
    root,
    new T.CylinderGeometry(0.24, 0.27, 0.16, 32),
    redSampleMaterial,
    "c03-red-phosphorus-sample",
    [0.82, 3.1, 0],
  );
  const submergedSample = addMesh(
    root,
    new T.CylinderGeometry(0.3, 0.32, 0.15, 32),
    submergedMaterial,
    "c03-submerged-sample",
    [0, 0.85, 0],
  );

  const oxygenShutter = addMesh(
    root,
    new T.BoxGeometry(0.055, 0.46, 0.52),
    shutterMaterial,
    "c03-oxygen-shutter",
    [-1.98, 3.26, 0.28],
  );
  oxygenShutter.castShadow = false;
  oxygenShutter.renderOrder = 4;
  const shutterFoot = addMesh(
    root,
    new T.BoxGeometry(0.16, 0.05, 0.18),
    brass,
    "c03-shutter-foot",
    [-1.98, 3.03, 0.28],
  );
  shutterFoot.castShadow = true;

  const domeAssembly = new T.Group();
  domeAssembly.name = "c03-dome-assembly";
  domeAssembly.position.y = 0.58;
  root.add(domeAssembly);

  const domeProfile = [
    new T.Vector2(2.66, 0),
    new T.Vector2(2.66, 2.18),
    new T.Vector2(2.57, 2.56),
    new T.Vector2(2.28, 2.9),
    new T.Vector2(1.78, 3.18),
    new T.Vector2(1.18, 3.37),
    new T.Vector2(0.72, 3.46),
    new T.Vector2(0.5, 3.5),
  ];
  const domeGeometry = new T.LatheGeometry(domeProfile, 72);
  domeGeometry.scale(1, 1, 0.61);
  const domeGlassMesh = addMesh(
    domeAssembly,
    domeGeometry,
    domeGlass,
    "c03-glass-dome",
    [0, 0, 0],
  );
  domeGlassMesh.castShadow = false;
  domeGlassMesh.renderOrder = 3;

  const topAssembly = new T.Group();
  topAssembly.name = "c03-dome-cap";
  topAssembly.position.y = 3.58;
  domeAssembly.add(topAssembly);
  addMesh(
    topAssembly,
    new T.CylinderGeometry(0.46, 0.5, 0.12, 48),
    brass,
    "c03-dome-collar",
    [0, 0, 0],
  );
  addMesh(
    topAssembly,
    new T.CylinderGeometry(0.14, 0.17, 0.17, 28),
    brass,
    "c03-dome-stem",
    [0, 0.14, 0],
  );
  const topKnob = addMesh(
    topAssembly,
    new T.CylinderGeometry(0.105, 0.105, 0.56, 24),
    amberGlass,
    "c03-amber-knob",
    [0, 0.28, 0],
  );
  topKnob.rotation.z = Math.PI / 2;
  for (const x of [-0.29, 0.29]) {
    addMesh(
      topAssembly,
      new T.SphereGeometry(0.11, 24, 16),
      amberGlass,
      `c03-knob-end-${x}`,
      [x, 0.28, 0],
    );
  }

  bind(beaker, "temperature");
  bind(heaterRing, "temperature");
  bind(oxygenShutter, "oxygen");
  bind(domeGlassMesh, "seal");
  bind(topKnob, "seal");
  bind(lowSample, "lowSite");
  bind(redSample, "redSite");
  bind(submergedSample, "waterSite");

  const coolWater = new T.Color(0xaebfc2);
  const warmWater = new T.Color(0xd4b568);
  const idleRing = new T.Color(0x9d6d30);
  const burnRing = new T.Color(0xff9c3d);
  const stopRing = new T.Color(0xb53f31);

  return (p, t, values) => {
    const temperature = clamp(control(p, "temperature", 82), 20, 100);
    const oxygen = clamp(control(p, "oxygen", 21), 0, 100);
    const sealed = control(p, "seal", 1) >= 0.5;
    const lowPresent = control(p, "lowSite", 1) >= 0.5;
    const redPresent = control(p, "redSite", 1) >= 0.5;
    const waterPresent = control(p, "waterSite", 1) >= 0.5;
    const burn = clamp(values.burnIntensity ?? 0, 0, 1);
    const safetyStop = (values.safetyStop ?? 0) >= 0.5;
    const temperatureFactor = clamp((temperature - 20) / 80, 0, 1);
    const oxygenOpen = clamp(oxygen / 21, 0, 1);

    domeAssembly.position.y = sealed ? 0.58 : 0.72;
    domeGlass.opacity = sealed ? 0.52 : 0.2;
    topAssembly.visible = true;

    oxygenShutter.position.x = -0.06 - oxygenOpen * 1.92;
    shutterFoot.position.x = oxygenShutter.position.x;
    shutterMaterial.opacity = 0.42 - oxygenOpen * 0.2;

    lowSample.position.y = lowPresent ? 3.1 : 3.26;
    redSample.position.y = redPresent ? 3.1 : 3.26;
    submergedSample.position.y = waterPresent ? 0.85 : 1.08;
    lowSampleMaterial.opacity = lowPresent ? 1 : 0.24;
    lowSampleMaterial.depthWrite = lowPresent;
    redSampleMaterial.opacity = redPresent ? 1 : 0.24;
    redSampleMaterial.depthWrite = redPresent;
    submergedMaterial.opacity = waterPresent ? 1 : 0.24;
    submergedMaterial.depthWrite = waterPresent;

    const pulse = burn > 0.04 ? 1 + Math.sin(t * Math.PI * 18) * 0.035 : 1;
    lowHalo.position.set(-0.82, lowSample.position.y + 0.04, 0);
    lowHalo.visible = lowPresent && burn > 0.02;
    lowHalo.scale.set(1.1 * pulse, 0.62 * pulse, 1.1 * pulse);
    haloMaterial.opacity = lowPresent ? burn * 0.3 : 0;
    lowSampleMaterial.emissiveIntensity = 0.06 + burn * 1.7;
    lowLight.intensity = lowPresent ? burn * 0.62 : 0;

    water.color.copy(coolWater).lerp(warmWater, temperatureFactor);
    water.opacity = 0.5 + temperatureFactor * 0.14;
    waterSurface.opacity = 0.46 + temperatureFactor * 0.18;
    heaterMaterial.emissiveIntensity = 0.16 + temperatureFactor * 0.95;
    heaterMaterial.color
      .copy(idleRing)
      .lerp(burnRing, temperatureFactor * 0.75);

    const indicatorColor = safetyStop
      ? stopRing
      : burn > 0.04
        ? burnRing
        : idleRing;
    indicatorMaterial.color.copy(indicatorColor);
    indicatorMaterial.emissive.copy(indicatorColor).multiplyScalar(0.36);
    indicatorMaterial.emissiveIntensity = safetyStop
      ? 1.05
      : 0.16 + temperatureFactor * 0.32 + burn * 0.55;

    const bubbleSpeed = 0.42 + temperatureFactor * 0.72;
    const bubbleVisible = temperature > 34 && t > 0;
    bubbles.forEach((bubble, index) => {
      bubble.mesh.visible = bubbleVisible;
      const progress = (t * bubbleSpeed + bubble.phase) % 1;
      bubble.mesh.position.y = 0.84 + progress * 2.04;
      const drift = Math.sin(t * Math.PI * 6 + index) * 0.015;
      bubble.mesh.scale.setScalar(0.82 + Math.sin(progress * Math.PI) * 0.28);
      bubble.mesh.position.x =
        Math.cos(index * 2.39996) * bubble.radius + drift;
    });
  };
};
