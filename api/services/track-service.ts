import { getReferenceSequence, getChromosomes } from './reference-genome.js'
import { getGeneAnnotations } from './gene-annotation.js'
import { fileService } from './file-service.js'
import type { ReferenceSequence, VariantRecord, ReadAlignment, GeneAnnotation, ChromosomeInfo } from '../../shared/types.js'

export function getTrackReference(chrom: string, start: number, end: number): ReferenceSequence | null {
  return getReferenceSequence(chrom, start, end)
}

export function getTrackVariants(fileId: string, chrom: string, start: number, end: number): VariantRecord[] {
  return fileService.getVariants(fileId, chrom, start, end)
}

export function getTrackReads(fileId: string, chrom: string, start: number, end: number): ReadAlignment[] {
  return fileService.getReads(fileId, chrom, start, end)
}

export function getTrackGenes(chrom: string, start: number, end: number): GeneAnnotation[] {
  return getGeneAnnotations(chrom, start, end)
}

export function getChromosomeList(): ChromosomeInfo[] {
  return getChromosomes()
}
