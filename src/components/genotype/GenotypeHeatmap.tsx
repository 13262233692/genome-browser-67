import { useRef, useEffect, useCallback, useState } from "react";
import type { GenotypeMatrix, Genotype } from "../../../shared/types.js";

const CELL_SIZE = 28;
const LABEL_WIDTH = 90;
const HEADER_HEIGHT = 60;
const MAX_VISIBLE_VARIANTS = 200;

const GT_COLORS: Record<string, string> = {
  "0/0": "#1a3a1a",
  "0/1": "#2a4a6a",
  "1/0": "#2a4a6a",
  "1/1": "#6a1a1a",
  "./.": "#1a1a1a",
};

const GT_BORDER_COLORS: Record<string, string> = {
  "0/0": "#4ADE80",
  "0/1": "#60A5FA",
  "1/0": "#60A5FA",
  "1/1": "#F87171",
  "./.": "#374151",
};

const GT_TEXT_COLORS: Record<string, string> = {
  "0/0": "#4ADE80",
  "0/1": "#60A5FA",
  "1/0": "#60A5FA",
  "1/1": "#F87171",
  "./.": "#4B5563",
};

function getGTColor(gt: Genotype): string {
  return GT_COLORS[gt] || "#2a3a2a";
}

function getGTBorderColor(gt: Genotype): string {
  return GT_BORDER_COLORS[gt] || "#6B7280";
}

function getGTTextColor(gt: Genotype): string {
  return GT_TEXT_COLORS[gt] || "#6B7280";
}

function hasAlt(gt: Genotype): boolean {
  return gt === "0/1" || gt === "1/0" || gt === "1/1";
}

interface GenotypeHeatmapProps {
  data: GenotypeMatrix | null;
  loading?: boolean;
  onVariantSelect?: (pos: number, ref: string, alt: string[]) => void;
}

