import { create } from "zustand";
import type { VariantRecord, FileUploadResponse, GenotypeMatrix, PedigreeAnalysis } from "../../shared/types.js";

interface GenomeState {
  chrom: string;
  start: number;
  end: number;
  selectedVariant: VariantRecord | null;
  uploadedFiles: FileUploadResponse[];
  annotationPanelOpen: boolean;
  isLoading: boolean;
  genotypePanelOpen: boolean;
  genotypeMatrix: GenotypeMatrix | null;
  pedigreeAnalysis: PedigreeAnalysis | null;
  genotypeLoading: boolean;
  setRegion: (chrom: string, start: number, end: number) => void;
  selectVariant: (variant: VariantRecord | null) => void;
  setUploadedFiles: (files: FileUploadResponse[]) => void;
  toggleAnnotationPanel: () => void;
  setLoading: (loading: boolean) => void;
  addFile: (file: FileUploadResponse) => void;
  removeFile: (fileId: string) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  panLeft: () => void;
  panRight: () => void;
  toggleGenotypePanel: () => void;
  setGenotypeMatrix: (matrix: GenotypeMatrix | null) => void;
  setPedigreeAnalysis: (analysis: PedigreeAnalysis | null) => void;
  setGenotypeLoading: (loading: boolean) => void;
}

export const useGenomeStore = create<GenomeState>((set) => ({
  chrom: "chr17",
  start: 7660000,
  end: 7680000,
  selectedVariant: null,
  uploadedFiles: [],
  annotationPanelOpen: false,
  isLoading: false,
  genotypePanelOpen: false,
  genotypeMatrix: null,
  pedigreeAnalysis: null,
  genotypeLoading: false,
  setRegion: (chrom, start, end) => set({ chrom, start, end }),
  selectVariant: (variant) =>
    set({ selectedVariant: variant, annotationPanelOpen: variant !== null }),
  setUploadedFiles: (files) => set({ uploadedFiles: files }),
  toggleAnnotationPanel: () =>
    set((state) => ({ annotationPanelOpen: !state.annotationPanelOpen })),
  setLoading: (loading) => set({ isLoading: loading }),
  addFile: (file) =>
    set((state) => ({ uploadedFiles: [...state.uploadedFiles, file] })),
  removeFile: (fileId) =>
    set((state) => ({
      uploadedFiles: state.uploadedFiles.filter((f) => f.fileId !== fileId),
    })),
  zoomIn: () =>
    set((state) => {
      const range = state.end - state.start;
      const center = Math.floor((state.start + state.end) / 2);
      const newRange = Math.max(100, Math.floor(range / 2));
      return {
        start: center - Math.floor(newRange / 2),
        end: center + Math.floor(newRange / 2),
      };
    }),
  zoomOut: () =>
    set((state) => {
      const range = state.end - state.start;
      const center = Math.floor((state.start + state.end) / 2);
      const newRange = range * 2;
      return {
        start: center - Math.floor(newRange / 2),
        end: center + Math.floor(newRange / 2),
      };
    }),
  panLeft: () =>
    set((state) => {
      const range = state.end - state.start;
      const shift = Math.floor(range / 4);
      return { start: state.start - shift, end: state.end - shift };
    }),
  panRight: () =>
    set((state) => {
      const range = state.end - state.start;
      const shift = Math.floor(range / 4);
      return { start: state.start + shift, end: state.end + shift };
    }),
  toggleGenotypePanel: () =>
    set((state) => ({ genotypePanelOpen: !state.genotypePanelOpen })),
  setGenotypeMatrix: (matrix) => set({ genotypeMatrix: matrix }),
  setPedigreeAnalysis: (analysis) => set({ pedigreeAnalysis: analysis }),
  setGenotypeLoading: (loading) => set({ genotypeLoading: loading }),
}));
