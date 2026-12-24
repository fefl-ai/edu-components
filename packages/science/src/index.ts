export * from "./kernels.ts";

export { ScienceHeatPanel, registerScienceHeat } from "./heat-panel.ts";
export {
  ScienceFoodwebPanel,
  registerScienceFoodweb,
} from "./foodweb-panel.ts";

import { registerScienceHeat } from "./heat-panel.ts";
import { registerScienceFoodweb } from "./foodweb-panel.ts";

export function registerScience() {
  registerScienceHeat();
  registerScienceFoodweb();
}
