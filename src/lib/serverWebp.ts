import sharp from 'sharp';

/**
 * Auto-converts any uploaded image buffer (JPG, PNG, WebP, GIF, AVIF, etc.)
 * into an orientation-corrected, size-optimized WebP buffer.
 */
export async function convertBufferToWebp(
  input: Buffer,
  opts: { maxWidth?: number; maxHeight?: number; quality?: number } = {}
): Promise<Buffer> {
  const { maxWidth = 1600, maxHeight, quality = 84 } = opts;
  let pipeline = sharp(input, { failOn: 'none' }).rotate();
  if (maxWidth || maxHeight) {
    pipeline = pipeline.resize({
      width: maxWidth,
      height: maxHeight,
      fit: 'inside',
      withoutEnlargement: true,
    });
  }
  return pipeline.webp({ quality, effort: 4 }).toBuffer();
}
