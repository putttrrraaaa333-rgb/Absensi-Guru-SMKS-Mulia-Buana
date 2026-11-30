import { getDayName, getRowsForDateShift, getMonthSummary } from '../data/schedule';
import { AttendanceStoreState, SheetConfig } from '../types/attendance';

const SHEETS_API = 'https://sheets.googleapis.com/v4/spreadsheets';

export const SHEET_TABS = {
  LOG_INPUT: 'Log_Input',
  REKAP_HARIAN: 'Rekap_Harian',
  KETIDAKHADIRAN: 'Ketidakhadiran',
  REKAP_BULANAN: 'Rekap_Bulanan',
} as const;

const HEADERS = {
  [SHEET_TABS.LOG_INPUT]: [
    'Waktu Input',
    'Tanggal',
    'Hari',
    'Shift',
    'Jam Ke',
    'Waktu Jam',
    'Kelas',
    'Kode Guru',
    'Nama Guru',
    'Status',
    'Jam Masuk',
    'Keterangan / Alasan',
    'Pengganti / Tugas',
    'Guru Piket',
    'Diinput Oleh',
  ],
  [SHEET_TABS.REKAP_HARIAN]: [
    'Tanggal',
    'Hari',
    'Shift',
    'Jam Ke',
    'Waktu Jam',
    'Kelas',
    'Kode Guru',
    'Nama Guru',
    'Status',
    'Jam Masuk',
    'Keterangan / Alasan',
    'Pengganti / Tugas',
    'Guru Piket',
  ],
  [SHEET_TABS.KETIDAKHADIRAN]: [
    'Tanggal',
    'Hari',
    'Shift',
    'Jam Ke',
    'Waktu Jam',
    'Kelas',
    'Kode Guru',
    'Nama Guru',
    'Status',
    'Jam Masuk',
    'Keterangan / Alasan',
    'Pengganti / Tugas',
    'Guru Piket',
  ],
  [SHEET_TABS.REKAP_BULANAN]: [
    'Bulan',
    'Kode Guru',
    'Nama Guru',
    'Total JP',
    'Hadir',
    'Terlambat',
    'Izin',
    'Sakit',
    'Alpa',
    'Dinas',
    'Persentase Hadir',
  ],
};

export function parseSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match && match[1]) return match[1];
  return trimmed;
}

async function sheetsFetch(url: string, accessToken: string, init?: RequestInit) {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      data?.error?.message || `Permintaan Google Sheets gagal (${res.status})`;
    const err = new Error(msg) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return data;
}

function buildHeaderStyleRequests(
  sheets: Array<{ properties: { sheetId: number; title: string } }>
) {
  const targetTitles = new Set<string>(Object.values(SHEET_TABS));
  const requests: unknown[] = [];

  for (const sheet of sheets) {
    const { sheetId, title } = sheet.properties;
    if (!targetTitles.has(title)) continue;

    const colCount = HEADERS[title as keyof typeof HEADERS]?.length || 13;

    requests.push({
      updateSheetProperties: {
        properties: {
          sheetId,
          gridProperties: { frozenRowCount: 1 },
        },
        fields: 'gridProperties.frozenRowCount',
      },
    });

    requests.push({
      repeatCell: {
        range: {
          sheetId,
          startRowIndex: 0,
          endRowIndex: 1,
          startColumnIndex: 0,
          endColumnIndex: colCount,
        },
        cell: {
          userEnteredFormat: {
            backgroundColor: { red: 0.094, green: 0.141, blue: 0.239 },
            horizontalAlignment: 'LEFT',
            verticalAlignment: 'MIDDLE',
            textFormat: {
              foregroundColor: { red: 1, green: 1, blue: 1 },
              bold: true,
              fontSize: 10,
            },
          },
        },
        fields:
          'userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,verticalAlignment)',
      },
    });

    requests.push({
      autoResizeDimensions: {
        dimensions: {
          sheetId,
          dimension: 'COLUMNS',
          startIndex: 0,
          endIndex: colCount,
        },
      },
    });
  }

  return requests;
}

