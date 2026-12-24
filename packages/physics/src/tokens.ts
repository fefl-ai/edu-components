/**
 * 令牌入口：全部来自 core-theme（唯一来源，见 docs/component-standard.md）。
 * 保留旧导出名以兼容既有组件与宿主。
 */
import { eduTheme, registerEduElement } from "@cleverfengliang/core/theme";

export { eduTheme, eduThemeVars, EDU_STEP_INTERVAL } from "@cleverfengliang/core/theme";
export const physicsTokensStyles = eduTheme;
export const registerPhysicsElement = registerEduElement;
