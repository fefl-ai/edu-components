import * as T from "three";
import {
  CHINA_NINE_DASH_LINES,
  CHINA_TERRITORY_POLYGONS,
  WORLD_LAND_POLYGONS,
} from "./earth-map-data.ts";

export type EarthTextureTheme = "dark" | "light" | "projector";

const TEXTURE_WIDTH = 2048;
const TEXTURE_HEIGHT = 1024;

const canvasCache = new Map<EarthTextureTheme, HTMLCanvasElement>();

function projectX(lon: number, width: number) {
  return ((lon + 180) / 360) * width;
}

function projectY(lat: number, height: number) {
  return ((90 - lat) / 180) * height;
}

function tracePolygon(
  ctx: CanvasRenderingContext2D,
  coords: readonly number[],
  width: number,
  height: number,
  closePath = true,
) {
  if (coords.length < 4) return;
  ctx.beginPath();
  let prevLon = coords[0]!;
  ctx.moveTo(projectX(prevLon, width), projectY(coords[1]!, height));
  for (let i = 2; i < coords.length; i += 2) {
    const lon = coords[i]!;
    const lat = coords[i + 1]!;
    // Antimeridian jump guard so Chukotka/Fiji rings do not streak across the map.
    if (Math.abs(lon - prevLon) > 180) {
      ctx.moveTo(projectX(lon, width), projectY(lat, height));
    } else {
      ctx.lineTo(projectX(lon, width), projectY(lat, height));
    }
    prevLon = lon;
  }
  if (closePath) ctx.closePath();
}

function renderEarthCanvas(theme: EarthTextureTheme): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const cached = canvasCache.get(theme);
  if (cached) return cached;

  const canvas = document.createElement("canvas");
  canvas.width = TEXTURE_WIDTH;
  canvas.height = TEXTURE_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const isDark = theme === "dark";
  const isProjector = theme === "projector";
  const oceanGrad = ctx.createLinearGradient(0, 0, 0, TEXTURE_HEIGHT);
  if (isDark) {
    oceanGrad.addColorStop(0, "rgb(16, 45, 59)");
    oceanGrad.addColorStop(0.5, "rgb(17, 56, 71)");
    oceanGrad.addColorStop(1, "rgb(13, 39, 52)");
  } else if (isProjector) {
    oceanGrad.addColorStop(0, "rgb(219, 238, 250)");
    oceanGrad.addColorStop(0.5, "rgb(204, 230, 247)");
    oceanGrad.addColorStop(1, "rgb(219, 238, 250)");
  } else {
    oceanGrad.addColorStop(0, "rgb(205, 228, 238)");
    oceanGrad.addColorStop(0.5, "rgb(189, 224, 237)");
    oceanGrad.addColorStop(1, "rgb(204, 227, 237)");
  }
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, TEXTURE_WIDTH, TEXTURE_HEIGHT);

  // Subtle world landmasses
  ctx.fillStyle = isDark ? "rgb(35, 83, 98)" : "rgb(220, 231, 217)";
  ctx.strokeStyle = isDark ? "rgba(128, 214, 210, 0.32)" : "rgba(74, 118, 108, 0.38)";
  ctx.lineWidth = 1.25;
  ctx.lineJoin = "round";
  for (const poly of WORLD_LAND_POLYGONS) {
    tracePolygon(ctx, poly, TEXTURE_WIDTH, TEXTURE_HEIGHT, true);
    ctx.fill();
    ctx.stroke();
  }

  // Highlight China territory (Mainland, Hainan, Taiwan, coastal islands)
  ctx.fillStyle = isDark ? "rgb(47, 127, 103)" : "rgb(103, 185, 143)";
  ctx.strokeStyle = isDark ? "rgb(246, 196, 83)" : "rgb(217, 119, 6)";
  ctx.lineWidth = 2.4;
  for (const poly of CHINA_TERRITORY_POLYGONS) {
    tracePolygon(ctx, poly, TEXTURE_WIDTH, TEXTURE_HEIGHT, true);
    ctx.fill();
    ctx.stroke();
  }

  // South China Sea ten-dash line
  ctx.strokeStyle = isDark ? "rgb(246, 196, 83)" : "rgb(217, 119, 6)";
  ctx.lineWidth = 2.1;
  ctx.lineCap = "round";
  for (const seg of CHINA_NINE_DASH_LINES) {
    tracePolygon(ctx, seg, TEXTURE_WIDTH, TEXTURE_HEIGHT, false);
    ctx.stroke();
  }

  // Capital marker (Beijing 39.9°N, 116.4°E)
  const bx = projectX(116.4, TEXTURE_WIDTH);
  const by = projectY(39.9, TEXTURE_HEIGHT);
  ctx.beginPath();
  ctx.arc(bx, by, 4.2, 0, Math.PI * 2);
  ctx.fillStyle = isDark ? "rgb(253, 224, 71)" : "rgb(220, 38, 38)";
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = isDark ? "rgb(15, 23, 42)" : "rgb(255, 255, 255)";
  ctx.stroke();

  canvasCache.set(theme, canvas);
  return canvas;
}

/**
 * 生成包含世界陆地轮廓与中国地图高亮（含台湾、海南及南海诸岛十段线）的地球等距圆柱纹理。
 * 在无 Canvas 2D 上下文的无头测试环境中安全返回 null。
 */
export function createEarthMapTexture(
  theme: EarthTextureTheme = "dark",
): T.CanvasTexture | null {
  const canvas = renderEarthCanvas(theme);
  if (!canvas) return null;
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}
