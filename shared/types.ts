export interface FileUploadResponse {
  fileId: string;
  fileName: string;
  fileType: "vcf" | "bam" | "sam";
  status: "parsing" | "ready" | "error";
  recordCount?: number;
}

export interface ReferenceSequence {
  chrom: string;
  start: number;
  end: number;
  sequence: string;
}

export interface ReadAlignment {
  readName: string;
  chrom: string;
  start: number;
  end: number;
  cigar: string;
  sequence: string;
  qual: string;
  flag: number;
  mapq: number;
  isReverse: boolean;
}

export interface VariantRecord {
  chrom: string;
  pos: number;
  id: string;
  ref: string;
  alt: string[];
  qual: number;
  filter: string;
  info: Record<string, string>;
}

export interface GeneAnnotation {
  geneName: string;
  chrom: string;
  start: number;
  end: number;
  strand: "+" | "-";
  exons: Array<{ start: number; end: number }>;
  utrs: Array<{ start: number; end: number; type: "5prime" | "3prime" }>;
}

export interface ClinVarAnnotation {
  variantId: string;
  clinVarAccession: string;
  clinicalSignificance: string;
  reviewStatus: string;
  condition: string[];
  lastEvaluated: string;
}

export interface VariantAnnotation {
  variant: VariantRecord;
  clinvar: ClinVarAnnotation | null;
  populationFreq: {
    source: string;
    alleleFreq: number;
  }[];
}

export interface ChromosomeInfo {
  name: string;
  length: number;
}

export type Genotype = "0/0" | "0/1" | "1/1" | "./." | "0/." | "./0" | "1/." | "./1" | string;

export interface SampleGenotype {
  sampleId: string;
  genotype: Genotype;
  alternateAlleles: number;
  phased: boolean;
  dp: number | null;
  gq: number | null;
}

export interface VariantWithGenotypes extends VariantRecord {
  formatFields: string[];
  samples: SampleGenotype[];
}

export interface GenotypeMatrix {
  chrom: string;
  start: number;
  end: number;
  sampleIds: string[];
  variants: Array<{
    pos: number;
    ref: string;
    alt: string[];
    id: string;
    genotypes: Genotype[];
  }>;
}

export interface PedigreeMember {
  id: string;
  fatherId: string | null;
  motherId: string | null;
  sex: "male" | "female" | "unknown";
  affected: "affected" | "unaffected" | "unknown";
}

export interface PedigreeAnalysis {
  pedigree: PedigreeMember[];
  compatibleModes: InheritanceMode[];
  segregation: Array<{
    variant: { pos: number; ref: string; alt: string[] };
    mode: InheritanceMode;
    consistent: boolean;
    reason: string;
  }>;
}

export type InheritanceMode =
  | "autosomal_dominant"
  | "autosomal_recessive"
  | "x_linked_dominant"
  | "x_linked_recessive"
  | "de_novo"
  | "compound_heterozygous";
