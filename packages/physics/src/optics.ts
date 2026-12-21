export type ImageType = "real" | "virtual" | "none";

export interface OpticsOptions {
  focalLength: number;
  objectDistance: number;
  objectHeight: number;
  occludedHalf: boolean;
}

export interface OpticsResult {
  focalLength: number;
  objectDistance: number;
  imageType: ImageType;
  imageDistance: number | null;
  magnification: number | null;
  imageHeight: number | null;
  brightnessRatio: number;
  summary: string;
}

/**
 * 薄凸透镜成像公式（1/u + 1/v = 1/f）与半透镜遮挡亮度/完整性验证。
 */
export function evaluateOptics(opts: OpticsOptions): OpticsResult {
  const { focalLength, objectDistance, objectHeight, occludedHalf } = opts;
  if (!Number.isFinite(focalLength) || focalLength < 5 || focalLength > 30) {
    throw new RangeError("焦距 f 须在 5–30 cm 之间");
  }
  if (!Number.isFinite(objectDistance) || objectDistance < 2 || objectDistance > 100) {
    throw new RangeError("物距 u 须在 2–100 cm 之间");
  }
  if (!Number.isFinite(objectHeight) || objectHeight < 2 || objectHeight > 10) {
    throw new RangeError("物高 h 须在 2–10 cm 之间");
  }

  const brightnessRatio = occludedHalf ? 0.5 : 1;
  const occludeNote = occludedHalf ? "（遮住半个透镜：像仍完整，亮度减半为 50%）" : "";

  if (Math.abs(objectDistance - focalLength) < 1e-6) {
    return {
      focalLength,
      objectDistance,
      imageType: "none",
      imageDistance: null,
      magnification: null,
      imageHeight: null,
      brightnessRatio,
      summary: `物距 u=${objectDistance} cm 等于焦距 f=${focalLength} cm：出射光平行，不成像${occludeNote}。`,
    };
  }

  const rawV = (objectDistance * focalLength) / (objectDistance - focalLength);
  const imageDistance = Number(rawV.toFixed(4));
  const magnification = Number((-rawV / objectDistance).toFixed(4));
  const imageHeight = Number((objectHeight * magnification).toFixed(4));
  const imageType: ImageType = rawV > 0 ? "real" : "virtual";

  const nature =
    imageType === "virtual"
      ? "正立、放大虚像（同侧）"
      : Math.abs(Math.abs(magnification) - 1) < 1e-3
        ? "倒立、等大实像（u=2f）"
        : Math.abs(magnification) < 1
          ? "倒立、缩小实像"
          : "倒立、放大实像";

  const summary = `${nature}：v=${imageDistance.toFixed(1)} cm，放大率 m=${magnification.toFixed(2)}${occludeNote}。`;

  return {
    focalLength,
    objectDistance,
    imageType,
    imageDistance,
    magnification,
    imageHeight,
    brightnessRatio,
    summary,
  };
}
