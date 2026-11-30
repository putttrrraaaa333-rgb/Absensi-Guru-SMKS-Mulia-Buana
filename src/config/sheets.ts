import { SheetRowPayload } from '../types/attendance';

/**
 * Ganti string kosong di bawah ini dengan URL Web App Google Apps Script Anda
 * (jika ingin langsung tertanam permanen di repositori GitHub / Vercel / Netlify),
 * atau isi melalui tab "Pengaturan Sheets" di aplikasi.
 */
const RAW_ENV_SCRIPT_URL =
  (import.meta.env.VITE_GOOGLE_SCRIPT_URL as string | undefined)?.trim() || '';

export const DEFAULT_SCRIPT_URL: string = RAW_ENV_SCRIPT_URL.startsWith(
  'https://script.google.com/macros/s/'
)
  ? RAW_ENV_SCRIPT_URL
  : 'https://script.google.com/macros/s/AKfycbwmzcPMuDl14KGy7LSIi5MY-ZnTaizY3WJUCqkb6ZpMv9XRTj5VE64VQhR6OyD2aNJUCA/exec';

export const SHEET_NAME = 'Sheet1';

export const SHEET_HEADERS = [
  'id',
  'timestamp',
  'tanggal',
  'shift',
  'guru_piket',
  'jam_pelajaran',
  'kelas_mengajar',
  'status_kehadiran',
  'jam_masuk',
  'keterangan',
  'guru_pengganti',
] as const;

/**
 * Kode Google Apps Script berbasis jamiewilson/form-to-google-sheets:
 * - Cocok persis dengan 11 kolom header:
 *   id, timestamp, tanggal, shift, guru_piket, jam_pelajaran,
 *   kelas_mengajar, status_kehadiran, jam_masuk, keterangan, guru_pengganti
 * - Mendukung pengiriman 1 baris via new FormData(form)
 * - Mendukung pengiriman banyak baris sekaligus (Batch_JSON) dari tabel jadwal
 * - Mendukung doGet(e) untuk membaca riwayat absensi terbaru dari Google Sheets
 */
export const JAMIEWILSON_APPS_SCRIPT_CODE = `// Basis: https://github.com/jamiewilson/form-to-google-sheets
// Disesuaikan untuk Absensi Guru Piket SMA/SMK Mulia Buana

var sheetName = 'Sheet1';
var scriptProp = PropertiesService.getScriptProperties();

function initialSetup() {
  var activeSpreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  scriptProp.setProperty('key', activeSpreadsheet.getId());

  var sheet = activeSpreadsheet.getSheetByName(sheetName) || activeSpreadsheet.getSheets()[0];
  if (sheet.getLastRow() === 0) {
    sheet.appendRow([
      'id',
      'timestamp',
      'tanggal',
      'shift',
      'guru_piket',
      'jam_pelajaran',
      'kelas_mengajar',
      'status_kehadiran',
      'jam_masuk',
      'keterangan',
      'guru_pengganti'
    ]);
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.tryLock(10000);

  try {
    var docId = scriptProp.getProperty('key');
    var doc = docId ? SpreadsheetApp.openById(docId) : SpreadsheetApp.getActiveSpreadsheet();
    var sheet = doc.getSheetByName(sheetName) || doc.getSheets()[0];

    var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    var now = new Date();

    // Mode batch dari tabel jadwal (opsional)
    if (e.parameter && e.parameter.Batch_JSON) {
      var items = JSON.parse(e.parameter.Batch_JSON);
      if (Array.isArray(items) && items.length > 0) {
        var rowsToInsert = items.map(function (item) {
          return headers.map(function (header) {
            if (header === 'timestamp' || header === 'Timestamp' || header === 'Date') return now;
            if (header === 'id') return item.id || Utilities.getUuid();
            return item[header] !== undefined ? item[header] : '';
          });
        });
        var startRow = sheet.getLastRow() + 1;
        sheet.getRange(startRow, 1, rowsToInsert.length, headers.length).setValues(rowsToInsert);
        return ContentService
          .createTextOutput(JSON.stringify({ result: 'success', rowsAdded: rowsToInsert.length, row: startRow }))
          .setMimeType(ContentService.MimeType.JSON);
      }
    }

    // Mode standar jamiewilson/form-to-google-sheets (1 baris dari FormData)
    var nextRow = sheet.getLastRow() + 1;
    var newRow = headers.map(function (header) {
      if (header === 'timestamp' || header === 'Timestamp' || header === 'Date') {
        return now;
      }
      if (header === 'id') {
        return (e.parameter && e.parameter.id) ? e.parameter.id : Utilities.getUuid();
      }
      return e.parameter[header] !== undefined ? e.parameter[header] : '';
    });

    sheet.getRange(nextRow, 1, 1, newRow.length).setValues([newRow]);

    return ContentService
      .createTextOutput(JSON.stringify({ result: 'success', rowsAdded: 1, row: nextRow }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ result: 'error', error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}

function doGet(e) {
  try {
    var docId = scriptProp.getProperty('key');
    var doc = docId ? SpreadsheetApp.openById(docId) : SpreadsheetApp.getActiveSpreadsheet();
    var sheet = doc.getSheetByName(sheetName) || doc.getSheets()[0];
    var values = sheet.getDataRange().getValues();

    if (values.length <= 1) {
      return ContentService
        .createTextOutput(JSON.stringify({ result: 'success', rows: [] }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    var headers = values[0];
    var limit = Math.min(values.length - 1, 100);
    var rows = [];
    for (var i = values.length - 1; i >= values.length - limit; i--) {
      var obj = {};
      for (var c = 0; c < headers.length; c++) {
        obj[headers[c]] = values[i][c];
      }
      rows.push(obj);
    }

    return ContentService
      .createTextOutput(JSON.stringify({ result: 'success', rows: rows }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ result: 'error', error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}`;

