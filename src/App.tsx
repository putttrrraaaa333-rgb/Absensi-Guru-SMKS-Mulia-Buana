import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import { Moon, RefreshCw, Sun } from 'lucide-react';
import {
  ATTENDANCE_STATUSES,
  AttendanceCellEntry,
  AttendanceStoreState,
  ChangeLogEntry,
  DayShiftRecord,
  ScheduleRow,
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
  getAccessToken,
  googleSignIn,
  initAuth,
  logoutGoogle,
} from './lib/firebaseAuth';
import {
  createAttendanceSpreadsheet,
  syncAttendanceToSpreadsheet,
  verifyAndPrepareSpreadsheet,
} from './lib/googleSheets';
import { ActiveTab, TopBar } from './components/TopBar';
import { AbsensiView } from './components/AbsensiView';
import { TidakHadirView } from './components/TidakHadirView';
import { RekapBulananView } from './components/RekapBulananView';
import { SpreadsheetView } from './components/SpreadsheetView';
import { ConfirmModal } from './components/ConfirmModal';
import { ShareLinkModal } from './components/ShareLinkModal';

const LOCAL_STORAGE_KEY = 'amb_shared_cache_v1';
const TARGET_PATH = '/absensigurusmksmuliabuana';

function getInitialPublicShareUrl(): string {
  try {
    const url = new URL(window.location.href);
    url.hostname = url.hostname.replace(/^ais-dev-/, 'ais-pre-');
    return `${url.origin}${TARGET_PATH}`;
  } catch {
    return `${window.location.origin}${TARGET_PATH}`;
  }
}

const EMPTY_STATE: AttendanceStoreState = {
  records: {},
  changeLog: [],
  sheetConfig: {
    spreadsheetId: '',
    spreadsheetUrl: '',
    spreadsheetTitle: '',
    lastSyncedAt: null,
    lastSyncedBy: null,
  },
};

type PendingModalAction =
  | { type: 'create' }
  | { type: 'link'; urlOrId: string }
  | { type: 'sync' }
  | null;

