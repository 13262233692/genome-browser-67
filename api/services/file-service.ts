import { readFile, unlink } from 'fs/promises'
import { VCFParser } from './vcf-parser.js'
import { SAMParser, isBAMFile } from './bam-parser.js'
import type { FileUploadResponse, VariantRecord, ReadAlignment, GenotypeMatrix, VariantWithGenotypes } from '../../shared/types.js'
import { v4 as uuidv4 } from 'uuid'

interface ParsedVCFFile {
  fileId: string
  fileName: string
  fileType: 'vcf'
  parser: VCFParser
  status: 'parsing' | 'ready' | 'error'
}

interface ParsedBAMFile {
  fileId: string
  fileName: string
  fileType: 'bam' | 'sam'
  parser: SAMParser
  status: 'parsing' | 'ready' | 'error'
}

type ParsedFile = ParsedVCFFile | ParsedBAMFile

class FileService {
  private files: Map<string, ParsedFile> = new Map()

  async addVCFFile(fileName: string, filePath: string): Promise<FileUploadResponse> {
    const fileId = uuidv4()
    const parser = new VCFParser()

    const record: ParsedVCFFile = {
      fileId,
      fileName,
      fileType: 'vcf',
      parser,
      status: 'parsing',
    }

    this.files.set(fileId, record)

    try {
      const count = await parser.parse(filePath)
      record.status = 'ready'
      await this.cleanupTempFile(filePath)
      return {
        fileId,
        fileName,
        fileType: 'vcf',
        status: 'ready',
        recordCount: count,
      }
    } catch (e) {
      record.status = 'error'
      await this.cleanupTempFile(filePath)
      return {
        fileId,
        fileName,
        fileType: 'vcf',
        status: 'error',
      }
    }
  }

  async addSAMFile(fileName: string, filePath: string): Promise<FileUploadResponse> {
    const fileId = uuidv4()
    const parser = new SAMParser()

    const record: ParsedBAMFile = {
      fileId,
      fileName,
      fileType: 'sam',
      parser,
      status: 'parsing',
    }

    this.files.set(fileId, record)

    try {
      const count = await parser.parse(filePath)
      record.status = 'ready'
      await this.cleanupTempFile(filePath)
      return {
        fileId,
        fileName,
        fileType: 'sam',
        status: 'ready',
        recordCount: count,
      }
    } catch (e) {
      record.status = 'error'
      await this.cleanupTempFile(filePath)
      return {
        fileId,
        fileName,
        fileType: 'sam',
        status: 'error',
      }
    }
  }

  async addBAMFile(fileName: string, filePath: string): Promise<FileUploadResponse> {
    const buffer = await readFile(filePath)

    if (isBAMFile(buffer)) {
      await this.cleanupTempFile(filePath)
      return {
        fileId: uuidv4(),
        fileName,
        fileType: 'bam',
        status: 'error',
      }
    }

    return this.addSAMFile(fileName, filePath)
  }

  private async cleanupTempFile(filePath: string): Promise<void> {
    try {
      await unlink(filePath)
    } catch {
    }
  }

  removeFile(fileId: string): boolean {
    return this.files.delete(fileId)
  }

  getFile(fileId: string): ParsedFile | undefined {
    return this.files.get(fileId)
  }

  listFiles(): FileUploadResponse[] {
    return Array.from(this.files.values()).map((f) => ({
      fileId: f.fileId,
      fileName: f.fileName,
      fileType: f.fileType,
      status: f.status,
      recordCount:
        f.fileType === 'vcf'
          ? (f.parser as VCFParser).getVariantCount()
          : (f.parser as SAMParser).getAlignmentCount(),
    }))
  }

  getVariants(fileId: string, chrom: string, start: number, end: number): VariantRecord[] {
    const file = this.files.get(fileId)
    if (!file || file.fileType !== 'vcf' || file.status !== 'ready') {
      return []
    }
    return file.parser.queryRegion(chrom, start, end)
  }

  getReads(fileId: string, chrom: string, start: number, end: number): ReadAlignment[] {
    const file = this.files.get(fileId)
    if (!file || file.fileType === 'vcf' || file.status !== 'ready') {
      return []
    }
    return (file.parser as SAMParser).queryRegion(chrom, start, end)
  }

  getGenotypeMatrix(fileId: string, chrom: string, start: number, end: number): GenotypeMatrix | null {
    const file = this.files.get(fileId)
    if (!file || file.fileType !== 'vcf' || file.status !== 'ready') {
      return null
    }
    return file.parser.getGenotypeMatrix(chrom, start, end)
  }

  getVariantsWithGenotypes(fileId: string, chrom: string, start: number, end: number): VariantWithGenotypes[] {
    const file = this.files.get(fileId)
    if (!file || file.fileType !== 'vcf' || file.status !== 'ready') {
      return []
    }
    return file.parser.queryRegionWithGenotypes(chrom, start, end)
  }

  getSampleIds(fileId: string): string[] {
    const file = this.files.get(fileId)
    if (!file || file.fileType !== 'vcf' || file.status !== 'ready') {
      return []
    }
    return file.parser.getSampleIds()
  }
}

export const fileService = new FileService()
