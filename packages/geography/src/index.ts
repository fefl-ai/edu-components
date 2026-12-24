export * from "./kernels.ts";
export * from "./contracts.ts";
export * from "./tokens.ts";
export { ContourPanel, registerGeographyContour } from "./contour-panel.ts";
export { GraticulePanel, registerGeographyGraticule } from "./graticule-panel.ts";
export { SeasonsPanel, registerGeographySeasons } from "./seasons-panel.ts";
export { ClimatePanel, registerGeographyClimate } from "./climate-panel.ts";
export { WindPanel, registerGeographyWind } from "./wind-panel.ts";
export { PlatePanel, registerGeographyPlate } from "./plate-panel.ts";

import { registerGeographyContour } from "./contour-panel.ts";
import { registerGeographyGraticule } from "./graticule-panel.ts";
import { registerGeographySeasons } from "./seasons-panel.ts";
import { registerGeographyClimate } from "./climate-panel.ts";
import { registerGeographyWind } from "./wind-panel.ts";
import { registerGeographyPlate } from "./plate-panel.ts";

export function registerGeography() {
  registerGeographyContour();
  registerGeographyGraticule();
  registerGeographySeasons();
  registerGeographyClimate();
  registerGeographyWind();
  registerGeographyPlate();
}
