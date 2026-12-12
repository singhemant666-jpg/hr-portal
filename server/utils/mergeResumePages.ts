import path from 'path';
import sharp from 'sharp';

const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

export function isImageFile(filename: string): boolean {
  return IMAGE_EXTS.has(path.extname(filename || '').toLowerCase());
}

/**
 * Stitches multiple resume page photos (Page 1, Page 2, ...) vertically into a single
 * crisp, browser-viewable JPEG with a subtle gray page divider between pages.
 */
export async function mergeImagePagesIntoSingleResume(
  inputPaths: string[],
  outputPath: string,
  targetWidth = 1600,
  gapPx = 28
): Promise<{ width: number; height: number }> {
  const prepared: Array<{ buffer: Buffer; height: number }> = [];

  for (const filePath of inputPaths) {
    const { data, info } = await sharp(filePath)
      .rotate() // Respect phone camera EXIF orientation
      .resize({ width: targetWidth, withoutEnlargement: true })
      .jpeg({ quality: 88 })
      .toBuffer({ resolveWithObject: true });

    prepared.push({ buffer: data, height: info.height });
  }

  const totalHeight =
    prepared.reduce((sum, p) => sum + p.height, 0) + gapPx * Math.max(0, prepared.length - 1);

  let top = 0;
  const composites = prepared.map(p => {
    const item = { input: p.buffer, left: 0, top };
    top += p.height + gapPx;
    return item;
  });

  await sharp({
    create: {
      width: targetWidth,
      height: totalHeight,
      channels: 3,
      background: { r: 226, g: 232, b: 240 } // Subtle slate divider between pages
    }
  })
    .composite(composites)
    .jpeg({ quality: 84, mozjpeg: true })
    .toFile(outputPath);

  return { width: targetWidth, height: totalHeight };
}
