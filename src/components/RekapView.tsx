import React, { useState } from 'react';
import { Download, Printer } from 'lucide-react';
import {
  ATTENDANCE_STATUSES,
  DayShiftRecord,
  ScheduleRow,
  ShiftType,
} from '../types/attendance';
import { getMonthSummary } from '../data/schedule';
import { downloadCsv } from '../lib/csvExport';
import { getStatusTextClass } from '../lib/statusStyles';

interface RekapViewProps {
  rows: ScheduleRow[];
  records: Record<string, DayShiftRecord>;
  shift: ShiftType;
  dateIso: string;
  month: string;
  hasSchedule: boolean;
  onChangeMonth: (month: string) => void;
}

export const RekapView: React.FC<RekapViewProps> = ({
  rows,
  records,
  shift,
  dateIso,
  month,
  hasSchedule,
  onChangeMonth,
}) => {
  const [subView, setSubView] = useState<'harian' | 'bulanan'>('harian');

  const absentRows = rows.filter((r) => r.s && r.s !== 'Hadir');
  const summary = getMonthSummary(records, month);

  const handleDownloadDailyCsv = () => {
    downloadCsv(`ketidakhadiran-${dateIso}-${shift}.csv`, [
      ['Tanggal', 'Shift', 'Jam', 'Waktu', 'Kelas', 'Kode', 'Guru', 'Status', 'Jam Masuk', 'Keterangan', 'Pengganti'],
      ...absentRows.map((r) => [
        dateIso,
        shift,
        r.jam,
        r.w,
        r.kelas,
        r.kode,
        r.guru,
        r.s,
        r.j,
        r.k,
        r.p,
      ]),
    ]);
  };

  const handleDownloadMonthlyCsv = () => {
    downloadCsv(`rekap-bulanan-${month}.csv`, [
      ['Kode', 'Guru', 'Total JP', ...ATTENDANCE_STATUSES, 'Persentase Hadir'],
      ...summary.map((item) => [
        item.kode,
        item.name,
        item.total,
        ...ATTENDANCE_STATUSES.map((st) => item[st]),
        item.total > 0 ? `${Math.round((item.Hadir / item.total) * 100)}%` : '0%',
      ]),
    ]);
  };

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setSubView('harian')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              subView === 'harian'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100'
            }`}
          >
            Ketidakhadiran Hari Ini ({absentRows.length})
          </button>
          <button
            type="button"
            onClick={() => setSubView('bulanan')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              subView === 'bulanan'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100'
            }`}
          >
            Rekap Bulanan
          </button>
        </div>

        {subView === 'harian' ? (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadDailyCsv}
              disabled={absentRows.length === 0}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Unduh CSV</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Cetak</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="month"
              aria-label="Pilih bulan rekap"
              value={month}
              onChange={(e) => e.target.value && onChangeMonth(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            <button
              type="button"
              onClick={handleDownloadMonthlyCsv}
              disabled={summary.length === 0}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Unduh CSV Bulanan</span>
            </button>
          </div>
        )}
      </div>

      {subView === 'harian' ? (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          {!hasSchedule ? (
            <div className="px-6 py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              Tidak ada jadwal KBM pada hari yang dipilih.
            </div>
          ) : absentRows.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              Semua guru tercatat hadir pada tanggal dan shift ini.
            </div>
          ) : (
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                  <th className="px-4 py-2.5 whitespace-nowrap">Jam</th>
                  <th className="px-4 py-2.5 whitespace-nowrap">Waktu</th>
                  <th className="px-4 py-2.5 whitespace-nowrap">Kelas</th>
                  <th className="px-4 py-2.5 whitespace-nowrap">Guru</th>
                  <th className="px-4 py-2.5 whitespace-nowrap">Status</th>
                  <th className="px-4 py-2.5 whitespace-nowrap">Jam Masuk</th>
                  <th className="px-4 py-2.5 whitespace-nowrap">Keterangan</th>
                  <th className="px-4 py-2.5 whitespace-nowrap">Pengganti</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {absentRows.map((row) => (
                  <tr
                    key={row.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-4 py-2.5 font-mono text-xs tabular-nums whitespace-nowrap">
                      {row.jam}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap dark:text-slate-400">
                      {row.w}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs font-semibold whitespace-nowrap">
                      {row.kelas}
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">{row.guru}</td>
                    <td
                      className={`px-4 py-2.5 text-xs whitespace-nowrap ${getStatusTextClass(
                        row.s
                      )}`}
                    >
                      {row.s}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs tabular-nums whitespace-nowrap">
                      {row.j || '-'}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-600 dark:text-slate-300">
                      {row.k || '-'}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-600 dark:text-slate-300">
                      {row.p || '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          {summary.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              Belum ada data absensi pada bulan ini.
            </div>
          ) : (
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                  <th className="px-4 py-2.5 whitespace-nowrap">Kode</th>
                  <th className="px-4 py-2.5 whitespace-nowrap">Nama Guru</th>
                  <th className="px-4 py-2.5 text-right whitespace-nowrap">Total JP</th>
                  {ATTENDANCE_STATUSES.map((st) => (
                    <th key={st} className="px-4 py-2.5 text-right whitespace-nowrap">
                      {st}
                    </th>
                  ))}
                  <th className="px-4 py-2.5 text-right whitespace-nowrap">% Hadir</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {summary.map((item) => {
                  const pct =
                    item.total > 0 ? Math.round((item.Hadir / item.total) * 100) : 0;
                  return (
                    <tr
                      key={item.kode}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-2.5 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap dark:text-slate-400">
                        {item.kode}
                      </td>
                      <td className="px-4 py-2.5 font-medium whitespace-nowrap">
                        {item.name}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap">
                        {item.total}
                      </td>
                      {ATTENDANCE_STATUSES.map((st) => (
                        <td
                          key={st}
                          className="px-4 py-2.5 text-right font-mono text-xs tabular-nums whitespace-nowrap"
                        >
                          {item[st]}
                        </td>
                      ))}
                      <td className="px-4 py-2.5 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap">
                        {pct}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
};
