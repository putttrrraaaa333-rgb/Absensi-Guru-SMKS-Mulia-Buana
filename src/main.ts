import './index.css';
import Alpine from 'alpinejs';
import {
  ATTENDANCE_STATUSES,
  AttendanceAppState,
  AttendanceCellEntry,
  AttendanceStatus,
  ChangeLogEntry,
  DayShiftRecord,
  MonthlyTeacherSummary,
  ScheduleRow,
  SheetRowPayload,
  ShiftType,
} from './types/attendance';
import {
  getDayName,
  getMonthSummary,
  getRowsForDateShift,
  getScheduleFor,
  getTodayIso,
  makeRecordKey,
  TEACHERS,
} from './data/schedule';
import {
  DEFAULT_SCRIPT_URL,
  fetchRowsFromGoogleSheet,
  isValidScriptUrl,
  JAMIEWILSON_APPS_SCRIPT_CODE,
  SHEET_HEADERS,
  submitBatchRowsToGoogleSheet,
  submitFormDataToGoogleSheet,
} from './config/sheets';
import { downloadCsv } from './lib/csvExport';
import { getStatusSelectClass, getStatusTextClass } from './lib/statusStyles';

type ActiveTab = 'form' | 'jadwal' | 'rekap' | 'sheets';

const STORAGE_KEY = 'amb_jamiewilson_state_v1';
const TARGET_PATH = '/absensigurusmksmuliabuana';

function getInitialShareUrl(): string {
  try {
    const url = new URL(window.location.href);
    url.hostname = url.hostname.replace(/^ais-dev-/, 'ais-pre-');
    return `${url.origin}${TARGET_PATH}`;
  } catch {
    return `${window.location.origin}${TARGET_PATH}`;
  }
}

function loadInitialState(): AttendanceAppState {
  const params = new URLSearchParams(window.location.search);
  const queryScript = params.get('script')?.trim() || '';
  const validQueryScript = isValidScriptUrl(queryScript) ? queryScript : '';

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AttendanceAppState>;
      const cachedScript =
        typeof parsed.scriptUrl === 'string' && isValidScriptUrl(parsed.scriptUrl)
          ? parsed.scriptUrl
          : '';
      return {
        records:
          parsed.records && typeof parsed.records === 'object' ? parsed.records : {},
        changeLog: Array.isArray(parsed.changeLog) ? parsed.changeLog : [],
        scriptUrl: validQueryScript || cachedScript || DEFAULT_SCRIPT_URL,
        lastSubmittedAt: parsed.lastSubmittedAt || null,
      };
    }
  } catch {
    // ignore storage errors
  }

  return {
    records: {},
    changeLog: [],
    scriptUrl: validQueryScript || DEFAULT_SCRIPT_URL,
    lastSubmittedAt: null,
  };
}

