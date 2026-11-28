import fs from 'fs';
import path from 'path';
import mammoth from 'mammoth';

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
    const parser = pdfParse || require('pdf-parse');
    const data = await parser(buffer);
    const fullText = (data.text || '').replace(/\r\n/g, '\n').trim();

    // Approximate page splitting if pages are separated by form feeds
    const pageSplits = fullText.split(/\f|\n\s*---\s*Page\s*\d+\s*---\s*\n/i);
    const pages = pageSplits.length > 1
      ? pageSplits.map((p: string, idx: number) => ({ pageNumber: idx + 1, text: p.trim() }))
      : [{ pageNumber: 1, text: fullText }];

    return {
      text: fullText,
      pageCount: data.numpages || pages.length || 1,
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

