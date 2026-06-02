import { readFile } from 'fs/promises'
import type { ReadAlignment } from '../../shared/types.js'

export class SAMParser {
  private alignments: ReadAlignment[] = []
  private indexByChrom: Map<string, number[]> = new Map()

  async parse(filePath: string): Promise<number> {
    const content = await readFile(filePath, 'utf-8')
    const lines = content.split('\n')

    for (const line of lines) {
      const trimmed = line.trim()
      if (!trimmed) continue
      if (trimmed.startsWith('@')) continue

      const alignment = this.parseAlignmentLine(trimmed)
      if (alignment) {
        const idx = this.alignments.length
        this.alignments.push(alignment)
        const chrom = alignment.chrom
        if (!this.indexByChrom.has(chrom)) {
          this.indexByChrom.set(chrom, [])
        }
        this.indexByChrom.get(chrom)!.push(idx)
      }
    }

    return this.alignments.length
  }

  private parseAlignmentLine(line: string): ReadAlignment | null {
    const fields = line.split('\t')
    if (fields.length < 11) return null

    const readName = fields[0]
    const flag = parseInt(fields[1], 10)
    const chrom = fields[2]
    const start = parseInt(fields[3], 10)
    const mapq = parseInt(fields[4], 10)
    const cigar = fields[5]
    const sequence = fields[9]
    const qual = fields[10]

    const isReverse = (flag & 16) !== 0
    const end = this.computeEndFromCigar(start, cigar)

    return { readName, chrom, start, end, cigar, sequence, qual, flag, mapq, isReverse }
  }

  private computeEndFromCigar(start: number, cigar: string): number {
    let length = 0
    const operations = cigar.match(/(\d+)([MIDNSHP=X])/g)
    if (!operations) return start

    for (const op of operations) {
      const match = op.match(/(\d+)([MIDNSHP=X])/)
      if (!match) continue
      const len = parseInt(match[1], 10)
      const code = match[2]
      if ('MIDN=X'.includes(code)) {
        length += len
      }
    }

    return start + length - 1
  }

  queryRegion(chrom: string, start: number, end: number): ReadAlignment[] {
    const indices = this.indexByChrom.get(chrom)
    if (!indices) return []

    const results: ReadAlignment[] = []
    for (const idx of indices) {
      const a = this.alignments[idx]
      if (a.start <= end && a.end >= start) {
        results.push(a)
      }
    }

    return results
  }

  getAlignmentCount(): number {
    return this.alignments.length
  }

  getChromosomes(): string[] {
    return Array.from(this.indexByChrom.keys())
  }
}

export function isBAMFile(buffer: Buffer): boolean {
  return buffer.length >= 4
    && buffer[0] === 0x42
    && buffer[1] === 0x41
    && buffer[2] === 0x4D
    && buffer[3] === 0x01
}
