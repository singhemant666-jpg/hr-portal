import fs from 'fs';
import path from 'path';
import mammoth from 'mammoth';
import sharp from 'sharp';
import { createWorker } from 'tesseract.js';
const WordExtractor = require('word-extractor');
const wordExtractor = new WordExtractor();

// pdf-parse import handling for CJS/ESM compatibility
let pdfParse: any = null;
try {
  pdfParse = require('pdf-parse');
} catch (e) {
  console.warn('[ResumeExtractor] pdf-parse direct require failed, using dynamic resolution');
}

export interface ExtractedDocument {
  text: string;
  pageCount: number;
  pages: { pageNumber: number; text: string }[];
  fileType: 'pdf' | 'docx' | 'txt' | 'unknown';
}

/**
 * Extracts plain text and page metadata from PDF, DOCX, or TXT file buffer.
 */
export async function extractTextFromBuffer(
  buffer: Buffer,
  filename: string
): Promise<ExtractedDocument> {
  const ext = path.extname(filename).toLowerCase();

  if (ext === '.pdf') {
    return extractPdf(buffer);
  } else if (ext === '.doc' || ext === '.docx') {
    return extractWordDocument(buffer, ext);
  } else if (['.png', '.jpg', '.jpeg', '.webp', '.bmp'].includes(ext)) {
    return extractImageOcr(buffer);
  } else {
    // Treat as UTF-8 text
    const text = buffer.toString('utf-8');
    return {
      text,
      pageCount: 1,
      pages: [{ pageNumber: 1, text }],
      fileType: 'txt'
    };
  }
}

/**
 * Extracts text from a file path on disk.
 */
export async function extractTextFromFile(filePath: string): Promise<ExtractedDocument> {
  if (!fs.existsSync(filePath)) {
    throw new Error(`File not found: ${filePath}`);
  }
  const buffer = fs.readFileSync(filePath);
  return extractTextFromBuffer(buffer, path.basename(filePath));
}

async function extractPdf(buffer: Buffer): Promise<ExtractedDocument> {
  try {
    const mod = pdfParse || require('pdf-parse');
    let fullText = '';
    let numPages = 1;

    if (mod && typeof mod.PDFParse === 'function') {
      // pdf-parse v2+ class API
      const instance = new mod.PDFParse({ data: buffer });
      try {
        const result = await instance.getText();
        fullText = (result?.text || '').replace(/\r\n/g, '\n').trim();
        numPages = result?.total || result?.pages?.length || 1;

        // If PDF is image-based / scanned (only page markers like "-- 1 of 1 --" or < 60 chars), run OCR
        const meaningfulText = fullText.replace(/--\s*\d+\s*of\s*\d+\s*--/gi, '').trim();
        if (meaningfulText.length < 60 && typeof instance.getScreenshot === 'function') {
          console.log('[ResumeExtractor] Image/scanned PDF detected; running OCR on rendered pages...');
          const shot = await instance.getScreenshot({ scale: 2.0, first: 3 });
          const pagesShots = shot?.pages || [];
          if (pagesShots.length > 0) {
            const worker = await createWorker('eng');
            try {
              const ocrParts: string[] = [];
              for (const p of pagesShots) {
                if (p?.dataUrl) {
                  const base64 = p.dataUrl.replace(/^data:image\/\w+;base64,/, '');
                  const imgBuf = Buffer.from(base64, 'base64');
                  const { data: ocrData } = await worker.recognize(imgBuf);
                  if (ocrData?.text?.trim()) {
                    ocrParts.push(ocrData.text.trim());
                  }
                }
              }
              const ocrFull = ocrParts.join('\n\n').trim();
              if (ocrFull.length > meaningfulText.length) {
                fullText = ocrFull;
              }
            } finally {
              await worker.terminate().catch(() => {});
            }
          }
        }
      } finally {
        if (typeof instance.destroy === 'function') {
          await instance.destroy().catch(() => {});
        }
      }
    } else if (typeof mod === 'function') {
      // pdf-parse v1 function API
      const data = await mod(buffer);
      fullText = (data?.text || '').replace(/\r\n/g, '\n').trim();
      numPages = data?.numpages || 1;
    } else if (mod && typeof mod.default === 'function') {
      const data = await mod.default(buffer);
      fullText = (data?.text || '').replace(/\r\n/g, '\n').trim();
      numPages = data?.numpages || 1;
    }

    // Approximate page splitting if pages are separated by form feeds
    const pageSplits = fullText.split(/\f|\n\s*---\s*Page\s*\d+\s*---\s*\n/i);
    const pages = pageSplits.length > 1
      ? pageSplits.map((p: string, idx: number) => ({ pageNumber: idx + 1, text: p.trim() }))
      : [{ pageNumber: 1, text: fullText }];

    return {
      text: fullText,
      pageCount: numPages || pages.length || 1,
      pages,
      fileType: 'pdf'
    };
  } catch (err: any) {
    console.warn('[ResumeExtractor] PDF parsing failed, attempting fallback text extraction:', err?.message);
    const fallbackText = buffer.toString('latin1').replace(/[^\x20-\x7E\n\r\t]/g, ' ');
    return {
      text: fallbackText.trim(),
      pageCount: 1,
      pages: [{ pageNumber: 1, text: fallbackText.trim() }],
      fileType: 'pdf'
    };
  }
}

