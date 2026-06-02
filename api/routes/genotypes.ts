import express, { type Request, type Response } from 'express'
import { fileService } from '../services/file-service.js'
import { analyzeInheritance, getDefaultPedigree } from '../services/pedigree-service.js'
import type { PedigreeMember } from '../../shared/types.js'

const router = express.Router()

router.get('/matrix/:fileId', (req: Request, res: Response) => {
  try {
    const { fileId } = req.params
    const { chrom, start, end } = req.query

    if (!chrom || !start || !end) {
      res.status(400).json({ success: false, error: 'Missing required parameters: chrom, start, end' })
      return
    }

    const result = fileService.getGenotypeMatrix(
      fileId,
      String(chrom),
      parseInt(String(start), 10),
      parseInt(String(end), 10)
    )

    if (!result) {
      res.status(404).json({ success: false, error: 'VCF file not found or not ready' })
      return
    }

    res.json(result)
  } catch (e) {
    const error = e as Error
    res.status(500).json({ success: false, error: error.message })
  }
})

router.post('/pedigree-analysis', (req: Request, res: Response) => {
  try {
    const { fileId, chrom, start, end, pedigree } = req.body

    if (!fileId || !chrom || !start || !end) {
      res.status(400).json({ success: false, error: 'Missing required parameters: fileId, chrom, start, end' })
      return
    }

    const variantsWithGT = fileService.getVariantsWithGenotypes(
      fileId,
      String(chrom),
      parseInt(String(start), 10),
      parseInt(String(end), 10)
    )

    if (variantsWithGT.length === 0) {
      res.json({
        pedigree: pedigree || [],
        compatibleModes: [],
        segregation: [],
      })
      return
    }

    let pedigreeData: PedigreeMember[] = pedigree
    if (!pedigreeData || pedigreeData.length === 0) {
      const sampleIds = fileService.getSampleIds(fileId)
      pedigreeData = getDefaultPedigree(sampleIds)
    }

    const result = analyzeInheritance(variantsWithGT, pedigreeData)
    res.json(result)
  } catch (e) {
    const error = e as Error
    res.status(500).json({ success: false, error: error.message })
  }
})

router.get('/samples/:fileId', (req: Request, res: Response) => {
  try {
    const { fileId } = req.params
    const sampleIds = fileService.getSampleIds(fileId)
    res.json({ sampleIds })
  } catch (e) {
    const error = e as Error
    res.status(500).json({ success: false, error: error.message })
  }
})

export default router
