import fs from 'fs';
import path from 'path';
import mammoth from 'mammoth';
import { createWorker } from 'tesseract.js';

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
  } else if (ext === '.docx') {
    return extractDocx(buffer);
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
    const { data } = await worker.recognize(buffer);
    const fullText = (data?.text || '').trim();
    return {
      text: fullText,
      pageCount: 1,
      pages: [{ pageNumber: 1, text: fullText }],
      fileType: 'unknown'
    };
  } finally {
    await worker.terminate().catch(() => {});
  }
}

async function extractDocx(buffer: Buffer): Promise<ExtractedDocument> {
  try {
    const result = await mammoth.extractRawText({ buffer });
    const fullText = (result.value || '').trim();
    return {
      text: fullText,
      pageCount: 1,
      pages: [{ pageNumber: 1, text: fullText }],
      fileType: 'docx'
    };
  } catch (err: any) {
    console.error('[ResumeExtractor] DOCX parsing error:', err);
    throw new Error(`Failed to extract text from DOCX: ${err?.message}`);
  }
}

