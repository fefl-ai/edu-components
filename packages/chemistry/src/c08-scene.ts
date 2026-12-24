import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Build } from "./types.ts";

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

type PhysicalOptions = {
  roughness?: number;
  metalness?: number;
  envMapIntensity?: number;
  clearcoat?: number;
  anisotropy?: number;
};

function physical(color: number, options: PhysicalOptions = {}) {
  return new T.MeshPhysicalMaterial({
    color,
    roughness: clamp(options.roughness ?? 0.5, 0.38, 0.82),
    metalness: options.metalness ?? 0.08,
    envMapIntensity: clamp(options.envMapIntensity ?? 0.3, 0.25, 0.4),
    clearcoat: clamp(options.clearcoat ?? 0.02, 0, 0.08),
    clearcoatRoughness: 0.56,
    anisotropy: clamp(options.anisotropy ?? 0, 0, 0.3),
  });
}

function roundedBox(
  width: number,
  height: number,
  depth: number,
  radius: number,
  material: T.Material,
) {
  const mesh = new T.Mesh(
    new RoundedBoxGeometry(
      width,
      height,
      depth,
      3,
      Math.min(radius, width / 2, height / 2, depth / 2),
    ),
    material,
  );
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function unitRod(material: T.Material, segments = 20) {
  const mesh = new T.Mesh(new T.CylinderGeometry(1, 1, 1, segments), material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function placeRod(
  mesh: T.Mesh,
  start: T.Vector3,
  end: T.Vector3,
  radius: number,
) {
  const direction = end.clone().sub(start);
  const length = direction.length();
  if (length < 1e-5) {
    mesh.visible = false;
    return;
  }
  mesh.visible = true;
  mesh.position.copy(start).add(end).multiplyScalar(0.5);
  mesh.scale.set(radius, length, radius);
  mesh.quaternion.setFromUnitVectors(
    new T.Vector3(0, 1, 0),
    direction.normalize(),
  );
}

function cylinderMesh(
  radiusTop: number,
  radiusBottom: number,
  height: number,
  material: T.Material,
  segments = 36,
  openEnded = false,
) {
  const mesh = new T.Mesh(
    new T.CylinderGeometry(
      radiusTop,
      radiusBottom,
      height,
      segments,
      1,
      openEnded,
    ),
    material,
  );
  mesh.castShadow = !material.transparent;
  mesh.receiveShadow = true;
  return mesh;
}

function latheMesh(
  profile: [number, number][],
  material: T.Material,
  segments = 40,
) {
  const points = profile.map(([radius, y]) => new T.Vector2(radius, y));
  const mesh = new T.Mesh(new T.LatheGeometry(points, segments), material);
  mesh.castShadow = !material.transparent;
  mesh.receiveShadow = true;
  return mesh;
}

function flutedPaperGeometry(
  topRadius: number,
  bottomRadius: number,
  height: number,
  flutes = 24,
  rows = 9,
) {
  const radialSegments = flutes * 2;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let row = 0; row <= rows; row++) {
    const f = row / rows;
    const radius = bottomRadius + (topRadius - bottomRadius) * f;
    for (let seg = 0; seg <= radialSegments; seg++) {
      const angle = (seg / radialSegments) * Math.PI * 2;
      const wave = Math.cos(angle * flutes) * 0.034 * Math.pow(f, 0.78);
      const r = radius + wave;
      positions.push(Math.cos(angle) * r, height * f, Math.sin(angle) * r);
    }
  }
  const stride = radialSegments + 1;
  for (let row = 0; row < rows; row++) {
    for (let seg = 0; seg < radialSegments; seg++) {
      const a = row * stride + seg;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

const PAPER_HEIGHT = 0.86;
const PAPER_TOP_RADIUS = 0.77;
const PAPER_BOTTOM_RADIUS = 0.145;
const FOLD_ANGLE = 0.42;
const FOLD_Y = 0.68;

const paperRadiusAt = (y: number) =>
  PAPER_BOTTOM_RADIUS +
  (PAPER_TOP_RADIUS - PAPER_BOTTOM_RADIUS) *
    clamp(y / PAPER_HEIGHT, 0, 1);

function paperPatchGeometry(
  thetaCenter: number,
  halfAngle: number,
  y0: number,
  y1: number,
  radiusOffset: number,
) {
  const columns = 6;
  const rows = 5;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let row = 0; row <= rows; row++) {
    const y = y0 + ((y1 - y0) * row) / rows;
    const radius = paperRadiusAt(y) + radiusOffset;
    for (let column = 0; column <= columns; column++) {
      const angle =
        thetaCenter + ((column / columns) * 2 - 1) * halfAngle;
      positions.push(
        Math.cos(angle) * radius,
        y,
        Math.sin(angle) * radius,
      );
    }
  }
  const stride = columns + 1;
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const a = row * stride + column;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function seededPositions(count: number, seed: number) {
  let state = seed >>> 0;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
  return Array.from({ length: count }, () => ({
    a: random(),
    b: random(),
    c: random(),
  }));
}

export const build: Build = (root, bind) => {
  const ivory = physical(0xd8cfbf, {
    roughness: 0.54,
    metalness: 0.08,
    envMapIntensity: 0.3,
    clearcoat: 0.03,
  });
  const graphite = physical(0x30353b, {
    roughness: 0.52,
    metalness: 0.58,
    envMapIntensity: 0.34,
    clearcoat: 0.02,
    anisotropy: 0.24,
  });
  const graphiteSoft = physical(0x464d55, {
    roughness: 0.58,
    metalness: 0.36,
    envMapIntensity: 0.3,
    clearcoat: 0.02,
    anisotropy: 0.18,
  });
  const brass = physical(0xa78954, {
    roughness: 0.46,
    metalness: 0.64,
    envMapIntensity: 0.36,
    clearcoat: 0.02,
    anisotropy: 0.28,
  });
  const amberBand = physical(0xc78243, {
    roughness: 0.54,
    metalness: 0.08,
    envMapIntensity: 0.28,
    clearcoat: 0.02,
  });
  const paper = physical(0xf0ede5, {
    roughness: 0.82,
    metalness: 0,
    envMapIntensity: 0.25,
    clearcoat: 0,
  });
  paper.side = T.DoubleSide;
  const glass = new T.MeshPhysicalMaterial({
    color: 0xcbdde3,
    roughness: 0.28,
    metalness: 0,
    transparent: true,
    opacity: 0.17,
    specularIntensity: 0.08,
    envMapIntensity: 0.12,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const glassEdge = new T.MeshPhysicalMaterial({
    color: 0xb8ced6,
    roughness: 0.3,
    metalness: 0,
    transparent: true,
    opacity: 0.28,
    specularIntensity: 0.1,
    envMapIntensity: 0.12,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const clearLiquid = new T.MeshPhysicalMaterial({
    color: 0x73adbb,
    roughness: 0.26,
    metalness: 0,
    transparent: true,
    opacity: 0.42,
    specularIntensity: 0.06,
    envMapIntensity: 0.12,
    emissive: 0x102b34,
    emissiveIntensity: 0.22,
    depthWrite: false,
  });
  const amberLiquid = new T.MeshPhysicalMaterial({
    color: 0x9f632e,
    roughness: 0.42,
    metalness: 0,
    transparent: true,
    opacity: 0.86,
    specularIntensity: 0.05,
    envMapIntensity: 0.16,
    emissive: 0x2b1507,
    emissiveIntensity: 0.2,
    depthWrite: false,
  });
  const funnelLiquid = new T.MeshPhysicalMaterial({
    color: 0xa66d36,
    roughness: 0.46,
    metalness: 0,
    transparent: true,
    opacity: 0.72,
    specularIntensity: 0.04,
    envMapIntensity: 0.14,
    emissive: 0x281306,
    emissiveIntensity: 0.18,
    depthWrite: false,
  });
  const solid = physical(0x755d3e, {
    roughness: 0.8,
    metalness: 0,
    envMapIntensity: 0.25,
    clearcoat: 0,
  });
  solid.color.setHex(0x885326);
  solid.emissive.setHex(0x2b1507);
  solid.emissiveIntensity = 0.22;
  const clearColor = new T.Color(0x73adbb);
  const turbidColor = new T.Color(0xa05f2f);
  const channelMaterial = new T.MeshPhysicalMaterial({
    color: 0xa66d36,
    roughness: 0.52,
    metalness: 0,
    transparent: true,
    opacity: 0.18,
    envMapIntensity: 0.12,
    depthWrite: false,
    side: T.DoubleSide,
  });

  // 象牙白实验台与减振脚
  const plinth = roundedBox(7.4, 0.28, 2.96, 0.1, ivory);
  plinth.position.y = 0.22;
  root.add(plinth);
  const skirt = roundedBox(7.14, 0.1, 2.78, 0.035, graphite);
  skirt.position.y = 0.07;
  root.add(skirt);
  for (const x of [-3.15, 3.15]) {
    for (const z of [-1.08, 1.08]) {
      const foot = cylinderMesh(0.12, 0.12, 0.08, graphite, 20);
      foot.position.set(x, 0.04, z);
      root.add(foot);
    }
  }

  // 左侧铁架台与漏斗夹持环
  const leftPost = unitRod(graphite, 24);
  placeRod(
    leftPost,
    new T.Vector3(-2.64, 0.36, -0.25),
    new T.Vector3(-2.64, 4.22, -0.25),
    0.075,
  );
  root.add(leftPost);
  const leftCap = cylinderMesh(0.1, 0.1, 0.1, brass, 24);
  leftCap.position.set(-2.64, 4.27, -0.25);
  root.add(leftCap);
  const standFoot = roundedBox(1.05, 0.18, 0.72, 0.025, graphiteSoft);
  standFoot.position.set(-2.64, 0.45, -0.25);
  root.add(standFoot);
  for (const x of [-3.01, -2.27]) {
    for (const z of [-0.47, -0.03]) {
      const bolt = cylinderMesh(0.045, 0.045, 0.028, brass, 6);
      bolt.position.set(x, 0.555, z);
      root.add(bolt);
    }
  }

  const clampArm = unitRod(graphiteSoft, 18);
  placeRod(
    clampArm,
    new T.Vector3(-2.64, 2.22, -0.24),
    new T.Vector3(-0.74, 2.22, -0.02),
    0.055,
  );
  root.add(clampArm);
  const clampBlock = roundedBox(0.19, 0.26, 0.2, 0.035, brass);
  clampBlock.position.set(-2.55, 2.22, -0.2);
  root.add(clampBlock);
  const clampKnob = cylinderMesh(0.082, 0.082, 0.12, brass, 24);
  clampKnob.rotation.z = Math.PI / 2;
  clampKnob.position.set(-2.86, 2.22, -0.2);
  root.add(clampKnob);

  // 右侧立柱、上烧杯夹臂与黄铜旋钮
  const rightPost = unitRod(graphite, 24);
  placeRod(
    rightPost,
    new T.Vector3(2.28, 0.36, -0.42),
    new T.Vector3(2.28, 3.98, -0.42),
    0.072,
  );
  root.add(rightPost);
  const rightPad = cylinderMesh(0.19, 0.19, 0.07, graphiteSoft, 28);
  rightPad.position.set(2.28, 0.395, -0.42);
  root.add(rightPad);
  const rightCap = cylinderMesh(0.09, 0.09, 0.09, brass, 24);
  rightCap.position.set(2.28, 4.025, -0.42);
  root.add(rightCap);
  const upperArm = unitRod(graphiteSoft, 18);
  placeRod(
    upperArm,
    new T.Vector3(2.28, 3.42, -0.28),
    new T.Vector3(1.65, 3.32, -0.04),
    0.05,
  );
  root.add(upperArm);
  const upperClamp = roundedBox(0.18, 0.24, 0.18, 0.035, brass);
  upperClamp.position.set(2.25, 3.42, -0.27);
  root.add(upperClamp);
  const upperKnob = cylinderMesh(0.075, 0.075, 0.12, brass, 24);
  upperKnob.rotation.z = Math.PI / 2;
  upperKnob.position.set(2.48, 3.42, -0.27);
  root.add(upperKnob);

  // 锥形玻璃漏斗与支撑环
  const funnelGroup = new T.Group();
  funnelGroup.position.set(-0.08, 0, 0);
  root.add(funnelGroup);
  const funnelCone = latheMesh(
    [
      [0.16, 0],
      [0.19, 0.06],
      [0.53, 0.62],
      [0.83, 1.0],
    ],
    glass,
  );
  funnelCone.name = "c08-funnel-cone";
  funnelCone.position.y = 1.58;
  funnelGroup.add(funnelCone);
  const funnelRim = new T.Mesh(
    new T.TorusGeometry(0.84, 0.034, 8, 48),
    glassEdge,
  );
  funnelRim.name = "c08-funnel-rim";
  funnelRim.rotation.x = Math.PI / 2;
  funnelRim.position.set(0, 2.58, 0);
  funnelGroup.add(funnelRim);
  const supportRing = new T.Mesh(
    new T.TorusGeometry(0.66, 0.06, 10, 44),
    graphite,
  );
  supportRing.rotation.x = Math.PI / 2;
  supportRing.position.set(0, 2.22, 0);
  funnelGroup.add(supportRing);
  const funnelStem = unitRod(glassEdge, 20);
  funnelStem.name = "c08-funnel-stem";
  root.add(funnelStem);
  const funnelCollar = new T.Mesh(
    new T.TorusGeometry(0.17, 0.026, 8, 28),
    glassEdge,
  );
  funnelCollar.name = "c08-funnel-neck-collar";
  funnelCollar.rotation.x = Math.PI / 2;
  funnelCollar.position.y = 1.62;
  funnelCollar.renderOrder = 3;
  funnelGroup.add(funnelCollar);

  // 折叠滤纸、折边与纸内残留物
  const paperGroup = new T.Group();
  paperGroup.position.set(-0.08, 1.72, 0);
  root.add(paperGroup);
  const paperCone = new T.Mesh(
    flutedPaperGeometry(0.77, 0.145, 0.86, 24, 9),
    paper,
  );
  paperCone.castShadow = true;
  paperCone.receiveShadow = true;
  paperGroup.add(paperCone);
  const paperRim = new T.Mesh(new T.TorusGeometry(0.77, 0.018, 6, 44), paper);
  paperRim.name = "paper-rim";
  paperRim.rotation.x = Math.PI / 2;
  paperRim.position.y = 0.86;
  paperGroup.add(paperRim);
  const tripleLayer = new T.Group();
  tripleLayer.name = "c08-paper-triple-layer";
  paperGroup.add(tripleLayer);
  [0xe8e2d7, 0xdcd5c8, 0xd0c8ba].forEach((color, index) => {
    const layerMaterial = physical(color, {
      roughness: 0.82,
      metalness: 0,
      envMapIntensity: 0.25,
      clearcoat: 0,
    });
    layerMaterial.side = T.DoubleSide;
    const layer = new T.Mesh(
      paperPatchGeometry(
        FOLD_ANGLE,
        0.2,
        0.46,
        0.84,
        0.006 + index * 0.006,
      ),
      layerMaterial,
    );
    layer.name = `c08-paper-layer-${index}`;
    layer.castShadow = true;
    layer.receiveShadow = true;
    tripleLayer.add(layer);
  });
  const residue = cylinderMesh(0.26, 0.12, 0.22, solid, 26);
  residue.position.y = 0.13;
  residue.visible = false;
  paperGroup.add(residue);
  const coneLiquid = cylinderMesh(1, 0.17, 1, funnelLiquid, 48);
  coneLiquid.name = "filter-liquid";
  coneLiquid.visible = false;
  coneLiquid.renderOrder = 4;
  paperGroup.add(coneLiquid);
  const speckleGeometry = new T.SphereGeometry(1, 8, 6);
  const speckles: T.Mesh[] = [];
  for (const sample of seededPositions(18, 0xc081)) {
    const speckle = new T.Mesh(speckleGeometry, solid);
    const localY = 0.035 + sample.a * 0.24;
    const radius = (0.08 + (localY / 0.86) * 0.5) * (0.3 + sample.b * 0.55);
    const angle = sample.c * Math.PI * 2;
    speckle.position.set(
      Math.cos(angle) * radius,
      localY,
      Math.sin(angle) * radius,
    );
    speckle.scale.setScalar(0.011 + sample.a * 0.014);
    speckle.visible = false;
    paperGroup.add(speckle);
    speckles.push(speckle);
  }

  // 上方倾斜烧杯、琥珀夹持带与其中悬浊液
  const upperBeaker = new T.Group();
  upperBeaker.position.set(1.42, 3.25, 0.12);
  upperBeaker.rotation.z = 1.02;
  root.add(upperBeaker);
  const upperGlass = cylinderMesh(0.48, 0.45, 0.9, glass, 40, true);
  upperGlass.renderOrder = 2;
  upperBeaker.add(upperGlass);
  const upperBottom = cylinderMesh(0.44, 0.44, 0.04, glassEdge, 34);
  upperBottom.position.y = -0.43;
  upperBeaker.add(upperBottom);
  const upperRim = new T.Mesh(
    new T.TorusGeometry(0.48, 0.025, 8, 42),
    glassEdge,
  );
  upperRim.rotation.x = Math.PI / 2;
  upperRim.position.y = 0.45;
  upperBeaker.add(upperRim);
  const upperSpoutLip = new T.Mesh(
    new T.TubeGeometry(
      new T.QuadraticBezierCurve3(
        new T.Vector3(-0.45, 0.39, -0.11),
        new T.Vector3(-0.58, 0.47, 0),
        new T.Vector3(-0.49, 0.51, 0.11),
      ),
      12,
      0.022,
      7,
      false,
    ),
    glassEdge,
  );
  upperSpoutLip.name = "c08-upper-beaker-spout";
  upperSpoutLip.renderOrder = 3;
  upperBeaker.add(upperSpoutLip);
  const upperBand = new T.Mesh(
    new T.TorusGeometry(0.472, 0.055, 10, 42),
    amberBand,
  );
  upperBand.rotation.x = Math.PI / 2;
  upperBand.position.y = -0.27;
  upperBeaker.add(upperBand);
  // Intersect the tilted vessel with a horizontal liquid plane.
  const surface = new T.Plane(new T.Vector3(0, -1, 0), 3.1);
  const mud = amberLiquid.clone();
  mud.clippingPlanes = [surface];
  mud.side = T.DoubleSide;
  const upperLiquid = cylinderMesh(0.46, 0.43, 0.86, mud, 64);
  upperLiquid.renderOrder = 4;
  upperBeaker.add(upperLiquid);
  const lidGeometry = new T.PlaneGeometry(1, 1, 1, 48);
  const meniscus = new T.Mesh(lidGeometry, amberLiquid);
  meniscus.renderOrder = 5;
  meniscus.frustumCulled = false;
  upperBeaker.add(meniscus);
  const upperSolids = new T.Group();
  upperSolids.name = "c08-upper-solids";
  upperBeaker.add(upperSolids);
  for (const sample of seededPositions(14, 0x1501d)) {
    const grain = new T.Mesh(speckleGeometry, solid);
    const angle = sample.a * Math.PI * 2;
    const radius = Math.sqrt(sample.b) * 0.32;
    grain.position.set(
      Math.cos(angle) * radius,
      0.06 + sample.c * 0.27,
      Math.sin(angle) * radius,
    );
    grain.scale.setScalar(0.008 + sample.b * 0.011);
    grain.renderOrder = 5;
    upperSolids.add(grain);
  }

  // 下方承接烧杯、滤液与浑浊悬浮颗粒
  const lowerBeaker = new T.Group();
  lowerBeaker.position.set(-0.18, 0, 0.1);
  root.add(lowerBeaker);
  const lowerGlass = cylinderMesh(0.55, 0.53, 1.04, glass, 42, true);
  lowerGlass.position.y = 0.9;
  lowerGlass.renderOrder = 2;
  lowerBeaker.add(lowerGlass);
  const lowerBottom = cylinderMesh(0.52, 0.52, 0.04, glassEdge, 36);
  lowerBottom.position.y = 0.39;
  lowerBeaker.add(lowerBottom);
  const lowerRim = new T.Mesh(
    new T.TorusGeometry(0.55, 0.027, 8, 44),
    glassEdge,
  );
  lowerRim.rotation.x = Math.PI / 2;
  lowerRim.position.y = 1.42;
  lowerBeaker.add(lowerRim);
  const lowerSpoutLip = new T.Mesh(
    new T.TubeGeometry(
      new T.QuadraticBezierCurve3(
        new T.Vector3(-0.53, 1.39, -0.1),
        new T.Vector3(-0.63, 1.45, 0),
        new T.Vector3(-0.53, 1.49, 0.1),
      ),
      12,
      0.022,
      7,
      false,
    ),
    glassEdge,
  );
  lowerSpoutLip.name = "c08-lower-beaker-spout";
  lowerSpoutLip.renderOrder = 3;
  lowerBeaker.add(lowerSpoutLip);
  const filtrate = cylinderMesh(0.45, 0.43, 1, clearLiquid, 34);
  filtrate.visible = false;
  filtrate.renderOrder = 4;
  lowerBeaker.add(filtrate);
  const filtrateSurface = new T.Mesh(
    new T.TorusGeometry(0.43, 0.012, 6, 40),
    clearLiquid,
  );
  filtrateSurface.rotation.x = Math.PI / 2;
  filtrateSurface.visible = false;
  filtrateSurface.renderOrder = 5;
  lowerBeaker.add(filtrateSurface);
  const turbidParticles: T.Mesh[] = [];
  const turbidData = seededPositions(18, 0x7a1d);
  for (const sample of turbidData) {
    const particle = new T.Mesh(speckleGeometry, solid);
    particle.scale.setScalar(0.007 + sample.a * 0.007);
    particle.visible = false;
    root.add(particle);
    turbidParticles.push(particle);
  }

  // 玻璃引流棒、液膜、滴流、旁路与飞溅反馈
  const glassRod = unitRod(glassEdge, 18);
  glassRod.name = "c08-glass-rod";
  root.add(glassRod);
  const rodTopCap = new T.Mesh(new T.SphereGeometry(0.052, 14, 10), glassEdge);
  rodTopCap.name = "c08-glass-rod-top";
  rodTopCap.renderOrder = 3;
  root.add(rodTopCap);
  const rodTip = new T.Mesh(new T.SphereGeometry(0.056, 16, 12), glassEdge);
  rodTip.name = "c08-glass-rod-tip";
  rodTip.renderOrder = 4;
  root.add(rodTip);
  const rodContact = new T.Object3D();
  rodContact.name = "c08-rod-contact";
  root.add(rodContact);
  const spoutContact = new T.Object3D();
  spoutContact.name = "c08-spout-contact";
  root.add(spoutContact);
  const stemWallContact = new T.Object3D();
  stemWallContact.name = "c08-stem-wall-contact";
  stemWallContact.position.set(0.31, 0.92, 0.1);
  root.add(stemWallContact);
  const rodFallDrop = new T.Mesh(
    new T.SphereGeometry(0.026, 14, 10),
    amberLiquid,
  );
  rodFallDrop.name = "c08-rod-fall-drop";
  rodFallDrop.visible = false;
  rodFallDrop.renderOrder = 6;
  root.add(rodFallDrop);
  const pourFilm = unitRod(amberLiquid, 14);
  pourFilm.visible = false;
  pourFilm.renderOrder = 5;
  root.add(pourFilm);
  const pourDrip = unitRod(amberLiquid, 14);
  pourDrip.name = "c08-pour-drip";
  pourDrip.visible = false;
  pourDrip.renderOrder = 5;
  root.add(pourDrip);
  const flowData = seededPositions(8, 0xf108);
  const flowBeads: T.Mesh[] = [];
  for (const sample of flowData) {
    const bead = new T.Mesh(speckleGeometry, amberLiquid);
    bead.scale.setScalar(0.012 + sample.c * 0.009);
    bead.visible = false;
    bead.renderOrder = 6;
    root.add(bead);
    flowBeads.push(bead);
  }
  const stemFlowData = seededPositions(7, 0x57e11);
  const stemFlowBeads: T.Mesh[] = [];
  for (const sample of stemFlowData) {
    const bead = new T.Mesh(speckleGeometry, clearLiquid);
    bead.scale.setScalar(0.015 + sample.c * 0.01);
    bead.visible = false;
    bead.renderOrder = 6;
    root.add(bead);
    stemFlowBeads.push(bead);
  }

  const bypassDrops: T.Mesh[] = [];
  const bypassData = seededPositions(7, 0xb1a5);
  for (const sample of bypassData) {
    const drop = new T.Mesh(speckleGeometry, amberLiquid);
    drop.scale.setScalar(0.014 + sample.c * 0.012);
    drop.visible = false;
    root.add(drop);
    bypassDrops.push(drop);
  }
  const splashDrops: T.Mesh[] = [];
  const splashData = seededPositions(7, 0x5a17);
  for (const sample of splashData) {
    const drop = new T.Mesh(speckleGeometry, clearLiquid);
    drop.scale.setScalar(0.012 + sample.c * 0.01);
    drop.visible = false;
    root.add(drop);
    splashDrops.push(drop);
  }

  const wallChannel = new T.Group();
  wallChannel.name = "c08-wall-channel-flow";
  wallChannel.visible = false;
  root.add(wallChannel);
  const channelData = seededPositions(10, 0xc4a1);
  const channelBeads: T.Mesh[] = [];
  for (const sample of channelData) {
    const bead = new T.Mesh(speckleGeometry, amberLiquid);
    bead.scale.setScalar(0.014 + sample.c * 0.012);
    bead.visible = false;
    bead.renderOrder = 6;
    wallChannel.add(bead);
    channelBeads.push(bead);
  }
  const channelFilm = latheMesh(
    [
      [0.18, 1.68],
      [0.49, 2.2],
      [0.79, 2.54],
    ],
    channelMaterial,
    40,
  );
  channelFilm.name = "c08-wall-channel-film";
  channelFilm.position.x = -0.08;
  channelFilm.visible = false;
  channelFilm.renderOrder = 5;
  root.add(channelFilm);

  bind(paperCone, "wallGap");
  bind(paperRim, "paperOffset");
  bind(coneLiquid, "liquidLevel");
  bind(funnelRim, "liquidLevel");
  bind(funnelCone, "stemWallGap");
  bind(glassRod, "rodPaperGap");
  bind(upperGlass, "spoutRodGap");
  bind(upperBand, "pourRateMlPerS");

  return (p, t, values) => {
    const value = (key: string, fallback: number) => {
      const current = values[key];
      return typeof current === "number" && Number.isFinite(current)
        ? current
        : fallback;
    };
    const parameter = (key: string, fallback: number) => {
      const current = p[key];
      return typeof current === "number" && Number.isFinite(current)
        ? current
        : fallback;
    };
    const progress = clamp(Number.isFinite(t) ? t : 0, 0, 1);
    const pouredMl = value("pouredMl", 0);
    const active = pouredMl > 1e-9;
    const clarity = clamp(value("clarity", 1), 0, 1);
    const turbidity = clamp(value("turbidity", 1 - clarity), 0, 1);
    const retainedSolidG = Math.max(0, value("retainedSolidG", 0));
    const sourceLoadG = Math.max(0, value("insolubleLoadG", 3));
    const solidRemainingG = Math.max(
      0,
      value("solidRemainingG", sourceLoadG),
    );
    const loadG = Math.max(0.001, sourceLoadG);
    const retention = clamp(retainedSolidG / loadG, 0, 1);
    const remainingShare =
      sourceLoadG > 0 ? clamp(solidRemainingG / sourceLoadG, 0, 1) : 0;

    const wallGap = Math.max(0, parameter("wallGap", 0.3));
    const channelStrength = clamp((wallGap - 0.5) / 1.5, 0, 1);
    const gapScale = 1 - channelStrength * 0.17;
    const paperY = 1.72 + parameter("paperOffset", -4) * 0.003;
    paperGroup.position.y = paperY;
    paperGroup.scale.set(gapScale, 1, gapScale);

    residue.visible = retention > 0.015;
    if (residue.visible) {
      const width = 0.72 + retention * 0.28;
      residue.scale.set(width, Math.max(0.08, retention), width);
      residue.position.y = 0.045 + retention * 0.105;
    }
    speckles.forEach((speckle, index) => {
      speckle.visible =
        active && retention > 0.02 && index / speckles.length < retention;
    });

    const liquidMm = parameter("liquidLevel", -6);
    const fill = clamp((liquidMm + 15) / 15, 0, 1);
    coneLiquid.visible = active && value("capturedMl", 0) > 0;
    if (active) {
      const height = 0.86 + liquidMm * 0.007;
      const radius = Math.min(0.78, 0.1 + 0.69 * height);
      coneLiquid.scale.set(radius, height, radius);
      coneLiquid.position.y = height / 2;
      funnelLiquid.opacity = 0.55 + fill * 0.25;
    }

    const stemGap = clamp(parameter("stemWallGap", 1), 0, 25);
    const stemExcess = clamp((stemGap - 3) / 22, 0, 1);
    const stemTop = new T.Vector3(-0.08, 1.62, 0);
    const stemBottom = new T.Vector3(
      0.31 - stemExcess * 0.42,
      0.92,
      0.1 - stemExcess * 0.04,
    );
    placeRod(funnelStem, stemTop, stemBottom, 0.078);

    upperBeaker.rotation.z = 0.82 + 0.3 * progress;
    const spoutWorld = new T.Vector3(-0.47, 0.45, 0)
      .applyEuler(upperBeaker.rotation)
      .add(upperBeaker.position);
    spoutContact.position.copy(spoutWorld);
    const foldRadius = paperRadiusAt(FOLD_Y) * gapScale;
    const paperContact = new T.Vector3(
      -0.08 + Math.cos(FOLD_ANGLE) * foldRadius,
      paperY + FOLD_Y,
      Math.sin(FOLD_ANGLE) * foldRadius,
    );
    const dripEnd = new T.Vector3(
      paperContact.x,
      paperContact.y - 0.01,
      paperContact.z + 0.03,
    );
    const spoutGap = clamp(parameter("spoutRodGap", 1), 0, 25);
    const paperGap = clamp(parameter("rodPaperGap", 1), 0, 25);
    const spoutExcess = clamp((spoutGap - 3) / 22, 0, 1);
    const paperExcess = clamp((paperGap - 3) / 22, 0, 1);
    const towardPaper = paperContact.clone().sub(spoutWorld).normalize();
    const rodTop = spoutWorld
      .clone()
      .addScaledVector(towardPaper, -0.03 + spoutExcess * 0.4);
    const rodBottom = paperContact
      .clone()
      .add(new T.Vector3(-0.012, paperExcess * 0.3, 0.025));
    placeRod(glassRod, rodTop, rodBottom, 0.045);
    rodTopCap.position.copy(rodTop);
    rodTip.position.copy(rodBottom);
    rodContact.position.copy(paperContact);

    const streamAllowed =
      active &&
      parameter("pourRateMlPerS", 2) > 0 &&
      parameter("pourTimeS", 8) > 0 &&
      value("spoutTouchRod", 1) > 0.5;
    pourFilm.visible = streamAllowed;
    if (streamAllowed) {
      placeRod(
        pourFilm,
        rodTop.clone().add(new T.Vector3(0, 0, 0.032)),
        rodBottom.clone().add(new T.Vector3(0, 0, 0.032)),
        0.019,
      );
    }
    pourDrip.visible = streamAllowed && value("rodTouchPaper", 1) > 0.5;
    if (pourDrip.visible) {
      placeRod(
        pourDrip,
        rodBottom,
        dripEnd,
        0.021,
      );
    }
    const rodMiss = streamAllowed && value("rodTouchPaper", 1) <= 0.5;
    rodFallDrop.visible = rodMiss;
    if (rodMiss) {
      const fall = (progress * 1.75) % 1;
      rodFallDrop.position.set(
        rodBottom.x,
        rodBottom.y - 0.02 - fall * 0.3,
        rodBottom.z + 0.018,
      );
      rodFallDrop.scale.setScalar(0.85 + Math.sin(fall * Math.PI) * 0.25);
    }
    flowBeads.forEach((bead, index) => {
      const onDrip = index >= 5;
      bead.visible = onDrip ? pourDrip.visible : pourFilm.visible;
      if (!bead.visible) return;
      const sample = flowData[index];
      const phase = (progress * 1.75 + sample.b + index * 0.13) % 1;
      const start = onDrip
        ? rodBottom.clone().add(new T.Vector3(0, 0, 0.03))
        : rodTop.clone().add(new T.Vector3(0, 0, 0.034));
      const end = onDrip
        ? dripEnd
        : rodBottom.clone().add(new T.Vector3(0, 0, 0.034));
      bead.position.lerpVectors(start, end, phase);
      const pulse = 0.85 + Math.sin(phase * Math.PI) * 0.22;
      bead.scale.setScalar((0.012 + sample.c * 0.009) * pulse);
    });

    const channelOpen =
      active &&
      value("tight", 1) <= 0.5 &&
      value("capturedMl", 0) > 0.05 &&
      channelStrength > 0.01;
    wallChannel.visible = channelOpen;
    channelFilm.visible = channelOpen;
    if (channelOpen) {
      channelMaterial.opacity = 0.08 + channelStrength * 0.25;
    }
    channelBeads.forEach((bead, index) => {
      bead.visible = channelOpen;
      if (!channelOpen) return;
      const sample = channelData[index];
      const phase = (progress * 0.95 + sample.b + index * 0.06) % 1;
      const y = 2.5 - phase * 0.82;
      const paperR =
        paperRadiusAt(y - paperY) * gapScale;
      const funnelR =
        0.17 + 0.66 * clamp((y - 1.62) / 0.96, 0, 1);
      const gapWidth = Math.max(0.012, funnelR - paperR);
      const radius = paperR + gapWidth * 0.55;
      const angle = sample.a * Math.PI * 2 + progress * 0.75;
      bead.position.set(
        -0.08 + Math.cos(angle) * radius,
        y,
        Math.sin(angle) * radius,
      );
      bead.scale.setScalar((0.014 + sample.c * 0.012) * (0.86 + phase * 0.2));
    });

    const tilt = upperBeaker.rotation.z;
    const sin = Math.sin(tilt),
      cos = Math.cos(tilt);
    const level = -0.46 * sin + 0.43 * cos;
    surface.constant = upperBeaker.position.y + level;
    const vertices = lidGeometry.getAttribute("position");
    for (let i = 0; i < vertices.count; i++) {
      const z = (Math.floor(i / 2) / 48 - 0.5) * 0.86;
      const radius = Math.sqrt(0.43 ** 2 - z * z);
      const x =
        i % 2 === 0 ? -radius : Math.min(radius, (level + 0.43 * cos) / sin);
      vertices.setXYZ(i, x, (level - x * sin) / cos, z);
    }
    vertices.needsUpdate = true;
    lidGeometry.computeVertexNormals();
    upperSolids.visible = sourceLoadG > 0.01;
    upperSolids.children.forEach((grain, i) => {
      grain.visible =
        upperSolids.visible &&
        (i + 0.35) / upperSolids.children.length < remainingShare;
      grain.position.set(
        -0.28 + 0.09 * Math.cos(i * 3),
        -0.29 + 0.1 * Math.sin(i * 7),
        0.19 * Math.sin(i * 2),
      );
    });

    const filtrateHeight = clamp(value("filtrateMl", 0) / 28, 0, 1) * 0.48;
    filtrate.visible = filtrateHeight > 0.004;
    filtrateSurface.visible = filtrate.visible;
    if (filtrate.visible) {
      filtrate.scale.y = filtrateHeight;
      filtrate.position.y = 0.41 + filtrateHeight / 2;
      filtrateSurface.position.y = 0.41 + filtrateHeight;
      clearLiquid.color.copy(clearColor).lerp(turbidColor, turbidity);
      clearLiquid.opacity = 0.42 + turbidity * 0.3;
    }
    stemFlowBeads.forEach((bead, index) => {
      bead.visible =
        active &&
        value("capturedMl", 0) > 0.05 &&
        parameter("pourRateMlPerS", 2) > 0 &&
        parameter("pourTimeS", 8) > 0;
      if (!bead.visible) return;
      const sample = stemFlowData[index];
      const phase = (progress * 1.9 + sample.b + index * 0.11) % 1;
      const stemEnd = new T.Vector3(
        stemBottom.x,
        Math.max(0.5, 0.41 + filtrateHeight),
        stemBottom.z,
      );
      if (phase < 0.7)
        bead.position.lerpVectors(stemTop, stemBottom, phase / 0.7);
      else bead.position.lerpVectors(stemBottom, stemEnd, (phase - 0.7) / 0.3);
      const pulse = 0.82 + Math.sin(phase * Math.PI) * 0.28;
      bead.scale.setScalar((0.015 + sample.c * 0.01) * pulse);
    });

    const showTurbid = filtrate.visible && turbidity > 0.045;
    turbidParticles.forEach((particle, index) => {
      particle.visible = showTurbid;
      particle.renderOrder = 5;
      if (!showTurbid) return;
      const sample = turbidData[index];
      const angle = sample.a * Math.PI * 2 + progress * 0.45;
      const radius = Math.sqrt(sample.b) * 0.34;
      const yPhase = (sample.c + progress * 0.35) % 1;
      particle.position.set(
        -0.18 + Math.cos(angle) * radius,
        0.43 + yPhase * filtrateHeight,
        0.1 + Math.sin(angle) * radius,
      );
    });

    const bypassOn = active && value("bypassMl", 0) > 0.05;
    bypassDrops.forEach((drop, index) => {
      drop.visible = bypassOn;
      if (!bypassOn) return;
      const sample = bypassData[index];
      const angle = sample.a * Math.PI * 2;
      const fall = (progress * 0.85 + sample.b) % 1;
      drop.position.set(
        -0.08 + Math.cos(angle) * (0.84 + sample.c * 0.06),
        2.56 - fall * 0.46,
        Math.sin(angle) * (0.84 + sample.c * 0.06),
      );
    });

    const mouthMiss = value("spoutMissMl", 0) > 0.05;
    const splashOn = active && value("splash", 0) > 0.5;
    splashDrops.forEach((drop, index) => {
      drop.visible = splashOn;
      if (!splashOn) return;
      const sample = splashData[index];
      const angle = sample.a * Math.PI * 2;
      const burst =
        0.035 + Math.abs(Math.sin(progress * Math.PI * 3 + index)) * 0.085;
      if (mouthMiss) {
        const fall = (progress * 1.25 + sample.b) % 1;
        drop.position.set(
          spoutWorld.x + Math.cos(angle) * (0.07 + sample.a * 0.12),
          spoutWorld.y - 0.05 - fall * 0.48 + Math.sin(angle) * burst * 0.35,
          spoutWorld.z + Math.sin(angle) * (0.07 + sample.c * 0.1),
        );
      } else {
        drop.position.set(
          stemBottom.x + Math.cos(angle) * burst,
          stemBottom.y + (0.45 + sample.c) * burst,
          stemBottom.z + Math.sin(angle) * burst,
        );
      }
    });
  };
};
