import * as T from "three";

export function roundedRectShape(width: number, depth: number, radius: number) {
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

/** 有倒角的圆角平板，底面落在 y=0，便于严格控制场景包围盒。 */
export function roundedSlab(
  width: number,
  height: number,
  depth: number,
  radius: number,
  bevel = 0.03,
) {
  const b = Math.min(bevel, height * 0.3, radius * 0.6);
  const shape = roundedRectShape(
    width - 2 * b,
    depth - 2 * b,
    Math.max(0.02, radius - b),
  );
  const geo = new T.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, height - 2 * b),
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 3,
    curveSegments: 8,
  });
  geo.translate(0, 0, b);
  geo.rotateX(Math.PI / 2);
  geo.computeBoundingBox();
  if (geo.boundingBox) geo.translate(0, -geo.boundingBox.min.y, 0);
  return geo;
}

export function profileMesh(
  parent: T.Object3D,
  name: string,
  profile: Array<[number, number]>,
  material: T.Material,
  segments = 32,
) {
  const points = profile.map(([radius, y]) => new T.Vector2(radius, y));
  const geo = new T.LatheGeometry(
    name === "mass-balloon" ? new T.SplineCurve(points).getPoints(56) : points,
    segments,
  );
  const mesh = new T.Mesh(geo, material);
  mesh.name = name;
  parent.add(mesh);
  return mesh;
}

