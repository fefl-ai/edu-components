import * as T from "three";
import { Edu3DStage, type Edu3DTheme } from "@cleverfengliang/core/3d";
import { coneBaseCenter, conePoint, type ConeModel } from "./cone.ts";

const SEGMENTS = 192;
const CENTER = 3.35;
const UP = new T.Vector3(0, 1, 0);

function paper() {
  // One non-degenerate triangle per sector, with separate normals at the apex.
  const geometry = new T.BufferGeometry();
  const position = new T.BufferAttribute(new Float32Array(SEGMENTS * 9), 3);
  const colors = new T.BufferAttribute(new Float32Array(SEGMENTS * 9), 3);
  const ink = new T.Color(0x047980);
  const edge = new T.Color(0x16b8b4);
  for (let i = 0; i < SEGMENTS; i++) {
    colors.setXYZ(i * 3, ink.r, ink.g, ink.b);
    colors.setXYZ(i * 3 + 1, edge.r, edge.g, edge.b);
    colors.setXYZ(i * 3 + 2, edge.r, edge.g, edge.b);
  }
  geometry.setAttribute("position", position);
  geometry.setAttribute("color", colors);
  const material = new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    metalness: 0.18,
    roughness: 0.43,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 2,
  });
  return new T.Mesh(geometry, material);
}

function ruledLines() {
  const geometry = new T.BufferGeometry();
  const points = new T.BufferAttribute(
    new Float32Array((SEGMENTS * 5 + 11) * 6),
    3,
  );
  geometry.setAttribute("position", points);
  return new T.LineSegments(
    geometry,
    new T.LineBasicMaterial({
      color: 0xc6fff5,
      transparent: true,
      opacity: 0.57,
    }),
  );
}

function disk() {
  const disk = new T.Group();
  const brass = new T.MeshStandardMaterial({
    color: 0xffaf2a,
    side: T.DoubleSide,
    roughness: 0.46,
    metalness: 0.24,
  });
  const rim = new T.MeshStandardMaterial({
    color: 0xffe294,
    roughness: 0.33,
    metalness: 0.45,
  });
  const ink = new T.MeshBasicMaterial({ color: 0x6d3711 });
  const radius = new T.Mesh(new T.CylinderGeometry(0.012, 0.012, 1, 12), ink);
  radius.rotation.z = Math.PI / 2;
  radius.position.x = 0.5;
  const hub = new T.Mesh(new T.SphereGeometry(0.038, 16, 10), ink);
  disk.add(
    new T.Mesh(new T.CircleGeometry(1, 96), brass),
    new T.Mesh(new T.TorusGeometry(1, 0.016, 8, 96), rim),
    radius,
    hub,
  );
  return disk;
}

export class ConeStage extends Edu3DStage {
  private assembly = new T.Group();
  private side = paper();
  private markings = ruledLines();
  private base = disk();
  private seams = [0, 1].map(
    () =>
      new T.Mesh(
        new T.CylinderGeometry(0.033, 0.033, 1, 12),
        new T.MeshBasicMaterial({ color: 0xff752d }),
      ),
  );
  private hinge = new T.Mesh(
    new T.CylinderGeometry(0.056, 0.056, 0.38, 12),
    new T.MeshStandardMaterial({
      color: 0xc5741a,
      metalness: 0.6,
      roughness: 0.26,
    }),
  );
  private rimPoints = Array.from(
    { length: SEGMENTS + 1 },
    () => new T.Vector3(),
  );
  private bounds = new T.Box3();

  constructor(host: HTMLElement, theme: Edu3DTheme, on2D: () => void) {
    super(host, {
      theme,
      on2D,
      cameraPos: [3.7, 5.6, 12.6],
      target: [0, CENTER, 0],
      fov: 34,
      views: [
        { label: "正视", pos: [0, CENTER, 12.6], target: [0, CENTER, 0] },
        { label: "俯视", pos: [0, 16, 0.02], target: [0, CENTER, 0] },
      ],
      hint: "橙线标出剪口 · 金色圆片是底面 · 拖动旋转",
    });
    this.controls.maxPolarAngle = Math.PI / 2;
    this.hinge.rotation.z = Math.PI / 2;
    this.assembly.add(
      this.side,
      this.markings,
      this.base,
      this.hinge,
      ...this.seams,
    );
    this.world.add(this.assembly);
  }

  setData(m: ConeModel) {
    const bounds = this.bounds.makeEmpty().expandByPoint(new T.Vector3());
    const pos = this.side.geometry.getAttribute("position");
    const lines = this.markings.geometry.getAttribute("position");
    let n = 0;
    for (let i = 0; i <= SEGMENTS; i++) {
      const point = this.rimPoints[i].set(...conePoint(m, i / SEGMENTS));
      bounds.expandByPoint(point);
      if (i === 0) continue;
      const prev = this.rimPoints[i - 1];
      const k = (i - 1) * 3;
      pos.setXYZ(k + 1, prev.x, prev.y, prev.z);
      pos.setXYZ(k + 2, point.x, point.y, point.z);
      for (let ring = 1; ring <= 5; ring++) {
        const f = ring / 5;
        lines.setXYZ(n++, prev.x * f, prev.y * f, prev.z * f);
        lines.setXYZ(n++, point.x * f, point.y * f, point.z * f);
      }
      if (i % 16 === 0 && i !== SEGMENTS) {
        lines.setXYZ(n++, 0, 0, 0);
        lines.setXYZ(n++, point.x, point.y, point.z);
      }
    }
    pos.needsUpdate = lines.needsUpdate = true;
    this.side.geometry.computeVertexNormals();
    this.side.geometry.computeBoundingSphere();
    this.markings.geometry.computeBoundingSphere();
    this.base.position.set(...coneBaseCenter(m));
    this.base.scale.setScalar(m.radius);
    this.base.rotation.x = Math.PI / 2 + m.hinge;
    this.hinge.position.copy(this.rimPoints[SEGMENTS / 2]);
    const extents = new T.Vector3(
      1,
      Math.abs(Math.sin(m.hinge)),
      Math.abs(Math.cos(m.hinge)),
    ).multiplyScalar(m.radius);
    bounds.expandByPoint(this.base.position.clone().sub(extents));
    bounds.expandByPoint(this.base.position.clone().add(extents));
    this.seams.forEach((seam, i) => {
      const edge = this.rimPoints[i * SEGMENTS];
      seam.position.copy(edge).multiplyScalar(0.5);
      seam.quaternion.setFromUnitVectors(UP, edge.clone().normalize());
      seam.scale.y = m.slant;
      seam.visible = i === 0 || m.progress > 30;
    });
    const size = bounds.getSize(new T.Vector3());
    const scale = Math.min(5.25 / size.y, 6.15 / size.x, 5.5 / size.z);
    this.assembly.scale.setScalar(scale);
    bounds.getCenter(this.assembly.position).multiplyScalar(-scale);
    this.assembly.position.y += CENTER;
  }
}
