import * as T from "three";
import type { Build } from "./types.ts";

const matte = (color: number, roughness = 0.62, metalness = 0.05) =>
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

const glass = (color = 0xb9d7e5, opacity = 0.14) =>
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

const liquid = () =>
  new T.MeshPhysicalMaterial({
    color: 0xa8d6e8,
    roughness: 0.36,
    metalness: 0,
    transparent: true,
    opacity: 0.24,
    envMapIntensity: 0.18,
    specularIntensity: 0.14,
    clearcoat: 0,
    depthWrite: false,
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

export const build: Build = (root, bind) => {
  const ivory = matte(0xe6dfd0, 0.58, 0.04);
  const graphite = matte(0x242a30, 0.72, 0.14);
  const rubber = matte(0x15191d, 0.86, 0.02);
  const brassMat = brass();
  const glassMat = glass();
  const liquidMat = liquid();
  const liquidSurfaceMat = glass(0xd9eff7, 0.36);
  const bubbleMat = new T.MeshStandardMaterial({
    color: 0xe6f4f8,
    roughness: 0.25,
    metalness: 0,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
  });

  const base = addMesh(
    root,
    new T.BoxGeometry(7.45, 0.26, 2.85),
    ivory,
    0,
    0.13,
    0,
  );
  base.scale.z = 0.98;
  addMesh(root, new T.BoxGeometry(7.1, 0.07, 2.48), ivory, 0, 0.29, 0);
  for (const x of [-3.25, 3.25]) {
    for (const z of [-0.95, 0.95]) {
      addMesh(
        root,
        new T.CylinderGeometry(0.14, 0.16, 0.08, 18),
        rubber,
        x,
        0.04,
        z,
      );
    }
  }

  const posts: T.Mesh[] = [];
  for (const x of [-2.95, 2.95]) {
    addMesh(root, new T.BoxGeometry(0.55, 0.08, 0.68), graphite, x, 0.35, 0);
    const post = addMesh(
      root,
      new T.CylinderGeometry(0.12, 0.13, 3.25, 20),
      graphite,
      x,
      1.92,
      0,
    );
    posts.push(post);
    addMesh(
      root,
      new T.CylinderGeometry(0.145, 0.145, 0.08, 20),
      brassMat,
      x,
      0.57,
      0,
    );
    addMesh(
      root,
      new T.CylinderGeometry(0.145, 0.145, 0.07, 20),
      brassMat,
      x,
      2.0,
      0,
    );
    addMesh(
      root,
      new T.CylinderGeometry(0.16, 0.16, 0.1, 20),
      graphite,
      x,
      3.58,
      0,
    );
  }

  addMesh(root, new T.BoxGeometry(5.9, 0.12, 0.13), graphite, 0, 2.02, 0);
  for (const x of [-2.2, 2.2]) {
    const screw = addMesh(
      root,
      new T.CylinderGeometry(0.11, 0.11, 0.28, 18),
      brassMat,
      x,
      2.02,
      0.12,
    );
    screw.rotation.z = Math.PI / 2;
  }

  const tubeXs = [-1.45, 1.45];
  const liquids: T.Mesh[] = [];
  const surfaces: T.Mesh[] = [];
  const bubbleMeshes: T.InstancedMesh[] = [];
  for (const x of tubeXs) {
    addMesh(
      root,
      new T.TorusGeometry(0.52, 0.06, 10, 32),
      graphite,
      x,
      2.02,
      0,
    ).rotation.x = Math.PI / 2;

    const tube = addMesh(
      root,
      new T.CylinderGeometry(0.48, 0.48, 3.26, 32, 1, true),
      glassMat,
      x,
      2.16,
      0,
    );
    tube.renderOrder = 3;
    addMesh(
      root,
      new T.SphereGeometry(0.48, 28, 12),
      glassMat,
      x,
      0.55,
      0,
    ).scale.y = 0.34;
    const lip = addMesh(
      root,
      new T.TorusGeometry(0.48, 0.038, 10, 36),
      glassMat,
      x,
      3.8,
      0,
    );
    lip.rotation.x = Math.PI / 2;

    const stem = addMesh(
      root,
      new T.CylinderGeometry(0.12, 0.13, 0.2, 18),
      brassMat,
      x,
      3.91,
      0,
    );
    stem.rotation.z = 0;
    addMesh(root, new T.BoxGeometry(0.64, 0.065, 0.1), brassMat, x, 4.04, 0);
    addMesh(
      root,
      new T.CylinderGeometry(0.055, 0.065, 0.14, 14),
      brassMat,
      x,
      4.12,
      0,
    );

    const column = addMesh(
      root,
      new T.CylinderGeometry(0.405, 0.405, 1, 24),
      liquidMat,
      x,
      2.0,
      0,
    );
    column.renderOrder = 1;
    liquids.push(column);
    const surface = addMesh(
      root,
      new T.CylinderGeometry(0.41, 0.41, 0.025, 24),
      liquidSurfaceMat,
      x,
      3.42,
      0,
    );
    surface.renderOrder = 2;
    surfaces.push(surface);

    const bubbles = new T.InstancedMesh(
      new T.SphereGeometry(0.035, 8, 6),
      bubbleMat,
      18,
    );
    bubbles.instanceMatrix.setUsage(T.DynamicDrawUsage);
    bubbles.frustumCulled = false;
    root.add(bubbles);
    bubbleMeshes.push(bubbles);

    for (let i = 0; i < 8; i++) {
      const y = 0.95 + i * 0.34;
      const tick = addMesh(
        root,
        new T.BoxGeometry(i % 2 === 0 ? 0.16 : 0.1, 0.018, 0.025),
        graphite,
        x + 0.405,
        y,
        0.27,
      );
      tick.rotation.y = Math.PI / 2;
    }

    addMesh(
      root,
      new T.CylinderGeometry(0.06, 0.06, 1.15, 14),
      graphite,
      x,
      1.2,
      0,
    );
    addMesh(
      root,
      new T.CylinderGeometry(0.15, 0.18, 0.13, 20),
      brassMat,
      x,
      0.47,
      0,
    );
    addMesh(
      root,
      new T.CylinderGeometry(0.11, 0.13, 0.22, 18),
      brassMat,
      x,
      0.56,
      0,
    );
  }

  const manifold = addMesh(
    root,
    new T.CylinderGeometry(0.14, 0.14, 2.9, 22),
    glassMat,
    0,
    0.62,
    0,
  );
  manifold.rotation.z = Math.PI / 2;
  manifold.renderOrder = 3;
  const centerStem = addMesh(
    root,
    new T.CylinderGeometry(0.145, 0.145, 3.15, 24),
    glassMat,
    0,
    2.18,
    0,
  );
  centerStem.renderOrder = 3;
  const bulb = addMesh(
    root,
    new T.SphereGeometry(0.46, 32, 24),
    glassMat,
    0,
    3.93,
    0,
  );
  bulb.scale.y = 1.12;
  bulb.renderOrder = 3;
  const bulbRim = addMesh(
    root,
    new T.TorusGeometry(0.38, 0.04, 10, 36),
    glassMat,
    0,
    4.25,
    0,
  );
  bulbRim.rotation.x = Math.PI / 2;
  addMesh(
    root,
    new T.CylinderGeometry(0.04, 0.04, 2.95, 16),
    liquidMat,
    0,
    2.16,
    0,
  );
  addMesh(
    root,
    new T.CylinderGeometry(0.036, 0.036, 2.84, 16),
    liquidMat,
    0,
    0.62,
    0,
  ).rotation.z = Math.PI / 2;
  for (const x of tubeXs) {
    addMesh(root, new T.SphereGeometry(0.15, 18, 12), glassMat, x, 0.62, 0);
  }

  const leftWireMaterial = new T.MeshBasicMaterial({ color: 0xa83b36 });
  const rightWireMaterial = new T.MeshBasicMaterial({ color: 0x252b31 });
  const addWire = (points: T.Vector3[], material: T.Material) => {
    const curve = new T.CatmullRomCurve3(points);
    return addMesh(
      root,
      new T.TubeGeometry(curve, 28, 0.022, 8, false),
      material,
    );
  };
  const wireGroup = new T.Group();
  wireGroup.add(
    addWire(
      [
        new T.Vector3(-0.42, 0.45, 0.78),
        new T.Vector3(-0.78, 0.52, 0.9),
        new T.Vector3(-1.16, 0.5, 0.56),
        new T.Vector3(-1.45, 0.54, 0.17),
      ],
      leftWireMaterial,
    ),
  );
  wireGroup.add(
    addWire(
      [
        new T.Vector3(0.42, 0.45, 0.78),
        new T.Vector3(0.78, 0.52, 0.9),
        new T.Vector3(1.16, 0.5, 0.56),
        new T.Vector3(1.45, 0.54, 0.17),
      ],
      rightWireMaterial,
    ),
  );
  root.add(wireGroup);

  const leftTerminal = addMesh(
    root,
    new T.CylinderGeometry(0.09, 0.1, 0.12, 18),
    leftWireMaterial,
    -0.42,
    0.37,
    0.78,
  );
  const rightTerminal = addMesh(
    root,
    new T.CylinderGeometry(0.09, 0.1, 0.12, 18),
    rightWireMaterial,
    0.42,
    0.37,
    0.78,
  );
  const powerLed = addMesh(
    root,
    new T.CylinderGeometry(0.06, 0.06, 0.04, 18),
    new T.MeshStandardMaterial({
      color: 0x2e8e76,
      emissive: 0x2e8e76,
      emissiveIntensity: 0.4,
      roughness: 0.4,
    }),
    0,
    0.345,
    0.92,
  );
  powerLed.rotation.x = Math.PI / 2;
  const dial = addMesh(
    root,
    new T.CylinderGeometry(0.13, 0.13, 0.08, 24),
    brassMat,
    0.78,
    0.36,
    0.84,
  );
  dial.rotation.x = Math.PI / 2;

  const leftCollarMat = brassMat.clone();
  const rightCollarMat = brassMat.clone();
  addMesh(
    root,
    new T.CylinderGeometry(0.115, 0.115, 0.12, 18),
    leftCollarMat,
    -1.45,
    1.28,
    0,
  );
  addMesh(
    root,
    new T.CylinderGeometry(0.115, 0.115, 0.12, 18),
    rightCollarMat,
    1.45,
    1.28,
    0,
  );

  bind(wireGroup, "connected");
  bind(leftTerminal, "connected");
  bind(rightTerminal, "connected");
  bind(powerLed, "powered");
  bind(dial, "voltage");
  bind(centerStem, "electrolyte");
  bind(bulb, "polarity");
  bind(posts[1], "time");
  bind(surfaces[1], "leak");

  const dummy = new T.Object3D();
  return (p, t, values) => {
    const capacity = Math.max(1, values.capacityMl ?? 16);
    const leftVolume = Math.max(0, values.leftVolumeMl ?? 0);
    const rightVolume = Math.max(0, values.rightVolumeMl ?? 0);
    const reversed = (p.polarity ?? 0) >= 1;
    const active = (values.active ?? 0) > 0.5;
    const fractions = [leftVolume / capacity, rightVolume / capacity];

    for (let side = 0; side < 2; side++) {
      const liquidHeight = 2.95 * (1 - 0.86 * Math.min(1, fractions[side]));
      liquids[side].scale.y = liquidHeight;
      liquids[side].position.y = 0.62 + liquidHeight / 2;
      surfaces[side].position.y = 0.62 + liquidHeight + 0.01;
    }

    const leftColor = reversed ? 0xc4473b : 0x242a30;
    const rightColor = reversed ? 0x242a30 : 0xc4473b;
    leftWireMaterial.color.setHex(leftColor);
    rightWireMaterial.color.setHex(rightColor);
    wireGroup.visible = p.connected !== 0;
    leftCollarMat.color.setHex(leftColor);
    rightCollarMat.color.setHex(rightColor);
    leftCollarMat.emissive.setHex(active ? leftColor : 0x000000);
    leftCollarMat.emissiveIntensity = active ? 0.34 : 0;
    rightCollarMat.emissive.setHex(active ? rightColor : 0x000000);
    rightCollarMat.emissiveIntensity = active ? 0.34 : 0;

    const reached =
      (p.voltage ?? 0) > 0 && (p.powered ?? 1) >= 1 && (p.connected ?? 1) >= 1;
    const conductive = (p.electrolyte ?? 1) >= 1;
    const ledMat = powerLed.material as T.MeshStandardMaterial;
    ledMat.color.setHex(
      reached && conductive ? 0x35b88f : reached ? 0xd5a23b : 0x39424a,
    );
    ledMat.emissive.setHex(
      reached && conductive ? 0x35b88f : reached ? 0xd5a23b : 0x000000,
    );
    ledMat.emissiveIntensity = reached ? (conductive ? 0.85 : 0.5) : 0;

    for (let side = 0; side < 2; side++) {
      const bubbles = bubbleMeshes[side];
      if (!active) {
        bubbles.count = 0;
        continue;
      }
      bubbles.count = Math.max(
        6,
        Math.min(18, Math.round(6 + fractions[side] * 60)),
      );
      const xCenter = tubeXs[side];
      const topY = surfaces[side].position.y - 0.04;
      for (let i = 0; i < 18; i++) {
        const lane = (i % 5) - 2;
        const phase = (i / 18 + t * (0.55 + (i % 4) * 0.11) + side * 0.17) % 1;
        const y = 0.68 + phase * Math.max(0.2, topY - 0.68);
        dummy.position.set(
          xCenter + lane * 0.07 + Math.sin((t + i) * 6.3) * 0.025,
          y,
          Math.cos(i * 2.1) * 0.18,
        );
        const scale = 0.55 + ((i * 7) % 5) * 0.12;
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        bubbles.setMatrixAt(i, dummy.matrix);
      }
      bubbles.instanceMatrix.needsUpdate = true;
    }
  };
};
