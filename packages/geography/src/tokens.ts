/**
 * 令牌入口：全部来自 core-theme（唯一来源，见 docs/component-standard.md）。
 */
import { eduTheme, registerEduElement } from "@cleverfengliang/core/theme";

export { eduTheme, eduThemeVars, EDU_STEP_INTERVAL } from "@cleverfengliang/core/theme";
export const geographyTokensStyles = eduTheme;
export const registerGeographyElement = registerEduElement;