export default function App() {
  const today = useMemo(() => getTodayIso(), []);
  const initialParams = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab');
    const shiftParam = params.get('shift');
    const dateParam = params.get('tanggal');
    const validTab: ActiveTab =
      tabParam === 'abs' || tabParam === 'tdk' || tabParam === 'bln' || tabParam === 'sheet'
        ? tabParam
        : 'abs';
    const validShift: ShiftType =
      shiftParam === 'SIANG' ? 'SIANG' : 'PAGI';
    const validDate =
      dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : today;
    return { validTab, validShift, validDate };
  }, [today]);

  const [shift, setShift] = useState<ShiftType>(initialParams.validShift);
  const [dateIso, setDateIso] = useState<string>(initialParams.validDate);
  const [activeTab, setActiveTab] = useState<ActiveTab>(initialParams.validTab);
  const [month, setMonth] = useState<string>(initialParams.validDate.slice(0, 7));

  const [storeState, setStoreState] = useState<AttendanceStoreState>(() => {
    try {
      const cached = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (cached) return JSON.parse(cached) as AttendanceStoreState;
    } catch {
      // ignore local storage error
    }
    return EMPTY_STATE;
  });

  const [isLoadingServer, setIsLoadingServer] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [hasGoogleToken, setHasGoogleToken] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [modalAction, setModalAction] = useState<PendingModalAction>(null);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [shareUrl, setShareUrl] = useState<string>(() => getInitialPublicShareUrl());
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const isEditingPiketRef = useRef(false);
  const serverAvailableRef = useRef<boolean | null>(null);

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

  // Normalize browser URL path to /absensigurusmksmuliabuana while preserving query params
  useEffect(() => {
    if (window.location.pathname === '/' || window.location.pathname === '') {
      window.history.replaceState(
        null,
        '',
        `${TARGET_PATH}${window.location.search}${window.location.hash}`
      );
    }
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 2800);
  }, []);

  // Resolve canonical public URL from backend if available
  useEffect(() => {
    fetch('/api/public-info')
      .then((res) => (res.ok ? res.json() : null))
      .then((info: { publicUrl?: string } | null) => {
        if (info?.publicUrl) {
          setShareUrl(info.publicUrl);
        }
      })
      .catch(() => {
        // keep client-computed public URL
      });
  }, []);

  // Sync localStorage cache when storeState updates
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(storeState));
    } catch {
      // ignore
    }
  }, [storeState]);

  // Load shared state from backend
  const fetchServerState = useCallback(async () => {
    if (isEditingPiketRef.current) return;
    try {
      const res = await fetch('/api/state');
      const isJson = res.headers.get('content-type')?.includes('application/json');
      if (res.ok && isJson && !isEditingPiketRef.current) {
        serverAvailableRef.current = true;
        const data = (await res.json()) as AttendanceStoreState;
        setStoreState(data);
      } else if (!isJson) {
        serverAvailableRef.current = false;
      }
    } catch {
      serverAvailableRef.current = false;
    } finally {
      setIsLoadingServer(false);
    }
  }, []);

  useEffect(() => {
    fetchServerState();

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        fetchServerState();
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    const pollId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchServerState();
      }
    }, 20000);

    return () => {
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.clearInterval(pollId);
    };
  }, [fetchServerState]);

  // Firebase Google Auth listener
  useEffect(() => {
    const unsub = initAuth(
      (authUser) => {
        setUser(authUser);
        setHasGoogleToken(true);
      },
      (authUser) => {
        setUser(authUser);
        setHasGoogleToken(false);
      }
    );
    return () => unsub();
  }, []);

  const recordKey = makeRecordKey(dateIso, shift);
  const currentRecord: DayShiftRecord | undefined = storeState.records[recordKey];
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

  const pendingSyncCount = useMemo(
    () => storeState.changeLog.filter((l) => !l.synced).length,
    [storeState.changeLog]
  );

  const persistRecordToServer = useCallback(
    async (
      key: string,
      nextRecord: DayShiftRecord,
      newLogs: ChangeLogEntry[]
    ) => {
      setStoreState((prev) => ({
        ...prev,
        records: {
          ...prev.records,
          [key]: nextRecord,
        },
        changeLog: [...prev.changeLog, ...newLogs],
      }));

      if (serverAvailableRef.current === false) {
        return;
      }

      try {
        const res = await fetch('/api/attendance/save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            recordKey: key,
            record: nextRecord,
            logEntries: newLogs,
          }),
        });
        const isJson = res.headers.get('content-type')?.includes('application/json');
        if (res.ok && isJson) {
          serverAvailableRef.current = true;
          const updated = (await res.json()) as AttendanceStoreState;
          setStoreState(updated);
        }
      } catch {
        if (serverAvailableRef.current === true) {
          showToast('Tersimpan lokal (gagal terhubung ke server)');
        }
      }
    },
    [showToast]
  );

  const handlePiketChange = (name: string) => {
    isEditingPiketRef.current = true;
    const base: DayShiftRecord = currentRecord
      ? { ...currentRecord, r: { ...currentRecord.r } }
      : { p: '', a: 1, r: {} };
    base.p = name;
    setStoreState((prev) => ({
      ...prev,
      records: { ...prev.records, [recordKey]: base },
    }));
  };

  const handlePiketBlur = () => {
    isEditingPiketRef.current = false;
    const base: DayShiftRecord = currentRecord
      ? { ...currentRecord, r: { ...currentRecord.r } }
      : { p: '', a: 1, r: {} };
    persistRecordToServer(recordKey, base, []);
    showToast('Nama guru piket tersimpan');
  };

  const handleAutoPresentChange = (val: string) => {
    const base: DayShiftRecord = currentRecord
      ? { ...currentRecord, r: { ...currentRecord.r } }
      : { p: '', a: 1, r: {} };
    base.a = val === '0' ? 0 : 1;
    persistRecordToServer(recordKey, base, []);
  };

  const createLogEntry = useCallback(
    (row: ScheduleRow, cell: AttendanceCellEntry, piketName: string): ChangeLogEntry => ({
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
      actor: user?.email || piketName || 'Guru Piket (Chrome)',
      synced: false,
    }),
    [dateIso, shift, autoPresent, user]
  );

  const handleUpdateEntry = (
    row: ScheduleRow,
    patch: Partial<AttendanceCellEntry>
  ) => {
    const base: DayShiftRecord = currentRecord
      ? { ...currentRecord, r: { ...currentRecord.r } }
      : { p: guruPiket, a: 1, r: {} };

    const existing = base.r[row.id] || {};
    const nextCell: AttendanceCellEntry = {
      ...existing,
      ...patch,
    };
    if (!nextCell.s) {
      nextCell.s = row.s || (autoPresent ? 'Hadir' : '');
    }

    base.r[row.id] = nextCell;
    const log = createLogEntry(row, nextCell, base.p);
    persistRecordToServer(recordKey, base, [log]);
    showToast('Absensi tersimpan');
  };

  const handleApplyAllForTeacher = (sourceRow: ScheduleRow) => {
    const base: DayShiftRecord = currentRecord
      ? { ...currentRecord, r: { ...currentRecord.r } }
      : { p: guruPiket, a: 1, r: {} };

    const srcCell: AttendanceCellEntry = base.r[sourceRow.id] || {
      s: sourceRow.s,
      j: sourceRow.j,
      k: sourceRow.k,
      p: sourceRow.p,
    };

    const matchingRows = rows.filter((r) => r.kode === sourceRow.kode);
    const logs: ChangeLogEntry[] = [];

    matchingRows.forEach((target) => {
      base.r[target.id] = { ...srcCell };
      logs.push(createLogEntry(target, srcCell, base.p));
    });

    persistRecordToServer(recordKey, base, logs);
    showToast(`Diterapkan ke ${matchingRows.length} jam mengajar ${sourceRow.guru}`);
  };

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 2200);
      showToast('Link publik untuk Chrome berhasil disalin');
    } catch {
      showToast('Salin link langsung dari kotak alamat di atas');
    }
  };

  const handleOpenShareModal = () => {
    setShareModalOpen(true);
  };

  const handleSignIn = async () => {
    setIsLoggingIn(true);
    try {
      const result = await googleSignIn();
      setUser(result.user);
      setHasGoogleToken(true);
      showToast(`Terhubung ke Google (${result.user.email})`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk dengan Google';
      showToast(msg);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    await logoutGoogle();
    setUser(null);
    setHasGoogleToken(false);
    showToast('Keluar dari akun Google');
  };

  const executeConfirmedSheetAction = async () => {
    if (!modalAction) return;
    const token = getAccessToken();
    if (!token) {
      setModalAction(null);
      setHasGoogleToken(false);
      showToast('Sesi Google berakhir. Silakan Sign in with Google kembali.');
      return;
    }

    setIsSyncing(true);
    try {
      if (modalAction.type === 'create') {
        const createdConfig = await createAttendanceSpreadsheet(token);
        const cfgRes = await fetch('/api/sheet-config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(createdConfig),
        });
        let latestState = storeState;
        if (cfgRes.ok) {
          latestState = (await cfgRes.json()) as AttendanceStoreState;
          setStoreState(latestState);
        }

        // Immediately sync existing data into newly created spreadsheet
        const syncResult = await syncAttendanceToSpreadsheet(
          token,
          createdConfig.spreadsheetId,
          latestState
        );
        const completeRes = await fetch('/api/sync-complete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            syncedLogIds: syncResult.syncedLogIds,
            syncedBy: user?.email || 'Admin',
          }),
        });
        if (completeRes.ok) {
          setStoreState((await completeRes.json()) as AttendanceStoreState);
        }
        showToast('Spreadsheet baru dibuat dan seluruh data berhasil dicatat');
      } else if (modalAction.type === 'link') {
        const preparedConfig = await verifyAndPrepareSpreadsheet(
          token,
          modalAction.urlOrId
        );
        const cfgRes = await fetch('/api/sheet-config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(preparedConfig),
        });
        let latestState = storeState;
        if (cfgRes.ok) {
          latestState = (await cfgRes.json()) as AttendanceStoreState;
          setStoreState(latestState);
        }

        const syncResult = await syncAttendanceToSpreadsheet(
          token,
          preparedConfig.spreadsheetId,
          latestState
        );
        const completeRes = await fetch('/api/sync-complete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            syncedLogIds: syncResult.syncedLogIds,
            syncedBy: user?.email || 'Admin',
          }),
        });
        if (completeRes.ok) {
          setStoreState((await completeRes.json()) as AttendanceStoreState);
        }
        showToast('Spreadsheet terhubung dan data berhasil disinkronkan');
      } else if (modalAction.type === 'sync') {
        const spreadsheetId = storeState.sheetConfig.spreadsheetId;
        if (!spreadsheetId) {
          throw new Error('Spreadsheet belum terhubung.');
        }
        const syncResult = await syncAttendanceToSpreadsheet(
          token,
          spreadsheetId,
          storeState
        );
        const completeRes = await fetch('/api/sync-complete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            syncedLogIds: syncResult.syncedLogIds,
            syncedBy: user?.email || 'Admin',
          }),
        });
        if (completeRes.ok) {
          setStoreState((await completeRes.json()) as AttendanceStoreState);
        }
        showToast(
          `Berhasil mencatat ${syncResult.syncedLogIds.length} input baru & memperbarui rekap`
        );
      }
      setModalAction(null);
    } catch (err: unknown) {
      const errorObj = err as Error & { status?: number };
      if (errorObj.status === 401) {
        setHasGoogleToken(false);
        showToast('Token Google kedaluwarsa. Klik Sign in with Google untuk masuk lagi.');
      } else {
        showToast(errorObj.message || 'Gagal memproses Google Spreadsheet');
      }
      setModalAction(null);
    } finally {
      setIsSyncing(false);
    }
  };

  const dayName = getDayName(dateIso);
  const formattedDate = dateIso.split('-').reverse().join('/');
  const totalRecordedDays = Object.keys(storeState.records).length;

  const modalCopy = useMemo(() => {
    if (!modalAction) return null;
    if (modalAction.type === 'create') {
      return {
        title: 'Buat Google Spreadsheet Rekapan Baru?',
        description:
          'Aplikasi akan membuat file Google Spreadsheet baru di akun Google Anda dan langsung mencatat seluruh data absensi yang sudah tersimpan.',
        details: [
          'Judul: Rekap Absensi Guru - SMA/SMK Mulia Buana (2026/2027)',
          'Tab yang dibuat: Log_Input, Rekap_Harian, Ketidakhadiran, Rekap_Bulanan',
          `Data awal yang akan ditulis: ${totalRecordedDays} sesi tanggal/shift dan ${pendingSyncCount} log input`,
        ],
        confirmLabel: 'Buat & Catat Sekarang',
      };
    }
    if (modalAction.type === 'link') {
      return {
        title: 'Hubungkan & Perbarui Google Spreadsheet?',
        description:
          'Aplikasi akan menyiapkan 4 tab standar pada Google Spreadsheet tujuan dan memperbarui isi rekapannya dengan data terbaru dari website.',
        details: [
          `Target Spreadsheet: ${modalAction.urlOrId}`,
          'Tab yang disiapkan/diperbarui: Log_Input, Rekap_Harian, Ketidakhadiran, Rekap_Bulanan',
          `Data yang akan disinkronkan: ${totalRecordedDays} sesi tanggal/shift dan ${pendingSyncCount} input baru`,
        ],
        confirmLabel: 'Hubungkan & Sinkronkan',
      };
    }
    return {
      title: 'Konfirmasi Sinkronisasi ke Google Spreadsheet',
      description: `Apakah Anda yakin ingin mengirim dan memperbarui rekapan di "${
        storeState.sheetConfig.spreadsheetTitle || 'Google Spreadsheet'
      }"?`,
      details: [
        `Tab Log_Input: Menambahkan ${pendingSyncCount} catatan input terbaru secara kronologis`,
        `Tab Rekap_Harian & Ketidakhadiran: Memperbarui ${totalRecordedDays} sesi tanggal/shift secara rapi`,
        'Tab Rekap_Bulanan: Memperbarui ringkasan JP dan persentase hadir per guru',
      ],
      confirmLabel: 'Kirim ke Spreadsheet',
    };
  }, [modalAction, pendingSyncCount, totalRecordedDays, storeState.sheetConfig.spreadsheetTitle]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onCopyShareLink={handleOpenShareModal}
        pendingSyncCount={pendingSyncCount}
      />

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        {/* Page Heading + Workspace Quick Actions */}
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
              onClick={() => setActiveTab('sheet')}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>
                {storeState.sheetConfig.spreadsheetId
                  ? pendingSyncCount > 0
                    ? `Spreadsheet (${pendingSyncCount} belum sinkron)`
                    : 'Spreadsheet Terhubung'
                  : 'Hubungkan Spreadsheet'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              aria-label="Ubah tema tampilan"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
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

        {/* Controls Card (shown on attendance tabs) */}
        {activeTab !== 'sheet' && (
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
                    onFocus={() => {
                      isEditingPiketRef.current = true;
                    }}
                    onChange={(e) => handlePiketChange(e.target.value)}
                    onBlur={handlePiketBlur}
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

            {/* Schedule Context Note */}
            <div className="mt-3 px-1 text-xs text-slate-600 dark:text-slate-400">
              {currentSchedule
                ? `${dayName}, ${formattedDate} · Shift ${
                    shift === 'PAGI' ? 'Pagi' : 'Siang'
                  } · ${currentSchedule.N}`
                : `${dayName} tidak ada jadwal KBM. Pilih tanggal Senin sampai Jumat.`}
            </div>

            {/* KPI Stats Strip */}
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

        {/* Active View Content */}
        <div className="mt-5">
          {isLoadingServer && Object.keys(storeState.records).length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
              Memuat data absensi...
            </div>
          ) : activeTab === 'abs' ? (
            <AbsensiView
              rows={rows}
              autoPresent={autoPresent}
              hasSchedule={Boolean(currentSchedule)}
              onUpdateEntry={handleUpdateEntry}
              onApplyAllForTeacher={handleApplyAllForTeacher}
            />
          ) : activeTab === 'tdk' ? (
            <TidakHadirView
              rows={rows}
              shift={shift}
              dateIso={dateIso}
              hasSchedule={Boolean(currentSchedule)}
            />
          ) : activeTab === 'bln' ? (
            <RekapBulananView
              records={storeState.records}
              month={month}
              onChangeMonth={setMonth}
            />
          ) : (
            <SpreadsheetView
              shareUrl={shareUrl}
              user={user}
              hasGoogleToken={hasGoogleToken}
              isLoggingIn={isLoggingIn}
              isSyncing={isSyncing}
              state={storeState}
              onCopyShareLink={handleCopyShareLink}
              onSignIn={handleSignIn}
              onSignOut={handleSignOut}
              onRequestCreateSpreadsheet={() => setModalAction({ type: 'create' })}
              onRequestLinkSpreadsheet={(urlOrId) =>
                setModalAction({ type: 'link', urlOrId })
              }
              onRequestSyncSpreadsheet={() => setModalAction({ type: 'sync' })}
            />
          )}
        </div>
      </main>

      {/* Confirmation Dialog for Spreadsheet Writes */}
      {modalCopy && (
        <ConfirmModal
          open={Boolean(modalAction)}
          title={modalCopy.title}
          description={modalCopy.description}
          details={modalCopy.details}
          confirmLabel={modalCopy.confirmLabel}
          busy={isSyncing}
          onConfirm={executeConfirmedSheetAction}
          onCancel={() => !isSyncing && setModalAction(null)}
        />
      )}

      {/* Share Link Modal */}
      <ShareLinkModal
        open={shareModalOpen}
        shareUrl={shareUrl}
        copied={linkCopied}
        onCopy={handleCopyShareLink}
        onClose={() => setShareModalOpen(false)}
      />

      {/* Toast Notification */}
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
