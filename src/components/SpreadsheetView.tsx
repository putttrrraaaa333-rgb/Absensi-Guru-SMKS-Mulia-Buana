import React, { useState } from 'react';
import { User } from 'firebase/auth';
import {
  Copy,
  ExternalLink,
  FileSpreadsheet,
  LogOut,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { AttendanceStoreState } from '../types/attendance';
import { GoogleSignInButton } from './GoogleSignInButton';
import { getStatusTextClass } from '../lib/statusStyles';

interface SpreadsheetViewProps {
  shareUrl: string;
  user: User | null;
  hasGoogleToken: boolean;
  isLoggingIn: boolean;
  isSyncing: boolean;
  state: AttendanceStoreState;
  onCopyShareLink: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onRequestCreateSpreadsheet: () => void;
  onRequestLinkSpreadsheet: (urlOrId: string) => void;
  onRequestSyncSpreadsheet: () => void;
}

export const SpreadsheetView: React.FC<SpreadsheetViewProps> = ({
  shareUrl,
  user,
  hasGoogleToken,
  isLoggingIn,
  isSyncing,
  state,
  onCopyShareLink,
  onSignIn,
  onSignOut,
  onRequestCreateSpreadsheet,
  onRequestLinkSpreadsheet,
  onRequestSyncSpreadsheet,
}) => {
  const [existingInput, setExistingInput] = useState('');
  const { sheetConfig, changeLog } = state;

  const pendingCount = changeLog.filter((c) => !c.synced).length;
  const recentLogs = [...changeLog].reverse().slice(0, 30);

  return (
    <div className="space-y-6">
      {/* Shareable Chrome URL Section */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
          Tautan Akses Publik (Google &amp; Chrome)
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Link publik ini dapat dibuka oleh semua orang melalui Google Chrome di HP maupun laptop tanpa perlu login terlebih dahulu untuk melihat dan mengisi absensi.
        </p>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
          <input
            type="text"
            readOnly
            value={shareUrl}
            aria-label="Tautan website absensi"
            onClick={(e) => (e.target as HTMLInputElement).select()}
            className="w-full flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          />
          <button
            type="button"
            onClick={onCopyShareLink}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>Salin Link</span>
          </button>
          <a
            href={shareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Buka di Chrome</span>
          </a>
        </div>
      </section>

      {/* Google Sheets Integration Section */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Rekap Otomatis ke Google Spreadsheet
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Hubungkan akun Google untuk membuat atau menyinkronkan data ke 4 tab terstruktur: Log_Input, Rekap_Harian, Ketidakhadiran, dan Rekap_Bulanan.
            </p>
          </div>

          <div className="shrink-0">
            {!hasGoogleToken ? (
              <GoogleSignInButton
                onClick={onSignIn}
                disabled={isLoggingIn}
                label={isLoggingIn ? 'Menghubungkan...' : 'Sign in with Google'}
              />
            ) : (
              <div className="flex items-center gap-3">
                <div className="text-right text-xs">
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    {user?.displayName || 'Akun Google Terhubung'}
                  </div>
                  <div className="text-slate-500 dark:text-slate-400">
                    {user?.email}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Keluar</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Linked Spreadsheet Status */}
        {sheetConfig.spreadsheetId ? (
          <div className="mt-5 border-t border-slate-200 pt-5 dark:border-slate-800">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  <FileSpreadsheet className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {sheetConfig.spreadsheetTitle || 'Spreadsheet Absensi Guru'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono">{sheetConfig.spreadsheetId}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {pendingCount > 0
                      ? `${pendingCount} input belum disinkronkan`
                      : 'Semua input tercatat di spreadsheet'}
                  </span>
                  {sheetConfig.lastSyncedAt && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>
                        Terakhir disinkron:{' '}
                        {new Date(sheetConfig.lastSyncedAt).toLocaleString('id-ID', {
                          dateStyle: 'short',
                          timeStyle: 'short',
                        })}
                        {sheetConfig.lastSyncedBy ? ` (${sheetConfig.lastSyncedBy})` : ''}
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <a
                  href={sheetConfig.spreadsheetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Buka Spreadsheet</span>
                </a>

                <button
                  type="button"
                  onClick={hasGoogleToken ? onRequestSyncSpreadsheet : onSignIn}
                  disabled={isSyncing}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                  <span>
                    {hasGoogleToken
                      ? isSyncing
                        ? 'Menyinkronkan...'
                        : 'Sinkronkan ke Spreadsheet'
                      : 'Masuk Google untuk Sinkron'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-5 border-t border-slate-200 pt-5 dark:border-slate-800">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Belum ada Google Spreadsheet yang ditautkan.
              {!hasGoogleToken && ' Masuk dengan akun Google terlebih dahulu untuk membuat atau menghubungkan spreadsheet.'}
            </p>
          </div>
        )}

        {/* Create or Link Controls when authenticated */}
        {hasGoogleToken && (
          <div className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-200 pt-5 dark:border-slate-800 lg:grid-cols-2">
            <div>
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Buat Spreadsheet Baru
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Membuat file Google Spreadsheet baru lengkap dengan 4 tab dan header rapi.
              </p>
              <button
                type="button"
                onClick={onRequestCreateSpreadsheet}
                disabled={isSyncing}
                className="mt-3 inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Buat Spreadsheet Rekapan Baru</span>
              </button>
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Atau Hubungkan Spreadsheet yang Sudah Ada
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Tempelkan tautan atau ID Google Spreadsheet milik sekolah.
              </p>
              <div className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={existingInput}
                  onChange={(e) => setExistingInput(e.target.value)}
                  placeholder="https://docs.google.com/spreadsheets/d/..."
                  className="w-full flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (existingInput.trim()) {
                      onRequestLinkSpreadsheet(existingInput.trim());
                    }
                  }}
                  disabled={!existingInput.trim() || isSyncing}
                  className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                >
                  Hubungkan
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Live Change Log Table */}
      <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
            Riwayat Input Absensi Terbaru
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Setiap perubahan yang dilakukan di website tercatat otomatis di daftar ini sebelum dan sesudah dikirim ke tab Log_Input pada Spreadsheet.
          </p>
        </div>

        <div className="overflow-x-auto">
          {recentLogs.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              Belum ada aktivitas input absensi yang tercatat.
            </div>
          ) : (
            <table className="w-full border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                  <th className="px-4 py-2.5 whitespace-nowrap">Waktu Input</th>
                  <th className="px-4 py-2.5 whitespace-nowrap">Tanggal & Shift</th>
                  <th className="px-4 py-2.5 whitespace-nowrap">Jam / Kelas</th>
                  <th className="px-4 py-2.5 whitespace-nowrap">Guru</th>
                  <th className="px-4 py-2.5 whitespace-nowrap">Status</th>
                  <th className="px-4 py-2.5 whitespace-nowrap">Keterangan</th>
                  <th className="px-4 py-2.5 whitespace-nowrap">Sinkron Sheets</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentLogs.map((log) => (
                  <tr
                    key={log.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap dark:text-slate-400">
                      {new Date(log.timestamp).toLocaleString('id-ID', {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs tabular-nums whitespace-nowrap">
                      {log.date} · {log.shift}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs tabular-nums whitespace-nowrap">
                      Jam {log.jam} · {log.kelas}
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">{log.guru}</td>
                    <td
                      className={`px-4 py-2.5 text-xs whitespace-nowrap ${getStatusTextClass(
                        log.status as '' | 'Hadir' | 'Terlambat' | 'Izin' | 'Sakit' | 'Alpa' | 'Dinas'
                      )}`}
                    >
                      {log.status}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-600 dark:text-slate-300">
                      {[log.jamMasuk, log.keterangan, log.pengganti]
                        .filter(Boolean)
                        .join(' · ') || '-'}
                    </td>
                    <td className="px-4 py-2.5 text-xs whitespace-nowrap">
                      <span
                        className={
                          log.synced
                            ? 'font-medium text-emerald-700 dark:text-emerald-400'
                            : 'font-medium text-amber-700 dark:text-amber-400'
                        }
                      >
                        {log.synced ? 'Tercatat' : 'Menunggu Sinkron'}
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
