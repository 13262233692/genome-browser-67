import { useRef, useEffect, useCallback, useState } from "react";
import type { PedigreeAnalysis, PedigreeMember, InheritanceMode } from "../../../shared/types.js";

const MODE_LABELS: Record<InheritanceMode, string> = {
  autosomal_dominant: "Autosomal Dominant",
  autosomal_recessive: "Autosomal Recessive",
  x_linked_dominant: "X-Linked Dominant",
  x_linked_recessive: "X-Linked Recessive",
  de_novo: "De Novo",
  compound_heterozygous: "Compound Heterozygous",
};

const MODE_COLORS: Record<InheritanceMode, string> = {
  autosomal_dominant: "#F87171",
  autosomal_recessive: "#60A5FA",
  x_linked_dominant: "#A78BFA",
  x_linked_recessive: "#F472B6",
  de_novo: "#FBBF24",
  compound_heterozygous: "#34D399",
};

const MODE_SHORT: Record<InheritanceMode, string> = {
  autosomal_dominant: "AD",
  autosomal_recessive: "AR",
  x_linked_dominant: "XLD",
  x_linked_recessive: "XLR",
  de_novo: "DN",
  compound_heterozygous: "CH",
};

const PERSON_W = 30;
const PERSON_H = 30;
const H_SPACING = 80;
const V_SPACING = 70;
const COUPLE_GAP = 10;

interface PedigreeViewProps {
  data: PedigreeAnalysis | null;
  loading?: boolean;
}

interface LayoutNode {
  member: PedigreeMember;
  x: number;
  y: number;
  row: number;
}

function layoutPedigree(members: PedigreeMember[]): LayoutNode[] {
  if (members.length === 0) return [];

  const founders = members.filter(
    (m) => !m.fatherId && !m.motherId
  );
  const children = members.filter((m) => m.fatherId || m.motherId);

  const nodes: LayoutNode[] = [];
  let currentX = 40;

  const founderPairs: LayoutNode[][] = [];
  let i = 0;
  while (i < founders.length) {
    const pair: LayoutNode[] = [];
    const f1 = founders[i];
    pair.push({ member: f1, x: currentX, y: 30, row: 0 });
    currentX += PERSON_W + COUPLE_GAP;

    if (i + 1 < founders.length) {
      const f2 = founders[i + 1];
      pair.push({ member: f2, x: currentX, y: 30, row: 0 });
      currentX += PERSON_W + H_SPACING;
      i += 2;
    } else {
      currentX += H_SPACING;
      i += 1;
    }
    founderPairs.push(pair);
  }

  for (const pair of founderPairs) {
    nodes.push(...pair);
  }

  const childY = 30 + V_SPACING;
  let childX = 40;

  for (const child of children) {
    nodes.push({ member: child, x: childX, y: childY, row: 1 });
    childX += PERSON_W + H_SPACING;
  }

  if (children.length > 0 && founderPairs.length > 0) {
    const coupleCenter = founderPairs[0].length === 2
      ? (founderPairs[0][0].x + founderPairs[0][1].x + PERSON_W) / 2
      : founderPairs[0][0].x + PERSON_W / 2;
    const childrenSpan = children.length * (PERSON_W + H_SPACING) - H_SPACING;
    const childrenStart = coupleCenter - childrenSpan / 2;

    for (let j = 0; j < nodes.length; j++) {
      if (nodes[j].row === 1) {
        nodes[j] = { ...nodes[j], x: childrenStart + j * (PERSON_W + H_SPACING) - (nodes.filter(n => n.row === 0).length * (PERSON_W + H_SPACING)) };
      }
    }

    let childIdx = 0;
    for (let j = 0; j < nodes.length; j++) {
      if (nodes[j].row === 1) {
        nodes[j] = { ...nodes[j], x: childrenStart + childIdx * (PERSON_W + H_SPACING) };
        childIdx++;
      }
    }
  }

  return nodes;
}

