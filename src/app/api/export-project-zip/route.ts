import fs from 'fs';
import path from 'path';
import { zipSync } from 'fflate';
import { NextRequest, NextResponse } from 'next/server';
import { readSession, unauthorized } from '@/lib/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const EXCLUDED_DIRS = new Set([
  'node_modules',
  'dist',
  'out',
  '.git',
  '.aistudio',
  '.next',
  '.cache',
  '.vite',
  '.turbo',
  'coverage',
  'tmp',
]);

const EXCLUDED_FILES = new Set([
  '.DS_Store',
  'Thumbs.db',
  'server.js',
]);

function isExcludedFile(fileName: string): boolean {
  if (EXCLUDED_FILES.has(fileName)) return true;
  if (fileName === '.env' || (fileName.startsWith('.env.') && fileName !== '.env.example')) {
    return true;
  }
  const lower = fileName.toLowerCase();
  return (
    lower.endsWith('.zip') ||
    lower.endsWith('.tar') ||
    lower.endsWith('.gz') ||
    lower.endsWith('.log')
  );
}

function collectCleanProjectFiles(
  projectRoot: string,
  currentDir: string,
  archiveEntries: Record<string, Uint8Array>
): void {
  const dirEntries = fs.readdirSync(currentDir, { withFileTypes: true });
  for (const entry of dirEntries) {
    const fullPath = path.resolve(currentDir, entry.name);
    if (!fullPath.startsWith(projectRoot + path.sep)) {
      continue;
    }

    let stat: fs.Stats;
    try {
      stat = fs.lstatSync(fullPath);
    } catch {
      continue;
    }

    if (stat.isSymbolicLink()) {
      continue;
    }

    if (stat.isDirectory()) {
      if (EXCLUDED_DIRS.has(entry.name)) {
        continue;
      }
      collectCleanProjectFiles(projectRoot, fullPath, archiveEntries);
    } else if (stat.isFile()) {
      if (isExcludedFile(entry.name)) {
        continue;
      }
      const relativePosixPath = path
        .relative(projectRoot, fullPath)
        .split(path.sep)
        .join('/');
      const fileBuffer = fs.readFileSync(fullPath);
      archiveEntries[`pobo-arena/${relativePosixPath}`] = new Uint8Array(
        fileBuffer.buffer,
        fileBuffer.byteOffset,
        fileBuffer.byteLength
      );
    }
  }
}

export async function GET(req: NextRequest) {
  if (!readSession(req, 'admin')) return unauthorized(); // source download is admin-only on a public link
  try {
    const projectRoot = path.resolve(process.cwd());
    const archiveEntries: Record<string, Uint8Array> = {};
    collectCleanProjectFiles(projectRoot, projectRoot, archiveEntries);

    const zipped = zipSync(archiveEntries, { level: 6 });
    const zipBuffer = Buffer.from(zipped);

    return new NextResponse(zipBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': 'attachment; filename="pobo-arena-project.zip"',
        'Content-Length': String(zipBuffer.length),
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('Error exporting project ZIP:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Gagal membuat arsip ZIP proyek. Silakan coba lagi.',
      },
      { status: 500 }
    );
  }
}
