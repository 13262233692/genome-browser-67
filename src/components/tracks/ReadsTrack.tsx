import { useRef, useEffect, useCallback, useState } from "react";
import type { ReadAlignment } from "../../../shared/types.js";

const ROW_HEIGHT = 14;
const READ_HEIGHT = 12;
const MAX_HEIGHT = 300;
const MAX_READ_VISUAL_WIDTH = 10000;
const MAX_CIGAR_OPS_PER_READ = 500;

interface ReadsTrackProps {
  width: number;
  chrom: string;
  start: number;
  end: number;
  data: ReadAlignment[];
}

interface CigarOp {
  op: string;
  len: number;
}

function parseCigar(cigar: string): CigarOp[] {
  const ops: CigarOp[] = [];
  const matches = cigar.match(/(\d+)([MIDNSHP=X])/g);
  if (!matches) return ops;
  for (const m of matches) {
    const len = parseInt(m.slice(0, -1));
    const op = m.slice(-1);
    ops.push({ op, len });
  }
  return ops;
}

function pileupReads(reads: ReadAlignment[]): Map<number, number> {
  const rowEnds: number[] = [];
  const assignments = new Map<number, number>();

  const sorted = [...reads].sort((a, b) => a.start - b.start);

  for (const read of sorted) {
    let row = 0;
    while (row < rowEnds.length && rowEnds[row] > read.start) {
      row++;
    }
    assignments.set(read.start, row);
    if (row < rowEnds.length) {
      rowEnds[row] = read.end;
    } else {
      rowEnds.push(read.end);
    }
  }

  return assignments;
}