export function addBox(
  parent: T.Object3D,
  name: string,
  width: number,
  height: number,
  depth: number,
  material: T.Material,
  x: number,
  y: number,
  z: number,
) {
  const mesh = new T.Mesh(new T.BoxGeometry(width, height, depth), material);
  mesh.name = name;
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

export function addCylinder(
  parent: T.Object3D,
  name: string,
  radiusTop: number,
  radiusBottom: number,
  height: number,
  material: T.Material,
  x: number,
  y: number,
  z: number,
  axis: "x" | "y" | "z" = "y",
  segments = 24,
) {
  const mesh = new T.Mesh(
    new T.CylinderGeometry(radiusTop, radiusBottom, height, segments),
    material,
  );
  mesh.name = name;
  if (axis === "x") mesh.rotation.z = Math.PI / 2;
  if (axis === "z") mesh.rotation.x = Math.PI / 2;
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

export function addTorus(
  parent: T.Object3D,
  name: string,
  radius: number,
  tube: number,
  material: T.Material,
  x: number,
  y: number,
  z: number,
  radialSegments = 10,
  tubularSegments = 36,
) {
  const mesh = new T.Mesh(
    new T.TorusGeometry(radius, tube, radialSegments, tubularSegments),
    material,
  );
  mesh.name = name;
  mesh.rotation.x = Math.PI / 2;
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

export function createC04Materials() {
  return {
    ivory: new T.MeshPhysicalMaterial({
      color: 0xe8e0cf,
      roughness: 0.58,
      metalness: 0.08,
      clearcoat: 0.03,
      clearcoatRoughness: 0.55,
      envMapIntensity: 0.32,
      specularIntensity: 0.32,
    }),
    graphite: new T.MeshStandardMaterial({
      color: 0x252a30,
      roughness: 0.62,
      metalness: 0.34,
      envMapIntensity: 0.32,
    }),
    graphiteDark: new T.MeshStandardMaterial({
      color: 0x15191e,
      roughness: 0.72,
      metalness: 0.22,
      envMapIntensity: 0.26,
    }),
    brass: new T.MeshStandardMaterial({
      color: 0xd7ab52,
      roughness: 0.34,
      metalness: 0.86,
      envMapIntensity: 0.44,
    }),
    brassSoft: new T.MeshStandardMaterial({
      color: 0xbd9142,
      roughness: 0.42,
      metalness: 0.8,
      envMapIntensity: 0.38,
    }),
    weightBrass: new T.MeshPhysicalMaterial({
      color: 0xe0b55b,
      roughness: 0.31,
      metalness: 0.82,
      clearcoat: 0.04,
      clearcoatRoughness: 0.38,
      envMapIntensity: 0.48,
      specularIntensity: 0.42,
    }),
    weightShadow: new T.MeshStandardMaterial({
      color: 0x9e782f,
      roughness: 0.4,
      metalness: 0.78,
      envMapIntensity: 0.36,
    }),
    rubberOrange: new T.MeshPhysicalMaterial({
      color: 0xe58522,
      roughness: 0.58,
      metalness: 0.02,
      clearcoat: 0.02,
      clearcoatRoughness: 0.64,
      envMapIntensity: 0.24,
      specularIntensity: 0.24,
    }),
    rubberOrangeDark: new T.MeshPhysicalMaterial({
      color: 0xb85f1a,
      roughness: 0.68,
      metalness: 0.02,
      clearcoat: 0.02,
      clearcoatRoughness: 0.72,
      envMapIntensity: 0.22,
      specularIntensity: 0.2,
    }),
    orangeNeedle: new T.MeshStandardMaterial({
      color: 0xf08a1e,
      emissive: 0x7a2f00,
      emissiveIntensity: 0.25,
      roughness: 0.44,
      metalness: 0.1,
      envMapIntensity: 0.28,
    }),
    dialFace: new T.MeshStandardMaterial({
      color: 0xe9e4d8,
      roughness: 0.7,
      metalness: 0.04,
      emissive: 0x33413e,
      emissiveIntensity: 0.12,
      envMapIntensity: 0.24,
    }),
    safetyIndicator: new T.MeshStandardMaterial({
      color: 0x45d6a8,
      emissive: 0x1d8065,
      emissiveIntensity: 0.42,
      roughness: 0.32,
      metalness: 0.12,
      envMapIntensity: 0.24,
    }),
    guardGlass: new T.MeshPhysicalMaterial({
      color: 0xd4f0ea,
      roughness: 0.28,
      metalness: 0,
      transparent: true,
      opacity: 0.085,
      envMapIntensity: 0.13,
      specularIntensity: 0.08,
      depthWrite: false,
      side: T.DoubleSide,
    }),
    guardBackGlass: new T.MeshPhysicalMaterial({
      color: 0xa6d6cc,
      roughness: 0.3,
      metalness: 0,
      transparent: true,
      opacity: 0.035,
      envMapIntensity: 0.1,
      specularIntensity: 0.06,
      depthWrite: false,
      side: T.DoubleSide,
    }),
    guardSideGlass: new T.MeshPhysicalMaterial({
      color: 0xc9ebe4,
      roughness: 0.3,
      metalness: 0,
      transparent: true,
      opacity: 0.06,
      envMapIntensity: 0.1,
      specularIntensity: 0.06,
      depthWrite: false,
      side: T.FrontSide,
    }),
    flaskGlass: new T.MeshPhysicalMaterial({
      color: 0xe0f4ef,
      roughness: 0.28,
      metalness: 0,
      transparent: true,
      opacity: 0.16,
      envMapIntensity: 0.13,
      specularIntensity: 0.08,
      depthWrite: false,
      side: T.DoubleSide,
    }),
    glassEdge: new T.MeshPhysicalMaterial({
      color: 0x6dcaba,
      roughness: 0.32,
      metalness: 0,
      transparent: true,
      opacity: 0.42,
      envMapIntensity: 0.12,
      specularIntensity: 0.1,
      depthWrite: false,
    }),
    liquidMat: new T.MeshPhysicalMaterial({
      color: 0xc4dbd2,
      roughness: 0.36,
      metalness: 0,
      transparent: true,
      opacity: 0.5,
      envMapIntensity: 0.16,
      specularIntensity: 0.15,
      depthWrite: false,
      side: T.DoubleSide,
    }),
    bubbleMat: new T.MeshPhysicalMaterial({
      color: 0xf6fbf8,
      roughness: 0.4,
      metalness: 0,
      transparent: true,
      opacity: 0.56,
      envMapIntensity: 0.12,
      specularIntensity: 0.12,
      depthWrite: false,
    }),
    escapeMat: new T.MeshBasicMaterial({
      color: 0xf6e4c4,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    }),
  };
}
