export type ShiftType = 'PAGI' | 'SIANG';

export type AttendanceStatus =
  | ''
  | 'Hadir'
  | 'Terlambat'
  | 'Izin'
  | 'Sakit'
  | 'Alpa'
  | 'Dinas';

export const ATTENDANCE_STATUSES: Exclude<AttendanceStatus, ''>[] = [
  'Hadir',
  'Terlambat',
  'Izin',
  'Sakit',
  'Alpa',
  'Dinas',
];

export interface AttendanceCellEntry {
  s?: AttendanceStatus;
  j?: string; // jam masuk
  k?: string; // keterangan / alasan
  p?: string; // pengganti / tugas kelas
}

export interface DayShiftRecord {
  p: string; // nama guru piket
  a: number; // 1 = auto Hadir if empty, 0 = manual
  r: Record<string, AttendanceCellEntry>; // key: `${jam}|${kelas}|${kode}`
  updatedAt?: string;
}

export interface SheetRowPayload {
  id?: string;
  timestamp?: string;
  tanggal: string;
  shift: ShiftType;
  guru_piket: string;
  jam_pelajaran: string;
  kelas_mengajar: string;
  status_kehadiran: string;
  jam_masuk: string;
  keterangan: string;
  guru_pengganti: string;
}

export interface ChangeLogEntry {
  id: string;
  timestamp: string;
  date: string;
  dayName: string;
  shift: ShiftType;
  jam: number;
  timeRange: string;
  kelas: string;
  kode: number;
  guru: string;
  status: string;
  jamMasuk: string;
  keterangan: string;
  pengganti: string;
  guruPiket: string;
  synced: boolean;
}

export interface AttendanceAppState {
  records: Record<string, DayShiftRecord>; // key: `${date}|${shift}`
  changeLog: ChangeLogEntry[];
  scriptUrl: string;
  lastSubmittedAt: string | null;
}

export interface ScheduleRow {
  jam: number;
  w: string;
  kelas: string;
  kode: number;
  guru: string;
  s: AttendanceStatus;
  j: string;
  k: string;
  p: string;
  id: string;
}

export interface MonthlyTeacherSummary {
  kode: number;
  name: string;
  total: number;
  Hadir: number;
  Terlambat: number;
  Izin: number;
  Sakit: number;
  Alpa: number;
  Dinas: number;
}
