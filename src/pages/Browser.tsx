import NavigationControls from "@/components/NavigationControls";
import FileUpload from "@/components/FileUpload";
import TrackContainer from "@/components/tracks/TrackContainer";
import AnnotationPanel from "@/components/AnnotationPanel";
import GenotypeHeatmap from "@/components/genotype/GenotypeHeatmap";
import PedigreeView from "@/components/genotype/PedigreeView";
import { useGenomeStore } from "@/store/genome-store";
import { PanelLeftClose, PanelLeft, Users, Dna } from "lucide-react";
import { useState, useEffect, useCallback } from "react";

export default function Browser() {
  const {
    annotationPanelOpen,
    genotypePanelOpen,
    toggleGenotypePanel,
    chrom,
    start,
    end,
    uploadedFiles,
    genotypeMatrix,
    pedigreeAnalysis,
    genotypeLoading,
    setGenotypeMatrix,
    setPedigreeAnalysis,
    setGenotypeLoading,
    selectVariant,
  } = useGenomeStore();
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const vcfFiles = uploadedFiles.filter(
    (f) => f.fileType === "vcf" && f.status === "ready"
  );

  const fetchGenotypeData = useCallback(async () => {
    if (!genotypePanelOpen || vcfFiles.length === 0) {
      setGenotypeMatrix(null);
      setPedigreeAnalysis(null);
      return;
    }

    setGenotypeLoading(true);
    try {
      const params = new URLSearchParams({
        chrom,
        start: String(start),
        end: String(end),
      });

      const matrixPromises = vcfFiles.map((f) =>
        fetch(`/api/genotypes/matrix/${f.fileId}?${params}`).then((r) =>
          r.ok ? r.json() : null
        )
      );
      const matrices = await Promise.all(matrixPromises);
      const mergedMatrix = matrices.find((m) => m && m.sampleIds.length > 0) || null;
      setGenotypeMatrix(mergedMatrix);

      if (vcfFiles.length > 0) {
        const pedRes = await fetch("/api/genotypes/pedigree-analysis", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fileId: vcfFiles[0].fileId,
            chrom,
            start,
            end,
          }),
        });
        if (pedRes.ok) {
          const pedData = await pedRes.json();
          setPedigreeAnalysis(pedData);
        } else {
          setPedigreeAnalysis(null);
        }
      }
    } catch {
      setTimeout(async () => {
        try {
          const params = new URLSearchParams({
            chrom,
            start: String(start),
            end: String(end),
          });
          const matrixPromises = vcfFiles.map((f) =>
            fetch(`/api/genotypes/matrix/${f.fileId}?${params}`).then((r) =>
              r.ok ? r.json() : null
            )
          );
          const matrices = await Promise.all(matrixPromises);
          const mergedMatrix = matrices.find((m) => m && m.sampleIds.length > 0) || null;
          setGenotypeMatrix(mergedMatrix);
        } catch {
        }
      }, 2000);
    } finally {
      setGenotypeLoading(false);
    }
  }, [genotypePanelOpen, chrom, start, end, vcfFiles, setGenotypeMatrix, setPedigreeAnalysis, setGenotypeLoading]);

  useEffect(() => {
    fetchGenotypeData();
  }, [fetchGenotypeData]);

  const handleVariantSelect = (pos: number, ref: string, alt: string[]) => {
    selectVariant({
      chrom,
      pos,
      id: ".",
      ref,
      alt,
      qual: 0,
      filter: ".",
      info: {},
    });
  };

  return (
    <div className="flex flex-col h-screen w-screen bg-genome-dark overflow-hidden">
      <NavigationControls />

      <div className="flex flex-1 overflow-hidden">
        {sidebarOpen && (
          <div className="w-56 flex-shrink-0 overflow-y-auto">
            <FileUpload />
          </div>
        )}

        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="flex-shrink-0 flex items-center justify-center w-6 bg-genome-surface border-r border-genome-border text-gray-500 hover:text-tech-blue transition-colors"
        >
          {sidebarOpen ? (
            <PanelLeftClose className="w-3.5 h-3.5" />
          ) : (
            <PanelLeft className="w-3.5 h-3.5" />
          )}
        </button>

        <div className="flex-1 overflow-hidden flex flex-col">
          <TrackContainer />

          {genotypePanelOpen && (
            <div className="flex-shrink-0 border-t border-genome-border bg-genome-surface/50 max-h-[500px] overflow-y-auto">
              <div className="flex items-center gap-2 px-3 py-1.5 bg-genome-surface border-b border-genome-border">
                <Users className="w-3.5 h-3.5 text-purple-400" />
                <span className="text-xs font-sans font-medium text-gray-300">
                  Genotype Comparison
                </span>
                <span className="text-[10px] font-mono text-gray-600 ml-auto">
                  {chrom}:{start.toLocaleString()}-{end.toLocaleString()}
                </span>
              </div>

              <div className="flex flex-col lg:flex-row">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 px-3 py-1 bg-genome-dark/50 border-b border-genome-border">
                    <Dna className="w-3 h-3 text-tech-blue" />
                    <span className="text-[10px] font-sans text-gray-500 uppercase tracking-wider">
                      Genotype Heatmap
                    </span>
                  </div>
                  <GenotypeHeatmap
                    data={genotypeMatrix}
                    loading={genotypeLoading}
                    onVariantSelect={handleVariantSelect}
                  />
                </div>

                <div className="w-full lg:w-96 flex-shrink-0 border-l border-genome-border">
                  <div className="flex items-center gap-1.5 px-3 py-1 bg-genome-dark/50 border-b border-genome-border">
                    <Users className="w-3 h-3 text-purple-400" />
                    <span className="text-[10px] font-sans text-gray-500 uppercase tracking-wider">
                      Pedigree & Inheritance
                    </span>
                  </div>
                  <PedigreeView
                    data={pedigreeAnalysis}
                    loading={genotypeLoading}
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {annotationPanelOpen && <AnnotationPanel />}
      </div>

      {!genotypePanelOpen && vcfFiles.length > 0 && (
        <button
          onClick={toggleGenotypePanel}
          className="fixed bottom-4 right-4 z-20 flex items-center gap-2 px-3 py-2 bg-genome-surface border border-genome-border rounded-lg text-xs font-sans text-purple-400 hover:text-purple-300 hover:border-purple-500/30 transition-all shadow-lg"
        >
          <Users className="w-4 h-4" />
          Genotype View
        </button>
      )}

      {genotypePanelOpen && (
        <button
          onClick={toggleGenotypePanel}
          className="fixed bottom-4 right-4 z-20 flex items-center gap-2 px-3 py-2 bg-genome-surface border border-purple-500/30 rounded-lg text-xs font-sans text-purple-400 hover:text-purple-300 transition-all shadow-lg"
        >
          <Users className="w-4 h-4" />
          Hide Genotype
        </button>
      )}
    </div>
  );
}
