export interface DriveImageEntry {
  id: string;
  name: string;
  url: string;
}

const FOLDER_PATTERNS = [
  /drive\.google\.com\/(?:drive\/(?:u\/\d+\/)?folders\/)([A-Za-z0-9_-]{10,120})/i,
  /drive\.google\.com\/embeddedfolderview\?[^#]*\bid=([A-Za-z0-9_-]{10,120})/i,
];

const FILE_PATTERNS = [
  /drive\.google\.com\/file\/d\/([A-Za-z0-9_-]{10,120})/i,
  /drive\.google\.com\/(?:open|uc|thumbnail)\?[^#]*\bid=([A-Za-z0-9_-]{10,120})/i,
  /lh3\.googleusercontent\.com\/d\/([A-Za-z0-9_-]{10,120})/i,
];

export function extractDriveFolderId(url: string): string | null {
  const clean = (url || '').trim();
  for (const re of FOLDER_PATTERNS) {
    const m = clean.match(re);
    if (m?.[1]) return m[1];
  }
  return null;
}

export function extractDriveFileId(url: string): string | null {
  const clean = (url || '').trim();
  for (const re of FILE_PATTERNS) {
    const m = clean.match(re);
    if (m?.[1]) return m[1];
  }
  return null;
}

export function isValidDriveId(id: string): boolean {
  return /^[A-Za-z0-9_-]{10,120}$/.test(id);
}

const IMAGE_EXT_RE = /\.(jpe?g|png|webp|gif|heic|bmp|avif)$/i;
const NON_IMAGE_EXT_RE = /\.(pdf|mp4|mov|avi|zip|rar|docx?|xlsx?|pptx?|txt|csv)$/i;

/**
 * Fetches image entries from a publicly shared Google Drive folder without requiring OAuth.
 * Uses Google Drive v3 API if GOOGLE_DRIVE_API_KEY is configured, otherwise parses Drive's embeddedfolderview.
 */
export async function fetchPublicDriveFolderImages(folderId: string): Promise<DriveImageEntry[]> {
  if (!isValidDriveId(folderId)) throw new Error('ID folder Google Drive tidak valid.');

  const apiKey = (process.env.GOOGLE_DRIVE_API_KEY || '').trim();
  if (apiKey) {
    const q = encodeURIComponent(`'${folderId}' in parents and mimeType contains 'image/' and trashed = false`);
    const apiUrl = `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,mimeType)&pageSize=120&key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(apiUrl, { cache: 'no-store' });
    if (res.ok) {
      const json = (await res.json().catch(() => null)) as { files?: { id: string; name: string }[] } | null;
      if (json?.files?.length) {
        return json.files
          .filter(f => isValidDriveId(f.id))
          .slice(0, 120)
          .map(f => ({
            id: f.id,
            name: f.name || f.id,
            url: `/api/drive-image?id=${encodeURIComponent(f.id)}`,
          }));
      }
    }
  }

  const embedUrl = `https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(folderId)}#grid`;
  const res = await fetch(embedUrl, {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; PoboArena/1.0)' },
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`Google Drive merespons HTTP ${res.status}. Pastikan folder dibagikan "Siapa saja yang memiliki link".`);
  }
  const html = await res.text();
  if (html.includes('accounts.google.com/ServiceLogin') || html.includes('Request access')) {
    throw new Error('Folder Google Drive masih terkunci (privat). Ubah akses menjadi "Siapa saja yang memiliki link".');
  }

  const found = new Map<string, DriveImageEntry>();

  // Parse entry blocks from embeddedfolderview
  const entryRe = /id="entry-([A-Za-z0-9_-]{10,120})"[\s\S]{0,1200}?(?:flip-entry-title[^>]*>([^<]+)<|href="https:\/\/drive\.google\.com\/file\/d\/)/gi;
  let m: RegExpExecArray | null;
  while ((m = entryRe.exec(html)) !== null) {
    const id = m[1];
    const title = (m[2] || id).trim();
    if (!isValidDriveId(id) || id === folderId) continue;
    if (NON_IMAGE_EXT_RE.test(title) && !IMAGE_EXT_RE.test(title)) continue;
    if (!found.has(id)) {
      found.set(id, { id, name: title, url: `/api/drive-image?id=${encodeURIComponent(id)}` });
    }
  }

  // Fallback scan for direct /file/d/ links inside embeddedfolderview
  const fileRe = /drive\.google\.com\/file\/d\/([A-Za-z0-9_-]{10,120})/gi;
  while ((m = fileRe.exec(html)) !== null) {
    const id = m[1];
    if (!isValidDriveId(id) || id === folderId || found.has(id)) continue;
    found.set(id, { id, name: `Foto ${found.size + 1}`, url: `/api/drive-image?id=${encodeURIComponent(id)}` });
  }

  return Array.from(found.values()).slice(0, 120);
}
