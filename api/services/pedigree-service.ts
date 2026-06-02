import type { Genotype, PedigreeMember, PedigreeAnalysis, InheritanceMode, VariantWithGenotypes } from '../../shared/types.js'

export function analyzeInheritance(
  variantsWithGT: VariantWithGenotypes[],
  pedigree: PedigreeMember[]
): PedigreeAnalysis {
  const segregation = variantsWithGT.map(v => {
    const analyses = ALL_MODES.map(mode => ({
      mode,
      consistent: checkMode(v, pedigree, mode),
      reason: getReason(v, pedigree, mode),
    }))

    const consistentModes = analyses.filter(a => a.consistent)
    const best = consistentModes.length > 0 ? consistentModes[0] : analyses[0]

    return {
      variant: { pos: v.pos, ref: v.ref, alt: v.alt },
      mode: best.mode,
      consistent: best.consistent,
      reason: best.reason,
    }
  })

  const compatibleModes = determineCompatibleModes(segregation)

  return { pedigree, compatibleModes, segregation }
}

const ALL_MODES: InheritanceMode[] = [
  'autosomal_dominant',
  'autosomal_recessive',
  'x_linked_dominant',
  'x_linked_recessive',
  'de_novo',
  'compound_heterozygous',
]

function getGenotypeForSample(v: VariantWithGenotypes, sampleId: string): Genotype {
  const s = v.samples.find(s => s.sampleId === sampleId)
  return s?.genotype || './.'
}

function isHomRef(gt: Genotype): boolean {
  return gt === '0/0'
}

function isHet(gt: Genotype): boolean {
  return gt === '0/1' || gt === '1/0'
}

function isHomAlt(gt: Genotype): boolean {
  return gt === '1/1'
}

function isMissing(gt: Genotype): boolean {
  return gt === './.' || gt === '.' || gt.includes('.')
}

function hasAlt(gt: Genotype): boolean {
  return isHet(gt) || isHomAlt(gt)
}

function checkMode(
  v: VariantWithGenotypes,
  pedigree: PedigreeMember[],
  mode: InheritanceMode
): boolean {
  const affected = pedigree.filter(m => m.affected === 'affected')
  const unaffected = pedigree.filter(m => m.affected === 'unaffected')

  if (affected.length === 0) return false

  switch (mode) {
    case 'autosomal_dominant':
      return checkAutosomalDominant(v, affected, unaffected)
    case 'autosomal_recessive':
      return checkAutosomalRecessive(v, affected, unaffected)
    case 'x_linked_dominant':
      return checkXLinkedDominant(v, pedigree, affected, unaffected)
    case 'x_linked_recessive':
      return checkXLinkedRecessive(v, pedigree, affected, unaffected)
    case 'de_novo':
      return checkDeNovo(v, pedigree, affected)
    case 'compound_heterozygous':
      return checkCompoundHet(v, affected, unaffected)
    default:
      return false
  }
}

function checkAutosomalDominant(
  v: VariantWithGenotypes,
  affected: PedigreeMember[],
  unaffected: PedigreeMember[]
): boolean {
  const allAffectedHaveAlt = affected.every(m => hasAlt(getGenotypeForSample(v, m.id)))
  const allUnaffectedAreRef = unaffected.every(m => isHomRef(getGenotypeForSample(v, m.id)) || isMissing(getGenotypeForSample(v, m.id)))
  return allAffectedHaveAlt && allUnaffectedAreRef
}

function checkAutosomalRecessive(
  v: VariantWithGenotypes,
  affected: PedigreeMember[],
  unaffected: PedigreeMember[]
): boolean {
  const allAffectedHomAlt = affected.every(m => isHomAlt(getGenotypeForSample(v, m.id)))
  const parentsCarriers = unaffected.every(m => {
    const gt = getGenotypeForSample(v, m.id)
    return isHet(gt) || isHomAlt(gt) || isMissing(gt)
  })
  return allAffectedHomAlt && parentsCarriers
}

function checkXLinkedDominant(
  v: VariantWithGenotypes,
  pedigree: PedigreeMember[],
  affected: PedigreeMember[],
  unaffected: PedigreeMember[]
): boolean {
  const affectedMales = affected.filter(m => m.sex === 'male')
  const affectedFemales = affected.filter(m => m.sex === 'female')
  const unaffectedMales = unaffected.filter(m => m.sex === 'male')

  const malesAffectedHaveAlt = affectedMales.every(m => hasAlt(getGenotypeForSample(v, m.id)))
  const femalesAffectedHaveAlt = affectedFemales.every(m => hasAlt(getGenotypeForSample(v, m.id)))
  const unaffectedMalesAreRef = unaffectedMales.every(m => isHomRef(getGenotypeForSample(v, m.id)) || isMissing(getGenotypeForSample(v, m.id)))

  return malesAffectedHaveAlt && femalesAffectedHaveAlt && unaffectedMalesAreRef
}

