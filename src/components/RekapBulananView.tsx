import React from 'react';
import { Download } from 'lucide-react';
import {
  ATTENDANCE_STATUSES,
  DayShiftRecord,
} from '../types/attendance';
import { getMonthSummary } from '../data/schedule';
import { downloadCsv } from '../lib/csvExport';

interface RekapBulananViewProps {
  records: Record<string, DayShiftRecord>;
  month: string;
  onChangeMonth: (month: string) => void;
}

export const RekapBulananView: React.FC<RekapBulananViewProps> = ({
  records,
  month,
  onChangeMonth,
}) => {
  const summary = getMonthSummary(records, month);

  const handleDownloadCsv = () => {
    downloadCsv(`rekap-absensi-${month}.csv`, [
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
      <div className="no-print flex flex-wrap items-center gap-3">
        <input
          type="month"
          aria-label="Pilih bulan rekap"
          value={month}
          onChange={(e) => e.target.value && onChangeMonth(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        />
        <button
          type="button"
          onClick={handleDownloadCsv}
          disabled={summary.length === 0}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Unduh CSV</span>
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {summary.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-slate-500 dark:text-slate-400">
            Belum ada data absensi pada bulan ini. Rekap otomatis dihitung dari seluruh input tanggal yang tersimpan.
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
    </div>
  );
};
