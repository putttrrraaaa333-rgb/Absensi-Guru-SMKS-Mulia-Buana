import { AttendanceStatus } from '../types/attendance';

export function getStatusSelectClass(status: AttendanceStatus): string {
  switch (status) {
    case 'Hadir':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800 font-semibold';
    case 'Terlambat':
      return 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-800 font-semibold';
    case 'Izin':
      return 'bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950/60 dark:text-blue-200 dark:border-blue-800 font-semibold';
    case 'Sakit':
      return 'bg-violet-50 text-violet-800 border-violet-200 dark:bg-violet-950/60 dark:text-violet-200 dark:border-violet-800 font-semibold';
    case 'Alpa':
      return 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-800 font-semibold';
    case 'Dinas':
      return 'bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-950/60 dark:text-teal-200 dark:border-teal-800 font-semibold';
    default:
      return 'bg-white text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700';
  }
}

export function getStatusTextClass(status: AttendanceStatus): string {
  switch (status) {
    case 'Hadir':
      return 'text-emerald-700 dark:text-emerald-300 font-semibold';
    case 'Terlambat':
      return 'text-amber-700 dark:text-amber-300 font-semibold';
    case 'Izin':
      return 'text-blue-700 dark:text-blue-300 font-semibold';
    case 'Sakit':
      return 'text-violet-700 dark:text-violet-300 font-semibold';
    case 'Alpa':
      return 'text-rose-700 dark:text-rose-300 font-semibold';
    case 'Dinas':
      return 'text-teal-700 dark:text-teal-300 font-semibold';
    default:
      return 'text-slate-500 dark:text-slate-400';
  }
}
