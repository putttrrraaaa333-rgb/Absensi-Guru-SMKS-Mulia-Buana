import React, { useState } from 'react';
import { Check, Copy, DownloadCloud, RefreshCw, Send } from 'lucide-react';
import { ChangeLogEntry, SheetRowPayload } from '../types/attendance';
import {
  fetchRowsFromGoogleSheet,
  isValidScriptUrl,
  JAMIEWILSON_APPS_SCRIPT_CODE,
  SHEET_HEADERS,
  submitFormDataToGoogleSheet,
} from '../config/sheets';
import { getStatusTextClass } from '../lib/statusStyles';

interface SheetsSetupViewProps {
  scriptUrl: string;
  changeLog: ChangeLogEntry[];
  onSaveScriptUrl: (url: string) => void;
  onNotify: (msg: string) => void;
}

export const SheetsSetupView: React.FC<SheetsSetupViewProps> = ({
  scriptUrl,
  changeLog,
  onSaveScriptUrl,
  onNotify,
}) => {
  const [urlInput, setUrlInput] = useState(scriptUrl);
  const [copiedScript, setCopiedScript] = useState(false);
  const [copiedHeaders, setCopiedHeaders] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [isLoadingSheetRows, setIsLoadingSheetRows] = useState(false);
  const [sheetRows, setSheetRows] = useState<SheetRowPayload[] | null>(null);

  const valid = isValidScriptUrl(urlInput);
  const recentLogs = [...changeLog].reverse().slice(0, 25);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = urlInput.trim();
    onSaveScriptUrl(trimmed);
    if (trimmed && !isValidScriptUrl(trimmed)) {
      onNotify('Format URL kurang tepat. Harus diawali https://script.google.com/macros/s/...');
    } else if (trimmed) {
      onNotify('URL Web App Apps Script disimpan');
    } else {
      onNotify('URL Web App dihapus');
    }
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(JAMIEWILSON_APPS_SCRIPT_CODE);
      setCopiedScript(true);
      window.setTimeout(() => setCopiedScript(false), 2000);
      onNotify('Kode Apps Script berhasil disalin');
    } catch {
      onNotify('Gagal menyalin otomatis. Pilih teks kode lalu tekan Ctrl+C.');
    }
  };

  const handleCopyHeaders = async () => {
    try {
      await navigator.clipboard.writeText(SHEET_HEADERS.join('\t'));
      setCopiedHeaders(true);
      window.setTimeout(() => setCopiedHeaders(false), 2000);
      onNotify('Header 14 kolom disalin (siap ditempel ke sel A1 Google Sheets)');
    } catch {
      onNotify('Gagal menyalin header.');
    }
  };

  const handleTestPost = async () => {
    const target = urlInput.trim();
    if (!isValidScriptUrl(target)) {
      onNotify('Masukkan URL Web App Apps Script yang valid terlebih dahulu.');
      return;
    }

    setIsTesting(true);
    try {
      onSaveScriptUrl(target);
      const fd = new FormData();
      const today = new Date().toISOString().split('T')[0];
      fd.append('id', `TES-${Date.now()}`);
      fd.append('tanggal', today);
      fd.append('shift', 'PAGI');
      fd.append('guru_piket', 'Admin');
      fd.append('jam_pelajaran', 'Jam ke-1 (07.30-08.00)');
      fd.append('kelas_mengajar', 'TES — Uji Koneksi Google Sheets');
      fd.append('status_kehadiran', 'Hadir');
      fd.append('jam_masuk', '');
      fd.append('keterangan', 'Uji koneksi jamiewilson/form-to-google-sheets');
      fd.append('guru_pengganti', '');

      const res = await submitFormDataToGoogleSheet(target, fd);
      onNotify(`Tes berhasil! Baris ke-${res.row ?? 'baru'} ditulis ke Google Sheets.`);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Tes koneksi gagal');
    } finally {
      setIsTesting(false);
    }
  };

  const handleFetchSheetRows = async () => {
    const target = urlInput.trim();
    if (!isValidScriptUrl(target)) {
      onNotify('Masukkan URL Web App Apps Script yang valid terlebih dahulu.');
      return;
    }
    setIsLoadingSheetRows(true);
    try {
      const rows = await fetchRowsFromGoogleSheet(target);
      setSheetRows(rows);
      onNotify(`Berhasil memuat ${rows.length} baris terbaru dari Google Sheets`);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Gagal membaca Google Sheets');
    } finally {
      setIsLoadingSheetRows(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
          Koneksi Google Sheets (jamiewilson/form-to-google-sheets)
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Cukup tempelkan URL Web App dari Google Apps Script Anda. Semua guru piket dapat langsung mengirim absensi dari HP atau laptop tanpa perlu login akun Google.
        </p>

        <form onSubmit={handleSave} className="mt-4 space-y-3">
          <label
            htmlFor="apps-script-url-input"
            className="block text-xs font-medium text-slate-600 dark:text-slate-300"
          >
            URL Web App Google Apps Script (<span className="font-mono">scriptURL</span>)
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id="apps-script-url-input"
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://script.google.com/macros/s/AKfycb.../exec"
              className="w-full flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <button
              type="submit"
              className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              Simpan URL
            </button>
          </div>
        </form>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!valid || isTesting}
            onClick={handleTestPost}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{isTesting ? 'Menguji...' : 'Tes Kirim ke Sheet'}</span>
          </button>

          <button
            type="button"
            disabled={!valid || isLoadingSheetRows}
            onClick={handleFetchSheetRows}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {isLoadingSheetRows ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <DownloadCloud className="h-3.5 w-3.5" />
            )}
            <span>
              {isLoadingSheetRows ? 'Memuat...' : 'Baca Data dari Google Sheets'}
            </span>
          </button>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
          Panduan Pemasangan 4 Langkah (Sekali Saja)
        </h3>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-xs leading-relaxed text-slate-600 sm:text-sm dark:text-slate-300">
          <li>
            Buat Google Spreadsheet baru di <span className="font-mono">sheets.new</span>, lalu pastikan nama tab pertama adalah <span className="font-mono font-semibold">Sheet1</span>.
          </li>
          <li>
            Buka menu <strong className="font-semibold text-slate-800 dark:text-slate-100">Extensions &gt; Apps Script</strong>, hapus kode bawaan, lalu tempel kode Apps Script di bawah ini dan klik <strong className="font-semibold text-slate-800 dark:text-slate-100">Save</strong>.
          </li>
          <li>
            Di bagian atas editor Apps Script, pilih fungsi <span className="font-mono font-semibold">initialSetup</span> lalu klik <strong className="font-semibold text-slate-800 dark:text-slate-100">Run</strong> dan izinkan akses. (11 kolom header Anda: <span className="font-mono">id, timestamp, tanggal, shift, guru_piket, jam_pelajaran, kelas_mengajar, status_kehadiran, jam_masuk, keterangan, guru_pengganti</span> sudah cocok langsung).
          </li>
          <li>
            Klik <strong className="font-semibold text-slate-800 dark:text-slate-100">Deploy &gt; New deployment</strong> → pilih tipe <strong className="font-semibold text-slate-800 dark:text-slate-100">Web app</strong> → setel <em>Execute as: Me</em> dan <em>Who has access: Anyone</em> → klik <strong className="font-semibold text-slate-800 dark:text-slate-100">Deploy</strong>, lalu salin Web App URL dan tempel di kolom di atas.
          </li>
        </ol>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyScript}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
          >
            {copiedScript ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copiedScript ? 'Kode Apps Script Tersalin' : 'Salin Kode Apps Script'}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyHeaders}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {copiedHeaders ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copiedHeaders ? 'Header 11 Kolom Tersalin' : 'Salin Header 11 Kolom'}</span>
          </button>
        </div>

        <pre className="mt-4 max-h-64 overflow-auto rounded-lg border border-slate-200 bg-slate-50 p-4 font-mono text-[11px] leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
          {JAMIEWILSON_APPS_SCRIPT_CODE}
        </pre>
      </section>

      {sheetRows && (
        <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Data Terbaru di Google Sheets ({sheetRows.length} baris)
            </h3>
          </div>
          <div className="overflow-x-auto">
            {sheetRows.length === 0 ? (
              <div className="px-6 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                Belum ada baris data di Google Sheets selain header.
              </div>
            ) : (
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                    <th className="px-4 py-2.5 whitespace-nowrap">tanggal</th>
                    <th className="px-4 py-2.5 whitespace-nowrap">shift / jam_pelajaran</th>
                    <th className="px-4 py-2.5 whitespace-nowrap">kelas_mengajar</th>
                    <th className="px-4 py-2.5 whitespace-nowrap">status_kehadiran</th>
                    <th className="px-4 py-2.5 whitespace-nowrap">keterangan</th>
                    <th className="px-4 py-2.5 whitespace-nowrap">guru_piket</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {sheetRows.map((row, idx) => (
                    <tr key={`${row.id || row.timestamp || idx}-${idx}`}>
                      <td className="px-4 py-2.5 font-mono tabular-nums whitespace-nowrap">
                        {String(row.tanggal || '').slice(0, 10)}
                      </td>
                      <td className="px-4 py-2.5 font-mono tabular-nums whitespace-nowrap">
                        {row.shift} · {row.jam_pelajaran}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        {row.kelas_mengajar}
                      </td>
                      <td className="px-4 py-2.5 font-semibold whitespace-nowrap">
                        {row.status_kehadiran}
                      </td>
                      <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">
                        {[row.jam_masuk, row.keterangan, row.guru_pengganti]
                          .filter(Boolean)
                          .join(' · ') || '-'}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">{row.guru_piket || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>
      )}

      <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
            Riwayat Input di Perangkat Ini
          </h3>
        </div>
        <div className="overflow-x-auto">
          {recentLogs.length === 0 ? (
            <div className="px-6 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Belum ada aktivitas input absensi.
            </div>
          ) : (
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                  <th className="px-4 py-2.5 whitespace-nowrap">Tanggal &amp; Shift</th>
                  <th className="px-4 py-2.5 whitespace-nowrap">Jam / Kelas</th>
                  <th className="px-4 py-2.5 whitespace-nowrap">Guru</th>
                  <th className="px-4 py-2.5 whitespace-nowrap">Status</th>
                  <th className="px-4 py-2.5 whitespace-nowrap">Google Sheets</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="px-4 py-2.5 font-mono tabular-nums whitespace-nowrap">
                      {log.date} · {log.shift}
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums whitespace-nowrap">
                      Jam {log.jam} · {log.kelas}
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">{log.guru}</td>
                    <td
                      className={`px-4 py-2.5 whitespace-nowrap ${getStatusTextClass(
                        log.status as '' | 'Hadir' | 'Terlambat' | 'Izin' | 'Sakit' | 'Alpa' | 'Dinas'
                      )}`}
                    >
                      {log.status}
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <span
                        className={
                          log.synced
                            ? 'font-medium text-emerald-700 dark:text-emerald-400'
                            : 'font-medium text-amber-700 dark:text-amber-400'
                        }
                      >
                        {log.synced ? 'Terkirim' : 'Menunggu Kirim'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
};
