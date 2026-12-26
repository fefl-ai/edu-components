export const MOON_PHASES = ["新月","蛾眉月","上弦月","盈凸月","满月","亏凸月","下弦月","残月"] as const;
export const SYNODIC_DAYS = 29.53059;

/** 圆轨道、平行光；从北侧看，日月相对角从朔起逆时针增加。 */
export function evaluateMoon(angleDeg: number) {
  if (!Number.isFinite(angleDeg) || angleDeg < 0 || angleDeg > 360)
    throw new RangeError("日月相对角须在 0° 至 360° 之间");
  const angle = angleDeg * Math.PI / 180;
  const index = Math.round(angleDeg / 45) % 8;
  return {
    angle, index, name: MOON_PHASES[index],
    days: SYNODIC_DAYS * angleDeg / 360,
    illuminated: (1 - Math.cos(angle)) / 2,
    lightX: Math.sin(angle), lightZ: -Math.cos(angle),
  };
}