export default function GenotypeHeatmap({ data, loading, onVariantSelect }: GenotypeHeatmapProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number>(0);
  const [hoveredCell, setHoveredCell] = useState<{ row: number; col: number } | null>(null);
  const [tooltip, setTooltip] = useState<{ x: number; y: number; text: string } | null>(null);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !data) return;

    const visibleVariants = data.variants.slice(0, MAX_VISIBLE_VARIANTS);
    const totalWidth = LABEL_WIDTH + data.sampleIds.length * CELL_SIZE;
    const totalHeight = HEADER_HEIGHT + visibleVariants.length * CELL_SIZE;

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

    for (let col = 0; col < data.sampleIds.length; col++) {
      const x = LABEL_WIDTH + col * CELL_SIZE;
      const isEven = col % 2 === 0;

      ctx.save();
      ctx.translate(x + CELL_SIZE / 2, HEADER_HEIGHT - 4);
      ctx.rotate(-Math.PI / 4);
      ctx.fillStyle = isEven ? "#94A3B8" : "#64748B";
      ctx.font = "10px JetBrains Mono";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      const label = data.sampleIds[col].length > 12
        ? data.sampleIds[col].substring(0, 10) + ".."
        : data.sampleIds[col];
      ctx.fillText(label, 0, 0);
      ctx.restore();
    }

    for (let row = 0; row < visibleVariants.length; row++) {
      const variant = visibleVariants[row];
      const y = HEADER_HEIGHT + row * CELL_SIZE;

      ctx.fillStyle = "#64748B";
      ctx.font = "9px JetBrains Mono";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      const posLabel = variant.pos.toLocaleString();
      const changeLabel = `${variant.ref}>${variant.alt[0] || "."}`;
      ctx.fillText(posLabel, LABEL_WIDTH - 24, y + CELL_SIZE / 2);

      ctx.fillStyle = "#4ADE80";
      ctx.font = "8px JetBrains Mono";
      ctx.textAlign = "right";
      ctx.fillText(changeLabel, LABEL_WIDTH - 2, y + CELL_SIZE / 2);

      for (let col = 0; col < data.sampleIds.length; col++) {
        const gt = variant.genotypes[col] || "./.";
        const x = LABEL_WIDTH + col * CELL_SIZE;

        const isHovered = hoveredCell?.row === row && hoveredCell?.col === col;

        ctx.fillStyle = getGTColor(gt);
        ctx.fillRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2);

        if (isHovered) {
          ctx.strokeStyle = "#00D4FF";
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2);
        } else {
          ctx.strokeStyle = getGTBorderColor(gt) + "40";
          ctx.lineWidth = 0.5;
          ctx.strokeRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2);
        }

        if (hasAlt(gt)) {
          ctx.fillStyle = getGTTextColor(gt);
          ctx.font = "bold 9px JetBrains Mono";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(gt === "1/1" ? "●" : "◐", x + CELL_SIZE / 2, y + CELL_SIZE / 2);
        }
      }
    }

    if (visibleVariants.length > 0) {
      ctx.strokeStyle = "#1E293B";
      ctx.lineWidth = 0.5;
      for (let row = 0; row <= visibleVariants.length; row++) {
        const y = HEADER_HEIGHT + row * CELL_SIZE;
        ctx.beginPath();
        ctx.moveTo(LABEL_WIDTH, y);
        ctx.lineTo(totalWidth, y);
        ctx.stroke();
      }
      for (let col = 0; col <= data.sampleIds.length; col++) {
        const x = LABEL_WIDTH + col * CELL_SIZE;
        ctx.beginPath();
        ctx.moveTo(x, HEADER_HEIGHT);
        ctx.lineTo(x, totalHeight);
        ctx.stroke();
      }
    }
  }, [data, hoveredCell]);

  useEffect(() => {
    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafRef.current);
  }, [draw]);

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (!data) return;
      const canvas = canvasRef.current;
      if (!canvas) return;

      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      const col = Math.floor((x - LABEL_WIDTH) / CELL_SIZE);
      const row = Math.floor((y - HEADER_HEIGHT) / CELL_SIZE);

      if (col >= 0 && col < data.sampleIds.length && row >= 0 && row < Math.min(data.variants.length, MAX_VISIBLE_VARIANTS)) {
        setHoveredCell({ row, col });
        const variant = data.variants[row];
        const gt = variant.genotypes[col] || "./.";
        setTooltip({
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
          text: `${data.sampleIds[col]} @ ${variant.pos}: ${variant.ref}>${variant.alt.join(",")} [${gt}]`,
        });
      } else {
        setHoveredCell(null);
        setTooltip(null);
      }
    },
    [data]
  );

  const handleMouseLeave = useCallback(() => {
    setHoveredCell(null);
    setTooltip(null);
  }, []);

  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (!data || !onVariantSelect) return;
      const canvas = canvasRef.current;
      if (!canvas) return;

      const rect = canvas.getBoundingClientRect();
      const y = e.clientY - rect.top;
      const row = Math.floor((y - HEADER_HEIGHT) / CELL_SIZE);

      if (row >= 0 && row < Math.min(data.variants.length, MAX_VISIBLE_VARIANTS)) {
        const variant = data.variants[row];
        onVariantSelect(variant.pos, variant.ref, variant.alt);
      }
    },
    [data, onVariantSelect]
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8 text-gray-500 text-xs font-mono">
        Loading genotype matrix...
      </div>
    );
  }

  if (!data || data.sampleIds.length === 0 || data.variants.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-gray-500">
        <p className="font-sans text-sm">No genotype data available</p>
        <p className="font-mono text-xs mt-1 text-gray-600">
          Upload a multi-sample VCF file to view genotypes
        </p>
      </div>
    );
  }

  const visibleCount = Math.min(data.variants.length, MAX_VISIBLE_VARIANTS);
  const totalWidth = LABEL_WIDTH + data.sampleIds.length * CELL_SIZE;
  const totalHeight = HEADER_HEIGHT + visibleCount * CELL_SIZE;

  return (
    <div className="relative">
      <div className="flex items-center gap-3 px-3 py-2 bg-genome-surface/60 border-b border-genome-border">
        <span className="text-xs font-sans text-gray-400">
          {data.sampleIds.length} samples × {data.variants.length} variants
        </span>
        <div className="flex items-center gap-2 ml-auto">
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded-sm" style={{ background: GT_COLORS["0/0"], border: `1px solid ${GT_BORDER_COLORS["0/0"]}` }} />
            <span className="text-[10px] font-mono text-gray-500">0/0</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded-sm" style={{ background: GT_COLORS["0/1"], border: `1px solid ${GT_BORDER_COLORS["0/1"]}` }} />
            <span className="text-[10px] font-mono text-gray-500">0/1</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded-sm" style={{ background: GT_COLORS["1/1"], border: `1px solid ${GT_BORDER_COLORS["1/1"]}` }} />
            <span className="text-[10px] font-mono text-gray-500">1/1</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded-sm" style={{ background: GT_COLORS["./."], border: `1px solid ${GT_BORDER_COLORS["./."]}` }} />
            <span className="text-[10px] font-mono text-gray-500">./.</span>
          </div>
        </div>
      </div>

      <div ref={containerRef} className="overflow-auto" style={{ maxHeight: 400 }}>
        <canvas
          ref={canvasRef}
          className="block cursor-pointer"
          style={{ width: totalWidth, height: totalHeight }}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          onClick={handleClick}
        />
      </div>

      {tooltip && (
        <div
          className="absolute bg-genome-surface border border-genome-border rounded px-2 py-1 text-[10px] font-mono text-tech-blue pointer-events-none z-20 whitespace-nowrap shadow-lg"
          style={{
            left: Math.min(tooltip.x + 12, (containerRef.current?.clientWidth || 400) - 280),
            top: Math.min(tooltip.y + 12, 360),
          }}
        >
          {tooltip.text}
        </div>
      )}
    </div>
  );
}
