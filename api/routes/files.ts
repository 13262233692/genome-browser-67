import express, { type Request, type Response } from 'express'
import multer from 'multer'
import os from 'os'
import { fileService } from '../services/file-service.js'

const router = express.Router()

const upload = multer({
  dest: os.tmpdir(),
  limits: {
    fileSize: 500 * 1024 * 1024,
  },
})

router.post('/upload', upload.single('file'), async (req: Request, res: Response) => {
  try {
    const file = req.file
    if (!file) {
      res.status(400).json({ success: false, error: 'No file uploaded' })
      return
    }

    const fileName = file.originalname.toLowerCase()
    let result

    if (fileName.endsWith('.vcf') || fileName.endsWith('.vcf.gz')) {
      result = await fileService.addVCFFile(file.originalname, file.path)
    } else if (fileName.endsWith('.sam')) {
      result = await fileService.addSAMFile(file.originalname, file.path)
    } else if (fileName.endsWith('.bam')) {
      result = await fileService.addBAMFile(file.originalname, file.path)
    } else {
      res.status(400).json({ success: false, error: 'Unsupported file format. Please upload .vcf, .sam, or .bam files.' })
      return
    }

    res.json(result)
  } catch (e) {
    const error = e as Error
    res.status(500).json({ success: false, error: error.message })
  }
})

router.get('/', (req: Request, res: Response) => {
  const files = fileService.listFiles()
  res.json(files)
})

router.delete('/:fileId', (req: Request, res: Response) => {
  const { fileId } = req.params
  const success = fileService.removeFile(fileId)
  res.json({ success })
})

export default router
