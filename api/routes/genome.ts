import express, { type Request, type Response } from 'express'
import { getChromosomeList } from '../services/track-service.js'

const router = express.Router()

router.get('/chromosomes', (req: Request, res: Response) => {
  try {
    const chromosomes = getChromosomeList()
    res.json(chromosomes)
  } catch (e) {
    const error = e as Error
    res.status(500).json({ success: false, error: error.message })
  }
})

export default router
