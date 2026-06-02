import { useRef, useEffect, useCallback, useState } from "react";
import type { VariantRecord } from "../../../shared/types.js";

const TRACK_HEIGHT = 60;
const SV_BAR_HEIGHT = 20;
const SV_BAR_Y = 4;
const MAX_SV_VISUAL_WIDTH = 20000;

const SIGNIFICANCE_COLORS: Record<string, string> = {
  Pathogenic: "#F87171",
  "Likely pathogenic": "#FB923C",
  Uncertain: "#FBBF24",
  "Likely benign": "#A3E635",
  Benign: "#4ADE80",
};

const SV_TYPE_COLORS: Record<string, string> = {
  DEL: "#F87171",
  DUP: "#60A5FA",
  INS: "#A78BFA",
  INV: "#FBBF24",
  BND: "#F472B6",
  CNV: "#34D399",
};

function getSignificance(variant: VariantRecord): string {
  const clnsig = variant.info?.CLNSIG || variant.info?.clnsig || "";
  if (!clnsig) return "unknown";
  const lower = clnsig.toLowerCase();
  if (lower.includes("pathogenic") && !lower.includes("likely") && !lower.includes("benign")) return "Pathogenic";
  if (lower.includes("likely pathogenic")) return "Likely pathogenic";
  if (lower.includes("uncertain") || lower.includes("vus")) return "Uncertain";
  if (lower.includes("likely benign")) return "Likely benign";
  if (lower.includes("benign")) return "Benign";
  return "unknown";
}

function isIndel(ref: string, alt: string[]): boolean {
  return ref.length > 1 || alt.some((a) => a.length > 1);
}

function getSVEnd(variant: VariantRecord): number | null {
  const end = variant.info?.END || variant.info?.end || null;
  if (end !== null) {
    const parsed = parseInt(end, 10);
    if (!isNaN(parsed) && parsed > variant.pos) return parsed;
  }
  return null;
}

function getSVType(variant: VariantRecord): string | null {
  const svtype = variant.info?.SVTYPE || variant.info?.svtype || null;
  if (svtype) return svtype.toUpperCase();
  if (variant.alt.some((a) => a.startsWith("<") && a.endsWith(">"))) {
    const inner = variant.alt.find((a) => a.startsWith("<") && a.endsWith(">"));
    if (inner) return inner.slice(1, -1).toUpperCase();
  }
  return null;
}

function isStructuralVariant(variant: VariantRecord): boolean {
  if (getSVType(variant)) return true;
  const svEnd = getSVEnd(variant);
  if (svEnd && svEnd - variant.pos > 50) return true;
  if (variant.alt.some((a) => a.startsWith("<") && a.endsWith(">"))) return true;
  return false;
}

function formatBp(bp: number): string {
  if (bp >= 1_000_000) return `${(bp / 1_000_000).toFixed(1)}Mb`;
  if (bp >= 1_000) return `${(bp / 1_000).toFixed(1)}kb`;
  return `${bp}bp`;
}

interface VariantsTrackProps {
  width: number;
  chrom: string;
  start: number;
  end: number;
  data: VariantRecord[];
  onVariantClick?: (variant: VariantRecord) => void;
}

