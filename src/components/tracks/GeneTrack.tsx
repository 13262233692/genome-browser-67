import { useRef, useEffect, useCallback } from "react";
import type { GeneAnnotation } from "../../../shared/types.js";

const ROW_HEIGHT = 80;
const GENE_BODY_HEIGHT = 8;
const EXON_HEIGHT = 18;
const UTR_HEIGHT = 10;
const ARROW_SPACING = 80;

interface GeneTrackProps {
  width: number;
  chrom: string;
  start: number;
  end: number;
  data: GeneAnnotation[];
}

interface GeneRow {
  gene: GeneAnnotation;
  row: number;
}

function assignRows(genes: GeneAnnotation[]): GeneRow[] {
  const rowEnds: number[] = [];
  const rows: GeneRow[] = [];

  const sorted = [...genes].sort((a, b) => a.start - b.start);

  for (const gene of sorted) {
    let row = 0;
    while (row < rowEnds.length && rowEnds[row] > gene.start) {
      row++;
    }
    rows.push({ gene, row });
    if (row < rowEnds.length) {
      rowEnds[row] = gene.end;
    } else {
      rowEnds.push(gene.end);
    }
  }
  return rows;
}

export default function GeneTrack({
  width,
  chrom,
  start,
  end,
  data,
}: GeneTrackProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number>(0);

  const geneRows = assignRows(data);
  const maxRow = geneRows.length
    ? Math.max(...geneRows.map((g) => g.row)) + 1
    : 1;
  const trackHeight = maxRow * ROW_HEIGHT;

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

    ctx.fillStyle = "#080C14";
    ctx.fillRect(0, 0, width, trackHeight);

    const range = end - start;

    for (const { gene, row } of geneRows) {
      const yBase = row * ROW_HEIGHT;
      const geneStartX = ((gene.start - start) / range) * width;
      const geneEndX = ((gene.end - start) / range) * width;
      const geneWidth = geneEndX - geneStartX;
      const geneMidY = yBase + ROW_HEIGHT / 2;

      ctx.fillStyle = "#1E293B";
      const bodyY = geneMidY - GENE_BODY_HEIGHT / 2;
      ctx.beginPath();
      const bodyRadius = 3;
      ctx.roundRect(geneStartX, bodyY, geneWidth, GENE_BODY_HEIGHT, bodyRadius);
      ctx.fill();

      const isForward = gene.strand === "+";

      ctx.fillStyle = "rgba(0, 212, 255, 0.25)";
      for (let ax = geneStartX + ARROW_SPACING; ax < geneEndX - 10; ax += ARROW_SPACING) {
        ctx.beginPath();
        if (isForward) {
          ctx.moveTo(ax, geneMidY - 3);
          ctx.lineTo(ax + 5, geneMidY);
          ctx.lineTo(ax, geneMidY + 3);
        } else {
          ctx.moveTo(ax, geneMidY - 3);
          ctx.lineTo(ax - 5, geneMidY);
          ctx.lineTo(ax, geneMidY + 3);
        }
        ctx.fill();
      }

      ctx.fillStyle = "#00D4FF";
      for (const exon of gene.exons) {
        const exStart = ((exon.start - start) / range) * width;
        const exEnd = ((exon.end - start) / range) * width;
        const exWidth = Math.max(exEnd - exStart, 2);
        const exY = geneMidY - EXON_HEIGHT / 2;
        ctx.beginPath();
        ctx.roundRect(exStart, exY, exWidth, EXON_HEIGHT, 2);
        ctx.fill();
      }

      ctx.fillStyle = "rgba(0, 212, 255, 0.45)";
      for (const utr of gene.utrs) {
        const uStart = ((utr.start - start) / range) * width;
        const uEnd = ((utr.end - start) / range) * width;
        const uWidth = Math.max(uEnd - uStart, 2);
        const uY = geneMidY - UTR_HEIGHT / 2;
        ctx.beginPath();
        ctx.roundRect(uStart, uY, uWidth, UTR_HEIGHT, 2);
        ctx.fill();
      }

      ctx.fillStyle = "#E2E8F0";
      ctx.font = "11px Outfit";
      ctx.textAlign = "left";
      ctx.textBaseline = "bottom";
      const labelX = Math.max(geneStartX, 4);
      ctx.fillText(gene.geneName, labelX, geneMidY - EXON_HEIGHT / 2 - 4);
    }
  }, [width, chrom, start, end, data, geneRows, trackHeight]);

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
      style={{ width, height: trackHeight }}
    />
  );
}