export default function PedigreeView({ data, loading }: PedigreeViewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number>(0);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !data) return;

    const nodes = layoutPedigree(data.pedigree);
    if (nodes.length === 0) return;

    const maxX = Math.max(...nodes.map((n) => n.x)) + PERSON_W + 40;
    const maxY = Math.max(...nodes.map((n) => n.y)) + PERSON_H + 40;
    const totalWidth = Math.max(maxX, 300);
    const totalHeight = Math.max(maxY, 200);

    const dpr = window.devicePixelRatio || 1;
    canvas.width = totalWidth * dpr;
    canvas.height = totalHeight * dpr;
    canvas.style.width = `${totalWidth}px`;
    canvas.style.height = `${totalHeight}px`;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, totalWidth, totalHeight);

    ctx.fillStyle = "#0A0F1C";
    ctx.fillRect(0, 0, totalWidth, totalHeight);

    const nodeMap = new Map<string, LayoutNode>();
    for (const node of nodes) {
      nodeMap.set(node.member.id, node);
    }

    for (const node of nodes) {
      const m = node.member;
      if (m.fatherId) {
        const parent = nodeMap.get(m.fatherId);
        if (parent) {
          const fromX = parent.x + PERSON_W / 2;
          const fromY = parent.y + PERSON_H;
          const toX = node.x + PERSON_W / 2;
          const toY = node.y;
          const midY = (fromY + toY) / 2;

          ctx.strokeStyle = "#374151";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(fromX, fromY);
          ctx.lineTo(fromX, midY);
          ctx.lineTo(toX, midY);
          ctx.lineTo(toX, toY);
          ctx.stroke();
        }
      }

      if (m.motherId) {
        const parent = nodeMap.get(m.motherId);
        if (parent) {
          const fromX = parent.x + PERSON_W / 2;
          const fromY = parent.y + PERSON_H;
          const toX = node.x + PERSON_W / 2;
          const toY = node.y;
          const midY = (fromY + toY) / 2;

          ctx.strokeStyle = "#374151";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(fromX, fromY);
          ctx.lineTo(fromX, midY);
          ctx.lineTo(toX, midY);
          ctx.lineTo(toX, toY);
          ctx.stroke();
        }
      }
    }

    for (let i = 0; i < nodes.length - 1; i++) {
      const n1 = nodes[i];
      const n2 = nodes[i + 1];
      if (n1.row === 0 && n2.row === 0) {
        const f1 = data.pedigree.find((m) => m.id === n1.member.id);
        const f2 = data.pedigree.find((m) => m.id === n2.member.id);
        if (f1 && f2 && !f1.fatherId && !f1.motherId && !f2.fatherId && !f2.motherId) {
          const hasChild = data.pedigree.some(
            (c) => c.fatherId === f1.id && c.motherId === f2.id
          ) || data.pedigree.some(
            (c) => c.fatherId === f2.id && c.motherId === f1.id
          );
          if (hasChild) {
            ctx.strokeStyle = "#6B7280";
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(n1.x + PERSON_W, n1.y + PERSON_H / 2);
            ctx.lineTo(n2.x, n2.y + PERSON_H / 2);
            ctx.stroke();
          }
        }
      }
    }

    for (const node of nodes) {
      const m = node.member;
      const cx = node.x + PERSON_W / 2;
      const cy = node.y + PERSON_H / 2;

      const isMale = m.sex === "male";
      const isAffected = m.affected === "affected";

      if (isAffected) {
        ctx.fillStyle = "rgba(248, 113, 113, 0.15)";
        if (isMale) {
          ctx.fillRect(node.x - 2, node.y - 2, PERSON_W + 4, PERSON_H + 4);
        } else {
          ctx.beginPath();
          ctx.arc(cx, cy, PERSON_W / 2 + 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.strokeStyle = isAffected ? "#F87171" : "#6B7280";
      ctx.lineWidth = 1.5;

      if (isMale) {
        ctx.fillStyle = isAffected ? "#3B1111" : "#111827";
        ctx.fillRect(node.x, node.y, PERSON_W, PERSON_H);
        ctx.strokeRect(node.x, node.y, PERSON_W, PERSON_H);
      } else {
        ctx.fillStyle = isAffected ? "#3B1111" : "#111827";
        ctx.beginPath();
        ctx.arc(cx, cy, PERSON_W / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(cx, cy, PERSON_W / 2, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = isAffected ? "#FCA5A5" : "#94A3B8";
      ctx.font = "9px JetBrains Mono";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      const label = m.id.length > 8 ? m.id.substring(0, 7) + ".." : m.id;
      ctx.fillText(label, cx, node.y + PERSON_H + 4);

      if (m.sex !== "unknown") {
        const sexSymbol = m.sex === "male" ? "♂" : "♀";
        ctx.fillStyle = "#64748B";
        ctx.font = "10px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(sexSymbol, cx, cy);
      }
    }
  }, [data]);

  useEffect(() => {
    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafRef.current);
  }, [draw]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8 text-gray-500 text-xs font-mono">
        Analyzing pedigree...
      </div>
    );
  }

  if (!data || data.pedigree.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-gray-500">
        <p className="font-sans text-sm">No pedigree data</p>
        <p className="font-mono text-xs mt-1 text-gray-600">
          Upload a multi-sample VCF to analyze inheritance
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="overflow-auto" style={{ maxHeight: 250 }}>
        <canvas ref={canvasRef} className="block" />
      </div>

      <div className="px-3 pb-2 space-y-2">
        <div>
          <span className="text-[10px] font-sans font-medium text-gray-500 uppercase tracking-wider">
            Compatible Inheritance Modes
          </span>
          {data.compatibleModes.length === 0 ? (
            <p className="text-xs text-gray-600 font-mono mt-1">
              No compatible modes found for current variants
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5 mt-1">
              {data.compatibleModes.map((mode) => (
                <span
                  key={mode}
                  className="text-[10px] font-mono font-bold px-2 py-0.5 rounded border"
                  style={{
                    color: MODE_COLORS[mode],
                    borderColor: MODE_COLORS[mode] + "40",
                    background: MODE_COLORS[mode] + "10",
                  }}
                >
                  {MODE_SHORT[mode]} — {MODE_LABELS[mode]}
                </span>
              ))}
            </div>
          )}
        </div>

        {data.segregation.length > 0 && (
          <div>
            <span className="text-[10px] font-sans font-medium text-gray-500 uppercase tracking-wider">
              Variant Segregation
            </span>
            <div className="mt-1 space-y-1 max-h-40 overflow-y-auto">
              {data.segregation.slice(0, 50).map((seg, i) => (
                <div
                  key={i}
                  className="flex items-center gap-2 text-[10px] font-mono px-2 py-1 bg-genome-dark rounded border border-genome-border"
                >
                  <span
                    className="w-5 h-5 rounded flex items-center justify-center text-[8px] font-bold"
                    style={{
                      background: MODE_COLORS[seg.mode] + "20",
                      color: MODE_COLORS[seg.mode],
                      border: `1px solid ${MODE_COLORS[seg.mode]}40`,
                    }}
                  >
                    {MODE_SHORT[seg.mode]}
                  </span>
                  <span className="text-gray-400">
                    {seg.variant.pos.toLocaleString()} {seg.variant.ref}&gt;{seg.variant.alt.join(",")}
                  </span>
                  <span className={seg.consistent ? "text-bio-green" : "text-red-400"}>
                    {seg.consistent ? "✓" : "✗"}
                  </span>
                  <span className="text-gray-600 truncate max-w-[200px]">
                    {seg.reason}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
