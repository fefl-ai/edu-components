import { CYLINDER_STEPS, type CylinderParams } from "./cylinder.ts";

export type ConeParams = CylinderParams;
export type ConeModel = ReturnType<typeof coneNet>;
export type ConePoint = [number, number, number];
export const CONE_DEFAULT = { radius: 3, height: 4, progress: 0 };
export const CONE_STEPS = CYLINDER_STEPS;

export function coneNet(params: ConeParams) {
  const { radius, height, progress } = params;
  if (
    Object.keys(params).some((key) => !Object.hasOwn(CONE_DEFAULT, key)) ||
    !Number.isFinite(radius) ||
    radius < 1 ||
    radius > 4 ||
    !Number.isFinite(height) ||
    height < 2 ||
    height > 8 ||
    !Number.isFinite(progress) ||
    progress < 0 ||
    progress > 100
  )
    throw new RangeError("底面半径限 1–4 cm，高限 2–8 cm，展开程度限 0–100%");
  const slant = Math.hypot(radius, height);
  const perimeter = 2 * Math.PI * radius;
  const sectorRad = perimeter / slant;
  const sideArea = (slant * perimeter) / 2;
  const baseArea = Math.PI * radius ** 2;
  const t = Math.max(0, (progress - CONE_STEPS[1]) / (100 - CONE_STEPS[1]));
  // Increase the half-apex angle while keeping the length of every generator.
  const beta = (1 - t) * Math.atan2(radius, height) + (t * Math.PI) / 2;
  const tilt = (t * Math.PI) / 2;
  const hinge =
    Math.min(1, progress / CONE_STEPS[1]) * (Math.PI / 2 + beta) - tilt;
  return {
    radius,
    height,
    progress,
    slant,
    perimeter,
    sectorRad,
    sideArea,
    baseArea,
    totalArea: sideArea + baseArea,
    beta,
    tilt,
    hinge,
  };
}

// Unit direction of the original arc at u, scaled to the rim. The apex is the origin.
export function conePoint(m: ConeModel, u: number): ConePoint {
  const s = Math.sin(m.beta),
    c = Math.cos(m.beta);
  const phi = ((u - 0.5) * m.sectorRad) / s;
  const radial = s * Math.cos(phi);
  const ct = Math.cos(m.tilt),
    st = Math.sin(m.tilt);
  return [
    m.slant * s * Math.sin(phi),
    -m.slant * (c * ct + radial * st),
    m.slant * (c * st - radial * ct),
  ];
}

export function coneBaseCenter(m: ConeModel): ConePoint {
  const [, y, z] = conePoint(m, 0.5);
  return [
    0,
    y - m.radius * Math.sin(m.hinge),
    z + m.radius * Math.cos(m.hinge),
  ];
}
