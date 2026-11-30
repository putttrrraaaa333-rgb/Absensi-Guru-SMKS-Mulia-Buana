import React, { useMemo, useState } from 'react';
import { Search, Send } from 'lucide-react';
import {
  ATTENDANCE_STATUSES,
  AttendanceCellEntry,
  AttendanceStatus,
  ScheduleRow,
} from '../types/attendance';
import { getStatusSelectClass } from '../lib/statusStyles';

interface JadwalViewProps {
  rows: ScheduleRow[];
  autoPresent: boolean;
  hasSchedule: boolean;
  pendingCount: number;
  isSendingBatch: boolean;
  scriptConfigured: boolean;
  onUpdateEntry: (row: ScheduleRow, patch: Partial<AttendanceCellEntry>) => void;
  onApplyAllForTeacher: (sourceRow: ScheduleRow) => void;
  onSendPendingToSheet: () => void;
  onOpenSheetsSetup: () => void;
}

export const JadwalView: React.FC<JadwalViewProps> = ({
  rows,
  autoPresent,
  hasSchedule,
  pendingCount,
  isSendingBatch,
  scriptConfigured,
  onUpdateEntry,
  onApplyAllForTeacher,
  onSendPendingToSheet,
  onOpenSheetsSetup,
}) => {
  const [query, setQuery] = useState('');
  const [jamFilter, setJamFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const uniqueJams = useMemo(
    () => Array.from(new Set(rows.map((r) => r.jam))).sort((a, b) => a - b),
    [rows]
  );

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = rows.filter((r) => {
      if (jamFilter !== 'ALL' && String(r.jam) !== jamFilter) return false;
      if (statusFilter === 'TIDAK_HADIR' && (!r.s || r.s === 'Hadir')) return false;
      if (statusFilter === 'KOSONG' && r.s !== '') return false;
      if (
        statusFilter !== 'ALL' &&
        statusFilter !== 'TIDAK_HADIR' &&
        statusFilter !== 'KOSONG' &&
        r.s !== statusFilter
      ) {
        return false;
      }
      if (q && !`${r.guru} ${r.kelas} ${r.kode}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });

    const groups: Record<number, ScheduleRow[]> = {};
    filtered.forEach((row) => {
      if (!groups[row.jam]) groups[row.jam] = [];
      groups[row.jam].push(row);
    });
    return groups;
  }, [rows, query, jamFilter, statusFilter]);

  if (!hasSchedule) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        Tidak ada jadwal KBM pada hari ini. Pilih tanggal Senin sampai Jumat untuk mengisi absensi per jam.
      </div>
    );
  }

  const jamKeys = Object.keys(grouped)
    .map(Number)
    .sort((a, b) => a - b);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama guru, kode, kelas..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <select
            aria-label="Filter jam pelajaran"
            value={jamFilter}
            onChange={(e) => setJamFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="ALL">Semua Jam</option>
            {uniqueJams.map((jam) => (
              <option key={jam} value={String(jam)}>
                Jam ke-{jam}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter status kehadiran"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="ALL">Semua Status</option>
            <option value="TIDAK_HADIR">Tidak Hadir / Terlambat</option>
            <option value="KOSONG">Belum Diisi</option>
            {ATTENDANCE_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          {scriptConfigured ? (
            <button
              type="button"
              disabled={pendingCount === 0 || isSendingBatch}
              onClick={onSendPendingToSheet}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <Send className="h-3.5 w-3.5" />
              <span>
                {isSendingBatch
                  ? 'Mengirim ke Sheets...'
                  : pendingCount > 0
                    ? `Kirim ${pendingCount} Perubahan ke Sheets`
                    : 'Semua Terkirim ke Sheets'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenSheetsSetup}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <span>Pasang URL Google Sheets</span>
            </button>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {jamKeys.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-slate-500 dark:text-slate-400">
            Tidak ada data jadwal yang cocok dengan filter pencarian.
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {jamKeys.map((jam) => {
              const items = grouped[jam];
              return (
                <section key={jam} className="p-4 sm:p-5">
                  <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                      Jam ke-{jam}
                    </h2>
                    <p className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                      {items[0]?.w} · {items.length} kelas
                    </p>
                  </div>

                  <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {items.map((row) => {
                      const showDetails = Boolean(row.s && row.s !== 'Hadir');
                      const statusOptions: AttendanceStatus[] = autoPresent
                        ? ATTENDANCE_STATUSES
                        : ['', ...ATTENDANCE_STATUSES];

                      return (
                        <div key={row.id} className="py-2.5 first:pt-1 last:pb-1">
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[110px_1fr_170px] sm:items-center sm:gap-4">
                            <div className="font-mono text-xs font-semibold text-slate-800 tabular-nums dark:text-slate-200 sm:text-sm">
                              {row.kelas}
                            </div>

                            <div className="min-w-0">
                              <div className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                                {row.guru}
                              </div>
                              <div className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                                Kode {row.kode}
                              </div>
                            </div>

                            <div>
                              <select
                                aria-label={`Status ${row.guru} kelas ${row.kelas} jam ${row.jam}`}
                                value={row.s}
                                onChange={(e) => {
                                  const nextStatus = e.target.value as AttendanceStatus;
                                  onUpdateEntry(row, {
                                    s: nextStatus,
                                    ...(nextStatus === 'Hadir' || !nextStatus
                                      ? { j: '', k: '', p: '' }
                                      : {}),
                                  });
                                }}
                                className={`w-full rounded-lg border px-3 py-1.5 text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-blue-600/30 ${getStatusSelectClass(
                                  row.s
                                )}`}
                              >
                                {statusOptions.map((st) => (
                                  <option key={st || 'blank'} value={st}>
                                    {st || 'Belum diisi'}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          {showDetails && (
                            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                              <input
                                type="text"
                                defaultValue={row.j}
                                onBlur={(e) => {
                                  if (e.target.value !== row.j) {
                                    onUpdateEntry(row, { j: e.target.value });
                                  }
                                }}
                                placeholder="Jam masuk (mis. 07.45)"
                                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                              />
                              <input
                                type="text"
                                defaultValue={row.k}
                                onBlur={(e) => {
                                  if (e.target.value !== row.k) {
                                    onUpdateEntry(row, { k: e.target.value });
                                  }
                                }}
                                placeholder="Keterangan / alasan"
                                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                              />
                              <input
                                type="text"
                                defaultValue={row.p}
                                onBlur={(e) => {
                                  if (e.target.value !== row.p) {
                                    onUpdateEntry(row, { p: e.target.value });
                                  }
                                }}
                                placeholder="Pengganti / tugas kelas"
                                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                              />
                              <button
                                type="button"
                                onClick={() => onApplyAllForTeacher(row)}
                                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                              >
                                Terapkan ke semua jam guru ini
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
