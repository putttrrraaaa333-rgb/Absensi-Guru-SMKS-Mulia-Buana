import React, { useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, Globe, Share2, X } from 'lucide-react';
import { DEFAULT_SCRIPT_URL, isValidScriptUrl } from '../config/sheets';

interface ShareLinkModalProps {
  open: boolean;
  baseShareUrl: string;
  scriptUrl: string;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

export const ShareLinkModal: React.FC<ShareLinkModalProps> = ({
  open,
  baseShareUrl,
  scriptUrl,
  onNotify,
  onClose,
}) => {
  const isCustomScript =
    isValidScriptUrl(scriptUrl) && scriptUrl.trim() !== DEFAULT_SCRIPT_URL;
  const [includeScript, setIncludeScript] = useState(isCustomScript);
  const [copied, setCopied] = useState(false);

  const effectiveUrl = useMemo(() => {
    if (includeScript && isCustomScript) {
      const url = new URL(baseShareUrl);
      url.searchParams.set('script', scriptUrl.trim());
      return url.toString();
    }
    return baseShareUrl;
  }, [baseShareUrl, includeScript, isCustomScript, scriptUrl]);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(effectiveUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
      onNotify('Link berhasil disalin');
    } catch {
      onNotify('Salin link langsung dari kotak alamat di atas');
    }
  };

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(
    `Link Absensi Guru Piket SMA/SMK Mulia Buana (buka di Chrome):\n${effectiveUrl}`
  )}`;

  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleNativeShare = async () => {
    if (!canNativeShare) return;
    try {
      await navigator.share({
        title: 'Absensi Guru Piket SMA/SMK Mulia Buana',
        text: 'Silakan isi absensi guru piket langsung di Chrome:',
        url: effectiveUrl,
      });
    } catch {
      // user cancelled
    }
  };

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
                Bagikan Link Absensi (Chrome)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Guru piket dapat langsung mengisi dan mengirim ke Google Sheets tanpa login.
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

        <div className="mt-4 space-y-3">
          {isCustomScript && (
            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={includeScript}
                onChange={(e) => setIncludeScript(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              <span>Sertakan URL Apps Script agar perangkat penerima langsung terhubung ke Google Sheets</span>
            </label>
          )}

          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              readOnly
              value={effectiveUrl}
              aria-label="Link website absensi"
              onClick={(e) => (e.target as HTMLInputElement).select()}
              className="w-full flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-800 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Tersalin' : 'Salin Link'}</span>
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <a
            href={effectiveUrl}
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
      </div>
    </div>
  );
};