export async function createAttendanceSpreadsheet(
  accessToken: string
): Promise<SheetConfig> {
  const payload = {
    properties: {
      title: 'Rekap Absensi Guru - SMA/SMK Mulia Buana (2026/2027)',
      locale: 'id_ID',
    },
    sheets: [
      { properties: { title: SHEET_TABS.LOG_INPUT } },
      { properties: { title: SHEET_TABS.REKAP_HARIAN } },
      { properties: { title: SHEET_TABS.KETIDAKHADIRAN } },
      { properties: { title: SHEET_TABS.REKAP_BULANAN } },
    ],
  };

  const created = await sheetsFetch(SHEETS_API, accessToken, {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  const spreadsheetId: string = created.spreadsheetId;
  const spreadsheetUrl: string =
    created.spreadsheetUrl ||
    `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;
  const spreadsheetTitle: string =
    created.properties?.title || 'Rekap Absensi Guru Mulia Buana';

  await sheetsFetch(`${SHEETS_API}/${spreadsheetId}/values:batchUpdate`, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      valueInputOption: 'USER_ENTERED',
      data: Object.entries(HEADERS).map(([tab, row]) => ({
        range: `${tab}!A1`,
        values: [row],
      })),
    }),
  });

  const styleRequests = buildHeaderStyleRequests(created.sheets || []);
  if (styleRequests.length > 0) {
    await sheetsFetch(`${SHEETS_API}/${spreadsheetId}:batchUpdate`, accessToken, {
      method: 'POST',
      body: JSON.stringify({ requests: styleRequests }),
    });
  }

  return {
    spreadsheetId,
    spreadsheetUrl,
    spreadsheetTitle,
    lastSyncedAt: null,
    lastSyncedBy: null,
  };
}

export async function verifyAndPrepareSpreadsheet(
  accessToken: string,
  spreadsheetIdOrUrl: string
): Promise<SheetConfig> {
  const spreadsheetId = parseSpreadsheetId(spreadsheetIdOrUrl);
  if (!spreadsheetId) {
    throw new Error('ID atau tautan Google Spreadsheet tidak valid.');
  }

  const meta = await sheetsFetch(`${SHEETS_API}/${spreadsheetId}`, accessToken);
  const existingTitles = new Set<string>(
    (meta.sheets || []).map(
      (s: { properties?: { title?: string } }) => s.properties?.title || ''
    )
  );

  const missingTabs = Object.values(SHEET_TABS).filter(
    (tab) => !existingTitles.has(tab)
  );

  if (missingTabs.length > 0) {
    await sheetsFetch(`${SHEETS_API}/${spreadsheetId}:batchUpdate`, accessToken, {
      method: 'POST',
      body: JSON.stringify({
        requests: missingTabs.map((title) => ({
          addSheet: { properties: { title } },
        })),
      }),
    });
  }

  const refreshedMeta = await sheetsFetch(
    `${SHEETS_API}/${spreadsheetId}`,
    accessToken
  );

  await sheetsFetch(`${SHEETS_API}/${spreadsheetId}/values:batchUpdate`, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      valueInputOption: 'USER_ENTERED',
      data: Object.entries(HEADERS).map(([tab, row]) => ({
        range: `${tab}!A1`,
        values: [row],
      })),
    }),
  });

  const styleRequests = buildHeaderStyleRequests(refreshedMeta.sheets || []);
  if (styleRequests.length > 0) {
    await sheetsFetch(`${SHEETS_API}/${spreadsheetId}:batchUpdate`, accessToken, {
      method: 'POST',
      body: JSON.stringify({ requests: styleRequests }),
    });
  }

  return {
    spreadsheetId,
    spreadsheetUrl:
      refreshedMeta.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
    spreadsheetTitle:
      refreshedMeta.properties?.title || 'Spreadsheet Absensi Guru',
    lastSyncedAt: null,
    lastSyncedBy: null,
  };
}

export interface SyncResult {
  syncedLogIds: string[];
  dailyCount: number;
  absenceCount: number;
  monthlyCount: number;
}

export async function syncAttendanceToSpreadsheet(
  accessToken: string,
  spreadsheetId: string,
  state: AttendanceStoreState
): Promise<SyncResult> {
  // Ensure tabs and headers exist first
  const meta = await sheetsFetch(`${SHEETS_API}/${spreadsheetId}`, accessToken);
  const existingTitles = new Set<string>(
    (meta.sheets || []).map(
      (s: { properties?: { title?: string } }) => s.properties?.title || ''
    )
  );

  const missingTabs = Object.values(SHEET_TABS).filter(
    (tab) => !existingTitles.has(tab)
  );
  if (missingTabs.length > 0) {
    await sheetsFetch(`${SHEETS_API}/${spreadsheetId}:batchUpdate`, accessToken, {
      method: 'POST',
      body: JSON.stringify({
        requests: missingTabs.map((title) => ({
          addSheet: { properties: { title } },
        })),
      }),
    });
    const refreshed = await sheetsFetch(`${SHEETS_API}/${spreadsheetId}`, accessToken);
    const styleRequests = buildHeaderStyleRequests(refreshed.sheets || []);
    if (styleRequests.length > 0) {
      await sheetsFetch(`${SHEETS_API}/${spreadsheetId}:batchUpdate`, accessToken, {
        method: 'POST',
        body: JSON.stringify({ requests: styleRequests }),
      });
    }
  }

  // 1. Build Rekap_Harian and Ketidakhadiran rows cleanly sorted
  const dailyRows: (string | number)[][] = [];
  const absenceRows: (string | number)[][] = [];

  const sortedKeys = Object.keys(state.records).sort((a, b) => {
    const [da, sa] = a.split('|');
    const [db, sb] = b.split('|');
    if (da !== db) return db.localeCompare(da);
    return sa.localeCompare(sb);
  });

  for (const key of sortedKeys) {
    const [dateIso, shiftStr] = key.split('|');
    if (shiftStr !== 'PAGI' && shiftStr !== 'SIANG') continue;
    const rec = state.records[key];
    const dayName = getDayName(dateIso);
    const rows = getRowsForDateShift(shiftStr, dateIso, rec);

    for (const r of rows) {
      const statusLabel = r.s || 'Belum diisi';
      const formatted = [
        dateIso,
        dayName,
        shiftStr,
        r.jam,
        r.w,
        r.kelas,
        r.kode,
        r.guru,
        statusLabel,
        r.j,
        r.k,
        r.p,
        rec.p || '',
      ];
      dailyRows.push(formatted);
      if (r.s && r.s !== 'Hadir') {
        absenceRows.push(formatted);
      }
    }
  }

  // 2. Build Rekap_Bulanan rows across all months present in records
  const months = Array.from(
    new Set(
      Object.keys(state.records)
        .map((k) => k.split('|')[0]?.slice(0, 7))
        .filter((m): m is string => Boolean(m))
    )
  ).sort((a, b) => b.localeCompare(a));

  const monthlyRows: (string | number)[][] = [];
  for (const month of months) {
    const summary = getMonthSummary(state.records, month);
    for (const item of summary) {
      const pct =
        item.total > 0 ? `${Math.round((item.Hadir / item.total) * 100)}%` : '0%';
      monthlyRows.push([
        month,
        item.kode,
        item.name,
        item.total,
        item.Hadir,
        item.Terlambat,
        item.Izin,
        item.Sakit,
        item.Alpa,
        item.Dinas,
        pct,
      ]);
    }
  }

  // 3. Clear old summary body rows so there are no stale trailing rows
  await sheetsFetch(
    `${SHEETS_API}/${spreadsheetId}/values:batchClear`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        ranges: [
          `${SHEET_TABS.REKAP_HARIAN}!A2:M`,
          `${SHEET_TABS.KETIDAKHADIRAN}!A2:M`,
          `${SHEET_TABS.REKAP_BULANAN}!A2:K`,
        ],
      }),
    }
  );

  // 4. Write headers + neat rows for summary tabs
  const batchData: Array<{ range: string; values: (string | number)[][] }> = [
    {
      range: `${SHEET_TABS.REKAP_HARIAN}!A1`,
      values: [HEADERS[SHEET_TABS.REKAP_HARIAN], ...dailyRows],
    },
    {
      range: `${SHEET_TABS.KETIDAKHADIRAN}!A1`,
      values: [HEADERS[SHEET_TABS.KETIDAKHADIRAN], ...absenceRows],
    },
    {
      range: `${SHEET_TABS.REKAP_BULANAN}!A1`,
      values: [HEADERS[SHEET_TABS.REKAP_BULANAN], ...monthlyRows],
    },
  ];

  // Check if Log_Input already has rows; if empty, include header
  const logCheck = await sheetsFetch(
    `${SHEETS_API}/${spreadsheetId}/values/${SHEET_TABS.LOG_INPUT}!A1:A2`,
    accessToken
  );
  const logHasHeader = Array.isArray(logCheck.values) && logCheck.values.length > 0;
  if (!logHasHeader) {
    batchData.push({
      range: `${SHEET_TABS.LOG_INPUT}!A1`,
      values: [HEADERS[SHEET_TABS.LOG_INPUT]],
    });
  }

  await sheetsFetch(
    `${SHEETS_API}/${spreadsheetId}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: batchData,
      }),
    }
  );

  // 5. Append unsynced changeLog entries chronologically to Log_Input
  const unsyncedLogs = state.changeLog.filter((entry) => !entry.synced);
  if (unsyncedLogs.length > 0) {
    const logValues = unsyncedLogs.map((l) => [
      new Date(l.timestamp).toLocaleString('id-ID', {
        dateStyle: 'short',
        timeStyle: 'medium',
      }),
      l.date,
      l.dayName,
      l.shift,
      l.jam,
      l.timeRange,
      l.kelas,
      l.kode,
      l.guru,
      l.status,
      l.jamMasuk,
      l.keterangan,
      l.pengganti,
      l.guruPiket,
      l.actor,
    ]);

    await sheetsFetch(
      `${SHEETS_API}/${spreadsheetId}/values/${SHEET_TABS.LOG_INPUT}!A:O:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({ values: logValues }),
      }
    );
  }

  return {
    syncedLogIds: unsyncedLogs.map((l) => l.id),
    dailyCount: dailyRows.length,
    absenceCount: absenceRows.length,
    monthlyCount: monthlyRows.length,
  };
}
