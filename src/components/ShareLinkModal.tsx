import React from 'react';
import { Check, Copy, ExternalLink, Globe, Share2, X } from 'lucide-react';

interface ShareLinkModalProps {
  open: boolean;
  shareUrl: string;
  copied: boolean;
  onCopy: () => void;
  onClose: () => void;
}

export const ShareLinkModal: React.FC<ShareLinkModalProps> = ({
  open,
  shareUrl,
  copied,
  onCopy,
  onClose,
}) => {
  if (!open) return null;

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(
    `Link Absensi Guru Piket SMA/SMK Mulia Buana (buka di Chrome):\n${shareUrl}`
  )}`;

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Absensi Guru Piket SMA/SMK Mulia Buana',
          text: 'Silakan akses dan isi absensi guru piket melalui link berikut di Chrome:',
          url: shareUrl,
        });
      } catch {
        // user cancelled share dialog
      }
    }
  };

  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-400">
              <Globe className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="share-modal-title"
                className="font-display text-base font-bold text-slate-900 dark:text-slate-100"
              >
                Link Akses Publik (Google &amp; Chrome)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Dapat dibuka langsung oleh siapa saja tanpa perlu login terlebih dahulu.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela bagikan link"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4">
          <label
            htmlFor="public-share-url-input"
            className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
          >
            Alamat Link Website
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id="public-share-url-input"
              type="text"
              readOnly
              value={shareUrl}
              onClick={(e) => (e.target as HTMLInputElement).select()}
              className="w-full flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-800 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            />
            <button
              type="button"
              onClick={onCopy}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Salin Link</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <a
            href={shareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Buka di Tab Baru Chrome</span>
          </a>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-900/60"
          >
            <Share2 className="h-3.5 w-3.5" />
            <span>Bagikan ke WhatsApp</span>
          </a>

          {canNativeShare && (
            <button
              type="button"
              onClick={handleNativeShare}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>Bagikan...</span>
            </button>
          )}
        </div>

        <p className="mt-4 rounded-lg bg-slate-50 px-3 py-2.5 text-xs leading-relaxed text-slate-600 dark:bg-slate-950 dark:text-slate-400">
          Tips: Guru piket dapat membuka link ini di Chrome (HP atau laptop) lalu memilih{' '}
          <strong className="font-semibold text-slate-800 dark:text-slate-200">
            Tambahkan ke Layar Utama / Bookmark
          </strong>{' '}
          agar mudah dibuka setiap hari. Jika muncul error <em>Not Found</em> saat membuka link{' '}
          <code className="font-mono">ais-pre-...</code>, pastikan Anda sudah menekan tombol{' '}
          <strong className="font-semibold text-slate-800 dark:text-slate-200">
            Share / Deploy
          </strong>{' '}
          di pojok kanan atas Google AI Studio terlebih dahulu agar link publik aktif.
        </p>
      </div>
    </div>
  );
};