async function extractImageOcr(buffer: Buffer): Promise<ExtractedDocument> {
  const worker = await createWorker('eng');
  try {
    // 1. Apply EXIF orientation, downscale huge phone photos cleanly, and enhance contrast
    const basePng = await sharp(buffer)
      .rotate()
      .resize({ width: 2200, height: 2200, fit: 'inside', withoutEnlargement: true })
      .grayscale()
      .normalize()
      .png()
      .toBuffer();

    let bestText = '';
    let bestConf = -1;

    const firstPass = await worker.recognize(basePng);
    bestConf = firstPass?.data?.confidence ?? 0;
    bestText = (firstPass?.data?.text || '').trim();

    // 2. If confidence is low (< 58), the phone photo may be rotated 90/270/180 without EXIF orientation
    if (bestConf < 58) {
      console.log(`[ResumeExtractor] Low OCR confidence (${bestConf}), testing 90/270/180 rotations...`);
      for (const angle of [90, 270, 180]) {
        const rotBuf = await sharp(basePng).rotate(angle).png().toBuffer();
        const pass = await worker.recognize(rotBuf);
        const conf = pass?.data?.confidence ?? 0;
        const txt = (pass?.data?.text || '').trim();
        if (conf > bestConf && txt.length > 20) {
          bestConf = conf;
          bestText = txt;
        }
        if (bestConf >= 65) break;
      }
    }

    return {
      text: bestText,
      pageCount: 1,
      pages: [{ pageNumber: 1, text: bestText }],
      fileType: 'unknown'
    };
  } finally {
    await worker.terminate().catch(() => {});
  }
}

async function extractWordDocument(buffer: Buffer, ext: string): Promise<ExtractedDocument> {
  // 1. Try mammoth first for .docx (ZIP/OOXML magic bytes 50 4B 03 04)
  const isZip = buffer.length >= 4 && buffer[0] === 0x50 && buffer[1] === 0x4b;
  if (ext === '.docx' || isZip) {
    try {
      const result = await mammoth.extractRawText({ buffer });
      const fullText = (result.value || '').replace(/\r\n/g, '\n').trim();
      if (fullText.length > 20) {
        return {
          text: fullText,
          pageCount: 1,
          pages: [{ pageNumber: 1, text: fullText }],
          fileType: 'docx'
        };
      }
    } catch (err: any) {
      console.warn('[ResumeExtractor] mammoth failed, trying word-extractor:', err?.message);
    }
  }

  // 2. Use word-extractor for legacy binary .doc (OLE2) and fallback .docx
  try {
    const doc = await wordExtractor.extract(buffer);
    const parts = [
      doc.getHeaders({ includeFooters: false }) || '',
      doc.getBody() || '',
      doc.getFooters() || ''
    ]
      .map((s: string) => s.trim())
      .filter(Boolean);
    const fullText = parts.join('\n\n').replace(/\r\n/g, '\n').trim();
    return {
      text: fullText,
      pageCount: 1,
      pages: [{ pageNumber: 1, text: fullText }],
      fileType: 'docx'
    };
  } catch (err: any) {
    console.error('[ResumeExtractor] Word extraction error:', err?.message);
    throw new Error(`Failed to extract text from Word document (${ext}): ${err?.message}`);
  }
}

