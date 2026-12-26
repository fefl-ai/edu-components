import { html, svg } from "lit";
import { registerMathElement } from "./tokens.ts";
import type { MathComponentInput } from "./contracts.ts";
import {
  CYLINDER_DEFAULT,
  cylinderNet,
  type CylinderModel,
} from "./cylinder.ts";
import { NetPanel } from "./net-panel.ts";

export type MathCylinderInput = MathComponentInput<"edu-math-cylinder">;
const titles = ["完整圆柱", "翻出底面", "拉开侧面", "完全展平"];
const notes = [
  "一条母线连接上、下底面，长度等于圆柱的高。",
  "两个底面大小相同。沿橙色母线剪开，猜一猜展开后哪一边等于底面周长。",
  "侧面弯曲程度改变，每个方格的边长保持不变。",
  "展开图由一个长方形和两个圆组成。给无盖容器备料时应减去一个圆的面积。",
];
function flatPattern(m: CylinderModel) {
  const k = Math.min(251 / m.perimeter, 159 / (4 * m.radius + m.height));
  const w = k * m.perimeter,
    h = k * m.height,
    r = k * m.radius;
  return svg`<svg viewBox="0 0 330 180" role="img" aria-label="长方形宽为底面周长，高为圆柱高，外加两个底面">
    <g transform="translate(165 90)" text-anchor="middle" font-size="15">
      <rect x=${-w / 2} y=${-h / 2} width=${w} height=${h} stroke="var(--_edu-accent-bright)" fill="var(--_edu-accent-soft)" stroke-width="1.8"/>
      ${[-1, 1].map(
        (sign) => svg`<g transform="translate(0 ${sign * (r + h / 2)})">
        <circle r=${r} fill="var(--_edu-compare)" stroke="var(--_edu-compare)" />
        <path d="M0 0H${r}" stroke="var(--_edu-stage)" stroke-width="1.6"/>
        <circle r="2.2" fill="var(--_edu-stage)"/>
        <text x=${r + 11} y="5" font-style="italic" fill="currentColor">r</text></g>`,
      )}
      <g stroke="currentColor">
        <path d="M${-w / 2 - 9} ${-h / 2}v${h}m-4 0h8m0 ${-h}h-8 M${-w / 2} 0H-21 M21 0H${w / 2}"/>
      </g>
      <g fill="currentColor"><text y="5">2πr</text><text x=${-w / 2 - 23} y="5">h</text></g>
    </g>
  </svg>`;
}

export class MathCylinderPanel extends NetPanel<
  "edu-math-cylinder",
  CylinderModel
> {
  constructor() {
    super({
      solid: "圆柱",
      titles,
      notes,
      flatPattern,
      initial: CYLINDER_DEFAULT,
      compute: cylinderNet,
      load: async () => (await import("./cylinder-3d.ts")).CylinderStage,
      explanation: (m) =>
        html`<p>
          展开图中的矩形有一边长 ${m.height} cm，另一边是底面半径的 2π 倍。
        </p>`,
      metrics: (m) => html`
        <div class="stats">
          <span>底面周长<b>2πr</b></span
          ><strong>${m.perimeter.toFixed(2)} <small>cm</small></strong>
        </div>
        <div class="stats">
          <span>侧面积<b>2πrh</b></span
          ><strong data-side
            >${m.sideArea.toFixed(2)} <small>cm²</small></strong
          >
        </div>
        <div class="stats">
          <span>表面积<b>2πrh + 2πr²</b></span
          ><strong data-total
            >${m.totalArea.toFixed(2)} <small>cm²</small></strong
          >
        </div>
      `,
    });
  }
}
export function registerMathCylinder() {
  registerMathElement("edu-math-cylinder", MathCylinderPanel);
}
