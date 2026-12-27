import { svg } from "lit";
import type { StraightWireFieldResult } from "./field.ts";

const CX = 315;
const CY = 280;
const PX_PER_METER = 48;
const PROBE_RADIUS = 9;

function arrowHead(
  tipX: number,
  tipY: number,
  dirX: number,
  dirY: number,
  size = 12,
) {
  const nx = -dirY;
  const ny = dirX;
  const baseX = tipX - dirX * size;
  const baseY = tipY - dirY * size;
  return `${tipX.toFixed(2)},${tipY.toFixed(2)} ${(baseX + nx * size * 0.48).toFixed(2)},${(baseY + ny * size * 0.48).toFixed(2)} ${(baseX - nx * size * 0.48).toFixed(2)},${(baseY - ny * size * 0.48).toFixed(2)}`;
}

/** 2D top-view fallback for the straight-wire magnetic field. */
export function renderStraightWire2D(res: StraightWireFieldResult) {
  const { currentA, distanceM, angleDeg, timeS } = res.params;
  const angleRad = (angleDeg * Math.PI) / 180;
  const hasCurrent = currentA > 0;
  const rPx = distanceM * PX_PER_METER;
  const probeX = CX + res.probeX * PX_PER_METER;
  const probeY = CY + res.probeZ * PX_PER_METER;
  const radialX = Math.cos(angleRad);
  const radialY = -Math.sin(angleRad);
  const fieldUnitX = hasCurrent ? res.fieldX / res.magnitudeT : 0;
  const fieldUnitY = hasCurrent ? res.fieldZ / res.magnitudeT : 0;

  const referenceRings = [1, 2, 3, 4].map((metres) => {
    const radius = metres * PX_PER_METER;
    return svg`<g>
      <circle
        cx=${CX}
        cy=${CY}
        r=${radius}
        fill="none"
        stroke="var(--_edu-muted)"
        stroke-opacity="${metres === 2 || metres === 4 ? 0.26 : 0.15}"
        stroke-width="${metres === 2 || metres === 4 ? 1.5 : 1.1}"
        stroke-dasharray="5 7"
      />
      <line
        x1=${CX + radius}
        y1=${CY}
        x2=${CX + radius + (metres % 2 === 0 ? 9 : 6)}
        y2=${CY}
        stroke="var(--_edu-muted)"
        stroke-opacity="0.52"
        stroke-width="1.4"
      />
      ${
        metres === 2 || metres === 4
          ? svg`<text
              x=${CX + radius + 13}
              y=${CY + 4}
              fill="var(--_edu-muted)"
              font-family="var(--_edu-mono)"
              font-size="11"
              opacity="0.78"
            >${metres} m</text>`
          : ""
      }
    </g>`;
  });

  const probeArrowLength = hasCurrent
    ? Math.max(42, Math.min(98, 42 + res.magnitudeUT * 20))
    : 0;
  const arrowOriginX = probeX + fieldUnitX * (PROBE_RADIUS + 11);
  const arrowOriginY = probeY + fieldUnitY * (PROBE_RADIUS + 11);
  const arrowTipX = arrowOriginX + fieldUnitX * probeArrowLength;
  const arrowTipY = arrowOriginY + fieldUnitY * probeArrowLength;
  const rightAngleA = {
    x: probeX - radialX * 15,
    y: probeY - radialY * 15,
  };
  const rightAngleB = {
    x: rightAngleA.x + fieldUnitX * 13,
    y: rightAngleA.y + fieldUnitY * 13,
  };
  const rightAngleC = {
    x: probeX + fieldUnitX * 13,
    y: probeY + fieldUnitY * 13,
  };

  const secondaryAngle = angleRad + Math.PI * 0.74;
  const secondaryX = CX + rPx * Math.cos(secondaryAngle);
  const secondaryY = CY - rPx * Math.sin(secondaryAngle);
  const secondaryDirX = res.currentSign * -Math.sin(secondaryAngle);
  const secondaryDirY = res.currentSign * -Math.cos(secondaryAngle);

  const formulaValue = `B = 0.200 × ${currentA.toFixed(1)} / ${distanceM.toFixed(1)} = ${res.magnitudeUT.toFixed(2)} μT`;
  const directionCopy = hasCurrent
    ? `方向：与该点半径垂直，沿圆周切线 · 俯视${res.circulationLabel}`
    : "电流为 0 A，导线周围这部分磁场消失";
  const currentSymbol = !hasCurrent
    ? "已断开"
    : res.params.direction === "up"
      ? "⊙ 向上"
      : "⊗ 向下";
  const statusCopy = hasCurrent
    ? "反例核验：只反转电流，B 的大小不变、方向相反"
    : "改变电流：B 与电流 I 成正比，电流为零时 B 为零";

  return svg`<svg
    class="fallback-svg"
    data-field-diagram
    data-field-sense=${res.circulation}
    data-field-active-current=${currentA.toFixed(1)}
    viewBox="0 0 1100 540"
    role="img"
    aria-label="直导线磁场俯视示意：电流 ${currentA.toFixed(1)} 安，距离 ${distanceM.toFixed(1)} 米，磁感应强度 ${res.magnitudeUT.toFixed(2)} 微特斯拉，${res.circulationLabel}"
  >
    <rect width="1100" height="540" fill="var(--_edu-stage)" />
    <g opacity="0.96">${referenceRings}</g>

    <g>
      <circle
        cx=${CX}
        cy=${CY}
        r=${rPx}
        fill="none"
        stroke=${hasCurrent ? "var(--_edu-accent-text)" : "var(--_edu-muted)"}
        stroke-opacity=${hasCurrent ? 0.92 : 0.38}
        stroke-width="3.2"
        stroke-dasharray=${hasCurrent ? "none" : "6 7"}
      />
      ${
        hasCurrent
          ? svg`<polygon
              points=${arrowHead(
                secondaryX + secondaryDirX * 14,
                secondaryY + secondaryDirY * 14,
                secondaryDirX,
                secondaryDirY,
                15,
              )}
              fill="var(--_edu-accent-text)"
            />`
          : ""
      }
    </g>

    <line
      x1=${CX}
      y1=${CY}
      x2=${probeX}
      y2=${probeY}
      stroke="var(--_edu-muted)"
      stroke-opacity="0.82"
      stroke-width="2"
      stroke-dasharray="8 7"
    />
    <text
      x=${CX}
      y="520"
      fill="var(--_edu-muted)"
      font-family="var(--_edu-mono)"
      font-size="14"
      text-anchor="middle"
    >r = ${distanceM.toFixed(1)} m</text>

    ${
      hasCurrent
        ? svg`<g data-field-tangent>
            <line
              x1=${arrowOriginX}
              y1=${arrowOriginY}
              x2=${arrowTipX}
              y2=${arrowTipY}
              stroke="var(--_edu-accent-text)"
              stroke-width="4.5"
              stroke-linecap="round"
            />
            <polygon
              points=${arrowHead(
                arrowTipX + fieldUnitX * 10,
                arrowTipY + fieldUnitY * 10,
                fieldUnitX,
                fieldUnitY,
                15,
              )}
              fill="var(--_edu-accent-text)"
            />
            <path
              d="M${rightAngleA.x.toFixed(2)} ${rightAngleA.y.toFixed(2)} L${rightAngleB.x.toFixed(2)} ${rightAngleB.y.toFixed(2)} L${rightAngleC.x.toFixed(2)} ${rightAngleC.y.toFixed(2)}"
              fill="none"
              stroke="var(--_edu-accent-text)"
              stroke-opacity="0.7"
              stroke-width="1.5"
            />
          </g>`
        : ""
    }

    <g>
      <circle
        cx=${CX}
        cy=${CY}
        r="12"
        fill="var(--_edu-control-bg)"
        stroke="var(--_edu-warn)"
        stroke-width="2.5"
      />
      ${
        !hasCurrent
          ? ""
          : res.params.direction === "up"
            ? svg`<circle cx=${CX} cy=${CY} r="4" fill="var(--_edu-warn)" />`
            : svg`<path
              d="M${CX - 5} ${CY - 5} L${CX + 5} ${CY + 5} M${CX + 5} ${CY - 5} L${CX - 5} ${CY + 5}"
              stroke="var(--_edu-warn)"
              stroke-width="3.6"
              stroke-linecap="round"
            />`
      }
    </g>

    <g data-field-probe>
      <circle
        cx=${probeX}
        cy=${probeY}
        r=${PROBE_RADIUS + 7}
        fill="var(--_edu-accent-text)"
        fill-opacity=${hasCurrent ? "0.12" : "0.04"}
      />
      <circle
        cx=${probeX}
        cy=${probeY}
        r=${PROBE_RADIUS}
        fill="var(--_edu-accent-text)"
        stroke="var(--_edu-stage-fg)"
        stroke-opacity="0.82"
        stroke-width="1.8"
      />
      <circle
        cx=${probeX - 3}
        cy=${probeY - 3}
        r="2.6"
        fill="var(--_edu-stage-fg)"
        fill-opacity="0.48"
      />
    </g>

    <text
      x=${CX}
      y="27"
      text-anchor="middle"
      fill="var(--_edu-stage-fg)"
      font-family="var(--_edu-font)"
      font-size="18"
      font-weight="700"
    >俯视截面 · 沿导线向下看</text>
    <text
      x=${CX}
      y="53"
      text-anchor="middle"
      fill="var(--_edu-muted)"
      font-family="var(--_edu-font)"
      font-size="14"
    >导线电流 ${currentSymbol}　φ = ${angleDeg.toFixed(0)}°　t = ${timeS.toFixed(2)} s</text>

    <line
      x1="588"
      y1="34"
      x2="588"
      y2="506"
      stroke="var(--_edu-border)"
      stroke-width="1"
    />

    <g font-family="var(--_edu-font)">
      <text
        x="616"
        y="58"
        fill="var(--_edu-stage-fg)"
        font-size="25"
        font-weight="750"
      >长直导线磁场</text>
      <text x="616" y="84" fill="var(--_edu-muted)" font-size="13.5">
        理想无限长直导线 · 真空/空气近似 · 忽略背景磁场
      </text>

      <rect
        x="616"
        y="108"
        width="440"
        height="76"
        rx="12"
        fill="var(--_edu-control-bg)"
        stroke="var(--_edu-border)"
      />
      <text
        x="636"
        y="138"
        fill="var(--_edu-accent-text)"
        font-size="21"
        font-weight="700"
      >B = μ₀ I / (2πr)</text>
      <text
        x="636"
        y="164"
        fill="var(--_edu-muted)"
        font-family="var(--_edu-mono)"
        font-size="13.5"
      >${formulaValue}</text>

      <g font-size="15">
        <text x="622" y="224" fill="var(--_edu-muted)">电流 I</text>
        <text x="1046" y="224" text-anchor="end" fill="var(--_edu-stage-fg)" font-weight="650">
          ${currentA.toFixed(1)} A · ${res.directionLabel}
        </text>
        <line x1="622" y1="240" x2="1048" y2="240" stroke="var(--_edu-border)" />
        <text x="622" y="270" fill="var(--_edu-muted)">测点距离 r</text>
        <text x="1046" y="270" text-anchor="end" fill="var(--_edu-stage-fg)" font-weight="650">
          ${distanceM.toFixed(1)} m
        </text>
        <line x1="622" y1="286" x2="1048" y2="286" stroke="var(--_edu-border)" />
        <text x="622" y="316" fill="var(--_edu-muted)">测点方位 φ</text>
        <text x="1046" y="316" text-anchor="end" fill="var(--_edu-stage-fg)" font-weight="650">
          ${angleDeg.toFixed(0)}°
        </text>
      </g>

      <rect
        x="616"
        y="342"
        width="440"
        height="126"
        rx="12"
        fill="var(--_edu-accent-soft)"
        stroke="var(--_edu-accent)"
      />
      <text x="636" y="368" fill="var(--_edu-muted)" font-size="13.5">
        测点磁感应强度
      </text>
      <text
        x="636"
        y="414"
        fill="var(--_edu-accent-text)"
        font-family="var(--_edu-mono)"
        font-size="35"
        font-weight="750"
      >${res.magnitudeUT.toFixed(2)} μT</text>
      <text x="636" y="447" fill="var(--_edu-stage-fg)" font-size="14">
        ${directionCopy}
      </text>

      <text x="616" y="496" fill="var(--_edu-accent-text)" font-size="14" font-weight="650">
        ${statusCopy}
      </text>
      <text x="616" y="520" fill="var(--_edu-muted)" font-size="13.5">
        右手螺旋：拇指指向常规电流方向，四指弯曲方向就是磁感线环绕方向。
      </text>
    </g>
  </svg>`;
}
