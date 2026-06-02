import type { GeneAnnotation } from '../../shared/types.js'

const DEMO_GENES: GeneAnnotation[] = [
  {
    geneName: 'TP53',
    chrom: 'chr17',
    start: 7668402,
    end: 7687550,
    strand: '-',
    exons: [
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
    ],
    utrs: [
      { start: 7687180, end: 7687550, type: '5prime' },
      { start: 7668402, end: 7668690, type: '3prime' },
    ],
  },
  {
    geneName: 'WRAP53',
    chrom: 'chr17',
    start: 7661778,
    end: 7671597,
    strand: '+',
    exons: [
      { start: 7661778, end: 7661914 },
      { start: 7665447, end: 7665592 },
      { start: 7670806, end: 7671597 },
    ],
    utrs: [
      { start: 7661778, end: 7661914, type: '5prime' },
      { start: 7671200, end: 7671597, type: '3prime' },
    ],
  },
  {
    geneName: 'ATP1B2',
    chrom: 'chr17',
    start: 7694200,
    end: 7708100,
    strand: '+',
    exons: [
      { start: 7694200, end: 7694400 },
      { start: 7695800, end: 7696000 },
      { start: 7697500, end: 7697700 },
      { start: 7701000, end: 7701300 },
      { start: 7703500, end: 7703700 },
      { start: 7705500, end: 7708100 },
    ],
    utrs: [
      { start: 7694200, end: 7694400, type: '5prime' },
      { start: 7707800, end: 7708100, type: '3prime' },
    ],
  },
  {
    geneName: 'CYB5D2',
    chrom: 'chr17',
    start: 7635000,
    end: 7648000,
    strand: '-',
    exons: [
      { start: 7635000, end: 7635300 },
      { start: 7637800, end: 7638100 },
      { start: 7640500, end: 7640800 },
      { start: 7643200, end: 7643500 },
      { start: 7646000, end: 7648000 },
    ],
    utrs: [
      { start: 7647500, end: 7648000, type: '5prime' },
      { start: 7635000, end: 7635300, type: '3prime' },
    ],
  },
  {
    geneName: 'TRAPPC6A',
    chrom: 'chr17',
    start: 7712000,
    end: 7729500,
    strand: '+',
    exons: [
      { start: 7712000, end: 7712400 },
      { start: 7715600, end: 7715900 },
      { start: 7718100, end: 7718400 },
      { start: 7721000, end: 7721300 },
      { start: 7724000, end: 7724300 },
      { start: 7726800, end: 7729500 },
    ],
    utrs: [
      { start: 7712000, end: 7712400, type: '5prime' },
      { start: 7728800, end: 7729500, type: '3prime' },
    ],
  },
]

export function getGeneAnnotations(chrom: string, start: number, end: number): GeneAnnotation[] {
  return DEMO_GENES.filter(g => g.chrom === chrom && g.start <= end && g.end >= start)
}

export function getAllGenes(): GeneAnnotation[] {
  return DEMO_GENES
}
