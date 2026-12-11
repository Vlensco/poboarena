import path from 'path';

export const UPLOAD_ROOT = path.resolve(process.cwd(), 'uploads');
export const SAFE_SEGMENT = /^[a-zA-Z0-9_-]{1,64}(\.(jpg|jpeg|png|webp))?$/;

/** Resolves a public photo path to a file inside UPLOAD_ROOT, or null when it would escape it. */
export function resolveUpload(segments: string[]): string | null {
  if (!segments.length || !segments.every(s => SAFE_SEGMENT.test(s))) return null;
  const full = path.resolve(UPLOAD_ROOT, ...segments);
  return full.startsWith(UPLOAD_ROOT + path.sep) ? full : null;
}
