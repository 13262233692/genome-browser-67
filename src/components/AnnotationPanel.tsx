import { useEffect, useState } from "react";
import { X, ExternalLink, Dna, Activity, Globe, ArrowRightLeft } from "lucide-react";
import { useGenomeStore } from "@/store/genome-store";
import type { VariantAnnotation, VariantRecord } from "../../shared/types.js";

const SIGNIFICANCE_STYLES: Record<string, { bg: string; text: string; border: string }> = {
  Pathogenic: { bg: "bg-red-500/10", text: "text-red-400", border: "border-red-500/30" },
  "Likely pathogenic": { bg: "bg-orange-500/10", text: "text-orange-400", border: "border-orange-500/30" },
  Uncertain: { bg: "bg-yellow-500/10", text: "text-yellow-400", border: "border-yellow-500/30" },
  "Likely benign": { bg: "bg-lime-500/10", text: "text-lime-400", border: "border-lime-500/30" },
  Benign: { bg: "bg-green-500/10", text: "text-green-400", border: "border-green-500/30" },
};

const SV_TYPE_COLORS: Record<string, string> = {
  DEL: "text-red-400 bg-red-500/10 border-red-500/30",
  DUP: "text-blue-400 bg-blue-500/10 border-blue-500/30",
  INS: "text-purple-400 bg-purple-500/10 border-purple-500/30",
  INV: "text-yellow-400 bg-yellow-500/10 border-yellow-500/30",
  BND: "text-pink-400 bg-pink-500/10 border-pink-500/30",
  CNV: "text-emerald-400 bg-emerald-500/10 border-emerald-500/30",
};

function getClinVarUrl(accession: string): string {
  return `https://www.ncbi.nlm.nih.gov/clinvar/${accession}/`;
}

function getSVInfo(variant: VariantRecord): { svtype: string | null; end: number | null } {
  const svtype = variant.info?.SVTYPE || variant.info?.svtype || null;
  const endStr = variant.info?.END || variant.info?.end || null;
  const end = endStr ? parseInt(endStr, 10) : null;
  const validEnd = end !== null && !isNaN(end) && end > variant.pos ? end : null;
  return { svtype: svtype ? svtype.toUpperCase() : null, end: validEnd };
}

function isStructuralVariant(variant: VariantRecord): boolean {
  const { svtype } = getSVInfo(variant);
  if (svtype) return true;
  const { end } = getSVInfo(variant);
  if (end && end - variant.pos > 50) return true;
  if (variant.alt.some((a) => a.startsWith("<") && a.endsWith(">"))) return true;
  return false;
}

function formatBp(bp: number): string {
  if (bp >= 1_000_000) return `${(bp / 1_000_000).toFixed(1)}Mb`;
  if (bp >= 1_000) return `${(bp / 1_000).toFixed(1)}kb`;
  return `${bp}bp`;
}

