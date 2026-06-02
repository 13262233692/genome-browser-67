import type { ReferenceSequence, ChromosomeInfo } from '../../shared/types.js'

const CHROMOSOMES: ChromosomeInfo[] = [
  { name: 'chr1', length: 248956422 },
  { name: 'chr2', length: 242193529 },
  { name: 'chr3', length: 198295559 },
  { name: 'chr4', length: 190214555 },
  { name: 'chr5', length: 181538259 },
  { name: 'chr6', length: 170805979 },
  { name: 'chr7', length: 159345973 },
  { name: 'chr8', length: 145138636 },
  { name: 'chr9', length: 138394717 },
  { name: 'chr10', length: 133797422 },
  { name: 'chr11', length: 135086622 },
  { name: 'chr12', length: 133275309 },
  { name: 'chr13', length: 114364328 },
  { name: 'chr14', length: 107043718 },
  { name: 'chr15', length: 101991189 },
  { name: 'chr16', length: 90338345 },
  { name: 'chr17', length: 83257441 },
  { name: 'chr18', length: 80373285 },
  { name: 'chr19', length: 58617616 },
  { name: 'chr20', length: 64444167 },
  { name: 'chr21', length: 46709983 },
  { name: 'chr22', length: 50818468 },
  { name: 'chrX', length: 156040895 },
  { name: 'chrY', length: 57227415 },
  { name: 'chrM', length: 16569 },
]

const DEMO_CHROM = 'chr17'
const DEMO_START = 7500000
const DEMO_END = 7800000
const DEMO_LENGTH = DEMO_END - DEMO_START

const EXON_REGIONS: Array<{ start: number; end: number }> = [
  { start: 7668402, end: 7668690 },
  { start: 7673703, end: 7673837 },
  { start: 7674180, end: 7674290 },
  { start: 7674857, end: 7674983 },
  { start: 7675097, end: 7675244 },
  { start: 7675986, end: 7676102 },
  { start: 7676334, end: 7676449 },
  { start: 7676580, end: 7676672 },
  { start: 7676863, end: 7677019 },
  { start: 7677385, end: 7677553 },
  { start: 7678514, end: 7687550 },
]

function seededRandom(seed: number): () => number {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) & 0xffffffff
    return (s >>> 0) / 0xffffffff
  }
}

function generateDemoSequence(): string {
  const rng = seededRandom(42)
  const bases = ['A', 'T', 'C', 'G']
  const seq: string[] = new Array(DEMO_LENGTH)

  for (let i = 0; i < DEMO_LENGTH; i++) {
    const genomePos = DEMO_START + i
    const isExon = EXON_REGIONS.some(r => genomePos >= r.start && genomePos <= r.end)

    if (isExon) {
      const gcBias = rng()
      if (gcBias < 0.28) seq[i] = 'G'
      else if (gcBias < 0.56) seq[i] = 'C'
      else if (gcBias < 0.78) seq[i] = 'A'
      else seq[i] = 'T'
    } else {
      const r = rng()
      if (r < 0.30) seq[i] = 'A'
      else if (r < 0.58) seq[i] = 'T'
      else if (r < 0.78) seq[i] = 'G'
      else seq[i] = 'C'
    }
  }

  return seq.join('')
}

let demoSequenceCache: string | null = null

function getDemoSequence(): string {
  if (!demoSequenceCache) {
    demoSequenceCache = generateDemoSequence()
  }
  return demoSequenceCache
}

export function getChromosomes(): ChromosomeInfo[] {
  return CHROMOSOMES
}

export function getChromosomeLength(chrom: string): number | null {
  const chr = CHROMOSOMES.find(c => c.name === chrom)
  return chr ? chr.length : null
}

export function getReferenceSequence(chrom: string, start: number, end: number): ReferenceSequence | null {
  if (chrom !== DEMO_CHROM) {
    const chrLen = getChromosomeLength(chrom)
    if (chrLen === null) return null
    return {
      chrom,
      start,
      end,
      sequence: generateGenericSequence(chrom, start, end),
    }
  }

  if (start < DEMO_START || end > DEMO_END) {
    const chrLen = getChromosomeLength(chrom)!
    const clampedStart = Math.max(start, 0)
    const clampedEnd = Math.min(end, chrLen)
    return {
      chrom,
      start: clampedStart,
      end: clampedEnd,
      sequence: generateGenericSequence(chrom, clampedStart, clampedEnd),
    }
  }

  const seq = getDemoSequence()
  const subStart = start - DEMO_START
  const subEnd = end - DEMO_START
  const subsequence = seq.substring(subStart, subEnd)

  return {
    chrom,
    start,
    end,
    sequence: subsequence,
  }
}

function generateGenericSequence(chrom: string, start: number, end: number): string {
  const seed = hashString(chrom) + start
  const rng = seededRandom(seed)
  const bases = ['A', 'T', 'C', 'G']
  const length = end - start
  const seq: string[] = new Array(length)

  for (let i = 0; i < length; i++) {
    const r = rng()
    if (r < 0.295) seq[i] = 'A'
    else if (r < 0.585) seq[i] = 'T'
    else if (r < 0.79) seq[i] = 'G'
    else seq[i] = 'C'
  }

  return seq.join('')
}

function hashString(str: string): number {
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i)
    hash = ((hash << 5) - hash) + char
    hash = hash & hash
  }
  return Math.abs(hash)
}
