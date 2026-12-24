export * from "./kernels.ts";

export { ScienceHeatPanel, registerScienceHeat } from "./heat-panel.ts";

import { registerScienceHeat } from "./heat-panel.ts";

export function registerScience() {
  registerScienceHeat();
}
