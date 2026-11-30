import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Send, Settings2 } from 'lucide-react';
import {
  ATTENDANCE_STATUSES,
  AttendanceStatus,
  ShiftType,
} from '../types/attendance';
import { getDayName, getScheduleFor, TEACHERS } from '../data/schedule';
import { isValidScriptUrl, submitFormDataToGoogleSheet } from '../config/sheets';

interface FormInputViewProps {
  dateIso: string;
  shift: ShiftType;
  guruPiket: string;
  scriptUrl: string;
  onChangeDate: (date: string) => void;
  onChangeShift: (shift: ShiftType) => void;
  onChangeGuruPiket: (name: string) => void;
  onOpenSheetsSetup: () => void;
  onRecordFormSubmission: (payload: {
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
  }) => void;
  onNotify: (msg: string) => void;
}

export const FormInputView: React.FC<FormInputViewProps> = ({
  dateIso,
  shift,
  guruPiket,
  scriptUrl,
  onChangeDate,
  onChangeShift,
  onChangeGuruPiket,
  onOpenSheetsSetup,
  onRecordFormSubmission,
  onNotify,
}) => {
  const dayName = getDayName(dateIso);
  const schedule = useMemo(() => getScheduleFor(shift, dateIso), [shift, dateIso]);

  const jamOptions = useMemo(() => {
    if (!schedule) return [];
    return Object.keys(schedule.W)
      .map(Number)
      .sort((a, b) => a - b);
  }, [schedule]);

  const [selectedJam, setSelectedJam] = useState<number>(1);
  const [selectedKelas, setSelectedKelas] = useState<string>('');
  const [manualMode, setManualMode] = useState<boolean>(false);
  const [manualKode, setManualKode] = useState<string>('1');
  const [manualWaktu, setManualWaktu] = useState<string>('07.30-08.00');
  const [status, setStatus] = useState<Exclude<AttendanceStatus, ''>>('Hadir');
  const [jamMasuk, setJamMasuk] = useState('');
  const [keterangan, setKeterangan] = useState('');
  const [pengganti, setPengganti] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [lastResult, setLastResult] = useState<{
    type: 'success' | 'local';
    message: string;
  } | null>(null);

  useEffect(() => {
    if (jamOptions.length > 0 && !jamOptions.includes(selectedJam)) {
      setSelectedJam(jamOptions[0]);
    }
  }, [jamOptions, selectedJam]);

  const classesForJam = useMemo(() => {
    if (!schedule) return [];
    return schedule.R.filter(([j]) => j === selectedJam).map(([, kelas, kode]) => ({
      kelas,
      kode,
      guru: TEACHERS[String(kode)] || `Guru #${kode}`,
    }));
  }, [schedule, selectedJam]);

  useEffect(() => {
    if (classesForJam.length > 0) {
      const stillValid = classesForJam.some((c) => c.kelas === selectedKelas);
      if (!stillValid) {
        setSelectedKelas(classesForJam[0].kelas);
      }
    } else {
      setSelectedKelas('');
    }
  }, [classesForJam, selectedKelas]);

  const activeEntry = useMemo(() => {
    if (manualMode || !schedule) {
      const k = Number(manualKode) || 0;
      return {
        jam: selectedJam,
        waktu: manualWaktu,
        kelas: selectedKelas || 'Umum',
        kode: k,
        guru: TEACHERS[String(k)] || 'Guru',
      };
    }
    const found = classesForJam.find((c) => c.kelas === selectedKelas);
    return {
      jam: selectedJam,
      waktu: schedule.W[String(selectedJam)] || '',
      kelas: found?.kelas || '',
      kode: found?.kode || 0,
      guru: found?.guru || '',
    };
  }, [manualMode, schedule, manualKode, manualWaktu, selectedJam, selectedKelas, classesForJam]);

  const allTeacherOptions = useMemo(
    () =>
      Object.entries(TEACHERS)
        .map(([kode, name]) => ({ kode: Number(kode), name }))
        .sort((a, b) => a.kode - b.kode),
    []
  );

  const scriptConfigured = isValidScriptUrl(scriptUrl);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);

    setIsSubmitting(true);
    setLastResult(null);

    let synced = false;
    try {
      if (scriptConfigured) {
        const res = await submitFormDataToGoogleSheet(scriptUrl, formData);
        synced = true;
        const msg = `Berhasil dikirim ke Google Sheets (Baris ke-${res.row ?? 'baru'})`;
        setLastResult({ type: 'success', message: msg });
        onNotify(msg);
      } else {
        const msg =
          'Tersimpan di aplikasi. Hubungkan URL Apps Script di tab Pengaturan Sheets untuk kirim otomatis ke Google Sheets.';
        setLastResult({ type: 'local', message: msg });
        onNotify('Tersimpan di riwayat lokal');
      }

      onRecordFormSubmission({
        date: dateIso,
        shift,
        jam: activeEntry.jam,
        timeRange: activeEntry.waktu,
        kelas: activeEntry.kelas,
        kode: activeEntry.kode,
        guru: activeEntry.guru,
        status,
        jamMasuk: status === 'Hadir' ? '' : jamMasuk,
        keterangan: status === 'Hadir' ? '' : keterangan,
        pengganti: status === 'Hadir' ? '' : pengganti,
        guruPiket,
        synced,
      });

      if (status !== 'Hadir') {
        setJamMasuk('');
        setKeterangan('');
        setPengganti('');
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Gagal mengirim ke Google Sheets';
      onNotify(msg);
      setLastResult({
        type: 'local',
        message: `${msg} Data tetap dicatat di riwayat lokal.`,
      });
      onRecordFormSubmission({
        date: dateIso,
        shift,
        jam: activeEntry.jam,
        timeRange: activeEntry.waktu,
        kelas: activeEntry.kelas,
        kode: activeEntry.kode,
        guru: activeEntry.guru,
        status,
        jamMasuk: status === 'Hadir' ? '' : jamMasuk,
        keterangan: status === 'Hadir' ? '' : keterangan,
        pengganti: status === 'Hadir' ? '' : pengganti,
        guruPiket,
        synced: false,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const jamPelajaranLabel = activeEntry.waktu
    ? `Jam ke-${activeEntry.jam} (${activeEntry.waktu})`
    : `Jam ke-${activeEntry.jam}`;
  const kelasMengajarLabel = activeEntry.guru
    ? `${activeEntry.kelas} — ${activeEntry.guru} (Kode ${activeEntry.kode})`
    : activeEntry.kelas;
  const generatedRowId = `${dateIso.replace(/-/g, '')}-${shift}-J${activeEntry.jam}-${activeEntry.kelas.replace(/\s+/g, '')}-${Date.now().toString(36)}`;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              Form Absensi Guru ke Google Sheets
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Menggunakan <span className="font-mono">FormData</span> langsung ke Google Apps Script tanpa login akun Google.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setManualMode((prev) => !prev)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {manualMode ? 'Gunakan Jadwal Otomatis' : 'Mode Input Manual'}
          </button>
        </div>

        <form
          name="submit-to-google-sheet"
          onSubmit={handleSubmit}
          className="mt-5 space-y-4"
        >
          <input type="hidden" name="id" value={generatedRowId} />
          <input type="hidden" name="jam_pelajaran" value={jamPelajaranLabel} />
          <input type="hidden" name="kelas_mengajar" value={kelasMengajarLabel} />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="form-tanggal"
                className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                Tanggal
              </label>
              <input
                id="form-tanggal"
                name="tanggal"
                type="date"
                required
                value={dateIso}
                onChange={(e) => e.target.value && onChangeDate(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="form-shift"
                className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                Shift
              </label>
              <select
                id="form-shift"
                name="shift"
                value={shift}
                onChange={(e) => onChangeShift(e.target.value as ShiftType)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="PAGI">PAGI</option>
                <option value="SIANG">SIANG</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="form-guru-piket"
                className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                Guru Piket
              </label>
              <input
                id="form-guru-piket"
                name="guru_piket"
                type="text"
                required
                value={guruPiket}
                onChange={(e) => onChangeGuruPiket(e.target.value)}
                placeholder="Nama guru piket"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          {!manualMode && schedule ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="form-jam"
                  className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
                >
                  Jam Pelajaran
                </label>
                <select
                  id="form-jam"
                  value={selectedJam}
                  onChange={(e) => setSelectedJam(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {jamOptions.map((jam) => (
                    <option key={jam} value={jam}>
                      Jam ke-{jam} ({schedule.W[String(jam)]})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="form-kelas"
                  className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
                >
                  Kelas &amp; Guru Mengajar
                </label>
                <select
                  id="form-kelas"
                  value={selectedKelas}
                  onChange={(e) => setSelectedKelas(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {classesForJam.map((item) => (
                    <option key={`${item.kelas}-${item.kode}`} value={item.kelas}>
                      {item.kelas} — {item.guru} (Kode {item.kode})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="form-jam-manual"
                  className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
                >
                  Jam Ke-
                </label>
                <input
                  id="form-jam-manual"
                  type="number"
                  min={1}
                  max={12}
                  value={selectedJam}
                  onChange={(e) => setSelectedJam(Number(e.target.value) || 1)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="form-kelas-manual"
                  className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
                >
                  Kelas
                </label>
                <input
                  id="form-kelas-manual"
                  type="text"
                  required
                  value={selectedKelas}
                  onChange={(e) => setSelectedKelas(e.target.value)}
                  placeholder="Contoh: XI AP1"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="form-guru-manual"
                  className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
                >
                  Guru
                </label>
                <select
                  id="form-guru-manual"
                  value={manualKode}
                  onChange={(e) => setManualKode(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {allTeacherOptions.map((t) => (
                    <option key={t.kode} value={String(t.kode)}>
                      {t.kode}. {t.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-3">
                <label
                  htmlFor="form-waktu-manual"
                  className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
                >
                  Rentang Waktu
                </label>
                <input
                  id="form-waktu-manual"
                  type="text"
                  value={manualWaktu}
                  onChange={(e) => setManualWaktu(e.target.value)}
                  placeholder="07.30-08.00"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>
          )}

          {!schedule && !manualMode && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
              {dayName} tidak memiliki jadwal KBM reguler. Anda dapat memilih tanggal Senin–Jumat atau mengaktifkan Mode Input Manual di kanan atas form.
            </p>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="form-status"
                className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                Status Kehadiran
              </label>
              <select
                id="form-status"
                name="status_kehadiran"
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as Exclude<AttendanceStatus, ''>)
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {ATTENDANCE_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="form-jam-masuk"
                className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                Jam Masuk (jika terlambat / hadir menyusul)
              </label>
              <input
                id="form-jam-masuk"
                name="jam_masuk"
                type="text"
                value={jamMasuk}
                onChange={(e) => setJamMasuk(e.target.value)}
                placeholder="Mis. 07.45"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="form-keterangan"
                className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                Keterangan / Alasan
              </label>
              <input
                id="form-keterangan"
                name="keterangan"
                type="text"
                value={keterangan}
                onChange={(e) => setKeterangan(e.target.value)}
                placeholder="Opsional (mis. Izin keluarga)"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="form-pengganti"
                className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                Guru Pengganti / Tugas Kelas
              </label>
              <input
                id="form-pengganti"
                name="guru_pengganti"
                type="text"
                value={pengganti}
                onChange={(e) => setPengganti(e.target.value)}
                placeholder="Opsional (mis. Tugas LKS)"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              <span>{activeEntry.guru || '-'}</span>
              <span aria-hidden="true"> · </span>
              <span className="font-mono">{activeEntry.kelas || '-'}</span>
              <span aria-hidden="true"> · </span>
              <span className="font-mono tabular-nums">
                Jam {activeEntry.jam} ({activeEntry.waktu || '-'})
              </span>
            </div>

            <button
              type="submit"
              disabled={isSubmitting || !activeEntry.kelas}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <Send className="h-4 w-4" />
              <span>
                {isSubmitting
                  ? 'Mengirim...'
                  : scriptConfigured
                    ? 'Kirim ke Google Sheets'
                    : 'Simpan Absensi'}
              </span>
            </button>
          </div>
        </form>

        {lastResult && (
          <div
            role="status"
            className={`mt-4 flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
              lastResult.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300'
                : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
            }`}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{lastResult.message}</span>
          </div>
        )}
      </section>

      <aside className="space-y-4">
        <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
            Status Koneksi Google Sheets
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {scriptConfigured
              ? 'URL Web App Google Apps Script aktif. Setiap kali form dikirim, baris baru langsung masuk ke Google Sheet Anda tanpa login.'
              : 'URL Web App Apps Script belum dipasang. Pasang 1 kali agar form langsung menulis ke Google Spreadsheet Anda.'}
          </p>

          {scriptConfigured && (
            <div className="mt-3 break-all rounded-lg bg-slate-50 px-3 py-2 font-mono text-[11px] text-slate-600 dark:bg-slate-950 dark:text-slate-400">
              {scriptUrl}
            </div>
          )}

          <button
            type="button"
            onClick={onOpenSheetsSetup}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Settings2 className="h-3.5 w-3.5" />
            <span>
              {scriptConfigured ? 'Kelola Pengaturan Sheets' : 'Hubungkan Google Sheets'}
            </span>
          </button>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
            Ringkasan Jadwal {dayName}
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {schedule
              ? `${schedule.N}. Total ${schedule.R.length} jam mengajar pada shift ${shift === 'PAGI' ? 'Pagi' : 'Siang'}.`
              : `${dayName} tidak memiliki jadwal KBM reguler.`}
          </p>
        </section>
      </aside>
    </div>
  );
};
