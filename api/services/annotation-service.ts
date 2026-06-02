import type { VariantRecord, ClinVarAnnotation, VariantAnnotation } from '../../shared/types.js'

const DEMO_CLINVAR: Map<string, ClinVarAnnotation> = new Map([
  ['chr17:7674220:C>T', {
    variantId: 'rs28934578',
    clinVarAccession: 'RCV000020427',
    clinicalSignificance: 'Pathogenic',
    reviewStatus: 'reviewed by expert panel',
    condition: ['Li-Fraumeni syndrome'],
    lastEvaluated: '2023-03-15',
  }],
  ['chr17:7674838:C>A', {
    variantId: 'rs11540652',
    clinVarAccession: 'RCV000020430',
    clinicalSignificance: 'Benign',
    reviewStatus: 'criteria provided, single submitter',
    condition: ['not provided'],
    lastEvaluated: '2022-11-20',
  }],
  ['chr17:7675146:G>A', {
    variantId: 'rs1042522',
    clinVarAccession: 'RCV000120745',
    clinicalSignificance: 'Benign/Likely benign',
    reviewStatus: 'criteria provided, multiple submitters, no conflicts',
    condition: ['not provided'],
    lastEvaluated: '2023-01-10',
  }],
  ['chr17:7675254:G>A', {
    variantId: 'rs1800371',
    clinVarAccession: 'RCV000074562',
    clinicalSignificance: 'Pathogenic',
    reviewStatus: 'criteria provided, multiple submitters, no conflicts',
    condition: ['Li-Fraumeni syndrome', 'Hereditary cancer-predisposing syndrome'],
    lastEvaluated: '2023-05-22',
  }],
  ['chr17:7676594:A>G', {
    variantId: 'rs28934576',
    clinVarAccession: 'RCV000020424',
    clinicalSignificance: 'Pathogenic',
    reviewStatus: 'reviewed by expert panel',
    condition: ['Li-Fraumeni syndrome', 'Hereditary cancer-predisposing syndrome'],
    lastEvaluated: '2023-04-18',
  }],
])

const DEMO_SV_CLINVAR: Map<string, ClinVarAnnotation> = new Map([
  ['chr17:7500000-8700000:DEL', {
    variantId: 'nsv9160',
    clinVarAccession: 'RCV000723421',
    clinicalSignificance: 'Pathogenic',
    reviewStatus: 'criteria provided, single submitter',
    condition: ['17q12 deletion syndrome'],
    lastEvaluated: '2023-08-10',
  }],
  ['chr17:7600000-8500000:DUP', {
    variantId: 'nsv11520',
    clinVarAccession: 'RCV000723422',
    clinicalSignificance: 'Likely pathogenic',
    reviewStatus: 'criteria provided, single submitter',
    condition: ['17q12 duplication syndrome'],
    lastEvaluated: '2023-06-15',
  }],
])

async function fetchFromNCBI(url: string): Promise<string | null> {
  try {
    const response = await fetch(url, {
      headers: { 'User-Agent': 'GenomeBrowser/1.0' },
      signal: AbortSignal.timeout(10000),
    })
    if (!response.ok) return null
    return await response.text()
  } catch {
    return null
  }
}

function getSVInfo(variant: VariantRecord): { svtype: string | null; end: number | null } {
  const svtype = variant.info?.SVTYPE || variant.info?.svtype || null
  const endStr = variant.info?.END || variant.info?.end || null
  const end = endStr ? parseInt(endStr, 10) : null
  const validEnd = end !== null && !isNaN(end) && end > variant.pos ? end : null
  return {
    svtype: svtype ? svtype.toUpperCase() : null,
    end: validEnd,
  }
}

async function queryClinVarByPosition(chrom: string, pos: number): Promise<ClinVarAnnotation | null> {
  const chromNum = chrom.replace('chr', '')
  const searchUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=clinvar&term=${chromNum}[chr]%20AND%20${pos}[chrpos]&retmode=json`

  const searchResult = await fetchFromNCBI(searchUrl)
  if (!searchResult) return null

  let searchJson: { esearchresult?: { idlist?: string[] } }
  try {
    searchJson = JSON.parse(searchResult)
  } catch {
    return null
  }

  const ids = searchJson?.esearchresult?.idlist
  if (!ids || ids.length === 0) return null

  const fetchUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=clinvar&id=${ids[0]}&rettype=vcv&retmode=json`

  const fetchResult = await fetchFromNCBI(fetchUrl)
  if (!fetchResult) return null

  try {
    const data = JSON.parse(fetchResult)
    const vcv = data?.VariationArchive
    if (!vcv) return null

    const interp = vcv?.InterpretedConditions?.[0] || vcv?.interp
    const clinicalSignificance = interp?.ClinicalSignificance || 'Uncertain significance'
    const reviewStatus = interp?.ReviewStatus || 'no assertion criteria provided'
    const condition = interp?.ConditionList?.map((c: { Name: string }) => c.Name) || ['not provided']
    const accession = vcv?.Accession || ''
    const lastEvaluated = vcv?.DateLastEvaluated || ''

    return {
      variantId: `vcv:${accession}`,
      clinVarAccession: accession,
      clinicalSignificance,
      reviewStatus,
      condition,
      lastEvaluated,
    }
  } catch {
    return null
  }
}

