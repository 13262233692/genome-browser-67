import { useRef, useEffect, useCallback } from "react";
import type { ReferenceSequence } from "../../../shared/types.js";

const BASE_COLORS: Record<string, string> = {
  A: "#4ADE80",
  T: "#F87171",
  C: "#60A5FA",
  G: "#FBBF24",
  N: "#6B7280",
};

const RULER_HEIGHT = 20;
const SEQUENCE_HEIGHT = 44;
const TOTAL_HEIGHT = RULER_HEIGHT + SEQUENCE_HEIGHT;

interface ReferenceTrackProps {
  width: number;
  chrom: string;
  start: number;
  end: number;
  data: ReferenceSequence | null;
}

export default function ReferenceTrack({
  width,
  chrom,
  start,
  end,
  data,
}: ReferenceTrackProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number>(0);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = TOTAL_HEIGHT * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${TOTAL_HEIGHT}px`;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, TOTAL_HEIGHT);

    const range = end - start;
    const basesPerPixel = range / width;

    ctx.fillStyle = "#0A0E1A";
    ctx.fillRect(0, 0, width, RULER_HEIGHT);

    ctx.strokeStyle = "#1E293B";
    ctx.lineWidth = 1;

    const tickInterval = Math.pow(10, Math.floor(Math.log10(range / 5)));
    const firstTick = Math.ceil(start / tickInterval) * tickInterval;

    ctx.fillStyle = "#94A3B8";
    ctx.font = "10px JetBrains Mono";
    ctx.textAlign = "center";

    for (let pos = firstTick; pos <= end; pos += tickInterval) {
      const x = ((pos - start) / range) * width;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, RULER_HEIGHT);
      ctx.stroke();

      const label =
        pos >= 1_000_000
          ? `${(pos / 1_000_000).toFixed(1)}M`
          : pos >= 1_000
            ? `${(pos / 1_000).toFixed(1)}K`
            : `${pos}`;
      ctx.fillText(label, x, RULER_HEIGHT - 4);
    }

    ctx.fillStyle = "#111827";
    ctx.fillRect(0, RULER_HEIGHT, width, SEQUENCE_HEIGHT);

    ctx.strokeStyle = "#00D4FF22";
    ctx.lineWidth = 1;
    for (let pos = firstTick; pos <= end; pos += tickInterval) {
      const x = ((pos - start) / range) * width;
      ctx.beginPath();
      ctx.moveTo(x, RULER_HEIGHT);
      ctx.lineTo(x, TOTAL_HEIGHT);
      ctx.stroke();
    }

    if (!data || !data.sequence) return;

    const seqOffset = data.start - start;

    if (basesPerPixel < 15) {
      const pixelPerBase = width / range;
      const baseWidth = Math.max(pixelPerBase - 1, 1);
      const baseHeight = SEQUENCE_HEIGHT - 4;
      const y = RULER_HEIGHT + 2;

      for (let i = 0; i < data.sequence.length; i++) {
        const basePos = data.start + i;
        if (basePos < start || basePos >= end) continue;

        const x = ((basePos - start) / range) * width;
        const base = data.sequence[i].toUpperCase();
        const color = BASE_COLORS[base] || BASE_COLORS.N;

        ctx.fillStyle = color + "33";
        ctx.fillRect(x, y, baseWidth, baseHeight);

        if (pixelPerBase > 8) {
          ctx.fillStyle = color;
          ctx.font = `${Math.min(pixelPerBase - 2, 16)}px JetBrains Mono`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(base, x + baseWidth / 2, y + baseHeight / 2);
        }
      }
    } else {
      const y = RULER_HEIGHT + 2;
      const baseHeight = SEQUENCE_HEIGHT - 4;

      for (let px = 0; px < width; px++) {
        const pos = start + Math.floor((px / width) * range);
        const seqIdx = pos - data.start;
        if (seqIdx < 0 || seqIdx >= data.sequence.length) continue;

        const base = data.sequence[seqIdx].toUpperCase();
        const color = BASE_COLORS[base] || BASE_COLORS.N;
        ctx.fillStyle = color + "66";
        ctx.fillRect(px, y, 1, baseHeight);
      }
    }
  }, [width, chrom, start, end, data]);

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

  return (
    <canvas
      ref={canvasRef}
      className="block"
      style={{ width, height: TOTAL_HEIGHT }}
    />
  );
}
