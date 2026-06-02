import { readFile } from 'fs/promises'
import type { VariantRecord, SampleGenotype, Genotype, VariantWithGenotypes, GenotypeMatrix } from '../../shared/types.js'

export class VCFParser {
  private variants: VariantRecord[] = []
  private variantsWithGenotypes: VariantWithGenotypes[] = []
  private indexByChrom: Map<string, number[]> = new Map()
  private headerLines: string[] = []
  private sampleIds: string[] = []
  private formatFields: string[] = []

  async parse(filePath: string): Promise<number> {
    const content = await readFile(filePath, 'utf-8')
    const lines = content.split('\n')

    for (const line of lines) {
      const trimmed = line.trim()
      if (!trimmed) continue

      if (trimmed.startsWith('##')) {
        this.headerLines.push(trimmed)
        continue
      }

      if (trimmed.startsWith('#')) {
        const fields = trimmed.split('\t')
        if (fields.length > 8) {
          this.sampleIds = fields.slice(9)
        }
        continue
      }

      const variant = this.parseDataLine(trimmed)
      if (variant) {
        const variantWithGT = this.parseGenotypeLine(trimmed, variant)
        const idx = this.variants.length
        this.variants.push(variant)
        this.variantsWithGenotypes.push(variantWithGT)
        const chrom = variant.chrom
        if (!this.indexByChrom.has(chrom)) {
          this.indexByChrom.set(chrom, [])
        }
        this.indexByChrom.get(chrom)!.push(idx)
      }
    }

    return this.variants.length
  }

  private parseDataLine(line: string): VariantRecord | null {
    const fields = line.split('\t')
    if (fields.length < 8) return null

    const chrom = fields[0]
    const pos = parseInt(fields[1], 10)
    const id = fields[2]
    const ref = fields[3]
    const alt = fields[4] === '.' ? [] : fields[4].split(',')
    const qual = fields[5] === '.' ? 0 : parseFloat(fields[5])
    const filter = fields[6]
    const info = this.parseInfoField(fields[7])

    return { chrom, pos, id, ref, alt, qual, filter, info }
  }

  private parseGenotypeLine(line: string, variant: VariantRecord): VariantWithGenotypes {
    const fields = line.split('\t')
    const formatStr = fields[8] || 'GT'
    this.formatFields = formatStr.split(':')
    const gtIdx = this.formatFields.indexOf('GT')
    const dpIdx = this.formatFields.indexOf('DP')
    const gqIdx = this.formatFields.indexOf('GQ')

    const samples: SampleGenotype[] = []

    for (let i = 9; i < fields.length; i++) {
      const sampleId = this.sampleIds[i - 9] || `Sample${i - 8}`
      const sampleFields = fields[i].split(':')

      const gtStr = gtIdx >= 0 ? (sampleFields[gtIdx] || './.') : './.'
      const genotype = this.normalizeGenotype(gtStr)
      const alternateAlleles = this.countAlternateAlleles(genotype)
      const phased = gtStr.includes('|')

      let dp: number | null = null
      if (dpIdx >= 0 && sampleFields[dpIdx]) {
        const parsed = parseInt(sampleFields[dpIdx], 10)
        if (!isNaN(parsed)) dp = parsed
      }

      let gq: number | null = null
      if (gqIdx >= 0 && sampleFields[gqIdx]) {
        const parsed = parseInt(sampleFields[gqIdx], 10)
        if (!isNaN(parsed)) gq = parsed
      }

      samples.push({ sampleId, genotype, alternateAlleles, phased, dp, gq })
    }

    return { ...variant, formatFields: [...this.formatFields], samples }
  }

  private normalizeGenotype(gt: string): Genotype {
    const cleaned = gt.replace(/[|/]/g, '/')
    if (cleaned === '.' || cleaned === './.') return './.'
    const alleles = cleaned.split('/')
    alleles.sort((a, b) => {
      if (a === '.') return 1
      if (b === '.') return -1
      return parseInt(a, 10) - parseInt(b, 10)
    })
    return alleles.join('/') as Genotype
  }

  private countAlternateAlleles(gt: Genotype): number {
    if (gt === './.' || gt === '.') return 0
    return gt.split('/').filter(a => a !== '.' && a !== '0').length
  }

  private parseInfoField(infoStr: string): Record<string, string> {
    const info: Record<string, string> = {}
    if (!infoStr || infoStr === '.') return info

    const pairs = infoStr.split(';')
    for (const pair of pairs) {
      const eqIdx = pair.indexOf('=')
      if (eqIdx === -1) {
        info[pair] = 'true'
      } else {
        info[pair.substring(0, eqIdx)] = pair.substring(eqIdx + 1)
      }
    }

    return info
  }

  private getVariantEnd(v: VariantRecord): number {
    const endStr = v.info?.END || v.info?.end || null
    if (endStr) {
      const end = parseInt(endStr, 10)
      if (!isNaN(end) && end > v.pos) return end
    }
    return v.pos + Math.max(v.ref.length - 1, 0)
  }

  queryRegion(chrom: string, start: number, end: number): VariantRecord[] {
    const indices = this.indexByChrom.get(chrom)
    if (!indices) return []

    const results: VariantRecord[] = []
    for (const idx of indices) {
      const v = this.variants[idx]
      const variantEnd = this.getVariantEnd(v)
      if (v.pos <= end && variantEnd >= start) {
        results.push(v)
      }
    }

    return results
  }

  queryRegionWithGenotypes(chrom: string, start: number, end: number): VariantWithGenotypes[] {
    const indices = this.indexByChrom.get(chrom)
    if (!indices) return []

    const results: VariantWithGenotypes[] = []
    for (const idx of indices) {
      const v = this.variantsWithGenotypes[idx]
      const variantEnd = this.getVariantEnd(v)
      if (v.pos <= end && variantEnd >= start) {
        results.push(v)
      }
    }

    return results
  }

  getGenotypeMatrix(chrom: string, start: number, end: number): GenotypeMatrix {
    const variantsWithGT = this.queryRegionWithGenotypes(chrom, start, end)

    return {
      chrom,
      start,
      end,
      sampleIds: this.sampleIds.length > 0 ? [...this.sampleIds] : [],
      variants: variantsWithGT.map(v => ({
        pos: v.pos,
        ref: v.ref,
        alt: v.alt,
        id: v.id,
        genotypes: v.samples.map(s => s.genotype),
      })),
    }
  }

  getSampleIds(): string[] {
    return [...this.sampleIds]
  }

  getVariantCount(): number {
    return this.variants.length
  }

  getChromosomes(): string[] {
    return Array.from(this.indexByChrom.keys())
  }

  getHeaderLines(): string[] {
    return this.headerLines
  }
}
