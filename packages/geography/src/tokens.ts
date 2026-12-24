/**
 * 令牌入口：全部来自 core-theme（唯一来源，见 docs/component-standard.md）。
 */
import { eduTheme, registerEduElement } from "./core-theme.ts";

export { eduTheme, eduThemeVars, EDU_STEP_INTERVAL } from "./core-theme.ts";
export const geographyTokensStyles = eduTheme;
export const registerGeographyElement = registerEduElement;
