'use client';

import React, { useState } from 'react';
import { Download, Loader2 } from 'lucide-react';

interface DownloadProjectZipButtonProps {
  onNotify?: (
    type: 'success' | 'error' | 'info' | 'warning',
    message: string,
    title?: string
  ) => void;
  compact?: boolean;
  variant?: 'dark' | 'light';
}

export const DownloadProjectZipButton: React.FC<DownloadProjectZipButtonProps> = ({
  onNotify,
  compact = false,
  variant = 'light',
}) => {
  const [isDownloading, setIsDownloading] = useState(false);

  const handleDownload = async () => {
    if (isDownloading) return;
    setIsDownloading(true);

    let objectUrl: string | null = null;
    try {
      const response = await fetch('/api/export-project-zip', {
        method: 'GET',
        cache: 'no-store',
      });

      if (!response.ok) {
        let errorMessage = 'Gagal menyiapkan arsip proyek ZIP.';
        try {
          const data = await response.json();
          if (data?.error) errorMessage = String(data.error);
        } catch {
          // ignore non-JSON error body
        }
        throw new Error(errorMessage);
      }

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/zip') && !contentType.includes('application/octet-stream')) {
        throw new Error('Respons server bukan file ZIP yang valid.');
      }

      const blob = await response.blob();
      objectUrl = URL.createObjectURL(blob);

      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = 'pobo-arena-project.zip';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      onNotify?.(
        'success',
        'File pobo-arena-project.zip berhasil diunduh. Ekstrak folder pobo-arena dan buka di Antigravity.',
        'Download ZIP Selesai'
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Terjadi kesalahan saat mengunduh proyek ZIP.';
      onNotify?.('error', message, 'Gagal Unduh ZIP');
    } finally {
      if (objectUrl) {
        setTimeout(() => URL.revokeObjectURL(objectUrl!), 1000);
      }
      setIsDownloading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleDownload}
      disabled={isDownloading}
      title="Unduh seluruh source code bersih (tanpa node_modules) beserta README lokal"
      className={`inline-flex items-center gap-2 border text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-wait ${compact ? 'min-h-[40px] px-3.5' : 'min-h-[44px] px-4'
        } ${variant === 'dark'
          ? 'bg-[#16171b] hover:border-white text-white border-[#30333d]'
          : 'bg-[var(--pobo-bg)] hover:border-[var(--pobo-border-strong)] text-[var(--pobo-ink)] border-[var(--pobo-border)]'
        }`}
    >
      {isDownloading ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin text-current" strokeWidth={1.75} />
      ) : (
        <Download className="w-3.5 h-3.5 text-current" strokeWidth={1.75} />
      )}
      <span>{isDownloading ? 'Menyiapkan ZIP...' : 'Download Source ZIP'}</span>
    </button>
  );
};