export interface AppsScriptResponse {
  result: 'success' | 'error';
  row?: number;
  rowsAdded?: number;
  error?: string;
  rows?: SheetRowPayload[];
}

export function isValidScriptUrl(url: string): boolean {
  const trimmed = url.trim();
  return (
    trimmed.startsWith('https://script.google.com/macros/s/') ||
    trimmed.startsWith('https://script.googleusercontent.com/')
  );
}

/**
 * Mengirim FormData persis seperti pola jamiewilson/form-to-google-sheets:
 * fetch(scriptURL, { method: 'POST', body: formData })
 */
export async function submitFormDataToGoogleSheet(
  scriptUrl: string,
  formData: FormData
): Promise<AppsScriptResponse> {
  const url = scriptUrl.trim();
  if (!isValidScriptUrl(url)) {
    throw new Error(
      'URL Web App Apps Script tidak valid. Harus diawali dengan https://script.google.com/macros/s/...'
    );
  }

  const response = await fetch(url, {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    throw new Error(`Google Apps Script merespons status ${response.status}`);
  }

  const text = await response.text();
  try {
    const parsed = JSON.parse(text) as AppsScriptResponse;
    if (parsed.result === 'error') {
      throw new Error(parsed.error || 'Apps Script mengembalikan error.');
    }
    return parsed;
  } catch (err) {
    if (err instanceof SyntaxError) {
      throw new Error(
        'Respons Apps Script bukan JSON. Pastikan deployment Web App disetel "Who has access: Anyone" dan sudah menjalankan initialSetup().'
      );
    }
    throw err;
  }
}

export async function submitBatchRowsToGoogleSheet(
  scriptUrl: string,
  rows: SheetRowPayload[]
): Promise<AppsScriptResponse> {
  if (rows.length === 0) {
    return { result: 'success', rowsAdded: 0 };
  }
  const formData = new FormData();
  formData.append('Batch_JSON', JSON.stringify(rows));
  return submitFormDataToGoogleSheet(scriptUrl, formData);
}

export async function fetchRowsFromGoogleSheet(
  scriptUrl: string
): Promise<SheetRowPayload[]> {
  const url = scriptUrl.trim();
  if (!isValidScriptUrl(url)) {
    throw new Error(
      'URL Web App Apps Script belum diisi atau tidak valid.'
    );
  }

  const response = await fetch(url, { method: 'GET' });
  if (!response.ok) {
    throw new Error(`Gagal membaca Google Sheets (status ${response.status})`);
  }

  const data = (await response.json()) as AppsScriptResponse;
  if (data.result === 'error') {
    throw new Error(data.error || 'Gagal membaca data dari Apps Script.');
  }
  return Array.isArray(data.rows) ? data.rows : [];
}