export default function AnnotationPanel() {
  const { selectedVariant, annotationPanelOpen, selectVariant, toggleAnnotationPanel } =
    useGenomeStore();
  const [annotation, setAnnotation] = useState<VariantAnnotation | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!selectedVariant || !annotationPanelOpen) {
      setAnnotation(null);
      return;
    }

    const buildParams = () => {
      const p = new URLSearchParams({
        chrom: selectedVariant.chrom,
        pos: String(selectedVariant.pos),
        ref: selectedVariant.ref,
        alt: selectedVariant.alt[0] || "",
      });
      const infoStr = Object.entries(selectedVariant.info)
        .map(([k, v]) => v === "true" ? k : `${k}=${v}`)
        .join(";");
      if (infoStr) p.set("info", infoStr);
      return p;
    };

    const fetchAnnotation = async () => {
      setLoading(true);
      try {
        const params = buildParams();
        const res = await fetch(`/api/annotation/variant?${params}`);
        if (res.ok) {
          const data = await res.json();
          setAnnotation(data);
        } else {
          setAnnotation(null);
        }
      } catch {
        setTimeout(async () => {
          try {
            const params = buildParams();
            const res = await fetch(`/api/annotation/variant?${params}`);
            if (res.ok) {
              const data = await res.json();
              setAnnotation(data);
            }
          } catch {
          }
        }, 2000);
      } finally {
        setLoading(false);
      }
    };

    fetchAnnotation();
  }, [selectedVariant, annotationPanelOpen]);

  const handleClose = () => {
    selectVariant(null);
    if (annotationPanelOpen) toggleAnnotationPanel();
  };

  if (!annotationPanelOpen || !selectedVariant) return null;

  const sigStyle = annotation?.clinvar
    ? SIGNIFICANCE_STYLES[annotation.clinvar.clinicalSignificance] ||
      SIGNIFICANCE_STYLES.Uncertain
    : null;

  const svInfo = getSVInfo(selectedVariant);
  const isSV = isStructuralVariant(selectedVariant);
  const svColor = svInfo.svtype ? SV_TYPE_COLORS[svInfo.svtype] || "text-gray-400 bg-gray-500/10 border-gray-500/30" : "";

  return (
    <div className="w-80 h-full bg-genome-surface border-l border-genome-border overflow-y-auto animate-slide-in-right">
      <div className="flex items-center justify-between px-4 py-3 border-b border-genome-border">
        <h3 className="text-sm font-sans font-semibold text-gray-200">
          Variant Annotation
        </h3>
        <button
          onClick={handleClose}
          className="p-1 text-gray-500 hover:text-gray-300 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-4 space-y-4">
        {isSV && svInfo.svtype && (
          <div className="flex items-center gap-2">
            <ArrowRightLeft className="w-4 h-4 text-purple-400" />
            <span
              className={`text-[10px] font-mono font-bold uppercase px-2 py-1 rounded border ${svColor}`}
            >
              {svInfo.svtype}
            </span>
            {svInfo.end && (
              <span className="text-xs font-mono text-purple-300">
                {formatBp(svInfo.end - selectedVariant.pos)}
              </span>
            )}
          </div>
        )}

        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Dna className="w-4 h-4 text-tech-blue" />
            <span className="text-xs font-sans font-medium text-gray-400 uppercase tracking-wider">
              Variant Info
            </span>
          </div>
          <div className="bg-genome-dark rounded-lg border border-genome-border p-3 space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-gray-500">Position</span>
              <span className="font-mono text-gray-200">
                {selectedVariant.chrom}:{selectedVariant.pos.toLocaleString()}
              </span>
            </div>
            {isSV && svInfo.end && (
              <div className="flex justify-between text-xs">
                <span className="text-gray-500">End Position</span>
                <span className="font-mono text-purple-300">
                  {selectedVariant.chrom}:{svInfo.end.toLocaleString()}
                </span>
              </div>
            )}
            <div className="flex justify-between text-xs">
              <span className="text-gray-500">Change</span>
              <span className="font-mono">
                <span className="text-bio-green">{selectedVariant.ref}</span>
                <span className="text-gray-500 mx-1">→</span>
                <span className="text-base-t">
                  {selectedVariant.alt.join(",")}
                </span>
              </span>
            </div>
            {isSV && svInfo.end && (
              <div className="flex justify-between text-xs">
                <span className="text-gray-500">Span</span>
                <span className="font-mono text-purple-300">
                  {formatBp(svInfo.end - selectedVariant.pos)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-xs">
              <span className="text-gray-500">Quality</span>
              <span className="font-mono text-yellow-400">
                {selectedVariant.qual.toFixed(1)}
              </span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-gray-500">Filter</span>
              <span
                className={`font-mono ${
                  selectedVariant.filter === "PASS"
                    ? "text-bio-green"
                    : "text-red-400"
                }`}
              >
                {selectedVariant.filter}
              </span>
            </div>
            {selectedVariant.id && selectedVariant.id !== "." && (
              <div className="flex justify-between text-xs">
                <span className="text-gray-500">ID</span>
                <span className="font-mono text-tech-blue">
                  {selectedVariant.id}
                </span>
              </div>
            )}
            {isSV && Object.entries(selectedVariant.info).filter(([k]) => !["END", "end", "SVTYPE", "svtype"].includes(k)).length > 0 && (
              <div className="text-xs pt-1 border-t border-genome-border">
                <span className="text-gray-500">SV Info</span>
                <div className="mt-1 space-y-0.5">
                  {Object.entries(selectedVariant.info)
                    .filter(([k]) => !["END", "end", "SVTYPE", "svtype"].includes(k))
                    .slice(0, 8)
                    .map(([key, value]) => (
                      <div key={key} className="flex justify-between">
                        <span className="text-gray-500 font-mono text-[10px]">{key}</span>
                        <span className="text-gray-300 font-mono text-[10px] truncate ml-2 max-w-[140px]">{value}</span>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {loading && (
          <div className="flex items-center justify-center py-4">
            <Activity className="w-5 h-5 text-tech-blue animate-spin" />
          </div>
        )}

        {annotation?.clinvar && sigStyle && (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-tech-blue" />
              <span className="text-xs font-sans font-medium text-gray-400 uppercase tracking-wider">
                ClinVar
              </span>
            </div>
            <div className="bg-genome-dark rounded-lg border border-genome-border p-3 space-y-2">
              <div className="flex justify-between items-center text-xs">
                <span className="text-gray-500">Accession</span>
                <a
                  href={getClinVarUrl(annotation.clinvar.clinVarAccession)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-tech-blue hover:underline flex items-center gap-1"
                >
                  {annotation.clinvar.clinVarAccession}
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-gray-500">Significance</span>
                <span
                  className={`font-mono text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${sigStyle.bg} ${sigStyle.text} ${sigStyle.border}`}
                >
                  {annotation.clinvar.clinicalSignificance}
                </span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-gray-500">Review Status</span>
                <span className="font-mono text-gray-300">
                  {annotation.clinvar.reviewStatus}
                </span>
              </div>
              {annotation.clinvar.condition.length > 0 && (
                <div className="text-xs">
                  <span className="text-gray-500">Conditions</span>
                  <div className="mt-1 space-y-0.5">
                    {annotation.clinvar.condition.map((c, i) => (
                      <div
                        key={i}
                        className="text-gray-300 font-sans text-[11px] pl-2 border-l-2 border-genome-border"
                      >
                        {c}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {annotation.clinvar.lastEvaluated && (
                <div className="flex justify-between text-xs">
                  <span className="text-gray-500">Last Evaluated</span>
                  <span className="font-mono text-gray-400">
                    {annotation.clinvar.lastEvaluated}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {annotation?.populationFreq && annotation.populationFreq.length > 0 && (
          <div className="space-y-2">
            <span className="text-xs font-sans font-medium text-gray-400 uppercase tracking-wider">
              Population Frequency
            </span>
            <div className="bg-genome-dark rounded-lg border border-genome-border p-3 space-y-3">
              {annotation.populationFreq.map((freq, i) => (
                <div key={i}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-gray-500 font-sans">{freq.source}</span>
                    <span className="font-mono text-tech-blue">
                      {(freq.alleleFreq * 100).toFixed(4)}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-genome-border rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-tech-blue to-bio-green rounded-full"
                      style={{
                        width: `${Math.min(freq.alleleFreq * 1000, 100)}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {!loading && !annotation?.clinvar && (
          <div className="text-center py-4 text-xs text-gray-500 font-sans">
            No ClinVar annotation available
          </div>
        )}
      </div>
    </div>
  );
}
