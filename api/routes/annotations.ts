import express, { type Request, type Response } from 'express'
import { getVariantAnnotation, getClinVarByAccession } from '../services/annotation-service.js'
import type { VariantRecord } from '../../shared/types.js'

const router = express.Router()

function parseInfoField(infoStr: string | null): Record<string, string> {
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

router.get('/variant', async (req: Request, res: Response) => {
  try {
    const { chrom, pos, ref, alt, info } = req.query

    if (!chrom || !pos || !ref || !alt) {
      res.status(400).json({ success: false, error: 'Missing required parameters: chrom, pos, ref, alt' })
      return
    }

    const variant: VariantRecord = {
      chrom: String(chrom),
      pos: parseInt(String(pos), 10),
      id: '.',
      ref: String(ref),
      alt: String(alt).split(','),
      qual: 0,
      filter: '.',
      info: info ? parseInfoField(String(info)) : {},
    }

    const result = await getVariantAnnotation(variant)
    res.json(result)
  } catch (e) {
    const error = e as Error
    res.status(500).json({ success: false, error: error.message })
  }
})

router.get('/clinvar/:accession', async (req: Request, res: Response) => {
  try {
    const { accession } = req.params
    const result = await getClinVarByAccession(accession)

    if (!result) {
      res.status(404).json({ success: false, error: 'ClinVar accession not found' })
      return
    }

    res.json(result)
  } catch (e) {
    const error = e as Error
    res.status(500).json({ success: false, error: error.message })
  }
})

export default router