export default function ReadsTrack({
  width,
  chrom,
  start,
  end,
  data,
}: ReadsTrackProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number>(0);
  const [hoveredRead, setHoveredRead] = useState<string | null>(null);

  const rowMap = pileupReads(data);
  const maxRow = data.length
    ? Math.max(...Array.from(rowMap.values())) + 1
    : 0;
  const trackHeight = Math.min(maxRow * ROW_HEIGHT + ROW_HEIGHT, MAX_HEIGHT);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = trackHeight * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${trackHeight}px`;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, trackHeight);

    ctx.fillStyle = "#0D1117";
    ctx.fillRect(0, 0, width, trackHeight);

    const range = end - start;

    for (const read of data) {
      const row = rowMap.get(read.start) ?? 0;
      const y = row * ROW_HEIGHT + 2;
      const rawXStart = ((read.start - start) / range) * width;
      const rawXEnd = ((read.end - start) / range) * width;
      const xStart = Math.max(rawXStart, -2);
      const xEnd = Math.min(rawXEnd, width + 2);
      const readWidth = Math.min(xEnd - xStart, MAX_READ_VISUAL_WIDTH);

      if (readWidth < 0.5 || xEnd < 0 || xStart > width) continue;

      const isLargeRead = (read.end - read.start) > range;

      if (read.isReverse) {
        ctx.fillStyle = "rgba(248, 113, 113, 0.35)";
      } else {
        ctx.fillStyle = "rgba(96, 165, 250, 0.35)";
      }

      ctx.fillRect(xStart, y, readWidth, READ_HEIGHT);

      if (read.isReverse) {
        ctx.fillStyle = "rgba(248, 113, 113, 0.7)";
      } else {
        ctx.fillStyle = "rgba(96, 165, 250, 0.7)";
      }

      if (isLargeRead) {
        ctx.fillRect(xStart, y, readWidth, READ_HEIGHT);

        ctx.strokeStyle = read.isReverse ? "rgba(248, 113, 113, 0.9)" : "rgba(96, 165, 250, 0.9)";
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.strokeRect(xStart, y, readWidth, READ_HEIGHT);
        ctx.setLineDash([]);

        if (readWidth > 30) {
          ctx.fillStyle = "rgba(255,255,255,0.6)";
          ctx.font = "9px JetBrains Mono";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          const spanLabel = `${((read.end - read.start) / 1000).toFixed(0)}kb`;
          ctx.fillText(spanLabel, xStart + readWidth / 2, y + READ_HEIGHT / 2, readWidth - 6);
        }
      } else {
        const cigarOps = parseCigar(read.cigar);
        let currentPos = read.start;
        let opsRendered = 0;

        for (const { op, len } of cigarOps) {
          if (opsRendered >= MAX_CIGAR_OPS_PER_READ) break;

          const opStart = ((currentPos - start) / range) * width;

          if (op === "M" || op === "=" || op === "X") {
            const opWidth = (len / range) * width;
            if (opStart + opWidth > 0 && opStart < width) {
              ctx.fillRect(opStart, y, opWidth, READ_HEIGHT);
            }
            currentPos += len;
            opsRendered++;
          } else if (op === "I") {
            const insX = ((currentPos - start) / range) * width;
            if (insX > 0 && insX < width) {
              ctx.fillStyle = "rgba(168, 85, 247, 0.9)";
              ctx.fillRect(insX - 1, y - 2, 3, READ_HEIGHT + 4);
              ctx.fillStyle = read.isReverse
                ? "rgba(248, 113, 113, 0.7)"
                : "rgba(96, 165, 250, 0.7)";
            }
          } else if (op === "D" || op === "N") {
            const delWidth = (len / range) * width;
            if (opStart + delWidth > 0 && opStart < width) {
              ctx.fillStyle = "#000000";
              ctx.fillRect(opStart, y + READ_HEIGHT / 2 - 1, delWidth, 2);
            }
            currentPos += len;
            opsRendered++;
          } else if (op === "S" || op === "H") {
            currentPos += len;
          }
        }
      }

      if (hoveredRead === read.readName) {
        ctx.strokeStyle = "#00D4FF";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(xStart, y, readWidth, READ_HEIGHT);
      }

      if (!read.isReverse && readWidth > 30 && !isLargeRead) {
        const arrowX = xStart + readWidth - 6;
        const arrowY = y + READ_HEIGHT / 2;
        ctx.fillStyle = "rgba(255,255,255,0.4)";
        ctx.beginPath();
        ctx.moveTo(arrowX, arrowY - 3);
        ctx.lineTo(arrowX + 4, arrowY);
        ctx.lineTo(arrowX, arrowY + 3);
        ctx.fill();
      } else if (read.isReverse && readWidth > 30 && !isLargeRead) {
        const arrowX = xStart + 6;
        const arrowY = y + READ_HEIGHT / 2;
        ctx.fillStyle = "rgba(255,255,255,0.4)";
        ctx.beginPath();
        ctx.moveTo(arrowX, arrowY - 3);
        ctx.lineTo(arrowX - 4, arrowY);
        ctx.lineTo(arrowX, arrowY + 3);
        ctx.fill();
      }
    }
  }, [width, chrom, start, end, data, rowMap, trackHeight, hoveredRead]);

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

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const range = end - start;

    let found: string | null = null;
    for (const read of data) {
      const row = rowMap.get(read.start) ?? 0;
      const ry = row * ROW_HEIGHT + 2;
      const rx = Math.max(((read.start - start) / range) * width, 0);
      const rw = Math.min(((read.end - start) / range) * width, width + 2) - rx;

      if (x >= rx && x <= rx + rw && y >= ry && y <= ry + READ_HEIGHT) {
        found = read.readName;
        break;
      }
    }
    setHoveredRead(found);
  };

  const handleMouseLeave = () => setHoveredRead(null);

  return (
    <div
      ref={containerRef}
      className="relative overflow-y-auto"
      style={{ maxHeight: MAX_HEIGHT }}
    >
      <canvas
        ref={canvasRef}
        className="block"
        style={{ width, height: trackHeight }}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      />
      {hoveredRead && (
        <div className="absolute top-0 left-1/2 -translate-x-1/2 bg-genome-surface border border-genome-border rounded px-2 py-1 text-xs font-mono text-tech-blue pointer-events-none z-10 whitespace-nowrap">
          {hoveredRead}
        </div>
      )}
    </div>
  );
}
