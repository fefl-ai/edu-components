import { html, svg } from "lit";
import { registerMathElement } from "./tokens.ts";
import type { MathComponentInput } from "./contracts.ts";
import { CONE_DEFAULT, coneNet, type ConeModel } from "./cone.ts";
import { NetPanel } from "./net-panel.ts";

export type MathConeInput = MathComponentInput<"edu-math-cone">;

function flatPattern(m: ConeModel) {
  const angle = m.sectorRad / 2;
  const top = Math.min(0, Math.cos(angle));
  const l = 151 / (1 - top + (2 * m.radius) / m.slant);
  const r = (m.radius * l) / m.slant;
  const x = l * Math.sin(angle),
    y = l * Math.cos(angle);
  const large = angle > Math.PI / 2 ? 1 : 0;
  return svg`<svg viewBox="0 0 310 180" role="img" aria-label="圆锥展开图，扇形半径为母线长，弧长等于底面周长">
    <g transform="translate(155 ${14 - top * l})" font-size="15" fill="currentColor">
      <path d="M0 0 L${-x} ${y} A${l} ${l} 0 ${large} 0 ${x} ${y}Z"
        stroke="var(--_edu-accent-bright)" stroke-width="1.8" fill="var(--_edu-accent-soft)"/>
      <path d="M${-x} ${y} A${l} ${l} 0 ${large} 0 ${x} ${y}" fill="none" stroke="var(--_edu-compare)" stroke-width="3"/>
      <path d="M0 0V${l}" stroke="currentColor" opacity=".54" stroke-dasharray="3 4"/>
      <text x=${x * 0.55 + 5} y=${y * 0.55 - 4} font-style="italic">ℓ</text>
      <circle cy=${l + r} r=${r} stroke="var(--_edu-compare)" stroke-width="2" fill="var(--_edu-compare-soft)"/>
      <path d="M0 ${l + r}h${r}" stroke="currentColor" stroke-width="1.5"/>
      <text x=${r + 7} y=${l + r + 5} font-style="italic">r</text>
      <text x=${Math.max(46, x + 13)} y=${l * 0.84} fill="var(--_edu-compare)">2πr</text>
    </g>
  </svg>`;
}

export class MathConePanel extends NetPanel<"edu-math-cone", ConeModel> {
  constructor() {
    super({
      solid: "圆锥",
      titles: ["完整圆锥", "翻出底面", "拉开侧面", "完全展平"],
      notes: [
        "从顶点到底面圆周的斜线是母线。它和圆锥的高有什么区别？",
        "圆形底面绕切线翻出，橙色母线留下两条等长的切边。",
        "拖动展开程度。弧长始终等于底面周长，母线始终等于扇形半径。",
        "保持底面半径，增大圆锥高。母线变长，扇形的圆心角会怎样变？",
      ],
      flatPattern,
      initial: CONE_DEFAULT,
      compute: coneNet,
      load: async () => (await import("./cone-3d.ts")).ConeStage,
      explanation: (m) =>
        html`<p>
          由 ℓ² = r² + h² 得到母线长 ${m.slant.toFixed(2)} cm。扇形占整个圆的
          ${((m.radius / m.slant) * 100).toFixed(1)}%。
        </p>`,
      metrics: (m) => html`
        <div class="stats">
          <span>母线 ℓ · 圆心角</span
          ><strong data-angle
            >${m.slant.toFixed(2)} <small>cm</small> ·
            ${((m.sectorRad * 180) / Math.PI).toFixed(1)}°</strong
          >
        </div>
        <div class="stats">
          <span>弧长 2πr</span
          ><strong data-arc>${m.perimeter.toFixed(2)} <small>cm</small></strong>
        </div>
        <div class="stats">
          <span>侧面积 πrℓ</span
          ><strong data-side
            >${m.sideArea.toFixed(2)} <small>cm²</small></strong
          >
        </div>
        <div class="stats">
          <span>表面积 πr(ℓ+r)</span
          ><strong data-total
            >${m.totalArea.toFixed(2)} <small>cm²</small></strong
          >
        </div>
      `,
    });
  }
}
export function registerMathCone() {
  registerMathElement("edu-math-cone", MathConePanel);
}
