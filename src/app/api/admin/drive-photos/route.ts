import { NextRequest, NextResponse } from 'next/server';
import { extractDriveFileId, extractDriveFolderId, fetchPublicDriveFolderImages } from '@/lib/googleDrive';
import { getAdminSession } from '@/lib/adminAuth';
import { unauthorized } from '@/lib/session';
import { withLog } from '@/lib/activityLog';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Admin endpoint: extracts embeddable image URLs from a Google Drive folder or file link. */
async function handlePOST(req: NextRequest) {
  if (!(await getAdminSession(req))) return unauthorized();
  const body = (await req.json().catch(() => ({}))) as { driveUrl?: string };
  const raw = String(body.driveUrl || '').trim();
  if (!raw) {
    return NextResponse.json({ ok: false, error: 'Link Google Drive wajib diisi.' }, { status: 400 });
  }

  const folderId = extractDriveFolderId(raw);
  if (folderId) {
    try {
      const items = await fetchPublicDriveFolderImages(folderId);
      return NextResponse.json({
        ok: true,
        kind: 'folder',
        folderId,
        count: items.length,
        urls: items.map(i => i.url),
        items,
        warning:
          items.length === 0
            ? 'Link folder tersimpan, tetapi belum ada foto terbaca. Pastikan folder berisi file gambar & akses diset "Siapa saja yang memiliki link".'
            : undefined,
      });
    } catch (err) {
      return NextResponse.json(
        { ok: false, error: err instanceof Error ? err.message : 'Gagal membaca folder Google Drive.' },
        { status: 502 }
      );
    }
  }

  const fileId = extractDriveFileId(raw);
  if (fileId) {
    const url = `/api/drive-image?id=${encodeURIComponent(fileId)}`;
    return NextResponse.json({
      ok: true,
      kind: 'file',
      count: 1,
      urls: [url],
      items: [{ id: fileId, name: 'Foto Google Drive', url }],
    });
  }

  return NextResponse.json(
    { ok: false, error: 'Format link Google Drive tidak dikenali. Gunakan link folder (drive.google.com/drive/folders/...) atau link file.' },
    { status: 400 }
  );
}

export const POST = withLog('admin', handlePOST);
