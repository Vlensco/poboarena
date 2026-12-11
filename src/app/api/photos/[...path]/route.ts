import fs from 'fs/promises';
import { NextResponse } from 'next/server';
import { resolveUpload } from '@/lib/uploads';

export const runtime = 'nodejs';

const TYPES: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

export async function GET(_req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const { path: segments } = await ctx.params;
  const file = resolveUpload(segments);
  if (!file) return new NextResponse('Not found', { status: 404 });
  try {
    const data = await fs.readFile(file);
    return new NextResponse(new Uint8Array(data), {
      headers: {
        'Content-Type': TYPES[file.split('.').pop()!.toLowerCase()] || 'application/octet-stream',
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch {
    return new NextResponse('Not found', { status: 404 });
  }
}
