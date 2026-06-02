import { useEffect, useRef, useState, useCallback } from "react";
import { Loader2, Dna, FileText, Layers, Bookmark } from "lucide-react";
import ReferenceTrack from "./ReferenceTrack";
import ReadsTrack from "./ReadsTrack";
import VariantsTrack from "./VariantsTrack";
import GeneTrack from "./GeneTrack";
import { useGenomeStore } from "@/store/genome-store";
import type {
  ReferenceSequence,
  ReadAlignment,
  VariantRecord,
  GeneAnnotation,
} from "../../../shared/types.js";

interface TrackData {
  reference: ReferenceSequence | null;
  reads: ReadAlignment[];
  variants: VariantRecord[];
  genes: GeneAnnotation[];
}

export default function TrackContainer() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(800);
  const [trackData, setTrackData] = useState<TrackData>({
    reference: null,
    reads: [],
    variants: [],
    genes: [],
  });

  const { chrom, start, end, isLoading, setLoading, selectVariant, uploadedFiles } =
    useGenomeStore();

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setContainerWidth(entry.contentRect.width);
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ chrom, start: String(start), end: String(end) });

      const [refRes, geneRes] = await Promise.all([
        fetch(`/api/tracks/reference?${params}`),
        fetch(`/api/tracks/genes?${params}`),
      ]);

      const reference = refRes.ok ? await refRes.json() : null;
      const genes = geneRes.ok ? await geneRes.json() : [];

      let reads: ReadAlignment[] = [];
      let variants: VariantRecord[] = [];

      const bamFiles = uploadedFiles.filter(
        (f) => (f.fileType === "bam" || f.fileType === "sam") && f.status === "ready"
      );
      const vcfFiles = uploadedFiles.filter(
        (f) => f.fileType === "vcf" && f.status === "ready"
      );

      if (bamFiles.length > 0) {
        const readsPromises = bamFiles.map((f) =>
          fetch(`/api/tracks/reads/${f.fileId}?${params}`).then((r) =>
            r.ok ? r.json() : []
          )
        );
        const readsResults = await Promise.all(readsPromises);
        reads = readsResults.flat();
      }

      if (vcfFiles.length > 0) {
        const varPromises = vcfFiles.map((f) =>
          fetch(`/api/tracks/variants/${f.fileId}?${params}`).then((r) =>
            r.ok ? r.json() : []
          )
        );
        const varResults = await Promise.all(varPromises);
        variants = varResults.flat();
      }

      setTrackData({ reference, reads, variants, genes });
    } catch {
      setTrackData({ reference: null, reads: [], variants: [], genes: [] });
    } finally {
      setLoading(false);
    }
  }, [chrom, start, end, uploadedFiles, setLoading]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleVariantClick = (variant: VariantRecord) => {
    selectVariant(variant);
  };

  const tracks = [
    {
      name: "Reference",
      icon: <Dna className="w-3.5 h-3.5" />,
      content: (
        <ReferenceTrack
          width={containerWidth}
          chrom={chrom}
          start={start}
          end={end}
          data={trackData.reference}
        />
      ),
    },
    {
      name: "Gene Annotations",
      icon: <Bookmark className="w-3.5 h-3.5" />,
      content: (
        <GeneTrack
          width={containerWidth}
          chrom={chrom}
          start={start}
          end={end}
          data={trackData.genes}
        />
      ),
    },
    {
      name: "Variants",
      icon: <FileText className="w-3.5 h-3.5" />,
      content: (
        <VariantsTrack
          width={containerWidth}
          chrom={chrom}
          start={start}
          end={end}
          data={trackData.variants}
          onVariantClick={handleVariantClick}
        />
      ),
    },
  ];

  if (trackData.reads.length > 0) {
    tracks.push({
      name: "Reads",
      icon: <Layers className="w-3.5 h-3.5" />,
      content: (
        <ReadsTrack
          width={containerWidth}
          chrom={chrom}
          start={start}
          end={end}
          data={trackData.reads}
        />
      ),
    });
  }

  return (
    <div ref={containerRef} className="flex-1 overflow-y-auto overflow-x-hidden">
      {isLoading && (
        <div className="flex items-center gap-2 px-4 py-2 bg-genome-surface border-b border-genome-border">
          <Loader2 className="w-4 h-4 text-tech-blue animate-spin" />
          <span className="text-xs text-gray-400 font-mono">Loading tracks...</span>
        </div>
      )}

      {tracks.map((track) => (
        <div key={track.name} className="track-fade-in border-b border-genome-border">
          <div className="flex items-center gap-2 px-3 py-1.5 bg-genome-surface/80 border-b border-genome-border">
            <span className="text-tech-blue">{track.icon}</span>
            <span className="text-xs font-sans font-medium text-gray-300">
              {track.name}
            </span>
          </div>
          <div>{track.content}</div>
        </div>
      ))}

      {!isLoading && trackData.variants.length === 0 && trackData.genes.length === 0 && (
        <div className="flex flex-col items-center justify-center py-16 text-gray-500">
          <Dna className="w-12 h-12 mb-4 text-genome-border" />
          <p className="font-sans text-sm">Upload VCF/BAM files to view tracks</p>
          <p className="font-mono text-xs mt-1 text-gray-600">
            {chrom}:{start.toLocaleString()}-{end.toLocaleString()}
          </p>
        </div>
      )}
    </div>
  );
}