function resolveInitialTheme(): boolean {
  try {
    const saved = localStorage.getItem('amb_theme');
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
  } catch {
    // ignore
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
}

const initialDark = resolveInitialTheme();
document.documentElement.classList.toggle('dark', initialDark);

Alpine.data('absensiApp', () => {
  const today = getTodayIso();
  const params = new URLSearchParams(window.location.search);
  const tabParam = params.get('tab');
  const shiftParam = params.get('shift');
  const dateParam = params.get('tanggal');

  const validTab: ActiveTab =
    tabParam === 'form' ||
    tabParam === 'jadwal' ||
    tabParam === 'rekap' ||
    tabParam === 'sheets'
      ? tabParam
      : 'form';
  const validShift: ShiftType = shiftParam === 'SIANG' ? 'SIANG' : 'PAGI';
  const validDate =
    dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : today;

  const initialState = loadInitialState();

  return {
    activeTab: validTab as ActiveTab,
    rekapSubView: 'harian' as 'harian' | 'bulanan',
    shift: validShift as ShiftType,
    dateIso: validDate,
    month: validDate.slice(0, 7),
    darkMode: initialDark,

    state: initialState as AttendanceAppState,
    scriptUrlInput: initialState.scriptUrl,

    // Form Input state
    manualMode: false,
    selectedJam: 1,
    selectedKelas: '',
    manualKode: '1',
    manualWaktu: '07.30-08.00',
    formStatus: 'Hadir' as Exclude<AttendanceStatus, ''>,
    formJamMasuk: '',
    formKeterangan: '',
    formPengganti: '',
    isSubmittingForm: false,
    formResult: null as { type: 'success' | 'local'; message: string } | null,

    // Jadwal filter state
    query: '',
    jamFilter: 'ALL',
    statusFilter: 'ALL',
    isSendingBatch: false,

    // Sheets setup & share modal state
    isTesting: false,
    isLoadingSheetRows: false,
    sheetRows: null as SheetRowPayload[] | null,
    copiedScript: false,
    copiedHeaders: false,
    appsScriptCode: JAMIEWILSON_APPS_SCRIPT_CODE,
    shareModalOpen: false,
    shareUrl: getInitialShareUrl(),
    includeScriptInShare: false,
    linkCopied: false,
    toast: null as string | null,
    _toastTimer: 0 as number,

    statuses: ATTENDANCE_STATUSES,

    init() {
      if (window.location.pathname === '/' || window.location.pathname === '') {
        window.history.replaceState(
          null,
          '',
          `${TARGET_PATH}${window.location.search}${window.location.hash}`
        );
      }

      fetch('/api/public-info')
        .then((res) =>
          res.ok && res.headers.get('content-type')?.includes('application/json')
            ? res.json()
            : null
        )
        .then((info: { publicUrl?: string } | null) => {
          if (info?.publicUrl) {
            this.shareUrl = info.publicUrl;
          }
        })
        .catch(() => {
          // static hosting fallback
        });

      this.syncFormScheduleSelection();
    },

    persistState() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
      } catch {
        // ignore quota errors
      }
    },

    showToast(message: string) {
      this.toast = message;
      if (this._toastTimer) {
        window.clearTimeout(this._toastTimer);
      }
      this._toastTimer = window.setTimeout(() => {
        this.toast = null;
      }, 3000);
    },

    toggleDarkMode() {
      this.darkMode = !this.darkMode;
      document.documentElement.classList.toggle('dark', this.darkMode);
      try {
        localStorage.setItem('amb_theme', this.darkMode ? 'dark' : 'light');
      } catch {
        // ignore
      }
    },

    get dayName(): string {
      return getDayName(this.dateIso);
    },

    get formattedDate(): string {
      return this.dateIso.split('-').reverse().join('/');
    },

    get recordKey(): string {
      return makeRecordKey(this.dateIso, this.shift);
    },

    get currentRecord(): DayShiftRecord | undefined {
      return this.state.records[this.recordKey];
    },

    get guruPiket(): string {
      return this.currentRecord?.p || '';
    },

    get autoPresent(): boolean {
      return this.currentRecord ? this.currentRecord.a !== 0 : true;
    },

    get currentSchedule() {
      return getScheduleFor(this.shift, this.dateIso);
    },

    get rows(): ScheduleRow[] {
      return getRowsForDateShift(this.shift, this.dateIso, this.currentRecord);
    },

    get stats() {
      const counts: Record<string, number> = {
        Hadir: 0,
        Terlambat: 0,
        Izin: 0,
        Sakit: 0,
        Alpa: 0,
        Dinas: 0,
      };
      let blank = 0;
      this.rows.forEach((r) => {
        if (r.s && counts[r.s] !== undefined) {
          counts[r.s] += 1;
        } else {
          blank += 1;
        }
      });
      return {
        items: [
          { label: 'Total JP', value: this.rows.length },
          ...ATTENDANCE_STATUSES.map((st) => ({ label: st, value: counts[st] })),
          { label: 'Belum diisi', value: blank },
        ],
      };
    },

    get pendingLogs(): ChangeLogEntry[] {
      return this.state.changeLog.filter((item) => !item.synced);
    },

    get recentLogs(): ChangeLogEntry[] {
      return [...this.state.changeLog].reverse().slice(0, 25);
    },

    get scriptConfigured(): boolean {
      return isValidScriptUrl(this.state.scriptUrl);
    },

    get isCustomScript(): boolean {
      return (
        isValidScriptUrl(this.state.scriptUrl) &&
        this.state.scriptUrl.trim() !== DEFAULT_SCRIPT_URL
      );
    },

    get effectiveShareUrl(): string {
      if (this.includeScriptInShare && this.isCustomScript) {
        try {
          const url = new URL(this.shareUrl);
          url.searchParams.set('script', this.state.scriptUrl.trim());
          return url.toString();
        } catch {
          return this.shareUrl;
        }
      }
      return this.shareUrl;
    },

    get whatsappShareUrl(): string {
      return `https://wa.me/?text=${encodeURIComponent(
        `Link Absensi Guru Piket SMA/SMK Mulia Buana (buka di Chrome):\n${this.effectiveShareUrl}`
      )}`;
    },

    get canNativeShare(): boolean {
      return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
    },

    // Form Input helpers
    get jamOptions(): number[] {
      if (!this.currentSchedule) return [];
      return Object.keys(this.currentSchedule.W)
        .map(Number)
        .sort((a, b) => a - b);
    },

    get classesForJam(): Array<{ kelas: string; kode: number; guru: string }> {
      if (!this.currentSchedule) return [];
      return this.currentSchedule.R.filter(([j]) => j === Number(this.selectedJam)).map(
        ([, kelas, kode]) => ({
          kelas,
          kode,
          guru: TEACHERS[String(kode)] || `Guru #${kode}`,
        })
      );
    },

    get allTeacherOptions(): Array<{ kode: number; name: string }> {
      return Object.entries(TEACHERS)
        .map(([kode, name]) => ({ kode: Number(kode), name }))
        .sort((a, b) => a.kode - b.kode);
    },

    get activeEntry(): {
      jam: number;
      waktu: string;
      kelas: string;
      kode: number;
      guru: string;
    } {
      if (this.manualMode || !this.currentSchedule) {
        const k = Number(this.manualKode) || 0;
        return {
          jam: Number(this.selectedJam) || 1,
          waktu: this.manualWaktu,
          kelas: this.selectedKelas || 'Umum',
          kode: k,
          guru: TEACHERS[String(k)] || 'Guru',
        };
      }
      const found = this.classesForJam.find((c) => c.kelas === this.selectedKelas);
      return {
        jam: Number(this.selectedJam) || 1,
        waktu: this.currentSchedule.W[String(this.selectedJam)] || '',
        kelas: found?.kelas || '',
        kode: found?.kode || 0,
        guru: found?.guru || '',
      };
    },

    get jamPelajaranLabel(): string {
      return this.activeEntry.waktu
        ? `Jam ke-${this.activeEntry.jam} (${this.activeEntry.waktu})`
        : `Jam ke-${this.activeEntry.jam}`;
    },

    get kelasMengajarLabel(): string {
      return this.activeEntry.guru
        ? `${this.activeEntry.kelas} — ${this.activeEntry.guru} (Kode ${this.activeEntry.kode})`
        : this.activeEntry.kelas;
    },

    get generatedRowId(): string {
      return `${this.dateIso.replace(/-/g, '')}-${this.shift}-J${this.activeEntry.jam}-${this.activeEntry.kelas.replace(/\s+/g, '')}-${Date.now().toString(36)}`;
    },

    syncFormScheduleSelection() {
      const jams = this.jamOptions;
      if (jams.length > 0 && !jams.includes(Number(this.selectedJam))) {
        this.selectedJam = jams[0];
      }
      const classes = this.classesForJam;
      if (classes.length > 0) {
        if (!classes.some((c) => c.kelas === this.selectedKelas)) {
          this.selectedKelas = classes[0].kelas;
        }
      } else if (!this.manualMode) {
        this.selectedKelas = '';
      }
    },

    setDate(newDate: string) {
      if (!newDate) return;
      this.dateIso = newDate;
      this.month = newDate.slice(0, 7);
      this.syncFormScheduleSelection();
    },

    setShift(newShift: ShiftType) {
      this.shift = newShift;
      this.syncFormScheduleSelection();
    },

    setGuruPiket(name: string) {
      const existing = this.state.records[this.recordKey] || { p: '', a: 1, r: {} };
      this.state = {
        ...this.state,
        records: {
          ...this.state.records,
          [this.recordKey]: {
            ...existing,
            p: name,
            updatedAt: new Date().toISOString(),
          },
        },
      };
      this.persistState();
    },

    setAutoPresent(val: string) {
      const existing = this.state.records[this.recordKey] || { p: '', a: 1, r: {} };
      this.state = {
        ...this.state,
        records: {
          ...this.state.records,
          [this.recordKey]: {
            ...existing,
            a: val === '0' ? 0 : 1,
            updatedAt: new Date().toISOString(),
          },
        },
      };
      this.persistState();
    },

    async submitForm(event: Event) {
      const form = event.target as HTMLFormElement;
      const formData = new FormData(form);
      this.isSubmittingForm = true;
      this.formResult = null;

      let synced = false;
      try {
        if (this.scriptConfigured) {
          const res = await submitFormDataToGoogleSheet(
            this.state.scriptUrl,
            formData
          );
          synced = true;
          const msg = `Berhasil dikirim ke Google Sheets (Baris ke-${res.row ?? 'baru'})`;
          this.formResult = { type: 'success', message: msg };
          this.showToast(msg);
        } else {
          const msg =
            'Tersimpan di aplikasi. Hubungkan URL Apps Script di tab Pengaturan Sheets untuk kirim otomatis.';
          this.formResult = { type: 'local', message: msg };
          this.showToast('Tersimpan di riwayat lokal');
        }

        this.recordFormEntry(synced);
        if (this.formStatus !== 'Hadir') {
          this.formJamMasuk = '';
          this.formKeterangan = '';
          this.formPengganti = '';
        }
      } catch (err: unknown) {
        const msg =
          err instanceof Error ? err.message : 'Gagal mengirim ke Google Sheets';
        this.showToast(msg);
        this.formResult = {
          type: 'local',
          message: `${msg} Data tetap dicatat di riwayat lokal.`,
        };
        this.recordFormEntry(false);
      } finally {
        this.isSubmittingForm = false;
      }
    },

    recordFormEntry(synced: boolean) {
      const entry = this.activeEntry;
      const key = makeRecordKey(this.dateIso, this.shift);
      const cellId = `${entry.jam}|${entry.kelas}|${entry.kode}`;
      const existingRec = this.state.records[key] || {
        p: this.guruPiket,
        a: 1,
        r: {},
      };

      const log: ChangeLogEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        timestamp: new Date().toISOString(),
        date: this.dateIso,
        dayName: this.dayName,
        shift: this.shift,
        jam: entry.jam,
        timeRange: entry.waktu,
        kelas: entry.kelas,
        kode: entry.kode,
        guru: entry.guru,
        status: this.formStatus,
        jamMasuk: this.formStatus === 'Hadir' ? '' : this.formJamMasuk,
        keterangan: this.formStatus === 'Hadir' ? '' : this.formKeterangan,
        pengganti: this.formStatus === 'Hadir' ? '' : this.formPengganti,
        guruPiket: this.guruPiket,
        synced,
      };

      this.state = {
        ...this.state,
        records: {
          ...this.state.records,
          [key]: {
            ...existingRec,
            p: this.guruPiket || existingRec.p,
            r: {
              ...existingRec.r,
              [cellId]: {
                s: this.formStatus,
                j: log.jamMasuk,
                k: log.keterangan,
                p: log.pengganti,
              },
            },
            updatedAt: new Date().toISOString(),
          },
        },
        changeLog: [...this.state.changeLog, log].slice(-2000),
        lastSubmittedAt: synced
          ? new Date().toISOString()
          : this.state.lastSubmittedAt,
      };
      this.persistState();
    },

    // Jadwal Jam view helpers
    get uniqueJams(): number[] {
      return Array.from(new Set(this.rows.map((r) => r.jam))).sort((a, b) => a - b);
    },

    get groupedJams(): Array<{ jam: number; waktu: string; items: ScheduleRow[] }> {
      const q = this.query.trim().toLowerCase();
      const filtered = this.rows.filter((r) => {
        if (this.jamFilter !== 'ALL' && String(r.jam) !== this.jamFilter) return false;
        if (this.statusFilter === 'TIDAK_HADIR' && (!r.s || r.s === 'Hadir')) {
          return false;
        }
        if (this.statusFilter === 'KOSONG' && r.s !== '') return false;
        if (
          this.statusFilter !== 'ALL' &&
          this.statusFilter !== 'TIDAK_HADIR' &&
          this.statusFilter !== 'KOSONG' &&
          r.s !== this.statusFilter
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

      return Object.keys(groups)
        .map(Number)
        .sort((a, b) => a - b)
        .map((jam) => ({
          jam,
          waktu: groups[jam][0]?.w || '',
          items: groups[jam],
        }));
    },

    statusOptionsForJadwal(): AttendanceStatus[] {
      return this.autoPresent ? [...ATTENDANCE_STATUSES] : ['', ...ATTENDANCE_STATUSES];
    },

    statusSelectClass(status: AttendanceStatus): string {
      return getStatusSelectClass(status);
    },

    statusTextClass(status: string): string {
      return getStatusTextClass(status as AttendanceStatus);
    },

    updateEntry(row: ScheduleRow, patch: Partial<AttendanceCellEntry>) {
      const existingRec = this.state.records[this.recordKey] || {
        p: '',
        a: 1,
        r: {},
      };
      const existingCell = existingRec.r[row.id] || {};
      const nextCell: AttendanceCellEntry = {
        ...existingCell,
        ...patch,
      };
      if (!nextCell.s) {
        nextCell.s = row.s || (this.autoPresent ? 'Hadir' : '');
      }

      const nextRecord: DayShiftRecord = {
        ...existingRec,
        r: {
          ...existingRec.r,
          [row.id]: nextCell,
        },
        updatedAt: new Date().toISOString(),
      };

      const log: ChangeLogEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        timestamp: new Date().toISOString(),
        date: this.dateIso,
        dayName: this.dayName,
        shift: this.shift,
        jam: row.jam,
        timeRange: row.w,
        kelas: row.kelas,
        kode: row.kode,
        guru: row.guru,
        status: nextCell.s || (this.autoPresent ? 'Hadir' : 'Belum diisi'),
        jamMasuk: nextCell.j || '',
        keterangan: nextCell.k || '',
        pengganti: nextCell.p || '',
        guruPiket: nextRecord.p,
        synced: false,
      };

      this.state = {
        ...this.state,
        records: {
          ...this.state.records,
          [this.recordKey]: nextRecord,
        },
        changeLog: [...this.state.changeLog, log].slice(-2000),
      };
      this.persistState();
      this.showToast('Perubahan dicatat (siap dikirim ke Sheets)');
    },

    applyAllForTeacher(sourceRow: ScheduleRow) {
      const matchingRows = this.rows.filter((r) => r.kode === sourceRow.kode);
      const existingRec = this.state.records[this.recordKey] || {
        p: '',
        a: 1,
        r: {},
      };
      const srcCell: AttendanceCellEntry = existingRec.r[sourceRow.id] || {
        s: sourceRow.s,
        j: sourceRow.j,
        k: sourceRow.k,
        p: sourceRow.p,
      };
      const nextMap = { ...existingRec.r };
      const logs: ChangeLogEntry[] = [];

      matchingRows.forEach((target) => {
        nextMap[target.id] = { ...srcCell };
        logs.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          timestamp: new Date().toISOString(),
          date: this.dateIso,
          dayName: this.dayName,
          shift: this.shift,
          jam: target.jam,
          timeRange: target.w,
          kelas: target.kelas,
          kode: target.kode,
          guru: target.guru,
          status: srcCell.s || (this.autoPresent ? 'Hadir' : 'Belum diisi'),
          jamMasuk: srcCell.j || '',
          keterangan: srcCell.k || '',
          pengganti: srcCell.p || '',
          guruPiket: existingRec.p,
          synced: false,
        });
      });

      this.state = {
        ...this.state,
        records: {
          ...this.state.records,
          [this.recordKey]: {
            ...existingRec,
            r: nextMap,
            updatedAt: new Date().toISOString(),
          },
        },
        changeLog: [...this.state.changeLog, ...logs].slice(-2000),
      };
      this.persistState();
      this.showToast(
        `Diterapkan ke ${matchingRows.length} jam mengajar ${sourceRow.guru}`
      );
    },

    async sendPendingToSheet() {
      if (!this.scriptConfigured) {
        this.activeTab = 'sheets';
        this.showToast('Pasang URL Apps Script terlebih dahulu');
        return;
      }
      const pending = this.pendingLogs;
      if (pending.length === 0) return;

      this.isSendingBatch = true;
      try {
        const payloadRows: SheetRowPayload[] = pending.map((log) => ({
          id: log.id,
          tanggal: log.date,
          shift: log.shift,
          guru_piket: log.guruPiket,
          jam_pelajaran: log.timeRange
            ? `Jam ke-${log.jam} (${log.timeRange})`
            : `Jam ke-${log.jam}`,
          kelas_mengajar: `${log.kelas} — ${log.guru} (Kode ${log.kode})`,
          status_kehadiran: log.status,
          jam_masuk: log.jamMasuk,
          keterangan: log.keterangan,
          guru_pengganti: log.pengganti,
        }));

        await submitBatchRowsToGoogleSheet(this.state.scriptUrl, payloadRows);
        const sentIds = new Set(pending.map((l) => l.id));

        this.state = {
          ...this.state,
          changeLog: this.state.changeLog.map((entry) =>
            sentIds.has(entry.id) ? { ...entry, synced: true } : entry
          ),
          lastSubmittedAt: new Date().toISOString(),
        };
        this.persistState();
        this.showToast(`${payloadRows.length} baris berhasil dikirim ke Google Sheets`);
      } catch (err: unknown) {
        this.showToast(
          err instanceof Error ? err.message : 'Gagal mengirim data ke Google Sheets'
        );
      } finally {
        this.isSendingBatch = false;
      }
    },

    // Rekap helpers
    get absentRows(): ScheduleRow[] {
      return this.rows.filter((r) => r.s && r.s !== 'Hadir');
    },

    get monthlySummary(): MonthlyTeacherSummary[] {
      return getMonthSummary(this.state.records, this.month);
    },

    downloadDailyCsv() {
      downloadCsv(`ketidakhadiran-${this.dateIso}-${this.shift}.csv`, [
        [
          'Tanggal',
          'Shift',
          'Jam',
          'Waktu',
          'Kelas',
          'Kode',
          'Guru',
          'Status',
          'Jam Masuk',
          'Keterangan',
          'Pengganti',
        ],
        ...this.absentRows.map((r) => [
          this.dateIso,
          this.shift,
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
    },

    downloadMonthlyCsv() {
      downloadCsv(`rekap-bulanan-${this.month}.csv`, [
        ['Kode', 'Guru', 'Total JP', ...ATTENDANCE_STATUSES, 'Persentase Hadir'],
        ...this.monthlySummary.map((item) => [
          item.kode,
          item.name,
          item.total,
          ...ATTENDANCE_STATUSES.map((st) => item[st]),
          item.total > 0 ? `${Math.round((item.Hadir / item.total) * 100)}%` : '0%',
        ]),
      ]);
    },

    printRekap() {
      window.print();
    },

    // Sheets Setup helpers
    saveScriptUrl() {
      const trimmed = this.scriptUrlInput.trim();
      this.state = {
        ...this.state,
        scriptUrl: trimmed,
      };
      this.persistState();
      if (trimmed && !isValidScriptUrl(trimmed)) {
        this.showToast(
          'Format URL kurang tepat. Harus diawali https://script.google.com/macros/s/...'
        );
      } else if (trimmed) {
        this.showToast('URL Web App Apps Script disimpan');
      } else {
        this.showToast('URL Web App dihapus');
      }
    },

    async copyAppsScript() {
      try {
        await navigator.clipboard.writeText(JAMIEWILSON_APPS_SCRIPT_CODE);
        this.copiedScript = true;
        window.setTimeout(() => {
          this.copiedScript = false;
        }, 2000);
        this.showToast('Kode Apps Script berhasil disalin');
      } catch {
        this.showToast('Gagal menyalin otomatis. Pilih teks kode lalu Ctrl+C.');
      }
    },

    async copyHeaders() {
      try {
        await navigator.clipboard.writeText(SHEET_HEADERS.join('\t'));
        this.copiedHeaders = true;
        window.setTimeout(() => {
          this.copiedHeaders = false;
        }, 2000);
        this.showToast('Header 11 kolom disalin (siap ditempel ke sel A1)');
      } catch {
        this.showToast('Gagal menyalin header.');
      }
    },

    async testSheetPost() {
      const target = this.scriptUrlInput.trim();
      if (!isValidScriptUrl(target)) {
        this.showToast('Masukkan URL Web App Apps Script yang valid terlebih dahulu.');
        return;
      }
      this.isTesting = true;
      try {
        this.state = { ...this.state, scriptUrl: target };
        this.persistState();

        const fd = new FormData();
        const todayDate = new Date().toISOString().split('T')[0];
        fd.append('id', `TES-${Date.now()}`);
        fd.append('tanggal', todayDate);
        fd.append('shift', 'PAGI');
        fd.append('guru_piket', 'Admin');
        fd.append('jam_pelajaran', 'Jam ke-1 (07.30-08.00)');
        fd.append('kelas_mengajar', 'TES — Uji Koneksi Google Sheets');
        fd.append('status_kehadiran', 'Hadir');
        fd.append('jam_masuk', '');
        fd.append('keterangan', 'Uji koneksi jamiewilson/form-to-google-sheets');
        fd.append('guru_pengganti', '');

        const res = await submitFormDataToGoogleSheet(target, fd);
        this.showToast(`Tes berhasil! Baris ke-${res.row ?? 'baru'} ditulis ke Google Sheets.`);
      } catch (err: unknown) {
        this.showToast(err instanceof Error ? err.message : 'Tes koneksi gagal');
      } finally {
        this.isTesting = false;
      }
    },

    async fetchSheetRows() {
      const target = this.scriptUrlInput.trim();
      if (!isValidScriptUrl(target)) {
        this.showToast('Masukkan URL Web App Apps Script yang valid terlebih dahulu.');
        return;
      }
      this.isLoadingSheetRows = true;
      try {
        const rows = await fetchRowsFromGoogleSheet(target);
        this.sheetRows = rows;
        this.showToast(`Berhasil memuat ${rows.length} baris terbaru dari Google Sheets`);
      } catch (err: unknown) {
        this.showToast(
          err instanceof Error ? err.message : 'Gagal membaca Google Sheets'
        );
      } finally {
        this.isLoadingSheetRows = false;
      }
    },

    // Share modal helpers
    async copyShareLink() {
      try {
        await navigator.clipboard.writeText(this.effectiveShareUrl);
        this.linkCopied = true;
        window.setTimeout(() => {
          this.linkCopied = false;
        }, 2000);
        this.showToast('Link berhasil disalin');
      } catch {
        this.showToast('Salin link langsung dari kotak alamat');
      }
    },

    async nativeShare() {
      if (!this.canNativeShare) return;
      try {
        await navigator.share({
          title: 'Absensi Guru Piket SMA/SMK Mulia Buana',
          text: 'Silakan isi absensi guru piket langsung di Chrome:',
          url: this.effectiveShareUrl,
        });
      } catch {
        // user cancelled
      }
    },
  };
});

Alpine.start();