export default function VariantsTrack({
  width,
  chrom,
  start,
  end,
  data,
  onVariantClick,
}: VariantsTrackProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number>(0);
  const [hoveredVariant, setHoveredVariant] = useState<VariantRecord | null>(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = TRACK_HEIGHT * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${TRACK_HEIGHT}px`;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, TRACK_HEIGHT);

    ctx.fillStyle = "#0A0F1C";
    ctx.fillRect(0, 0, width, TRACK_HEIGHT);

    const range = end - start;
    const snvMidY = TRACK_HEIGHT / 2 + SV_BAR_HEIGHT / 2;

    for (const variant of data) {
      const svType = getSVType(variant);
      const svEnd = getSVEnd(variant);
      const isSV = isStructuralVariant(variant);

      if (isSV && svEnd) {
        const xStart = Math.max(((variant.pos - start) / range) * width, 0);
        const xEnd = Math.min(((svEnd - start) / range) * width, width);
        const svWidth = Math.min(xEnd - xStart, MAX_SV_VISUAL_WIDTH);

        if (svWidth < 1 || xEnd < 0 || xStart > width) continue;

        const color = SV_TYPE_COLORS[svType || ""] || "#6B7280";
        const isHovered = hoveredVariant?.pos === variant.pos && hoveredVariant?.ref === variant.ref;

        ctx.save();

        if (isHovered) {
          ctx.shadowColor = color;
          ctx.shadowBlur = 8;
        }

        ctx.fillStyle = color + "40";
        ctx.beginPath();
        ctx.roundRect(xStart, SV_BAR_Y, svWidth, SV_BAR_HEIGHT, 3);
        ctx.fill();

        ctx.fillStyle = color + "80";
        ctx.beginPath();
        ctx.roundRect(xStart, SV_BAR_Y, svWidth, SV_BAR_HEIGHT, 3);
        ctx.fill();

        ctx.strokeStyle = color;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(xStart, SV_BAR_Y, svWidth, SV_BAR_HEIGHT, 3);
        ctx.stroke();

        if (svWidth > 40) {
          ctx.fillStyle = "#E2E8F0";
          ctx.font = "10px JetBrains Mono";
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          const label = `${svType || "SV"} ${formatBp(svEnd - variant.pos)}`;
          const maxLabelWidth = svWidth - 8;
          ctx.fillText(label, xStart + 4, SV_BAR_Y + SV_BAR_HEIGHT / 2, maxLabelWidth);
        }

        if (isHovered) {
          ctx.strokeStyle = color;
          ctx.lineWidth = 1;
          ctx.globalAlpha = 0.3;
          ctx.beginPath();
          ctx.moveTo(xStart, SV_BAR_Y + SV_BAR_HEIGHT);
          ctx.lineTo(xStart, TRACK_HEIGHT);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(xStart + svWidth, SV_BAR_Y + SV_BAR_HEIGHT);
          ctx.lineTo(xStart + svWidth, TRACK_HEIGHT);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        ctx.restore();
      } else {
        const x = ((variant.pos - start) / range) * width;
        if (x < -10 || x > width + 10) continue;

        const sig = getSignificance(variant);
        const color = SIGNIFICANCE_COLORS[sig] || "#6B7280";
        const indel = isIndel(variant.ref, variant.alt);
        const isHovered = hoveredVariant?.pos === variant.pos && hoveredVariant?.ref === variant.ref;

        ctx.save();

        if (isHovered) {
          ctx.shadowColor = color;
          ctx.shadowBlur = 12;
        }

        ctx.fillStyle = color;

        if (indel) {
          ctx.beginPath();
          ctx.moveTo(x, snvMidY - 10);
          ctx.lineTo(x - 7, snvMidY + 6);
          ctx.lineTo(x + 7, snvMidY + 6);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.moveTo(x, snvMidY - 10);
          ctx.lineTo(x - 7, snvMidY);
          ctx.lineTo(x, snvMidY + 10);
          ctx.lineTo(x + 7, snvMidY);
          ctx.closePath();
          ctx.fill();
        }

        if (isHovered) {
          ctx.strokeStyle = color;
          ctx.lineWidth = 1;
          ctx.globalAlpha = 0.5;
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, TRACK_HEIGHT);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        ctx.restore();
      }
    }
  }, [width, chrom, start, end, data, hoveredVariant]);

  useEffect(() => {
    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafRef.current);
  }, [draw]);

  useEffect(() => {
    const handleResize = () => {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(draw);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [draw]);

  const findVariantAtPos = useCallback(
    (clientX: number, clientY: number): VariantRecord | null => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      const range = end - start;

      for (const v of data) {
        const svEnd = getSVEnd(v);
        if (svEnd && isStructuralVariant(v)) {
          const xStart = ((v.pos - start) / range) * width;
          const xEnd = ((svEnd - start) / range) * width;
          if (x >= xStart && x <= xEnd && y >= SV_BAR_Y && y <= SV_BAR_Y + SV_BAR_HEIGHT) {
            return v;
          }
        } else {
          const vx = ((v.pos - start) / range) * width;
          if (Math.abs(vx - x) < 10 && y >= TRACK_HEIGHT / 2 - 10) {
            return v;
          }
        }
      }
      return null;
    },
    [width, start, end, data]
  );

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    setMousePos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    const v = findVariantAtPos(e.clientX, e.clientY);
    setHoveredVariant(v);
  };

  const handleMouseLeave = () => setHoveredVariant(null);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const v = findVariantAtPos(e.clientX, e.clientY);
    if (v && onVariantClick) onVariantClick(v);
  };

  return (
    <div className="relative">
      <canvas
        ref={canvasRef}
        className="block cursor-pointer"
        style={{ width, height: TRACK_HEIGHT }}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onClick={handleClick}
      />
      {hoveredVariant && (
        <div
          className="absolute bg-genome-surface border border-genome-border rounded px-2 py-1 text-xs font-mono pointer-events-none z-10 whitespace-nowrap"
          style={{
            left: Math.min(mousePos.x + 8, width - 240),
            top: 4,
          }}
        >
          <span className="text-tech-blue">
            {hoveredVariant.id || "rs?"}
          </span>
          <span className="text-gray-400 mx-1">|</span>
          <span className="text-bio-green">{hoveredVariant.ref}</span>
          <span className="text-gray-400">→</span>
          <span className="text-base-t">{hoveredVariant.alt.join(",")}</span>
          {isStructuralVariant(hoveredVariant) && getSVEnd(hoveredVariant) && (
            <>
              <span className="text-gray-400 mx-1">|</span>
              <span className="text-purple-400">
                {getSVType(hoveredVariant) || "SV"} {formatBp((getSVEnd(hoveredVariant) || 0) - hoveredVariant.pos)}
              </span>
            </>
          )}
        </div>
      )}
    </div>
  );
}