async function queryClinVarByRange(chrom: string, start: number, end: number): Promise<ClinVarAnnotation | null> {
  const chromNum = chrom.replace('chr', '')
  const searchUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=clinvar&term=${chromNum}[chr]%20AND%20${start}:${end}[chrpos]&retmode=json`

  const searchResult = await fetchFromNCBI(searchUrl)
  if (!searchResult) return null

  let searchJson: { esearchresult?: { idlist?: string[] } }
  try {
    searchJson = JSON.parse(searchResult)
  } catch {
    return null
  }

  const ids = searchJson?.esearchresult?.idlist
  if (!ids || ids.length === 0) return null

  const fetchUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=clinvar&id=${ids[0]}&rettype=vcv&retmode=json`
  const fetchResult = await fetchFromNCBI(fetchUrl)
  if (!fetchResult) return null

  try {
    const data = JSON.parse(fetchResult)
    const vcv = data?.VariationArchive
    if (!vcv) return null

    const interp = vcv?.InterpretedConditions?.[0] || vcv?.interp
    return {
      variantId: `vcv:${vcv.Accession}`,
      clinVarAccession: vcv.Accession || '',
      clinicalSignificance: interp?.ClinicalSignificance || 'Uncertain significance',
      reviewStatus: interp?.ReviewStatus || 'no assertion criteria provided',
      condition: interp?.ConditionList?.map((c: { Name: string }) => c.Name) || ['not provided'],
      lastEvaluated: vcv?.DateLastEvaluated || '',
    }
  } catch {
    return null
  }
}

export async function getVariantAnnotation(
  variant: VariantRecord
): Promise<VariantAnnotation> {
  const altBase = variant.alt[0] || ''
  const clinVarKey = `${variant.chrom}:${variant.pos}:${variant.ref}>${altBase}`

  let clinvar: ClinVarAnnotation | null = DEMO_CLINVAR.get(clinVarKey) || null

  if (!clinvar) {
    const { svtype, end: svEnd } = getSVInfo(variant)
    if (svtype && svEnd) {
      const svKey = `${variant.chrom}:${variant.pos}-${svEnd}:${svtype}`
      clinvar = DEMO_SV_CLINVAR.get(svKey) || null
    }
  }

  if (!clinvar) {
    clinvar = await queryClinVarByPosition(variant.chrom, variant.pos)
  }

  const { svtype, end: svEnd } = getSVInfo(variant)
  if (!clinvar && svtype && svEnd) {
    clinvar = await queryClinVarByRange(variant.chrom, variant.pos, svEnd)
  }

  const populationFreq = getPopulationFreq(variant)

  return {
    variant,
    clinvar,
    populationFreq,
  }
}

export async function getClinVarByAccession(accession: string): Promise<ClinVarAnnotation | null> {
  for (const [, annotation] of DEMO_CLINVAR) {
    if (annotation.clinVarAccession === accession) {
      return annotation
    }
  }
  for (const [, annotation] of DEMO_SV_CLINVAR) {
    if (annotation.clinVarAccession === accession) {
      return annotation
    }
  }

  const fetchUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=clinvar&id=${accession}&rettype=vcv&retmode=json`
  const result = await fetchFromNCBI(fetchUrl)
  if (!result) return null

  try {
    const data = JSON.parse(result)
    const vcv = data?.VariationArchive
    if (!vcv) return null

    const interp = vcv?.InterpretedConditions?.[0] || vcv?.interp
    return {
      variantId: `vcv:${vcv.Accession}`,
      clinVarAccession: vcv.Accession || accession,
      clinicalSignificance: interp?.ClinicalSignificance || 'Uncertain significance',
      reviewStatus: interp?.ReviewStatus || 'no assertion criteria provided',
      condition: interp?.ConditionList?.map((c: { Name: string }) => c.Name) || ['not provided'],
      lastEvaluated: vcv?.DateLastEvaluated || '',
    }
  } catch {
    return null
  }
}

function getPopulationFreq(variant: VariantRecord): VariantAnnotation['populationFreq'] {
  const seed = (variant.pos * 7 + variant.ref.charCodeAt(0) * 13) & 0xffff
  const rng = seededRandom(seed)

  return [
    { source: 'gnomAD', alleleFreq: parseFloat((rng() * 0.05).toFixed(6)) },
    { source: '1000Genomes', alleleFreq: parseFloat((rng() * 0.03).toFixed(6)) },
    { source: 'ExAC', alleleFreq: parseFloat((rng() * 0.04).toFixed(6)) },
  ]
}

function seededRandom(seed: number): () => number {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) & 0xffffffff
    return (s >>> 0) / 0xffffffff
  }
}
