import { svg } from "lit";

export interface VisualNode {
  id: string;
  label: string;
  x: number;
  y: number;
  shape?: "circle" | "diamond" | "rect";
}

export interface VisualEdge {
  id: string;
  from: string;
  to: string;
  label: string;
  broken?: boolean;
}

export interface GraphRenderOptions {
  nodes: VisualNode[];
  edges: VisualEdge[];
  activeNodeId?: string | null;
  visitedNodeIds?: Set<string>;
  activeEdgeId?: string | null;
  pathEdgeIds?: Set<string>;
  selectedEdgeId?: string | null;
  markerId?: string;
  onEdgeClick?: (edgeId: string) => void;
  onNodeClick?: (nodeId: string) => void;
}

export function renderGraphSvg(opts: GraphRenderOptions) {
  const byId = new Map(opts.nodes.map((n) => [n.id, n]));
  const markerId = opts.markerId ?? "edu-graph-arrow";

  return svg`
    <defs>
      <marker id=${markerId} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--_edu-muted)" />
      </marker>
    </defs>
    ${opts.edges.map((e) => {
      const a = byId.get(e.from);
      const b = byId.get(e.to);
      if (!a || !b) return "";
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      const x1 = a.x + ux * 24;
      const y1 = a.y + uy * 24;
      const x2 = b.x - ux * 26;
      const y2 = b.y - uy * 26;
      const mx = (x1 + x2) / 2 - uy * 12;
      const my = (y1 + y2) / 2 + ux * 12;
      const isPath = opts.pathEdgeIds?.has(e.id);
      const isActive = opts.activeEdgeId === e.id;
      const isSelected = opts.selectedEdgeId === e.id;
      const stroke = e.broken
        ? "var(--_edu-muted)"
        : isPath
          ? "var(--_edu-accent-bright)"
          : isActive
            ? "var(--_edu-compare)"
            : isSelected
              ? "var(--_edu-range)"
              : "var(--_edu-muted)";
      return svg`
        <g
          class="graph-edge"
          data-edge-id=${e.id}
          style="cursor:${opts.onEdgeClick ? "pointer" : "default"}"
          @click=${() => opts.onEdgeClick?.(e.id)}
        >
          <line
            x1=${x1}
            y1=${y1}
            x2=${x2}
            y2=${y2}
            stroke=${stroke}
            stroke-width=${isPath || isActive ? 3.5 : isSelected ? 2.8 : 2}
            stroke-dasharray=${e.broken ? "5 5" : "none"}
            marker-end="url(#${markerId})"
          />
          ${isActive && !e.broken ? svg`<circle class="edge-pulse" r="5" fill="var(--_edu-compare)"
            cx=${x2} cy=${y2} pointer-events="none"
            style="--dx:${x1-x2}px;--dy:${y1-y2}px" />` : ""}
          <rect
            x=${mx - 18}
            y=${my - 10}
            width="36"
            height="20"
            rx="6"
            fill=${isSelected ? "var(--_edu-accent)" : "var(--_edu-stage)"}
            stroke=${stroke}
            stroke-width="1"
          />
          <text
            x=${mx}
            y=${my + 4}
            fill="var(--_edu-stage-fg)"
            font-size="11"
            text-anchor="middle"
            pointer-events="none"
          >
            ${e.broken ? "断路" : e.label}
          </text>
        </g>
      `;
    })}
    ${opts.nodes.map((n) => {
      const isActive = opts.activeNodeId === n.id;
      const isVisited = opts.visitedNodeIds?.has(n.id);
      const fill = isActive ? "var(--_edu-compare)" : isVisited ? "var(--_edu-accent-bright)" : "var(--_edu-surface-alt)";
      const stroke = isActive || isVisited ? "var(--_edu-stage-fg)" : "var(--_edu-muted)";
      const textFill = isActive || isVisited ? "var(--_edu-on-accent)" : "var(--_edu-stage-fg)";
      const shape = n.shape ?? "circle";
      return svg`
        <g
          class="graph-node"
          data-node-id=${n.id}
          style="cursor:${opts.onNodeClick ? "pointer" : "default"}"
          @click=${() => opts.onNodeClick?.(n.id)}
        >
          ${shape === "diamond"
            ? svg`<polygon points="${n.x},${n.y - 24} ${n.x + 30},${n.y} ${n.x},${n.y + 24} ${n.x - 30},${n.y}" fill=${fill} stroke=${stroke} stroke-width="2" />`
            : shape === "rect"
              ? svg`<rect x=${n.x - 36} y=${n.y - 18} width="72" height="36" rx="8" fill=${fill} stroke=${stroke} stroke-width="2" />`
              : svg`<circle cx=${n.x} cy=${n.y} r="22" fill=${fill} stroke=${stroke} stroke-width="2" />`}
          <text
            x=${n.x}
            y=${n.y + 4}
            fill=${textFill}
            font-size="12"
            font-weight="700"
            text-anchor="middle"
            pointer-events="none"
          >
            ${n.label}
          </text>
        </g>
      `;
    })}
  `;
}
