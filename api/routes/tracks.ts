import express, { type Request, type Response } from 'express'
import {
  getTrackReference,
  getTrackVariants,
  getTrackReads,
  getTrackGenes,
  getChromosomeList,
} from '../services/track-service.js'

const router = express.Router()

router.get('/reference', (req: Request, res: Response) => {
  try {
    const { chrom, start, end } = req.query

    if (!chrom || !start || !end) {
      res.status(400).json({ success: false, error: 'Missing required parameters: chrom, start, end' })
      return
    }

    const result = getTrackReference(
      String(chrom),
      parseInt(String(start), 10),
      parseInt(String(end), 10)
    )

    if (!result) {
      res.status(404).json({ success: false, error: 'Chromosome not found' })
      return
    }

    res.json(result)
  } catch (e) {
    const error = e as Error
    res.status(500).json({ success: false, error: error.message })
  }
})

router.get('/reads/:fileId', (req: Request, res: Response) => {
  try {
    const { fileId } = req.params
    const { chrom, start, end } = req.query

    if (!chrom || !start || !end) {
      res.status(400).json({ success: false, error: 'Missing required parameters: chrom, start, end' })
      return
    }

    const result = getTrackReads(
      fileId,
      String(chrom),
      parseInt(String(start), 10),
      parseInt(String(end), 10)
    )

    res.json(result)
  } catch (e) {
    const error = e as Error
    res.status(500).json({ success: false, error: error.message })
  }
})

router.get('/variants/:fileId', (req: Request, res: Response) => {
  try {
    const { fileId } = req.params
    const { chrom, start, end } = req.query

    if (!chrom || !start || !end) {
      res.status(400).json({ success: false, error: 'Missing required parameters: chrom, start, end' })
      return
    }

    const result = getTrackVariants(
      fileId,
      String(chrom),
      parseInt(String(start), 10),
      parseInt(String(end), 10)
    )

    res.json(result)
  } catch (e) {
    const error = e as Error
    res.status(500).json({ success: false, error: error.message })
  }
})

router.get('/genes', (req: Request, res: Response) => {
  try {
    const { chrom, start, end } = req.query

    if (!chrom || !start || !end) {
      res.status(400).json({ success: false, error: 'Missing required parameters: chrom, start, end' })
      return
    }

    const result = getTrackGenes(
      String(chrom),
      parseInt(String(start), 10),
      parseInt(String(end), 10)
    )

    res.json(result)
  } catch (e) {
    const error = e as Error
    res.status(500).json({ success: false, error: error.message })
  }
})

router.get('/chromosomes', (req: Request, res: Response) => {
  try {
    const result = getChromosomeList()
    res.json(result)
  } catch (e) {
    const error = e as Error
    res.status(500).json({ success: false, error: error.message })
  }
})

export default router
