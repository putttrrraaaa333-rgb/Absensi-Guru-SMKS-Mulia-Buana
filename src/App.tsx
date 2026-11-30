import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Moon, Settings2, Sun } from 'lucide-react';
import {
  ATTENDANCE_STATUSES,
  AttendanceAppState,
  AttendanceCellEntry,
  AttendanceStatus,
  ChangeLogEntry,
  DayShiftRecord,
  ScheduleRow,
  SheetRowPayload,
  ShiftType,
} from './types/attendance';
import {
  getDayName,
  getRowsForDateShift,
  getScheduleFor,
  getTodayIso,
  makeRecordKey,
} from './data/schedule';
import {
  DEFAULT_SCRIPT_URL,
  isValidScriptUrl,
  submitBatchRowsToGoogleSheet,
} from './config/sheets';
import { ActiveTab, TopBar } from './components/TopBar';
import { FormInputView } from './components/FormInputView';
import { JadwalView } from './components/JadwalView';
import { RekapView } from './components/RekapView';
import { SheetsSetupView } from './components/SheetsSetupView';
import { ShareLinkModal } from './components/ShareLinkModal';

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

export default function App() {
  const today = useMemo(() => getTodayIso(), []);
  const initialParams = useMemo(() => {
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
    return { validTab, validShift, validDate };
  }, [today]);

  const [shift, setShift] = useState<ShiftType>(initialParams.validShift);
  const [dateIso, setDateIso] = useState<string>(initialParams.validDate);
  const [activeTab, setActiveTab] = useState<ActiveTab>(initialParams.validTab);
  const [month, setMonth] = useState<string>(initialParams.validDate.slice(0, 7));

  const [state, setState] = useState<AttendanceAppState>(() => loadInitialState());
  const [isSendingBatch, setIsSendingBatch] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [shareUrl, setShareUrl] = useState<string>(() => getInitialShareUrl());
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('amb_theme');
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
    } catch {
      // ignore
    }
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('amb_theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [darkMode]);

  useEffect(() => {
    if (window.location.pathname === '/' || window.location.pathname === '') {
      window.history.replaceState(
        null,
        '',
        `${TARGET_PATH}${window.location.search}${window.location.hash}`
      );
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [state]);

  useEffect(() => {
    fetch('/api/public-info')
      .then((res) =>
        res.ok && res.headers.get('content-type')?.includes('application/json')
          ? res.json()
          : null
      )
      .then((info: { publicUrl?: string } | null) => {
        if (info?.publicUrl) {
          setShareUrl(info.publicUrl);
        }
      })
      .catch(() => {
        // static hosting fallback
      });
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3000);
  }, []);

  const recordKey = makeRecordKey(dateIso, shift);
  const currentRecord: DayShiftRecord | undefined = state.records[recordKey];
  const autoPresent = currentRecord ? currentRecord.a !== 0 : true;
  const guruPiket = currentRecord?.p || '';

  const currentSchedule = useMemo(
    () => getScheduleFor(shift, dateIso),
    [shift, dateIso]
  );

  const rows = useMemo(
    () => getRowsForDateShift(shift, dateIso, currentRecord),
    [shift, dateIso, currentRecord]
  );

  const stats = useMemo(() => {
    const counts: Record<string, number> = {
      Hadir: 0,
      Terlambat: 0,
      Izin: 0,
      Sakit: 0,
      Alpa: 0,
      Dinas: 0,
    };
    let blank = 0;
    rows.forEach((r) => {
      if (r.s && counts[r.s] !== undefined) {
        counts[r.s] += 1;
      } else {
        blank += 1;
      }
    });
    return { total: rows.length, counts, blank };
  }, [rows]);

  const pendingLogs = useMemo(
    () => state.changeLog.filter((item) => !item.synced),
    [state.changeLog]
  );

  const scriptConfigured = isValidScriptUrl(state.scriptUrl);

  const handleChangePiket = (name: string) => {
    setState((prev) => {
      const existing = prev.records[recordKey] || { p: '', a: 1, r: {} };
      return {
        ...prev,
        records: {
          ...prev.records,
          [recordKey]: {
            ...existing,
            p: name,
            updatedAt: new Date().toISOString(),
          },
        },
      };
    });
  };

  const handleAutoPresentChange = (val: string) => {
    setState((prev) => {
      const existing = prev.records[recordKey] || { p: '', a: 1, r: {} };
      return {
        ...prev,
        records: {
          ...prev.records,
          [recordKey]: {
            ...existing,
            a: val === '0' ? 0 : 1,
            updatedAt: new Date().toISOString(),
          },
        },
      };
    });
  };

  const makeLogEntry = useCallback(
    (
      row: ScheduleRow,
      cell: AttendanceCellEntry,
      piketName: string,
      synced: boolean
    ): ChangeLogEntry => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      timestamp: new Date().toISOString(),
      date: dateIso,
      dayName: getDayName(dateIso),
      shift,
      jam: row.jam,
      timeRange: row.w,
      kelas: row.kelas,
      kode: row.kode,
      guru: row.guru,
      status: cell.s || (autoPresent ? 'Hadir' : 'Belum diisi'),
      jamMasuk: cell.j || '',
      keterangan: cell.k || '',
      pengganti: cell.p || '',
      guruPiket: piketName,
      synced,
    }),
    [dateIso, shift, autoPresent]
  );

  const handleUpdateEntry = (
    row: ScheduleRow,
    patch: Partial<AttendanceCellEntry>
  ) => {
    setState((prev) => {
      const existingRec = prev.records[recordKey] || { p: '', a: 1, r: {} };
      const existingCell = existingRec.r[row.id] || {};
      const nextCell: AttendanceCellEntry = {
        ...existingCell,
        ...patch,
      };
      if (!nextCell.s) {
        nextCell.s = row.s || (autoPresent ? 'Hadir' : '');
      }
      const nextRecord: DayShiftRecord = {
        ...existingRec,
        r: {
          ...existingRec.r,
          [row.id]: nextCell,
        },
        updatedAt: new Date().toISOString(),
      };
      const log = makeLogEntry(row, nextCell, nextRecord.p, false);
      return {
        ...prev,
        records: {
          ...prev.records,
          [recordKey]: nextRecord,
        },
        changeLog: [...prev.changeLog, log].slice(-2000),
      };
    });
    showToast('Perubahan dicatat (siap dikirim ke Sheets)');
  };

  const handleApplyAllForTeacher = (sourceRow: ScheduleRow) => {
    const matchingRows = rows.filter((r) => r.kode === sourceRow.kode);
    setState((prev) => {
      const existingRec = prev.records[recordKey] || { p: '', a: 1, r: {} };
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
        logs.push(makeLogEntry(target, srcCell, existingRec.p, false));
      });

      return {
        ...prev,
        records: {
          ...prev.records,
          [recordKey]: {
            ...existingRec,
            r: nextMap,
            updatedAt: new Date().toISOString(),
          },
        },
        changeLog: [...prev.changeLog, ...logs].slice(-2000),
      };
    });
    showToast(`Diterapkan ke ${matchingRows.length} jam mengajar ${sourceRow.guru}`);
  };

  const handleRecordFormSubmission = (payload: {
    date: string;
    shift: ShiftType;
    jam: number;
    timeRange: string;
    kelas: string;
    kode: number;
    guru: string;
    status: AttendanceStatus;
    jamMasuk: string;
    keterangan: string;
    pengganti: string;
    guruPiket: string;
    synced: boolean;
  }) => {
    const targetKey = makeRecordKey(payload.date, payload.shift);
    const cellId = `${payload.jam}|${payload.kelas}|${payload.kode}`;

    setState((prev) => {
      const existingRec = prev.records[targetKey] || {
        p: payload.guruPiket,
        a: 1,
        r: {},
      };
      const log: ChangeLogEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        timestamp: new Date().toISOString(),
        date: payload.date,
        dayName: getDayName(payload.date),
        shift: payload.shift,
        jam: payload.jam,
        timeRange: payload.timeRange,
        kelas: payload.kelas,
        kode: payload.kode,
        guru: payload.guru,
        status: payload.status || 'Hadir',
        jamMasuk: payload.jamMasuk,
        keterangan: payload.keterangan,
        pengganti: payload.pengganti,
        guruPiket: payload.guruPiket,
        synced: payload.synced,
      };

      return {
        ...prev,
        records: {
          ...prev.records,
          [targetKey]: {
            ...existingRec,
            p: payload.guruPiket || existingRec.p,
            r: {
              ...existingRec.r,
              [cellId]: {
                s: payload.status,
                j: payload.jamMasuk,
                k: payload.keterangan,
                p: payload.pengganti,
              },
            },
            updatedAt: new Date().toISOString(),
          },
        },
        changeLog: [...prev.changeLog, log].slice(-2000),
        lastSubmittedAt: payload.synced
          ? new Date().toISOString()
          : prev.lastSubmittedAt,
      };
    });
  };

  const handleSendPendingToSheet = async () => {
    if (!scriptConfigured) {
      setActiveTab('sheets');
      showToast('Pasang URL Apps Script terlebih dahulu');
      return;
    }
    if (pendingLogs.length === 0) return;

    setIsSendingBatch(true);
    try {
      const payloadRows: SheetRowPayload[] = pendingLogs.map((log) => ({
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

      await submitBatchRowsToGoogleSheet(state.scriptUrl, payloadRows);
      const sentIds = new Set(pendingLogs.map((l) => l.id));

      setState((prev) => ({
        ...prev,
        changeLog: prev.changeLog.map((entry) =>
          sentIds.has(entry.id) ? { ...entry, synced: true } : entry
        ),
        lastSubmittedAt: new Date().toISOString(),
      }));
      showToast(`${payloadRows.length} baris berhasil dikirim ke Google Sheets`);
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : 'Gagal mengirim data ke Google Sheets'
      );
    } finally {
      setIsSendingBatch(false);
    }
  };

  const handleSaveScriptUrl = (url: string) => {
    setState((prev) => ({
      ...prev,
      scriptUrl: url,
    }));
  };

  const dayName = getDayName(dateIso);
  const formattedDate = dateIso.split('-').reverse().join('/');

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenShare={() => setShareModalOpen(true)}
        pendingCount={pendingLogs.length}
      />

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
              Absensi Guru Piket per Jam
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
              <span>SMA/SMK Mulia Buana Parungpanjang</span>
              <span aria-hidden="true"> · </span>
              <span>Tahun Pelajaran 2026/2027</span>
              <span aria-hidden="true"> · </span>
              <span>
                {dayName}, {formattedDate}
              </span>
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('sheets')}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Settings2 className="h-3.5 w-3.5" />
              <span>
                {scriptConfigured ? 'Google Sheets Terhubung' : 'Pasang Google Sheets'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              aria-label="Ubah tema tampilan"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {darkMode ? (
                <>
                  <Sun className="h-3.5 w-3.5" />
                  <span>Terang</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5" />
                  <span>Gelap</span>
                </>
              )}
            </button>
          </div>
        </div>

        {(activeTab === 'jadwal' || activeTab === 'rekap') && (
          <>
            <section className="no-print rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
                    Shift
                  </label>
                  <div className="grid grid-cols-2 overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700">
                    <button
                      type="button"
                      onClick={() => setShift('PAGI')}
                      className={`py-2 text-sm font-medium transition-colors ${
                        shift === 'PAGI'
                          ? 'bg-blue-700 text-white dark:bg-blue-600'
                          : 'bg-white text-slate-700 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      Pagi
                    </button>
                    <button
                      type="button"
                      onClick={() => setShift('SIANG')}
                      className={`border-l border-slate-200 py-2 text-sm font-medium transition-colors dark:border-slate-700 ${
                        shift === 'SIANG'
                          ? 'bg-blue-700 text-white dark:bg-blue-600'
                          : 'bg-white text-slate-700 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      Siang
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="tanggal-input"
                    className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400"
                  >
                    Tanggal
                  </label>
                  <input
                    id="tanggal-input"
                    type="date"
                    value={dateIso}
                    onChange={(e) => e.target.value && setDateIso(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="guru-piket-input"
                    className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400"
                  >
                    Guru piket
                  </label>
                  <input
                    id="guru-piket-input"
                    type="text"
                    value={guruPiket}
                    onChange={(e) => handleChangePiket(e.target.value)}
                    placeholder="Nama guru piket"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="auto-hadir-select"
                    className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400"
                  >
                    Status kosong = otomatis Hadir?
                  </label>
                  <select
                    id="auto-hadir-select"
                    value={autoPresent ? '1' : '0'}
                    onChange={(e) => handleAutoPresentChange(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value="1">Ya</option>
                    <option value="0">Tidak</option>
                  </select>
                </div>
              </div>
            </section>

            <section
              aria-label="Ringkasan kehadiran hari ini"
              className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-8"
            >
              {[
                ['Total JP', stats.total],
                ...ATTENDANCE_STATUSES.map((st) => [st, stats.counts[st]] as const),
                ['Belum diisi', stats.blank],
              ].map(([label, val]) => (
                <div
                  key={label}
                  className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="font-mono text-lg font-bold text-slate-900 tabular-nums dark:text-slate-100">
                    {val}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {label}
                  </div>
                </div>
              ))}
            </section>
          </>
        )}

        <div className="mt-5">
          {activeTab === 'form' ? (
            <FormInputView
              dateIso={dateIso}
              shift={shift}
              guruPiket={guruPiket}
              scriptUrl={state.scriptUrl}
              onChangeDate={setDateIso}
              onChangeShift={setShift}
              onChangeGuruPiket={handleChangePiket}
              onOpenSheetsSetup={() => setActiveTab('sheets')}
              onRecordFormSubmission={handleRecordFormSubmission}
              onNotify={showToast}
            />
          ) : activeTab === 'jadwal' ? (
            <JadwalView
              rows={rows}
              autoPresent={autoPresent}
              hasSchedule={Boolean(currentSchedule)}
              pendingCount={pendingLogs.length}
              isSendingBatch={isSendingBatch}
              scriptConfigured={scriptConfigured}
              onUpdateEntry={handleUpdateEntry}
              onApplyAllForTeacher={handleApplyAllForTeacher}
              onSendPendingToSheet={handleSendPendingToSheet}
              onOpenSheetsSetup={() => setActiveTab('sheets')}
            />
          ) : activeTab === 'rekap' ? (
            <RekapView
              rows={rows}
              records={state.records}
              shift={shift}
              dateIso={dateIso}
              month={month}
              hasSchedule={Boolean(currentSchedule)}
              onChangeMonth={setMonth}
            />
          ) : (
            <SheetsSetupView
              scriptUrl={state.scriptUrl}
              changeLog={state.changeLog}
              onSaveScriptUrl={handleSaveScriptUrl}
              onNotify={showToast}
            />
          )}
        </div>
      </main>

      <ShareLinkModal
        open={shareModalOpen}
        baseShareUrl={shareUrl}
        scriptUrl={state.scriptUrl}
        onNotify={showToast}
        onClose={() => setShareModalOpen(false)}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white shadow-lg dark:bg-slate-100 dark:text-slate-900"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