function checkXLinkedRecessive(
  v: VariantWithGenotypes,
  pedigree: PedigreeMember[],
  affected: PedigreeMember[],
  unaffected: PedigreeMember[]
): boolean {
  const affectedMales = affected.filter(m => m.sex === 'male')
  const unaffectedFemales = unaffected.filter(m => m.sex === 'female')

  const malesAffectedHomAlt = affectedMales.every(m => isHomAlt(getGenotypeForSample(v, m.id)) || hasAlt(getGenotypeForSample(v, m.id)))
  const femalesUnaffectedCarrierOrRef = unaffectedFemales.every(m => {
    const gt = getGenotypeForSample(v, m.id)
    return isHomRef(gt) || isHet(gt) || isMissing(gt)
  })

  return malesAffectedHomAlt && femalesUnaffectedCarrierOrRef
}

function checkDeNovo(
  v: VariantWithGenotypes,
  pedigree: PedigreeMember[],
  affected: PedigreeMember[]
): boolean {
  for (const child of affected) {
    const father = pedigree.find(m => m.id === child.fatherId)
    const mother = pedigree.find(m => m.id === child.motherId)
    if (!father && !mother) continue

    const childGt = getGenotypeForSample(v, child.id)
    if (!hasAlt(childGt)) continue

    let parentsRef = true
    if (father) {
      const fGt = getGenotypeForSample(v, father.id)
      if (!isHomRef(fGt) && !isMissing(fGt)) parentsRef = false
    }
    if (mother) {
      const mGt = getGenotypeForSample(v, mother.id)
      if (!isHomRef(mGt) && !isMissing(mGt)) parentsRef = false
    }

    if (parentsRef) return true
  }

  return false
}

function checkCompoundHet(
  v: VariantWithGenotypes,
  affected: PedigreeMember[],
  unaffected: PedigreeMember[]
): boolean {
  const affectedAllHet = affected.every(m => isHet(getGenotypeForSample(v, m.id)))
  const unaffectedNotBothHet = unaffected.every(m => {
    const gt = getGenotypeForSample(v, m.id)
    return !isHet(gt) || isHomRef(gt) || isMissing(gt)
  })
  return affectedAllHet && unaffectedNotBothHet
}

function getReason(
  v: VariantWithGenotypes,
  pedigree: PedigreeMember[],
  mode: InheritanceMode
): string {
  const affected = pedigree.filter(m => m.affected === 'affected')
  const unaffected = pedigree.filter(m => m.affected === 'unaffected')

  const consistent = checkMode(v, pedigree, mode)
  const affectedGts = affected.map(m => `${m.id}=${getGenotypeForSample(v, m.id)}`).join(', ')
  const unaffectedGts = unaffected.map(m => `${m.id}=${getGenotypeForSample(v, m.id)}`).join(', ')

  const modeLabels: Record<InheritanceMode, string> = {
    autosomal_dominant: 'AD',
    autosomal_recessive: 'AR',
    x_linked_dominant: 'XLD',
    x_linked_recessive: 'XLR',
    de_novo: 'De novo',
    compound_heterozygous: 'CompHet',
  }

  if (consistent) {
    return `${modeLabels[mode]} consistent: affected[${affectedGts}] unaffected[${unaffectedGts}]`
  }
  return `${modeLabels[mode]} inconsistent: affected[${affectedGts}] unaffected[${unaffectedGts}]`
}

function determineCompatibleModes(
  segregation: PedigreeAnalysis['segregation']
): InheritanceMode[] {
  const modeCounts = new Map<InheritanceMode, number>()
  for (const seg of segregation) {
    if (seg.consistent) {
      modeCounts.set(seg.mode, (modeCounts.get(seg.mode) || 0) + 1)
    }
  }

  const sorted = Array.from(modeCounts.entries()).sort((a, b) => b[1] - a[1])
  return sorted.map(([mode]) => mode)
}

export function getDefaultPedigree(sampleIds: string[]): PedigreeMember[] {
  if (sampleIds.length === 0) return []

  if (sampleIds.length >= 3) {
    return sampleIds.map((id, i) => {
      if (i === 0) return { id, fatherId: null, motherId: null, sex: 'male' as const, affected: 'unaffected' as const }
      if (i === 1) return { id, fatherId: null, motherId: null, sex: 'female' as const, affected: 'unaffected' as const }
      if (i === 2) return { id, fatherId: sampleIds[0], motherId: sampleIds[1], sex: 'unknown' as const, affected: 'affected' as const }
      return { id, fatherId: sampleIds[0], motherId: sampleIds[1], sex: 'unknown' as const, affected: 'unknown' as const }
    })
  }

  if (sampleIds.length === 2) {
    return [
      { id: sampleIds[0], fatherId: null, motherId: null, sex: 'unknown', affected: 'affected' },
      { id: sampleIds[1], fatherId: null, motherId: null, sex: 'unknown', affected: 'unaffected' },
    ]
  }

  return [
    { id: sampleIds[0], fatherId: null, motherId: null, sex: 'unknown', affected: 'affected' },
  ]
}
