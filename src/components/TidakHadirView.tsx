import React from 'react';
import { Download, Printer } from 'lucide-react';
import { ScheduleRow, ShiftType } from '../types/attendance';
import { downloadCsv } from '../lib/csvExport';
import { getStatusTextClass } from '../lib/statusStyles';

interface TidakHadirViewProps {
  rows: ScheduleRow[];
  shift: ShiftType;
  dateIso: string;
  hasSchedule: boolean;
}

export const TidakHadirView: React.FC<TidakHadirViewProps> = ({
  rows,
  shift,
  dateIso,
  hasSchedule,
}) => {
  const absences = rows.filter((r) => r.s && r.s !== 'Hadir');

  const handleDownloadCsv = () => {
    downloadCsv(`absensi-${shift.toLowerCase()}-${dateIso}.csv`, [
      [
        'Jam',
        'Waktu',
        'Kelas',
        'Kode',
        'Guru',
        'Status',
        'Jam masuk',
        'Keterangan',
        'Pengganti / tugas kelas',
      ],
      ...absences.map((r) => [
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

  if (!hasSchedule) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        Tidak ada jadwal pada hari ini.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleDownloadCsv}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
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

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {absences.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-slate-500 dark:text-slate-400">
            Belum ada guru yang tidak hadir atau terlambat pada tanggal dan shift ini.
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
                <th className="px-4 py-2.5 whitespace-nowrap">Pengganti / Tugas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {absences.map((row) => (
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
                  <td className="px-4 py-2.5 font-medium whitespace-nowrap">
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
                  <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">
                    {row.k || '-'}
                  </td>
                  <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">
                    {row.p || '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
