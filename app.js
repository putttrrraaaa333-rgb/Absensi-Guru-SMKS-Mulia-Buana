(function () {
  'use strict';

  var DEFAULT_SCRIPT_URL =
    'https://script.google.com/macros/s/AKfycbwmzcPMuDl14KGy7LSIi5MY-ZnTaizY3WJUCqkb6ZpMv9XRTj5VE64VQhR6OyD2aNJUCA/exec';

  var STORAGE_KEY = 'amb_jamiewilson_state_v1';
  var TARGET_PATH = '/absensigurusmksmuliabuana';
  var ATTENDANCE_STATUSES = ['Hadir', 'Terlambat', 'Izin', 'Sakit', 'Alpa', 'Dinas'];
  var DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  var SHEET_HEADERS = [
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
  ];

  var JAMIEWILSON_APPS_SCRIPT_CODE = [
    '// Basis: https://github.com/jamiewilson/form-to-google-sheets',
    '// Disesuaikan untuk Absensi Guru Piket SMA/SMK Mulia Buana',
    '',
    "var sheetName = 'Sheet1';",
    'var scriptProp = PropertiesService.getScriptProperties();',
    '',
    'function initialSetup() {',
    '  var activeSpreadsheet = SpreadsheetApp.getActiveSpreadsheet();',
    "  scriptProp.setProperty('key', activeSpreadsheet.getId());",
    '',
    '  var sheet = activeSpreadsheet.getSheetByName(sheetName) || activeSpreadsheet.getSheets()[0];',
    '  if (sheet.getLastRow() === 0) {',
    '    sheet.appendRow([',
    "      'id',",
    "      'timestamp',",
    "      'tanggal',",
    "      'shift',",
    "      'guru_piket',",
    "      'jam_pelajaran',",
    "      'kelas_mengajar',",
    "      'status_kehadiran',",
    "      'jam_masuk',",
    "      'keterangan',",
    "      'guru_pengganti'",
    '    ]);',
    '  }',
    '}',
    '',
    'function doPost(e) {',
    '  var lock = LockService.getScriptLock();',
    '  lock.tryLock(10000);',
    '',
    '  try {',
    "    var docId = scriptProp.getProperty('key');",
    '    var doc = docId ? SpreadsheetApp.openById(docId) : SpreadsheetApp.getActiveSpreadsheet();',
    '    var sheet = doc.getSheetByName(sheetName) || doc.getSheets()[0];',
    '',
    '    var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];',
    '    var now = new Date();',
    '',
    '    // Mode batch dari tabel jadwal (opsional)',
    '    if (e.parameter && e.parameter.Batch_JSON) {',
    '      var items = JSON.parse(e.parameter.Batch_JSON);',
    '      if (Array.isArray(items) && items.length > 0) {',
    '        var rowsToInsert = items.map(function (item) {',
    '          return headers.map(function (header) {',
    "            if (header === 'timestamp' || header === 'Timestamp' || header === 'Date') return now;",
    "            if (header === 'id') return item.id || Utilities.getUuid();",
    "            return item[header] !== undefined ? item[header] : '';",
    '          });',
    '        });',
    '        var startRow = sheet.getLastRow() + 1;',
    '        sheet.getRange(startRow, 1, rowsToInsert.length, headers.length).setValues(rowsToInsert);',
    '        return ContentService',
    "          .createTextOutput(JSON.stringify({ result: 'success', rowsAdded: rowsToInsert.length, row: startRow }))",
    '          .setMimeType(ContentService.MimeType.JSON);',
    '      }',
    '    }',
    '',
    '    // Mode standar jamiewilson/form-to-google-sheets (1 baris dari FormData)',
    '    var nextRow = sheet.getLastRow() + 1;',
    '    var newRow = headers.map(function (header) {',
    "      if (header === 'timestamp' || header === 'Timestamp' || header === 'Date') {",
    '        return now;',
    '      }',
    "      if (header === 'id') {",
    '        return (e.parameter && e.parameter.id) ? e.parameter.id : Utilities.getUuid();',
    '      }',
    "      return e.parameter[header] !== undefined ? e.parameter[header] : '';",
    '    });',
    '',
    '    sheet.getRange(nextRow, 1, 1, newRow.length).setValues([newRow]);',
    '',
    '    return ContentService',
    "      .createTextOutput(JSON.stringify({ result: 'success', rowsAdded: 1, row: nextRow }))",
    '      .setMimeType(ContentService.MimeType.JSON);',
    '  } catch (err) {',
    '    return ContentService',
    "      .createTextOutput(JSON.stringify({ result: 'error', error: String(err) }))",
    '      .setMimeType(ContentService.MimeType.JSON);',
    '  } finally {',
    '    lock.releaseLock();',
    '  }',
    '}',
    '',
    'function doGet(e) {',
    '  try {',
    "    var docId = scriptProp.getProperty('key');",
    '    var doc = docId ? SpreadsheetApp.openById(docId) : SpreadsheetApp.getActiveSpreadsheet();',
    '    var sheet = doc.getSheetByName(sheetName) || doc.getSheets()[0];',
    '    var values = sheet.getDataRange().getValues();',
    '',
    '    if (values.length <= 1) {',
    '      return ContentService',
    "        .createTextOutput(JSON.stringify({ result: 'success', rows: [] }))",
    '        .setMimeType(ContentService.MimeType.JSON);',
    '    }',
    '',
    '    var headers = values[0];',
    '    var limit = Math.min(values.length - 1, 100);',
    '    var rows = [];',
    '    for (var i = values.length - 1; i >= values.length - limit; i--) {',
    '      var obj = {};',
    '      for (var c = 0; c < headers.length; c++) {',
    '        obj[headers[c]] = values[i][c];',
    '      }',
    '      rows.push(obj);',
    '    }',
    '',
    '    return ContentService',
    "      .createTextOutput(JSON.stringify({ result: 'success', rows: rows }))",
    '      .setMimeType(ContentService.MimeType.JSON);',
    '  } catch (err) {',
    '    return ContentService',
    "      .createTextOutput(JSON.stringify({ result: 'error', error: String(err) }))",
    '      .setMimeType(ContentService.MimeType.JSON);',
    '  }',
    '}',
  ].join('\n');

  var TEACHERS = {
    '1': 'Ferry Setiawan, S.Pd',
    '2': 'Aziz Muslim, S.Fill',
    '3': 'Aden P Sudarso, SE, MM',
    '4': 'Kusnadi, S.Pd.I',
    '5': 'Dedi Supratman, SE,MM',
    '6': 'M. Syukron, S.Ag',
    '7': 'Subagio Raharjo,B.Sc, S.Pd',
    '8': 'Marnis, S.Pd',
    '9': 'Roni, S.Pd.I',
    '10': 'Kundi Hartono, Bsc, SE',
    '11': 'Bainaturrohmah, S.Pd.I',
    '12': 'Yani Andayani, S.Pd',
    '13': 'Ginarwiyah,SE',
    '14': "I'ah Robiah, SE",
    '15': 'Rina Miatun, ST',
    '16': 'Lela Mulyana, S.Pd',
    '17': 'Santi Putri K, S.Pd',
    '18': 'Ida Farida,S.Pd.I,.M.Pd',
    '19': 'Aceng Junaedi,S.Kom',
    '20': 'Siti Nazmi, S.Pd.I',
    '21': 'Nurliana, S.Pd',
    '22': 'Yulyani, SS',
    '23': 'Pahruroji, SE',
    '24': 'Mufti Ali, S.Ag, MM',
    '25': 'Riyadi',
    '26': 'Hilman',
    '27': 'Miftah Farih, S.Pd.I',
    '28': 'Sugianto, S.Kom',
    '29': 'Andriyatna, S.Pd',
    '30': 'Putri PL, S.Pd',
    '31': 'Ita Farijah, S.Pd',
    '32': 'Badri, S.Pd.I',
    '33': 'Fitriandi, SS',
    '34': 'Dewi Asmiati, S.Pd',
    '35': 'Sarip Safrudin',
    '36': 'Linda Fitriyani, S.Pd',
    '37': 'Ulan Irmayanti, S.Pd',
    '38': 'Lidiawati, S.Pd',
    '39': 'Puput Firdianti, S.Pd',
    '40': 'Ahmad Gojali, S.Kom',
    '41': 'Isnaini, S.Pd',
    '42': 'Alamsyah RW, ST, Si.Kom, M.Pd',
    '43': 'Ayu Juwita Sari, S.Kom',
    '44': 'Andrae Andesta',
    '45': 'Risnawati, S.Pd',
    '46': 'Nurhayat, SM',
    '47': 'Dessy Marsinta, S.Pd',
    '48': 'Triyani',
    '49': 'Dhanis Tisura, A.Md',
    '50': 'M. Sahrulroji, S.Pd',
    '51': 'Wili Pradana',
    '52': 'Nurkholis, S.Pd',
    '53': 'M. Rafly H, S.Pd',
    '54': 'Tino Sugimin, SE',
    '55': 'Mutiara, S.Pd',
    '56': 'Denisa Ramadanti, S.Pd',
  };

  var SCHEDULES = {
    PAGI: {
      Senin: {
        W: {
          '1': '07.30-08.00',
          '2': '08.00-08.30',
          '3': '09.00-09.30',
          '4': '09.30-10.00',
          '5': '10.00-10.30',
          '6': '10.30-11.00',
          '7': '11.00-11.30',
          '8': '11.30-12.00',
        },
        R: [
          [1, 'XI AP1', 10], [1, 'XI AP2', 11], [1, 'XI AP3', 26], [1, 'XI AP4', 17], [1, 'XI AP5', 16], [1, 'XI AP6', 37], [1, 'XI AK1', 47], [1, 'XI AK2', 34], [1, 'XI TKJ1', 21], [1, 'XI TKJ2', 33], [1, 'XI TKJ3', 28], [1, 'XI TAV1', 51], [1, 'XII AP1', 22], [1, 'XII AP2', 31], [1, 'XII AP3', 49], [1, 'XII AP4', 50], [1, 'XII AP5', 1], [1, 'XII AP6', 4], [1, 'XII AP7', 39], [1, 'XII AK1', 5], [1, 'XII AK2', 52], [1, 'XII TKJ1', 43], [1, 'XII TKJ2', 35], [1, 'XII TAV', 15], [1, 'SMA E1', 24], [1, 'SMA E2', 41], [1, 'SMA F.IPS', 7], [1, 'SMA XII.IPA', 3], [1, 'SMA XII.IPS', 13],
          [2, 'XI AP1', 10], [2, 'XI AP2', 11], [2, 'XI AP3', 26], [2, 'XI AP4', 17], [2, 'XI AP5', 16], [2, 'XI AP6', 37], [2, 'XI AK1', 47], [2, 'XI AK2', 34], [2, 'XI TKJ1', 21], [2, 'XI TKJ2', 33], [2, 'XI TKJ3', 28], [2, 'XI TAV1', 51], [2, 'XII AP1', 22], [2, 'XII AP2', 31], [2, 'XII AP3', 49], [2, 'XII AP4', 50], [2, 'XII AP5', 1], [2, 'XII AP6', 4], [2, 'XII AP7', 39], [2, 'XII AK1', 5], [2, 'XII AK2', 52], [2, 'XII TKJ1', 43], [2, 'XII TKJ2', 35], [2, 'XII TAV', 15], [2, 'SMA E1', 24], [2, 'SMA E2', 41], [2, 'SMA F.IPS', 7], [2, 'SMA XII.IPA', 3], [2, 'SMA XII.IPS', 13],
          [3, 'XI AP1', 8], [3, 'XI AP2', 10], [3, 'XI AP3', 11], [3, 'XI AP4', 7], [3, 'XI AP5', 17], [3, 'XI AP6', 16], [3, 'XI AK1', 34], [3, 'XI AK2', 35], [3, 'XI TKJ1', 28], [3, 'XI TKJ2', 21], [3, 'XI TKJ3', 33], [3, 'XI TAV1', 37], [3, 'XII AP1', 30], [3, 'XII AP2', 22], [3, 'XII AP3', 31], [3, 'XII AP4', 1], [3, 'XII AP5', 26], [3, 'XII AP6', 39], [3, 'XII AP7', 15], [3, 'XII AK1', 50], [3, 'XII AK2', 2], [3, 'XII TKJ1', 51], [3, 'XII TKJ2', 43], [3, 'XII TAV', 24], [3, 'SMA E1', 41], [3, 'SMA E2', 20], [3, 'SMA F.IPS', 13], [3, 'SMA XII.IPA', 4], [3, 'SMA XII.IPS', 54],
          [4, 'XI AP1', 8], [4, 'XI AP2', 10], [4, 'XI AP3', 11], [4, 'XI AP4', 7], [4, 'XI AP5', 17], [4, 'XI AP6', 16], [4, 'XI AK1', 34], [4, 'XI AK2', 35], [4, 'XI TKJ1', 28], [4, 'XI TKJ2', 21], [4, 'XI TKJ3', 33], [4, 'XI TAV1', 37], [4, 'XII AP1', 30], [4, 'XII AP2', 22], [4, 'XII AP3', 31], [4, 'XII AP4', 1], [4, 'XII AP5', 26], [4, 'XII AP6', 39], [4, 'XII AP7', 15], [4, 'XII AK1', 50], [4, 'XII AK2', 2], [4, 'XII TKJ1', 51], [4, 'XII TKJ2', 43], [4, 'XII TAV', 24], [4, 'SMA E1', 41], [4, 'SMA E2', 20], [4, 'SMA F.IPS', 13], [4, 'SMA XII.IPA', 4], [4, 'SMA XII.IPS', 54],
          [5, 'XI AP1', 11], [5, 'XI AP2', 8], [5, 'XI AP3', 10], [5, 'XI AP4', 3], [5, 'XI AP5', 7], [5, 'XI AP6', 43], [5, 'XI AK1', 41], [5, 'XI AK2', 39], [5, 'XI TKJ1', 33], [5, 'XI TKJ2', 28], [5, 'XI TKJ3', 51], [5, 'XI TAV1', 25], [5, 'XII AP1', 49], [5, 'XII AP2', 30], [5, 'XII AP3', 22], [5, 'XII AP4', 31], [5, 'XII AP5', 15], [5, 'XII AP6', 16], [5, 'XII AP7', 34], [5, 'XII AK1', 2], [5, 'XII AK2', 50], [5, 'XII TKJ1', 37], [5, 'XII TKJ2', 21], [5, 'XII TAV', 52], [5, 'SMA E1', 20], [5, 'SMA E2', 13], [5, 'SMA F.IPS', 47], [5, 'SMA XII.IPA', 24], [5, 'SMA XII.IPS', 17],
          [6, 'XI AP1', 11], [6, 'XI AP2', 8], [6, 'XI AP3', 10], [6, 'XI AP4', 3], [6, 'XI AP5', 7], [6, 'XI AP6', 43], [6, 'XI AK1', 41], [6, 'XI AK2', 39], [6, 'XI TKJ1', 33], [6, 'XI TKJ2', 28], [6, 'XI TKJ3', 51], [6, 'XI TAV1', 25], [6, 'XII AP1', 49], [6, 'XII AP2', 30], [6, 'XII AP3', 22], [6, 'XII AP4', 31], [6, 'XII AP5', 15], [6, 'XII AP6', 16], [6, 'XII AP7', 34], [6, 'XII AK1', 2], [6, 'XII AK2', 50], [6, 'XII TKJ1', 37], [6, 'XII TKJ2', 21], [6, 'XII TAV', 52], [6, 'SMA E1', 20], [6, 'SMA E2', 13], [6, 'SMA F.IPS', 47], [6, 'SMA XII.IPA', 24], [6, 'SMA XII.IPS', 17],
          [7, 'XI AP1', 26], [7, 'XI AP2', 43], [7, 'XI AP3', 8], [7, 'XI AP4', 11], [7, 'XI AP5', 3], [7, 'XI AP6', 7], [7, 'XI AK1', 39], [7, 'XI AK2', 41], [7, 'XI TKJ1', 51], [7, 'XI TKJ2', 35], [7, 'XI TKJ3', 28], [7, 'XI TAV1', 21], [7, 'XII AP1', 5], [7, 'XII AP2', 49], [7, 'XII AP3', 30], [7, 'XII AP4', 15], [7, 'XII AP5', 31], [7, 'XII AP6', 34], [7, 'XII AP7', 16], [7, 'XII AK1', 52], [7, 'XII AK2', 10], [7, 'XII TKJ1', 33], [7, 'XII TKJ2', 37], [7, 'XII TAV', 22], [7, 'SMA E1', 13], [7, 'SMA E2', 47], [7, 'SMA F.IPS', 20], [7, 'SMA XII.IPA', 17], [7, 'SMA XII.IPS', 24],
          [8, 'XI AP1', 26], [8, 'XI AP2', 43], [8, 'XI AP3', 8], [8, 'XI AP4', 11], [8, 'XI AP5', 3], [8, 'XI AP6', 7], [8, 'XI AK1', 39], [8, 'XI AK2', 41], [8, 'XI TKJ1', 51], [8, 'XI TKJ2', 35], [8, 'XI TKJ3', 28], [8, 'XI TAV1', 21], [8, 'XII AP1', 5], [8, 'XII AP2', 49], [8, 'XII AP3', 30], [8, 'XII AP4', 15], [8, 'XII AP5', 31], [8, 'XII AP6', 34], [8, 'XII AP7', 16], [8, 'XII AK1', 52], [8, 'XII AK2', 10], [8, 'XII TKJ1', 33], [8, 'XII TKJ2', 37], [8, 'XII TAV', 22], [8, 'SMA E1', 13], [8, 'SMA E2', 47], [8, 'SMA F.IPS', 20], [8, 'SMA XII.IPA', 17], [8, 'SMA XII.IPS', 24],
        ],
        N: '06.30-07.30 Upacara Bendera | istirahat 08.30-09.00',
      },
      Selasa: {
        W: {
          '1': '07.00-07.30',
          '2': '07.30-08.00',
          '3': '08.00-08.30',
          '4': '08.30-09.00',
          '5': '09.30-10.00',
          '6': '10.00-10.30',
          '7': '10.30-11.00',
          '8': '11.00-11.30',
          '9': '11.30-12.00',
        },
        R: [
          [1, 'XI AP1', 12], [1, 'XI AP2', 18], [1, 'XI AP3', 22], [1, 'XI AP4', 23], [1, 'XI AP5', 11], [1, 'XI AP6', 46], [1, 'XI AK1', 10], [1, 'XI AK2', 14], [1, 'XI TKJ1', 35], [1, 'XI TKJ2', 33], [1, 'XI TKJ3', 43], [1, 'XI TAV1', 15], [1, 'XII AP1', 38], [1, 'XII AP2', 13], [1, 'XII AP3', 41], [1, 'XII AP4', 3], [1, 'XII AP5', 17], [1, 'XII AP6', 44], [1, 'XII AP7', 31], [1, 'XII AK1', 39], [1, 'XII AK2', 21], [1, 'XII TKJ1', 6], [1, 'XII TKJ2', 34], [1, 'XII TAV', 45], [1, 'SMA E1', 8], [1, 'SMA E2', 55], [1, 'SMA F.IPS', 24], [1, 'SMA XII.IPA', 7], [1, 'SMA XII.IPS', 1],
          [2, 'XI AP1', 12], [2, 'XI AP2', 18], [2, 'XI AP3', 22], [2, 'XI AP4', 23], [2, 'XI AP5', 11], [2, 'XI AP6', 46], [2, 'XI AK1', 10], [2, 'XI AK2', 14], [2, 'XI TKJ1', 35], [2, 'XI TKJ2', 33], [2, 'XI TKJ3', 43], [2, 'XI TAV1', 15], [2, 'XII AP1', 38], [2, 'XII AP2', 13], [2, 'XII AP3', 41], [2, 'XII AP4', 3], [2, 'XII AP5', 17], [2, 'XII AP6', 44], [2, 'XII AP7', 31], [2, 'XII AK1', 39], [2, 'XII AK2', 21], [2, 'XII TKJ1', 6], [2, 'XII TKJ2', 34], [2, 'XII TAV', 45], [2, 'SMA E1', 8], [2, 'SMA E2', 55], [2, 'SMA F.IPS', 24], [2, 'SMA XII.IPA', 7], [2, 'SMA XII.IPS', 1],
          [3, 'XI AP1', 22], [3, 'XI AP2', 12], [3, 'XI AP3', 24], [3, 'XI AP4', 46], [3, 'XI AP5', 23], [3, 'XI AP6', 11], [3, 'XI AK1', 14], [3, 'XI AK2', 10], [3, 'XI TKJ1', 28], [3, 'XI TKJ2', 45], [3, 'XI TKJ3', 43], [3, 'XI TAV1', 33], [3, 'XII AP1', 13], [3, 'XII AP2', 41], [3, 'XII AP3', 38], [3, 'XII AP4', 4], [3, 'XII AP5', 44], [3, 'XII AP6', 17], [3, 'XII AP7', 18], [3, 'XII AK1', 21], [3, 'XII AK2', 39], [3, 'XII TKJ1', 34], [3, 'XII TKJ2', 6], [3, 'XII TAV', 20], [3, 'SMA E1', 26], [3, 'SMA E2', 8], [3, 'SMA F.IPS', 47], [3, 'SMA XII.IPA', 55], [3, 'SMA XII.IPS', 7],
          [4, 'XI AP1', 22], [4, 'XI AP2', 12], [4, 'XI AP3', 24], [4, 'XI AP4', 46], [4, 'XI AP5', 23], [4, 'XI AP6', 11], [4, 'XI AK1', 14], [4, 'XI AK2', 10], [4, 'XI TKJ1', 28], [4, 'XI TKJ2', 45], [4, 'XI TKJ3', 43], [4, 'XI TAV1', 33], [4, 'XII AP1', 13], [4, 'XII AP2', 41], [4, 'XII AP3', 38], [4, 'XII AP4', 4], [4, 'XII AP5', 44], [4, 'XII AP6', 17], [4, 'XII AP7', 18], [4, 'XII AK1', 21], [4, 'XII AK2', 39], [4, 'XII TKJ1', 34], [4, 'XII TKJ2', 6], [4, 'XII TAV', 20], [4, 'SMA E1', 26], [4, 'SMA E2', 8], [4, 'SMA F.IPS', 47], [4, 'SMA XII.IPA', 55], [4, 'SMA XII.IPS', 7],
          [5, 'XI AP1', 18], [5, 'XI AP2', 22], [5, 'XI AP3', 12], [5, 'XI AP4', 13], [5, 'XI AP5', 46], [5, 'XI AP6', 6], [5, 'XI AK1', 11], [5, 'XI AK2', 39], [5, 'XI TKJ1', 45], [5, 'XI TKJ2', 43], [5, 'XI TKJ3', 35], [5, 'XI TAV1', 7], [5, 'XII AP1', 41], [5, 'XII AP2', 38], [5, 'XII AP3', 23], [5, 'XII AP4', 44], [5, 'XII AP5', 16], [5, 'XII AP6', 31], [5, 'XII AP7', 17], [5, 'XII AK1', 10], [5, 'XII AK2', 52], [5, 'XII TKJ1', 21], [5, 'XII TKJ2', 28], [5, 'XII TAV', 25], [5, 'SMA E1', 34], [5, 'SMA E2', 24], [5, 'SMA F.IPS', 33], [5, 'SMA XII.IPA', 26], [5, 'SMA XII.IPS', 4],
          [6, 'XI AP1', 18], [6, 'XI AP2', 22], [6, 'XI AP3', 12], [6, 'XI AP4', 13], [6, 'XI AP5', 46], [6, 'XI AP6', 6], [6, 'XI AK1', 11], [6, 'XI AK2', 39], [6, 'XI TKJ1', 45], [6, 'XI TKJ2', 43], [6, 'XI TKJ3', 35], [6, 'XI TAV1', 7], [6, 'XII AP1', 41], [6, 'XII AP2', 38], [6, 'XII AP3', 23], [6, 'XII AP4', 44], [6, 'XII AP5', 16], [6, 'XII AP6', 31], [6, 'XII AP7', 17], [6, 'XII AK1', 10], [6, 'XII AK2', 52], [6, 'XII TKJ1', 21], [6, 'XII TKJ2', 28], [6, 'XII TAV', 25], [6, 'SMA E1', 34], [6, 'SMA E2', 24], [6, 'SMA F.IPS', 33], [6, 'SMA XII.IPA', 26], [6, 'SMA XII.IPS', 4],
          [7, 'XI AP1', 41], [7, 'XI AP2', 35], [7, 'XI AP3', 38], [7, 'XI AP4', 13], [7, 'XI AP5', 6], [7, 'XI AP6', 17], [7, 'XI AK1', 31], [7, 'XI AK2', 11], [7, 'XI TKJ1', 43], [7, 'XI TKJ2', 28], [7, 'XI TKJ3', 21], [7, 'XI TAV1', 25], [7, 'XII AP1', 7], [7, 'XII AP2', 23], [7, 'XII AP3', 20], [7, 'XII AP4', 16], [7, 'XII AP5', 18], [7, 'XII AP6', 3], [7, 'XII AP7', 39], [7, 'XII AK1', 5], [7, 'XII AK2', 10], [7, 'XII TKJ1', 33], [7, 'XII TKJ2', 19], [7, 'XII TAV', 52], [7, 'SMA E1', 55], [7, 'SMA E2', 51], [7, 'SMA F.IPS', 12], [7, 'SMA XII.IPA', 40], [7, 'SMA XII.IPS', 34],
          [8, 'XI AP1', 24], [8, 'XI AP2', 38], [8, 'XI AP3', 41], [8, 'XI AP4', 17], [8, 'XI AP5', 6], [8, 'XI AP6', 3], [8, 'XI AK1', 31], [8, 'XI AK2', 11], [8, 'XI TKJ1', 43], [8, 'XI TKJ2', 28], [8, 'XI TKJ3', 21], [8, 'XI TAV1', 13], [8, 'XII AP1', 7], [8, 'XII AP2', 23], [8, 'XII AP3', 46], [8, 'XII AP4', 16], [8, 'XII AP5', 18], [8, 'XII AP6', 3], [8, 'XII AP7', 39], [8, 'XII AK1', 52], [8, 'XII AK2', 10], [8, 'XII TKJ1', 33], [8, 'XII TKJ2', 19], [8, 'XII TAV', 25], [8, 'SMA E1', 55], [8, 'SMA E2', 34], [8, 'SMA F.IPS', 12], [8, 'SMA XII.IPA', 40], [8, 'SMA XII.IPS', 26],
          [9, 'XI AP1', 24], [9, 'XI AP2', 38], [9, 'XI AP3', 41], [9, 'XI AP4', 17], [9, 'XI AP5', 47], [9, 'XI AP6', 3], [9, 'XI AK1', 35], [9, 'XI AK2', 31], [9, 'XI TKJ1', 43], [9, 'XI TKJ2', 28], [9, 'XI TKJ3', 21], [9, 'XI TAV1', 13], [9, 'XII AP1', 23], [9, 'XII AP2', 5], [9, 'XII AP3', 46], [9, 'XII AP4', 16], [9, 'XII AP5', 18], [9, 'XII AP6', 20], [9, 'XII AP7', 4], [9, 'XII AK1', 52], [9, 'XII AK2', 2], [9, 'XII TKJ1', 19], [9, 'XII TKJ2', 33], [9, 'XII TAV', 25], [9, 'SMA E1', 51], [9, 'SMA E2', 34], [9, 'SMA F.IPS', 12], [9, 'SMA XII.IPA', 40], [9, 'SMA XII.IPS', 26],
        ],
        N: '06.45-07.00 Persiapan KBM, piket, literasi | istirahat 09.00-09.30',
      },
      Rabu: {
        W: {
          '1': '07.00-07.30',
          '2': '07.30-08.00',
          '3': '08.00-08.30',
          '4': '08.30-09.00',
          '5': '09.30-10.00',
          '6': '10.00-10.30',
          '7': '10.30-11.00',
          '8': '11.00-11.30',
          '9': '11.30-12.00',
        },
        R: [
          [1, 'XI AP1', 39], [1, 'XI AP2', 24], [1, 'XI AP3', 49], [1, 'XI AP4', 26], [1, 'XI AP5', 35], [1, 'XI AP6', 47], [1, 'XI AK1', 41], [1, 'XI AK2', 5], [1, 'XI TKJ1', 11], [1, 'XI TKJ2', 21], [1, 'XI TKJ3', 33], [1, 'XI TAV1', 45], [1, 'XII AP1', 31], [1, 'XII AP2', 7], [1, 'XII AP3', 9], [1, 'XII AP4', 14], [1, 'XII AP5', 16], [1, 'XII AP6', 50], [1, 'XII AP7', 20], [1, 'XII AK1', 3], [1, 'XII AK2', 1], [1, 'XII TKJ1', 43], [1, 'XII TKJ2', 28], [1, 'XII TAV', 34], [1, 'SMA E1', 18], [1, 'SMA E2', 19], [1, 'SMA F.IPS', 13], [1, 'SMA XII.IPA', 30], [1, 'SMA XII.IPS', 17],
          [2, 'XI AP1', 39], [2, 'XI AP2', 24], [2, 'XI AP3', 49], [2, 'XI AP4', 26], [2, 'XI AP5', 35], [2, 'XI AP6', 47], [2, 'XI AK1', 41], [2, 'XI AK2', 5], [2, 'XI TKJ1', 11], [2, 'XI TKJ2', 21], [2, 'XI TKJ3', 33], [2, 'XI TAV1', 45], [2, 'XII AP1', 31], [2, 'XII AP2', 7], [2, 'XII AP3', 9], [2, 'XII AP4', 14], [2, 'XII AP5', 16], [2, 'XII AP6', 50], [2, 'XII AP7', 20], [2, 'XII AK1', 3], [2, 'XII AK2', 1], [2, 'XII TKJ1', 43], [2, 'XII TKJ2', 28], [2, 'XII TAV', 34], [2, 'SMA E1', 18], [2, 'SMA E2', 19], [2, 'SMA F.IPS', 13], [2, 'SMA XII.IPA', 30], [2, 'SMA XII.IPS', 17],
          [3, 'XI AP1', 49], [3, 'XI AP2', 39], [3, 'XI AP3', 18], [3, 'XI AP4', 16], [3, 'XI AP5', 26], [3, 'XI AP6', 35], [3, 'XI AK1', 14], [3, 'XI AK2', 41], [3, 'XI TKJ1', 33], [3, 'XI TKJ2', 36], [3, 'XI TKJ3', 11], [3, 'XI TAV1', 21], [3, 'XII AP1', 20], [3, 'XII AP2', 9], [3, 'XII AP3', 5], [3, 'XII AP4', 24], [3, 'XII AP5', 4], [3, 'XII AP6', 1], [3, 'XII AP7', 3], [3, 'XII AK1', 2], [3, 'XII AK2', 7], [3, 'XII TKJ1', 28], [3, 'XII TKJ2', 43], [3, 'XII TAV', 47], [3, 'SMA E1', 19], [3, 'SMA E2', 45], [3, 'SMA F.IPS', 34], [3, 'SMA XII.IPA', 17], [3, 'SMA XII.IPS', 13],
          [4, 'XI AP1', 49], [4, 'XI AP2', 39], [4, 'XI AP3', 18], [4, 'XI AP4', 16], [4, 'XI AP5', 26], [4, 'XI AP6', 35], [4, 'XI AK1', 14], [4, 'XI AK2', 41], [4, 'XI TKJ1', 33], [4, 'XI TKJ2', 36], [4, 'XI TKJ3', 11], [4, 'XI TAV1', 21], [4, 'XII AP1', 20], [4, 'XII AP2', 9], [4, 'XII AP3', 5], [4, 'XII AP4', 24], [4, 'XII AP5', 4], [4, 'XII AP6', 1], [4, 'XII AP7', 3], [4, 'XII AK1', 2], [4, 'XII AK2', 7], [4, 'XII TKJ1', 28], [4, 'XII TKJ2', 43], [4, 'XII TAV', 47], [4, 'SMA E1', 19], [4, 'SMA E2', 45], [4, 'SMA F.IPS', 34], [4, 'SMA XII.IPA', 17], [4, 'SMA XII.IPS', 13],
          [5, 'XI AP1', 38], [5, 'XI AP2', 41], [5, 'XI AP3', 39], [5, 'XI AP4', 43], [5, 'XI AP5', 47], [5, 'XI AP6', 26], [5, 'XI AK1', 5], [5, 'XI AK2', 31], [5, 'XI TKJ1', 36], [5, 'XI TKJ2', 11], [5, 'XI TKJ3', 45], [5, 'XI TAV1', 33], [5, 'XII AP1', 9], [5, 'XII AP2', 20], [5, 'XII AP3', 7], [5, 'XII AP4', 17], [5, 'XII AP5', 14], [5, 'XII AP6', 18], [5, 'XII AP7', 16], [5, 'XII AK1', 1], [5, 'XII AK2', 21], [5, 'XII TKJ1', 28], [5, 'XII TKJ2', 19], [5, 'XII TAV', 24], [5, 'SMA E1', 12], [5, 'SMA E2', 40], [5, 'SMA F.IPS', 37], [5, 'SMA XII.IPA', 8], [5, 'SMA XII.IPS', 34],
          [6, 'XI AP1', 38], [6, 'XI AP2', 41], [6, 'XI AP3', 39], [6, 'XI AP4', 43], [6, 'XI AP5', 47], [6, 'XI AP6', 26], [6, 'XI AK1', 5], [6, 'XI AK2', 31], [6, 'XI TKJ1', 36], [6, 'XI TKJ2', 11], [6, 'XI TKJ3', 45], [6, 'XI TAV1', 33], [6, 'XII AP1', 9], [6, 'XII AP2', 20], [6, 'XII AP3', 7], [6, 'XII AP4', 17], [6, 'XII AP5', 14], [6, 'XII AP6', 18], [6, 'XII AP7', 16], [6, 'XII AK1', 1], [6, 'XII AK2', 21], [6, 'XII TKJ1', 28], [6, 'XII TKJ2', 19], [6, 'XII TAV', 24], [6, 'SMA E1', 12], [6, 'SMA E2', 40], [6, 'SMA F.IPS', 37], [6, 'SMA XII.IPA', 8], [6, 'SMA XII.IPS', 34],
          [7, 'XI AP1', 41], [7, 'XI AP2', 49], [7, 'XI AP3', 38], [7, 'XI AP4', 13], [7, 'XI AP5', 47], [7, 'XI AP6', 17], [7, 'XI AK1', 35], [7, 'XI AK2', 31], [7, 'XI TKJ1', 43], [7, 'XI TKJ2', 28], [7, 'XI TKJ3', 21], [7, 'XI TAV1', 11], [7, 'XII AP1', 23], [7, 'XII AP2', 5], [7, 'XII AP3', 20], [7, 'XII AP4', 18], [7, 'XII AP5', 24], [7, 'XII AP6', 16], [7, 'XII AP7', 4], [7, 'XII AK1', 7], [7, 'XII AK2', 2], [7, 'XII TKJ1', 19], [7, 'XII TKJ2', 33], [7, 'XII TAV', 25], [7, 'SMA E1', 51], [7, 'SMA E2', 12], [7, 'SMA F.IPS', 26], [7, 'SMA XII.IPA', 40], [7, 'SMA XII.IPS', 34],
          [8, 'XI AP1', 41], [8, 'XI AP2', 49], [8, 'XI AP3', 38], [8, 'XI AP4', 47], [8, 'XI AP5', 43], [8, 'XI AP6', 17], [8, 'XI AK1', 31], [8, 'XI AK2', 14], [8, 'XI TKJ1', 21], [8, 'XI TKJ2', 28], [8, 'XI TKJ3', 36], [8, 'XI TAV1', 11], [8, 'XII AP1', 23], [8, 'XII AP2', 13], [8, 'XII AP3', 9], [8, 'XII AP4', 18], [8, 'XII AP5', 24], [8, 'XII AP6', 16], [8, 'XII AP7', 4], [8, 'XII AK1', 7], [8, 'XII AK2', 39], [8, 'XII TKJ1', 19], [8, 'XII TKJ2', 33], [8, 'XII TAV', 25], [8, 'SMA E1', 40], [8, 'SMA E2', 12], [8, 'SMA F.IPS', 26], [8, 'SMA XII.IPA', 1], [8, 'SMA XII.IPS', 8],
          [9, 'XI AP1', 41], [9, 'XI AP2', 35], [9, 'XI AP3', 38], [9, 'XI AP4', 47], [9, 'XI AP5', 43], [9, 'XI AP6', 17], [9, 'XI AK1', 31], [9, 'XI AK2', 14], [9, 'XI TKJ1', 21], [9, 'XI TKJ2', 28], [9, 'XI TKJ3', 36], [9, 'XI TAV1', 25], [9, 'XII AP1', 23], [9, 'XII AP2', 13], [9, 'XII AP3', 9], [9, 'XII AP4', 16], [9, 'XII AP5', 18], [9, 'XII AP6', 20], [9, 'XII AP7', 4], [9, 'XII AK1', 5], [9, 'XII AK2', 39], [9, 'XII TKJ1', 19], [9, 'XII TKJ2', 33], [9, 'XII TAV', 52], [9, 'SMA E1', 40], [9, 'SMA E2', 51], [9, 'SMA F.IPS', 12], [9, 'SMA XII.IPA', 1], [9, 'SMA XII.IPS', 8],
        ],
        N: '06.45-07.00 Persiapan KBM, piket, literasi | istirahat 09.00-09.30',
      },
      Kamis: {
        W: {
          '1': '07.00-07.30',
          '2': '07.30-08.00',
          '3': '08.00-08.30',
          '4': '08.30-09.00',
          '5': '09.30-10.00',
          '6': '10.00-10.30',
          '7': '10.30-11.00',
          '8': '11.00-11.30',
        },
        R: [
          [1, 'XI AP1', 10], [1, 'XI AP2', 41], [1, 'XI AP3', 46], [1, 'XI AP4', 19], [1, 'XI AP5', 26], [1, 'XI AP6', 50], [1, 'XI AK1', 5], [1, 'XI AK2', 36], [1, 'XI TKJ1', 43], [1, 'XI TKJ2', 51], [1, 'XI TKJ3', 40], [1, 'XI TAV1', 25], [1, 'XII AP1', 13], [1, 'XII AP2', 9], [1, 'XII AP3', 22], [1, 'XII AP4', 1], [1, 'XII AP5', 14], [1, 'XII AP6', 17], [1, 'XII AP7', 44], [1, 'XII AK1', 39], [1, 'XII AK2', 20], [1, 'XII TKJ1', 37], [1, 'XII TKJ2', 49], [1, 'XII TAV', 42], [1, 'SMA E1', 11], [1, 'SMA E2', 12], [1, 'SMA F.IPS', 8], [1, 'SMA XII.IPA', 45], [1, 'SMA XII.IPS', 18],
          [2, 'XI AP1', 10], [2, 'XI AP2', 41], [2, 'XI AP3', 46], [2, 'XI AP4', 19], [2, 'XI AP5', 26], [2, 'XI AP6', 50], [2, 'XI AK1', 5], [2, 'XI AK2', 36], [2, 'XI TKJ1', 43], [2, 'XI TKJ2', 51], [2, 'XI TKJ3', 40], [2, 'XI TAV1', 25], [2, 'XII AP1', 13], [2, 'XII AP2', 9], [2, 'XII AP3', 22], [2, 'XII AP4', 1], [2, 'XII AP5', 14], [2, 'XII AP6', 17], [2, 'XII AP7', 44], [2, 'XII AK1', 39], [2, 'XII AK2', 20], [2, 'XII TKJ1', 37], [2, 'XII TKJ2', 49], [2, 'XII TAV', 42], [2, 'SMA E1', 11], [2, 'SMA E2', 12], [2, 'SMA F.IPS', 8], [2, 'SMA XII.IPA', 45], [2, 'SMA XII.IPS', 18],
          [3, 'XI AP1', 46], [3, 'XI AP2', 10], [3, 'XI AP3', 41], [3, 'XI AP4', 37], [3, 'XI AP5', 19], [3, 'XI AP6', 47], [3, 'XI AK1', 36], [3, 'XI AK2', 49], [3, 'XI TKJ1', 4], [3, 'XI TKJ2', 43], [3, 'XI TKJ3', 28], [3, 'XI TAV1', 42], [3, 'XII AP1', 9], [3, 'XII AP2', 44], [3, 'XII AP3', 13], [3, 'XII AP4', 14], [3, 'XII AP5', 17], [3, 'XII AP6', 15], [3, 'XII AP7', 1], [3, 'XII AK1', 20], [3, 'XII AK2', 39], [3, 'XII TKJ1', 35], [3, 'XII TKJ2', 51], [3, 'XII TAV', 22], [3, 'SMA E1', 45], [3, 'SMA E2', 26], [3, 'SMA F.IPS', 40], [3, 'SMA XII.IPA', 18], [3, 'SMA XII.IPS', 11],
          [4, 'XI AP1', 46], [4, 'XI AP2', 10], [4, 'XI AP3', 41], [4, 'XI AP4', 37], [4, 'XI AP5', 19], [4, 'XI AP6', 47], [4, 'XI AK1', 36], [4, 'XI AK2', 49], [4, 'XI TKJ1', 4], [4, 'XI TKJ2', 43], [4, 'XI TKJ3', 28], [4, 'XI TAV1', 42], [4, 'XII AP1', 9], [4, 'XII AP2', 44], [4, 'XII AP3', 13], [4, 'XII AP4', 14], [4, 'XII AP5', 17], [4, 'XII AP6', 15], [4, 'XII AP7', 1], [4, 'XII AK1', 20], [4, 'XII AK2', 39], [4, 'XII TKJ1', 35], [4, 'XII TKJ2', 51], [4, 'XII TAV', 22], [4, 'SMA E1', 45], [4, 'SMA E2', 26], [4, 'SMA F.IPS', 40], [4, 'SMA XII.IPA', 18], [4, 'SMA XII.IPS', 11],
          [5, 'XI AP1', 38], [5, 'XI AP2', 26], [5, 'XI AP3', 35], [5, 'XI AP4', 50], [5, 'XI AP5', 37], [5, 'XI AP6', 13], [5, 'XI AK1', 39], [5, 'XI AK2', 5], [5, 'XI TKJ1', 40], [5, 'XI TKJ2', 4], [5, 'XI TKJ3', 43], [5, 'XI TAV1', 42], [5, 'XII AP1', 22], [5, 'XII AP2', 41], [5, 'XII AP3', 44], [5, 'XII AP4', 20], [5, 'XII AP5', 1], [5, 'XII AP6', 46], [5, 'XII AP7', 18], [5, 'XII AK1', 14], [5, 'XII AK2', 10], [5, 'XII TKJ1', 49], [5, 'XII TKJ2', 28], [5, 'XII TAV', 47], [5, 'SMA E1', 12], [5, 'SMA E2', 30], [5, 'SMA F.IPS', 9], [5, 'SMA XII.IPA', 51], [5, 'SMA XII.IPS', 45],
          [6, 'XI AP1', 38], [6, 'XI AP2', 26], [6, 'XI AP3', 35], [6, 'XI AP4', 50], [6, 'XI AP5', 37], [6, 'XI AP6', 13], [6, 'XI AK1', 39], [6, 'XI AK2', 5], [6, 'XI TKJ1', 40], [6, 'XI TKJ2', 4], [6, 'XI TKJ3', 43], [6, 'XI TAV1', 42], [6, 'XII AP1', 22], [6, 'XII AP2', 41], [6, 'XII AP3', 44], [6, 'XII AP4', 20], [6, 'XII AP5', 1], [6, 'XII AP6', 46], [6, 'XII AP7', 18], [6, 'XII AK1', 14], [6, 'XII AK2', 10], [6, 'XII TKJ1', 49], [6, 'XII TKJ2', 28], [6, 'XII TAV', 47], [6, 'SMA E1', 12], [6, 'SMA E2', 30], [6, 'SMA F.IPS', 9], [6, 'SMA XII.IPA', 51], [6, 'SMA XII.IPS', 45],
          [7, 'XI AP1', 35], [7, 'XI AP2', 38], [7, 'XI AP3', 10], [7, 'XI AP4', 26], [7, 'XI AP5', 13], [7, 'XI AP6', 19], [7, 'XI AK1', 49], [7, 'XI AK2', 47], [7, 'XI TKJ1', 28], [7, 'XI TKJ2', 40], [7, 'XI TKJ3', 4], [7, 'XI TAV1', 42], [7, 'XII AP1', 44], [7, 'XII AP2', 22], [7, 'XII AP3', 41], [7, 'XII AP4', 18], [7, 'XII AP5', 3], [7, 'XII AP6', 1], [7, 'XII AP7', 46], [7, 'XII AK1', 39], [7, 'XII AK2', 14], [7, 'XII TKJ1', 20], [7, 'XII TKJ2', 37], [7, 'XII TAV', 25], [7, 'SMA E1', 30], [7, 'SMA E2', 11], [7, 'SMA F.IPS', 9], [7, 'SMA XII.IPA', 54], [7, 'SMA XII.IPS', 51],
          [8, 'XI AP1', 35], [8, 'XI AP2', 38], [8, 'XI AP3', 10], [8, 'XI AP4', 26], [8, 'XI AP5', 13], [8, 'XI AP6', 19], [8, 'XI AK1', 49], [8, 'XI AK2', 47], [8, 'XI TKJ1', 28], [8, 'XI TKJ2', 40], [8, 'XI TKJ3', 4], [8, 'XI TAV1', 42], [8, 'XII AP1', 44], [8, 'XII AP2', 22], [8, 'XII AP3', 41], [8, 'XII AP4', 18], [8, 'XII AP5', 3], [8, 'XII AP6', 1], [8, 'XII AP7', 46], [8, 'XII AK1', 39], [8, 'XII AK2', 14], [8, 'XII TKJ1', 20], [8, 'XII TKJ2', 37], [8, 'XII TAV', 25], [8, 'SMA E1', 30], [8, 'SMA E2', 11], [8, 'SMA F.IPS', 9], [8, 'SMA XII.IPA', 54], [8, 'SMA XII.IPS', 51],
        ],
        N: '06.45-07.00 Persiapan KBM, piket, literasi | istirahat 09.00-09.30 | setelah jam ke-8: Gerakan Pramuka',
      },
      Jumat: {
        W: {
          '1': '07.30-08.00',
          '2': '08.00-08.30',
          '3': '09.00-09.30',
          '4': '09.30-10.00',
          '5': '10.00-10.30',
          '6': '10.30-11.00',
        },
        R: [
          [1, 'XI AP1', 44], [1, 'XI AP2', 19], [1, 'XI AP3', 43], [1, 'XI AP4', 6], [1, 'XI AP5', 13], [1, 'XI AP6', 23], [1, 'XI AK1', 47], [1, 'XI AK2', 27], [1, 'XI TKJ1', 12], [1, 'XI TKJ2', 36], [1, 'XI TKJ3', 28], [1, 'XI TAV1', 42], [1, 'XII AP1', 41], [1, 'XII AP2', 46], [1, 'XII AP3', 38], [1, 'XII AP4', 17], [1, 'XII AP5', 4], [1, 'XII AP6', 39], [1, 'XII AP7', 50], [1, 'XII AK1', 10], [1, 'XII AK2', 3], [1, 'XII TKJ1', 21], [1, 'XII TKJ2', 20], [1, 'XII TAV', 5], [1, 'SMA E1', 37], [1, 'SMA E2', 9], [1, 'SMA F.IPS', 11], [1, 'SMA XII.IPA', 33], [1, 'SMA XII.IPS', 18],
          [2, 'XI AP1', 44], [2, 'XI AP2', 19], [2, 'XI AP3', 43], [2, 'XI AP4', 6], [2, 'XI AP5', 13], [2, 'XI AP6', 23], [2, 'XI AK1', 47], [2, 'XI AK2', 27], [2, 'XI TKJ1', 12], [2, 'XI TKJ2', 36], [2, 'XI TKJ3', 28], [2, 'XI TAV1', 42], [2, 'XII AP1', 41], [2, 'XII AP2', 46], [2, 'XII AP3', 38], [2, 'XII AP4', 17], [2, 'XII AP5', 4], [2, 'XII AP6', 39], [2, 'XII AP7', 50], [2, 'XII AK1', 10], [2, 'XII AK2', 3], [2, 'XII TKJ1', 21], [2, 'XII TKJ2', 20], [2, 'XII TAV', 5], [2, 'SMA E1', 37], [2, 'SMA E2', 9], [2, 'SMA F.IPS', 11], [2, 'SMA XII.IPA', 33], [2, 'SMA XII.IPS', 18],
          [3, 'XI AP1', 43], [3, 'XI AP2', 44], [3, 'XI AP3', 19], [3, 'XI AP4', 47], [3, 'XI AP5', 50], [3, 'XI AP6', 13], [3, 'XI AK1', 27], [3, 'XI AK2', 39], [3, 'XI TKJ1', 28], [3, 'XI TKJ2', 12], [3, 'XI TKJ3', 36], [3, 'XI TAV1', 35], [3, 'XII AP1', 46], [3, 'XII AP2', 38], [3, 'XII AP3', 23], [3, 'XII AP4', 26], [3, 'XII AP5', 20], [3, 'XII AP6', 4], [3, 'XII AP7', 17], [3, 'XII AK1', 10], [3, 'XII AK2', 5], [3, 'XII TKJ1', 6], [3, 'XII TKJ2', 21], [3, 'XII TAV', 42], [3, 'SMA E1', 41], [3, 'SMA E2', 37], [3, 'SMA F.IPS', 45], [3, 'SMA XII.IPA', 18], [3, 'SMA XII.IPS', 9],
          [4, 'XI AP1', 43], [4, 'XI AP2', 44], [4, 'XI AP3', 19], [4, 'XI AP4', 47], [4, 'XI AP5', 50], [4, 'XI AP6', 13], [4, 'XI AK1', 27], [4, 'XI AK2', 39], [4, 'XI TKJ1', 28], [4, 'XI TKJ2', 12], [4, 'XI TKJ3', 36], [4, 'XI TAV1', 35], [4, 'XII AP1', 46], [4, 'XII AP2', 38], [4, 'XII AP3', 23], [4, 'XII AP4', 26], [4, 'XII AP5', 20], [4, 'XII AP6', 4], [4, 'XII AP7', 17], [4, 'XII AK1', 10], [4, 'XII AK2', 5], [4, 'XII TKJ1', 6], [4, 'XII TKJ2', 21], [4, 'XII TAV', 42], [4, 'SMA E1', 41], [4, 'SMA E2', 37], [4, 'SMA F.IPS', 45], [4, 'SMA XII.IPA', 18], [4, 'SMA XII.IPS', 9],
          [5, 'XI AP1', 19], [5, 'XI AP2', 46], [5, 'XI AP3', 44], [5, 'XI AP4', 35], [5, 'XI AP5', 17], [5, 'XI AP6', 26], [5, 'XI AK1', 39], [5, 'XI AK2', 47], [5, 'XI TKJ1', 36], [5, 'XI TKJ2', 43], [5, 'XI TKJ3', 12], [5, 'XI TAV1', 20], [5, 'XII AP1', 38], [5, 'XII AP2', 23], [5, 'XII AP3', 13], [5, 'XII AP4', 4], [5, 'XII AP5', 50], [5, 'XII AP6', 18], [5, 'XII AP7', 1], [5, 'XII AK1', 21], [5, 'XII AK2', 5], [5, 'XII TKJ1', 28], [5, 'XII TKJ2', 6], [5, 'XII TAV', 42], [5, 'SMA E1', 9], [5, 'SMA E2', 41], [5, 'SMA F.IPS', 51], [5, 'SMA XII.IPA', 11], [5, 'SMA XII.IPS', 3],
          [6, 'XI AP1', 19], [6, 'XI AP2', 46], [6, 'XI AP3', 44], [6, 'XI AP4', 35], [6, 'XI AP5', 17], [6, 'XI AP6', 26], [6, 'XI AK1', 39], [6, 'XI AK2', 47], [6, 'XI TKJ1', 36], [6, 'XI TKJ2', 43], [6, 'XI TKJ3', 12], [6, 'XI TAV1', 20], [6, 'XII AP1', 38], [6, 'XII AP2', 23], [6, 'XII AP3', 13], [6, 'XII AP4', 4], [6, 'XII AP5', 50], [6, 'XII AP6', 18], [6, 'XII AP7', 1], [6, 'XII AK1', 21], [6, 'XII AK2', 5], [6, 'XII TKJ1', 28], [6, 'XII TKJ2', 6], [6, 'XII TAV', 42], [6, 'SMA E1', 9], [6, 'SMA E2', 41], [6, 'SMA F.IPS', 51], [6, 'SMA XII.IPA', 11], [6, 'SMA XII.IPS', 3],
        ],
        N: "06.30-07.30 Kegiatan Kerohanian/Jumsih/Jum'at Sehat | istirahat 08.30-09.00",
      },
    },
    SIANG: {
      Senin: {
        W: {
          '1': '13.00-13.30',
          '2': '13.30-14.00',
          '3': '14.00-14.30',
          '4': '14.30-15.00',
          '5': '15.30-16.00',
          '6': '16.00-16.30',
          '7': '16.30-17.00',
        },
        R: [
          [1, 'X AP1', 21], [1, 'X AP2', 41], [1, 'X AP3', 38], [1, 'X AP4', 5], [1, 'X AP5', 32], [1, 'X AP6', 8], [1, 'X AK1', 39], [1, 'X AK2', 15], [1, 'X TKJ1', 48], [1, 'X TKJ2', 33], [1, 'X TKJ3', 43], [1, 'X TKJ4', 11], [1, 'X TAV', 7],
          [2, 'X AP1', 21], [2, 'X AP2', 41], [2, 'X AP3', 38], [2, 'X AP4', 5], [2, 'X AP5', 32], [2, 'X AP6', 8], [2, 'X AK1', 39], [2, 'X AK2', 15], [2, 'X TKJ1', 48], [2, 'X TKJ2', 33], [2, 'X TKJ3', 43], [2, 'X TKJ4', 11], [2, 'X TAV', 7],
          [3, 'X AP1', 22], [3, 'X AP2', 21], [3, 'X AP3', 32], [3, 'X AP4', 38], [3, 'X AP5', 23], [3, 'X AP6', 52], [3, 'X AK1', 50], [3, 'X AK2', 39], [3, 'X TKJ1', 33], [3, 'X TKJ2', 7], [3, 'X TKJ3', 49], [3, 'X TKJ4', 26], [3, 'X TAV', 43],
          [4, 'X AP1', 22], [4, 'X AP2', 21], [4, 'X AP3', 32], [4, 'X AP4', 38], [4, 'X AP5', 23], [4, 'X AP6', 52], [4, 'X AK1', 50], [4, 'X AK2', 39], [4, 'X TKJ1', 33], [4, 'X TKJ2', 7], [4, 'X TKJ3', 49], [4, 'X TKJ4', 26], [4, 'X TAV', 43],
          [5, 'X AP1', 41], [5, 'X AP2', 22], [5, 'X AP3', 53], [5, 'X AP4', 32], [5, 'X AP5', 5], [5, 'X AP6', 23], [5, 'X AK1', 26], [5, 'X AK2', 35], [5, 'X TKJ1', 7], [5, 'X TKJ2', 18], [5, 'X TKJ3', 51], [5, 'X TKJ4', 33], [5, 'X TAV', 11],
          [6, 'X AP1', 41], [6, 'X AP2', 22], [6, 'X AP3', 49], [6, 'X AP4', 32], [6, 'X AP5', 52], [6, 'X AP6', 23], [6, 'X AK1', 15], [6, 'X AK2', 50], [6, 'X TKJ1', 7], [6, 'X TKJ2', 18], [6, 'X TKJ3', 38], [6, 'X TKJ4', 33], [6, 'X TAV', 11],
          [7, 'X AP1', 3], [7, 'X AP2', 22], [7, 'X AP3', 49], [7, 'X AP4', 32], [7, 'X AP5', 52], [7, 'X AP6', 5], [7, 'X AK1', 15], [7, 'X AK2', 50], [7, 'X TKJ1', 18], [7, 'X TKJ2', 11], [7, 'X TKJ3', 38], [7, 'X TKJ4', 51], [7, 'X TAV', 26],
        ],
        N: 'istirahat 15.00-15.30',
      },
      Selasa: {
        W: {
          '1': '13.00-13.30',
          '2': '13.30-14.00',
          '3': '14.00-14.30',
          '4': '14.30-15.00',
          '5': '15.30-16.00',
          '6': '16.00-16.30',
          '7': '16.30-17.00',
        },
        R: [
          [1, 'X AP1', 6], [1, 'X AP2', 3], [1, 'X AP3', 15], [1, 'X AP4', 13], [1, 'X AP5', 21], [1, 'X AP6', 46], [1, 'X AK1', 5], [1, 'X AK2', 53], [1, 'X TKJ1', 43], [1, 'X TKJ2', 28], [1, 'X TKJ3', 8], [1, 'X TKJ4', 36], [1, 'X TAV', 17],
          [2, 'X AP1', 6], [2, 'X AP2', 3], [2, 'X AP3', 15], [2, 'X AP4', 13], [2, 'X AP5', 21], [2, 'X AP6', 46], [2, 'X AK1', 5], [2, 'X AK2', 53], [2, 'X TKJ1', 43], [2, 'X TKJ2', 28], [2, 'X TKJ3', 8], [2, 'X TKJ4', 36], [2, 'X TAV', 17],
          [3, 'X AP1', 22], [3, 'X AP2', 6], [3, 'X AP3', 8], [3, 'X AP4', 15], [3, 'X AP5', 11], [3, 'X AP6', 21], [3, 'X AK1', 53], [3, 'X AK2', 26], [3, 'X TKJ1', 36], [3, 'X TKJ2', 43], [3, 'X TKJ3', 51], [3, 'X TKJ4', 28], [3, 'X TAV', 32],
          [4, 'X AP1', 22], [4, 'X AP2', 6], [4, 'X AP3', 8], [4, 'X AP4', 15], [4, 'X AP5', 11], [4, 'X AP6', 21], [4, 'X AK1', 53], [4, 'X AK2', 26], [4, 'X TKJ1', 36], [4, 'X TKJ2', 43], [4, 'X TKJ3', 51], [4, 'X TKJ4', 28], [4, 'X TAV', 32],
          [5, 'X AP1', 3], [5, 'X AP2', 22], [5, 'X AP3', 35], [5, 'X AP4', 8], [5, 'X AP5', 46], [5, 'X AP6', 32], [5, 'X AK1', 26], [5, 'X AK2', 17], [5, 'X TKJ1', 53], [5, 'X TKJ2', 36], [5, 'X TKJ3', 51], [5, 'X TKJ4', 43], [5, 'X TAV', 25],
          [6, 'X AP1', 3], [6, 'X AP2', 15], [6, 'X AP3', 35], [6, 'X AP4', 6], [6, 'X AP5', 46], [6, 'X AP6', 32], [6, 'X AK1', 17], [6, 'X AK2', 1], [6, 'X TKJ1', 28], [6, 'X TKJ2', 36], [6, 'X TKJ3', 26], [6, 'X TKJ4', 43], [6, 'X TAV', 25],
          [7, 'X AP1', 3], [7, 'X AP2', 15], [7, 'X AP3', 53], [7, 'X AP4', 6], [7, 'X AP5', 46], [7, 'X AP6', 32], [7, 'X AK1', 17], [7, 'X AK2', 1], [7, 'X TKJ1', 28], [7, 'X TKJ2', 11], [7, 'X TKJ3', 26], [7, 'X TKJ4', 51], [7, 'X TAV', 35],
        ],
        N: 'istirahat 15.00-15.30',
      },
      Rabu: {
        W: {
          '1': '13.00-13.30',
          '2': '13.30-14.00',
          '3': '14.00-14.30',
          '4': '14.30-15.00',
          '5': '15.30-16.00',
          '6': '16.00-16.30',
          '7': '16.30-17.00',
        },
        R: [
          [1, 'X AP1', 15], [1, 'X AP2', 3], [1, 'X AP3', 23], [1, 'X AP4', 56], [1, 'X AP5', 32], [1, 'X AP6', 51], [1, 'X AK1', 11], [1, 'X AK2', 5], [1, 'X TKJ1', 29], [1, 'X TKJ2', 48], [1, 'X TKJ3', 30], [1, 'X TKJ4', 38], [1, 'X TAV', 53],
          [2, 'X AP1', 15], [2, 'X AP2', 3], [2, 'X AP3', 23], [2, 'X AP4', 56], [2, 'X AP5', 32], [2, 'X AP6', 51], [2, 'X AK1', 11], [2, 'X AK2', 5], [2, 'X TKJ1', 29], [2, 'X TKJ2', 48], [2, 'X TKJ3', 30], [2, 'X TKJ4', 38], [2, 'X TAV', 53],
          [3, 'X AP1', 5], [3, 'X AP2', 13], [3, 'X AP3', 32], [3, 'X AP4', 52], [3, 'X AP5', 51], [3, 'X AP6', 30], [3, 'X AK1', 17], [3, 'X AK2', 11], [3, 'X TKJ1', 44], [3, 'X TKJ2', 29], [3, 'X TKJ3', 56], [3, 'X TKJ4', 53], [3, 'X TAV', 15],
          [4, 'X AP1', 5], [4, 'X AP2', 13], [4, 'X AP3', 32], [4, 'X AP4', 52], [4, 'X AP5', 51], [4, 'X AP6', 30], [4, 'X AK1', 17], [4, 'X AK2', 11], [4, 'X TKJ1', 44], [4, 'X TKJ2', 29], [4, 'X TKJ3', 56], [4, 'X TKJ4', 53], [4, 'X TAV', 15],
          [5, 'X AP1', 13], [5, 'X AP2', 5], [5, 'X AP3', 52], [5, 'X AP4', 23], [5, 'X AP5', 30], [5, 'X AP6', 32], [5, 'X AK1', 56], [5, 'X AK2', 17], [5, 'X TKJ1', 53], [5, 'X TKJ2', 35], [5, 'X TKJ3', 29], [5, 'X TKJ4', 51], [5, 'X TAV', 49],
          [6, 'X AP1', 13], [6, 'X AP2', 50], [6, 'X AP3', 52], [6, 'X AP4', 23], [6, 'X AP5', 30], [6, 'X AP6', 48], [6, 'X AK1', 1], [6, 'X AK2', 17], [6, 'X TKJ1', 11], [6, 'X TKJ2', 44], [6, 'X TKJ3', 53], [6, 'X TKJ4', 51], [6, 'X TAV', 49],
          [7, 'X AP1', 56], [7, 'X AP2', 50], [7, 'X AP3', 13], [7, 'X AP4', 32], [7, 'X AP5', 5], [7, 'X AP6', 48], [7, 'X AK1', 1], [7, 'X AK2', 17], [7, 'X TKJ1', 11], [7, 'X TKJ2', 44], [7, 'X TKJ3', 53], [7, 'X TKJ4', 29], [7, 'X TAV', 35],
        ],
        N: 'istirahat 15.00-15.30',
      },
      Kamis: {
        W: {
          '1': '13.00-13.30',
          '2': '13.30-14.00',
          '3': '14.00-14.30',
          '4': '14.30-15.00',
          '5': '15.30-16.00',
          '6': '16.00-16.30',
          '7': '16.30-17.00',
        },
        R: [
          [1, 'X AP1', 11], [1, 'X AP2', 56], [1, 'X AP3', 5], [1, 'X AP4', 12], [1, 'X AP5', 48], [1, 'X AP6', 4], [1, 'X AK1', 19], [1, 'X AK2', 8], [1, 'X TKJ1', 9], [1, 'X TKJ2', 42], [1, 'X TKJ3', 28], [1, 'X TKJ4', 44], [1, 'X TAV', 47],
          [2, 'X AP1', 11], [2, 'X AP2', 56], [2, 'X AP3', 5], [2, 'X AP4', 12], [2, 'X AP5', 48], [2, 'X AP6', 4], [2, 'X AK1', 19], [2, 'X AK2', 8], [2, 'X TKJ1', 9], [2, 'X TKJ2', 42], [2, 'X TKJ3', 28], [2, 'X TKJ4', 44], [2, 'X TAV', 47],
          [3, 'X AP1', 19], [3, 'X AP2', 11], [3, 'X AP3', 12], [3, 'X AP4', 13], [3, 'X AP5', 50], [3, 'X AP6', 46], [3, 'X AK1', 7], [3, 'X AK2', 47], [3, 'X TKJ1', 56], [3, 'X TKJ2', 9], [3, 'X TKJ3', 33], [3, 'X TKJ4', 49], [3, 'X TAV', 42],
          [4, 'X AP1', 19], [4, 'X AP2', 11], [4, 'X AP3', 12], [4, 'X AP4', 13], [4, 'X AP5', 50], [4, 'X AP6', 46], [4, 'X AK1', 7], [4, 'X AK2', 47], [4, 'X TKJ1', 56], [4, 'X TKJ2', 9], [4, 'X TKJ3', 33], [4, 'X TKJ4', 49], [4, 'X TAV', 42],
          [5, 'X AP1', 56], [5, 'X AP2', 5], [5, 'X AP3', 13], [5, 'X AP4', 48], [5, 'X AP5', 46], [5, 'X AP6', 11], [5, 'X AK1', 47], [5, 'X AK2', 7], [5, 'X TKJ1', 42], [5, 'X TKJ2', 35], [5, 'X TKJ3', 29], [5, 'X TKJ4', 8], [5, 'X TAV', 18],
          [6, 'X AP1', 50], [6, 'X AP2', 19], [6, 'X AP3', 13], [6, 'X AP4', 48], [6, 'X AP5', 4], [6, 'X AP6', 11], [6, 'X AK1', 47], [6, 'X AK2', 7], [6, 'X TKJ1', 42], [6, 'X TKJ2', 49], [6, 'X TKJ3', 44], [6, 'X TKJ4', 8], [6, 'X TAV', 18],
          [7, 'X AP1', 50], [7, 'X AP2', 19], [7, 'X AP3', 13], [7, 'X AP4', 8], [7, 'X AP5', 4], [7, 'X AP6', 5], [7, 'X AK1', 56], [7, 'X AK2', 35], [7, 'X TKJ1', 18], [7, 'X TKJ2', 49], [7, 'X TKJ3', 44], [7, 'X TKJ4', 29], [7, 'X TAV', 26],
        ],
        N: 'istirahat 15.00-15.30',
      },
      Jumat: {
        W: {
          '1': '13.30-14.00',
          '2': '14.00-14.30',
          '3': '14.30-15.00',
          '4': '15.00-15.30',
          '5': '16.00-16.30',
          '6': '16.30-17.00',
        },
        R: [
          [1, 'X AP1', 48], [1, 'X AP2', 4], [1, 'X AP3', 11], [1, 'X AP4', 53], [1, 'X AP5', 12], [1, 'X AP6', 56], [1, 'X AK1', 27], [1, 'X AK2', 14], [1, 'X TKJ1', 30], [1, 'X TKJ2', 51], [1, 'X TKJ3', 36], [1, 'X TKJ4', 6], [1, 'X TAV', 9],
          [2, 'X AP1', 48], [2, 'X AP2', 4], [2, 'X AP3', 11], [2, 'X AP4', 53], [2, 'X AP5', 12], [2, 'X AP6', 56], [2, 'X AK1', 27], [2, 'X AK2', 14], [2, 'X TKJ1', 30], [2, 'X TKJ2', 51], [2, 'X TKJ3', 36], [2, 'X TKJ4', 6], [2, 'X TAV', 9],
          [3, 'X AP1', 4], [3, 'X AP2', 9], [3, 'X AP3', 48], [3, 'X AP4', 11], [3, 'X AP5', 8], [3, 'X AP6', 12], [3, 'X AK1', 14], [3, 'X AK2', 27], [3, 'X TKJ1', 49], [3, 'X TKJ2', 30], [3, 'X TKJ3', 6], [3, 'X TKJ4', 56], [3, 'X TAV', 42],
          [4, 'X AP1', 4], [4, 'X AP2', 9], [4, 'X AP3', 48], [4, 'X AP4', 11], [4, 'X AP5', 8], [4, 'X AP6', 12], [4, 'X AK1', 14], [4, 'X AK2', 27], [4, 'X TKJ1', 49], [4, 'X TKJ2', 30], [4, 'X TKJ3', 6], [4, 'X TKJ4', 56], [4, 'X TAV', 42],
          [5, 'X AP1', 9], [5, 'X AP2', 48], [5, 'X AP3', 6], [5, 'X AP4', 49], [5, 'X AP5', 56], [5, 'X AP6', 50], [5, 'X AK1', 8], [5, 'X AK2', 19], [5, 'X TKJ1', 51], [5, 'X TKJ2', 53], [5, 'X TKJ3', 11], [5, 'X TKJ4', 30], [5, 'X TAV', 32],
          [6, 'X AP1', 9], [6, 'X AP2', 48], [6, 'X AP3', 6], [6, 'X AP4', 49], [6, 'X AP5', 56], [6, 'X AP6', 50], [6, 'X AK1', 8], [6, 'X AK2', 19], [6, 'X TKJ1', 51], [6, 'X TKJ2', 53], [6, 'X TKJ3', 11], [6, 'X TKJ4', 30], [6, 'X TAV', 32],
        ],
        N: '13.00-13.30 Kegiatan Keagamaan | istirahat 15.30-16.00',
      },
    },
  };

  function getTodayIso() {
    var d = new Date();
    var pad = function (n) {
      return String(n).padStart(2, '0');
    };
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function getDayName(dateIso) {
    var d = new Date(dateIso + 'T00:00:00');
    if (Number.isNaN(d.getTime())) return '';
    return DAY_NAMES[d.getDay()] || '';
  }

  function getScheduleFor(shift, dateIso) {
    var day = getDayName(dateIso);
    return (SCHEDULES[shift] && SCHEDULES[shift][day]) || null;
  }

  function makeRowId(jam, kelas, kode) {
    return jam + '|' + kelas + '|' + kode;
  }

  function makeRecordKey(dateIso, shift) {
    return dateIso + '|' + shift;
  }

  function getRowsForDateShift(shift, dateIso, record) {
    var sched = getScheduleFor(shift, dateIso);
    if (!sched) return [];

    var autoPresent = record ? record.a !== 0 : true;

    return sched.R.map(function (entry) {
      var jam = entry[0];
      var kelas = entry[1];
      var kode = entry[2];
      var id = makeRowId(jam, kelas, kode);
      var cell = record && record.r ? record.r[id] : null;
      var resolvedStatus = (cell && cell.s) || (autoPresent ? 'Hadir' : '');
      return {
        jam: jam,
        w: sched.W[String(jam)] || '',
        kelas: kelas,
        kode: kode,
        guru: TEACHERS[String(kode)] || 'Guru #' + kode,
        s: resolvedStatus,
        j: (cell && cell.j) || '',
        k: (cell && cell.k) || '',
        p: (cell && cell.p) || '',
        id: id,
      };
    });
  }

  function getMonthSummary(records, monthPrefix) {
    var map = {};

    Object.keys(records).forEach(function (key) {
      var parts = key.split('|');
      var dateIso = parts[0];
      var shiftStr = parts[1];
      if (!dateIso || dateIso.slice(0, 7) !== monthPrefix) return;
      if (shiftStr !== 'PAGI' && shiftStr !== 'SIANG') return;

      var rows = getRowsForDateShift(shiftStr, dateIso, records[key]);
      rows.forEach(function (row) {
        if (!row.s) return;
        if (!map[row.kode]) {
          map[row.kode] = {
            kode: row.kode,
            name: row.guru,
            total: 0,
            Hadir: 0,
            Terlambat: 0,
            Izin: 0,
            Sakit: 0,
            Alpa: 0,
            Dinas: 0,
          };
        }
        var item = map[row.kode];
        if (ATTENDANCE_STATUSES.indexOf(row.s) !== -1) {
          item[row.s] += 1;
          item.total += 1;
        }
      });
    });

    return Object.keys(map)
      .map(function (k) {
        return map[k];
      })
      .sort(function (a, b) {
        return a.name.localeCompare(b.name, 'id');
      });
  }

  function isValidScriptUrl(url) {
    if (typeof url !== 'string') return false;
    var trimmed = url.trim();
    return (
      trimmed.indexOf('https://script.google.com/macros/s/') === 0 ||
      trimmed.indexOf('https://script.googleusercontent.com/') === 0
    );
  }

  // jamiewilson/form-to-google-sheets standard POST via FormData
  function submitFormDataToGoogleSheet(scriptUrl, formData) {
    var url = String(scriptUrl || '').trim();
    if (!isValidScriptUrl(url)) {
      return Promise.reject(
        new Error(
          'URL Web App Apps Script tidak valid. Harus diawali dengan https://script.google.com/macros/s/...'
        )
      );
    }

    return fetch(url, {
      method: 'POST',
      body: formData,
    }).then(function (response) {
      if (!response.ok) {
        throw new Error('Google Apps Script merespons status ' + response.status);
      }
      return response.text().then(function (text) {
        var parsed;
        try {
          parsed = JSON.parse(text);
        } catch (err) {
          throw new Error(
            'Respons Apps Script bukan JSON. Pastikan deployment Web App disetel "Who has access: Anyone" dan sudah menjalankan initialSetup().'
          );
        }
        if (parsed.result === 'error') {
          throw new Error(parsed.error || 'Apps Script mengembalikan error.');
        }
        return parsed;
      });
    });
  }

  function submitBatchRowsToGoogleSheet(scriptUrl, rows) {
    if (!rows || rows.length === 0) {
      return Promise.resolve({ result: 'success', rowsAdded: 0 });
    }
    var formData = new FormData();
    formData.append('Batch_JSON', JSON.stringify(rows));
    return submitFormDataToGoogleSheet(scriptUrl, formData);
  }

  function fetchRowsFromGoogleSheet(scriptUrl) {
    var url = String(scriptUrl || '').trim();
    if (!isValidScriptUrl(url)) {
      return Promise.reject(
        new Error('URL Web App Apps Script belum diisi atau tidak valid.')
      );
    }

    return fetch(url, { method: 'GET' })
      .then(function (response) {
        if (!response.ok) {
          throw new Error('Gagal membaca Google Sheets (status ' + response.status + ')');
        }
        return response.json();
      })
      .then(function (data) {
        if (data.result === 'error') {
          throw new Error(data.error || 'Gagal membaca data dari Apps Script.');
        }
        return Array.isArray(data.rows) ? data.rows : [];
      });
  }

  function downloadCsv(filename, rows) {
    var csvContent =
      '\ufeff' +
      rows
        .map(function (row) {
          return row
            .map(function (cell) {
              return '"' + String(cell == null ? '' : cell).replace(/"/g, '""') + '"';
            })
            .join(',');
        })
        .join('\r\n');

    var blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  function getStatusSelectClass(status) {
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

  function getStatusTextClass(status) {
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

  function getInitialShareUrl() {
    try {
      var url = new URL(window.location.href);
      if (url.hostname.indexOf('ais-dev-') === 0) {
        url.hostname = url.hostname.replace(/^ais-dev-/, 'ais-pre-');
        return url.origin + TARGET_PATH;
      }
      if (url.hostname.indexOf('.github.io') !== -1) {
        return url.origin + url.pathname;
      }
      return url.origin + TARGET_PATH;
    } catch (e) {
      return window.location.origin + TARGET_PATH;
    }
  }

  function loadInitialState() {
    var params = new URLSearchParams(window.location.search);
    var queryScript = (params.get('script') || '').trim();
    var validQueryScript = isValidScriptUrl(queryScript) ? queryScript : '';

    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        var cachedScript =
          typeof parsed.scriptUrl === 'string' && isValidScriptUrl(parsed.scriptUrl)
            ? parsed.scriptUrl
            : '';
        return {
          records: parsed.records && typeof parsed.records === 'object' ? parsed.records : {},
          changeLog: Array.isArray(parsed.changeLog) ? parsed.changeLog : [],
          scriptUrl: validQueryScript || cachedScript || DEFAULT_SCRIPT_URL,
          lastSubmittedAt: parsed.lastSubmittedAt || null,
        };
      }
    } catch (e) {
      // ignore storage errors
    }

    return {
      records: {},
      changeLog: [],
      scriptUrl: validQueryScript || DEFAULT_SCRIPT_URL,
      lastSubmittedAt: null,
    };
  }

  function resolveInitialTheme() {
    try {
      var saved = localStorage.getItem('amb_theme');
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
    } catch (e) {
      // ignore
    }
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  }

  var initialDark = resolveInitialTheme();
  document.documentElement.classList.toggle('dark', initialDark);

  function registerAlpineComponent() {
    if (!window.Alpine) return;

    window.Alpine.data('absensiApp', function () {
      var today = getTodayIso();
      var params = new URLSearchParams(window.location.search);
      var tabParam = params.get('tab');
      var shiftParam = params.get('shift');
      var dateParam = params.get('tanggal');

      var validTab =
        tabParam === 'form' ||
        tabParam === 'jadwal' ||
        tabParam === 'rekap' ||
        tabParam === 'sheets'
          ? tabParam
          : 'form';
      var validShift = shiftParam === 'SIANG' ? 'SIANG' : 'PAGI';
      var validDate =
        dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : today;

      var initialState = loadInitialState();

      return {
        activeTab: validTab,
        rekapSubView: 'harian',
        shift: validShift,
        dateIso: validDate,
        month: validDate.slice(0, 7),
        darkMode: initialDark,

        state: initialState,
        scriptUrlInput: initialState.scriptUrl,

        manualMode: false,
        selectedJam: 1,
        selectedKelas: '',
        manualKode: '1',
        manualWaktu: '07.30-08.00',
        formStatus: 'Hadir',
        formJamMasuk: '',
        formKeterangan: '',
        formPengganti: '',
        isSubmittingForm: false,
        formResult: null,

        query: '',
        jamFilter: 'ALL',
        statusFilter: 'ALL',
        isSendingBatch: false,

        isTesting: false,
        isLoadingSheetRows: false,
        sheetRows: null,
        copiedScript: false,
        copiedHeaders: false,
        appsScriptCode: JAMIEWILSON_APPS_SCRIPT_CODE,
        shareModalOpen: false,
        shareUrl: getInitialShareUrl(),
        includeScriptInShare: false,
        linkCopied: false,
        toast: null,
        toastType: 'info',
        _toastTimer: 0,
        alertBanner: null,
        _alertTimer: 0,

        statuses: ATTENDANCE_STATUSES,

        init: function () {
          var self = this;
          var isGithubPages = window.location.hostname.indexOf('.github.io') !== -1;
          if (
            !isGithubPages &&
            (window.location.pathname === '/' || window.location.pathname === '')
          ) {
            window.history.replaceState(
              null,
              '',
              TARGET_PATH + window.location.search + window.location.hash
            );
          }

          fetch('/api/public-info')
            .then(function (res) {
              var ct = res.headers.get('content-type') || '';
              return res.ok && ct.indexOf('application/json') !== -1 ? res.json() : null;
            })
            .then(function (info) {
              if (info && info.publicUrl) {
                self.shareUrl = info.publicUrl;
              }
            })
            .catch(function () {
              // static hosting fallback
            });

          this.syncFormScheduleSelection();
        },

        persistState: function () {
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
          } catch (e) {
            // ignore quota errors
          }
        },

        showToast: function (message, type) {
          var self = this;
          this.toast = message;
          this.toastType = type || 'info';
          if (this._toastTimer) {
            window.clearTimeout(this._toastTimer);
          }
          this._toastTimer = window.setTimeout(function () {
            self.toast = null;
          }, 3500);
        },

        showAlert: function (type, title, message) {
          var self = this;
          this.alertBanner = {
            type: type === 'error' ? 'error' : 'success',
            title: title,
            message: message,
          };
          if (this._alertTimer) {
            window.clearTimeout(this._alertTimer);
          }
          this._alertTimer = window.setTimeout(function () {
            self.alertBanner = null;
          }, 6000);
        },

        closeAlert: function () {
          this.alertBanner = null;
          if (this._alertTimer) {
            window.clearTimeout(this._alertTimer);
            this._alertTimer = 0;
          }
        },

        toggleDarkMode: function () {
          this.darkMode = !this.darkMode;
          document.documentElement.classList.toggle('dark', this.darkMode);
          try {
            localStorage.setItem('amb_theme', this.darkMode ? 'dark' : 'light');
          } catch (e) {
            // ignore
          }
        },

        get dayName() {
          return getDayName(this.dateIso);
        },

        get formattedDate() {
          return this.dateIso.split('-').reverse().join('/');
        },

        get recordKey() {
          return makeRecordKey(this.dateIso, this.shift);
        },

        get currentRecord() {
          return this.state.records[this.recordKey];
        },

        get guruPiket() {
          return (this.currentRecord && this.currentRecord.p) || '';
        },

        get autoPresent() {
          return this.currentRecord ? this.currentRecord.a !== 0 : true;
        },

        get currentSchedule() {
          return getScheduleFor(this.shift, this.dateIso);
        },

        get rows() {
          return getRowsForDateShift(this.shift, this.dateIso, this.currentRecord);
        },

        get stats() {
          var counts = {
            Hadir: 0,
            Terlambat: 0,
            Izin: 0,
            Sakit: 0,
            Alpa: 0,
            Dinas: 0,
          };
          var blank = 0;
          this.rows.forEach(function (r) {
            if (r.s && counts[r.s] !== undefined) {
              counts[r.s] += 1;
            } else {
              blank += 1;
            }
          });
          return {
            items: [
              { label: 'Total JP', value: this.rows.length },
            ]
              .concat(
                ATTENDANCE_STATUSES.map(function (st) {
                  return { label: st, value: counts[st] };
                })
              )
              .concat([{ label: 'Belum diisi', value: blank }]),
          };
        },

        get pendingLogs() {
          return this.state.changeLog.filter(function (item) {
            return !item.synced;
          });
        },

        get recentLogs() {
          return this.state.changeLog.slice().reverse().slice(0, 25);
        },

        get scriptConfigured() {
          return isValidScriptUrl(this.state.scriptUrl);
        },

        get isCustomScript() {
          return (
            isValidScriptUrl(this.state.scriptUrl) &&
            this.state.scriptUrl.trim() !== DEFAULT_SCRIPT_URL
          );
        },

        get effectiveShareUrl() {
          if (this.includeScriptInShare && this.isCustomScript) {
            try {
              var url = new URL(this.shareUrl);
              url.searchParams.set('script', this.state.scriptUrl.trim());
              return url.toString();
            } catch (e) {
              return this.shareUrl;
            }
          }
          return this.shareUrl;
        },

        get whatsappShareUrl() {
          return (
            'https://wa.me/?text=' +
            encodeURIComponent(
              'Link Absensi Guru Piket SMA/SMK Mulia Buana (buka di Chrome):\n' +
                this.effectiveShareUrl
            )
          );
        },

        get canNativeShare() {
          return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
        },

        get jamOptions() {
          if (!this.currentSchedule) return [];
          return Object.keys(this.currentSchedule.W)
            .map(Number)
            .sort(function (a, b) {
              return a - b;
            });
        },

        get classesForJam() {
          var self = this;
          if (!this.currentSchedule) return [];
          return this.currentSchedule.R.filter(function (item) {
            return item[0] === Number(self.selectedJam);
          }).map(function (item) {
            return {
              kelas: item[1],
              kode: item[2],
              guru: TEACHERS[String(item[2])] || 'Guru #' + item[2],
            };
          });
        },

        get allTeacherOptions() {
          return Object.keys(TEACHERS)
            .map(function (kode) {
              return { kode: Number(kode), name: TEACHERS[kode] };
            })
            .sort(function (a, b) {
              return a.kode - b.kode;
            });
        },

        get activeEntry() {
          var self = this;
          if (this.manualMode || !this.currentSchedule) {
            var k = Number(this.manualKode) || 0;
            return {
              jam: Number(this.selectedJam) || 1,
              waktu: this.manualWaktu,
              kelas: this.selectedKelas || 'Umum',
              kode: k,
              guru: TEACHERS[String(k)] || 'Guru',
            };
          }
          var found = null;
          this.classesForJam.forEach(function (c) {
            if (!found && c.kelas === self.selectedKelas) found = c;
          });
          return {
            jam: Number(this.selectedJam) || 1,
            waktu: this.currentSchedule.W[String(this.selectedJam)] || '',
            kelas: found ? found.kelas : '',
            kode: found ? found.kode : 0,
            guru: found ? found.guru : '',
          };
        },

        get jamPelajaranLabel() {
          return this.activeEntry.waktu
            ? 'Jam ke-' + this.activeEntry.jam + ' (' + this.activeEntry.waktu + ')'
            : 'Jam ke-' + this.activeEntry.jam;
        },

        get kelasMengajarLabel() {
          return this.activeEntry.guru
            ? this.activeEntry.kelas +
                ' — ' +
                this.activeEntry.guru +
                ' (Kode ' +
                this.activeEntry.kode +
                ')'
            : this.activeEntry.kelas;
        },

        get generatedRowId() {
          return (
            this.dateIso.replace(/-/g, '') +
            '-' +
            this.shift +
            '-J' +
            this.activeEntry.jam +
            '-' +
            this.activeEntry.kelas.replace(/\s+/g, '') +
            '-' +
            Date.now().toString(36)
          );
        },

        syncFormScheduleSelection: function () {
          var self = this;
          var jams = this.jamOptions;
          if (jams.length > 0 && jams.indexOf(Number(this.selectedJam)) === -1) {
            this.selectedJam = jams[0];
          }
          var classes = this.classesForJam;
          if (classes.length > 0) {
            var exists = classes.some(function (c) {
              return c.kelas === self.selectedKelas;
            });
            if (!exists) {
              this.selectedKelas = classes[0].kelas;
            }
          } else if (!this.manualMode) {
            this.selectedKelas = '';
          }
        },

        setDate: function (newDate) {
          if (!newDate) return;
          this.dateIso = newDate;
          this.month = newDate.slice(0, 7);
          this.syncFormScheduleSelection();
        },

        setShift: function (newShift) {
          this.shift = newShift;
          this.syncFormScheduleSelection();
        },

        setGuruPiket: function (name) {
          var existing = this.state.records[this.recordKey] || { p: '', a: 1, r: {} };
          var nextRecords = Object.assign({}, this.state.records);
          nextRecords[this.recordKey] = Object.assign({}, existing, {
            p: name,
            updatedAt: new Date().toISOString(),
          });
          this.state = Object.assign({}, this.state, { records: nextRecords });
          this.persistState();
        },

        setAutoPresent: function (val) {
          var existing = this.state.records[this.recordKey] || { p: '', a: 1, r: {} };
          var nextRecords = Object.assign({}, this.state.records);
          nextRecords[this.recordKey] = Object.assign({}, existing, {
            a: val === '0' ? 0 : 1,
            updatedAt: new Date().toISOString(),
          });
          this.state = Object.assign({}, this.state, { records: nextRecords });
          this.persistState();
        },

        submitForm: function (event) {
          var self = this;
          var form = event.target;
          var formData = new FormData(form);
          this.isSubmittingForm = true;
          this.formResult = null;

          if (this.scriptConfigured) {
            submitFormDataToGoogleSheet(this.state.scriptUrl, formData)
              .then(function (res) {
                var msg =
                  'Berhasil dikirim ke Google Sheets (Baris ke-' +
                  (res.row != null ? res.row : 'baru') +
                  ')';
                self.formResult = { type: 'success', message: msg };
                self.showAlert('success', 'Berhasil Terkirim', msg);
                self.showToast(msg, 'success');
                self.recordFormEntry(true);
                if (self.formStatus !== 'Hadir') {
                  self.formJamMasuk = '';
                  self.formKeterangan = '';
                  self.formPengganti = '';
                }
              })
              .catch(function (err) {
                var msg =
                  err && err.message
                    ? err.message
                    : 'Gagal mengirim ke Google Sheets';
                self.showAlert('error', 'Gagal Terkirim', msg);
                self.showToast(msg, 'error');
                self.formResult = {
                  type: 'error',
                  message: msg + ' Data tetap dicatat di riwayat lokal.',
                };
                self.recordFormEntry(false);
              })
              .finally(function () {
                self.isSubmittingForm = false;
              });
          } else {
            var msg =
              'URL Apps Script belum terpasang. Hubungkan di tab Pengaturan Sheets agar terkirim ke Google Sheets.';
            this.formResult = { type: 'error', message: msg };
            this.showAlert('error', 'Gagal Terkirim', msg);
            this.showToast(msg, 'error');
            this.recordFormEntry(false);
            if (this.formStatus !== 'Hadir') {
              this.formJamMasuk = '';
              this.formKeterangan = '';
              this.formPengganti = '';
            }
            this.isSubmittingForm = false;
          }
        },

        recordFormEntry: function (synced) {
          var entry = this.activeEntry;
          var key = makeRecordKey(this.dateIso, this.shift);
          var cellId = entry.jam + '|' + entry.kelas + '|' + entry.kode;
          var existingRec = this.state.records[key] || {
            p: this.guruPiket,
            a: 1,
            r: {},
          };

          var log = {
            id: Date.now() + '-' + Math.random().toString(36).slice(2, 8),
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
            synced: synced,
          };

          var nextCells = Object.assign({}, existingRec.r);
          nextCells[cellId] = {
            s: this.formStatus,
            j: log.jamMasuk,
            k: log.keterangan,
            p: log.pengganti,
          };

          var nextRecords = Object.assign({}, this.state.records);
          nextRecords[key] = Object.assign({}, existingRec, {
            p: this.guruPiket || existingRec.p,
            r: nextCells,
            updatedAt: new Date().toISOString(),
          });

          this.state = Object.assign({}, this.state, {
            records: nextRecords,
            changeLog: this.state.changeLog.concat([log]).slice(-2000),
            lastSubmittedAt: synced ? new Date().toISOString() : this.state.lastSubmittedAt,
          });
          this.persistState();
        },

        get uniqueJams() {
          var seen = {};
          var out = [];
          this.rows.forEach(function (r) {
            if (!seen[r.jam]) {
              seen[r.jam] = true;
              out.push(r.jam);
            }
          });
          return out.sort(function (a, b) {
            return a - b;
          });
        },

        get groupedJams() {
          var self = this;
          var q = this.query.trim().toLowerCase();
          var filtered = this.rows.filter(function (r) {
            if (self.jamFilter !== 'ALL' && String(r.jam) !== self.jamFilter) return false;
            if (self.statusFilter === 'TIDAK_HADIR' && (!r.s || r.s === 'Hadir')) {
              return false;
            }
            if (self.statusFilter === 'KOSONG' && r.s !== '') return false;
            if (
              self.statusFilter !== 'ALL' &&
              self.statusFilter !== 'TIDAK_HADIR' &&
              self.statusFilter !== 'KOSONG' &&
              r.s !== self.statusFilter
            ) {
              return false;
            }
            if (
              q &&
              (r.guru + ' ' + r.kelas + ' ' + r.kode).toLowerCase().indexOf(q) === -1
            ) {
              return false;
            }
            return true;
          });

          var groups = {};
          filtered.forEach(function (row) {
            if (!groups[row.jam]) groups[row.jam] = [];
            groups[row.jam].push(row);
          });

          return Object.keys(groups)
            .map(Number)
            .sort(function (a, b) {
              return a - b;
            })
            .map(function (jam) {
              return {
                jam: jam,
                waktu: groups[jam][0] ? groups[jam][0].w : '',
                items: groups[jam],
              };
            });
        },

        statusOptionsForJadwal: function () {
          return this.autoPresent
            ? ATTENDANCE_STATUSES.slice()
            : [''].concat(ATTENDANCE_STATUSES);
        },

        statusSelectClass: function (status) {
          return getStatusSelectClass(status);
        },

        statusTextClass: function (status) {
          return getStatusTextClass(status);
        },

        updateEntry: function (row, patch) {
          var existingRec = this.state.records[this.recordKey] || {
            p: '',
            a: 1,
            r: {},
          };
          var existingCell = (existingRec.r && existingRec.r[row.id]) || {};
          var nextCell = Object.assign({}, existingCell, patch);
          if (!nextCell.s) {
            nextCell.s = row.s || (this.autoPresent ? 'Hadir' : '');
          }

          var nextCells = Object.assign({}, existingRec.r);
          nextCells[row.id] = nextCell;

          var nextRecord = Object.assign({}, existingRec, {
            r: nextCells,
            updatedAt: new Date().toISOString(),
          });

          var log = {
            id: Date.now() + '-' + Math.random().toString(36).slice(2, 8),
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

          var nextRecords = Object.assign({}, this.state.records);
          nextRecords[this.recordKey] = nextRecord;

          this.state = Object.assign({}, this.state, {
            records: nextRecords,
            changeLog: this.state.changeLog.concat([log]).slice(-2000),
          });
          this.persistState();
          this.showToast('Perubahan dicatat (siap dikirim ke Sheets)');
        },

        applyAllForTeacher: function (sourceRow) {
          var self = this;
          var matchingRows = this.rows.filter(function (r) {
            return r.kode === sourceRow.kode;
          });
          var existingRec = this.state.records[this.recordKey] || {
            p: '',
            a: 1,
            r: {},
          };
          var srcCell = (existingRec.r && existingRec.r[sourceRow.id]) || {
            s: sourceRow.s,
            j: sourceRow.j,
            k: sourceRow.k,
            p: sourceRow.p,
          };
          var nextMap = Object.assign({}, existingRec.r);
          var logs = [];

          matchingRows.forEach(function (target) {
            nextMap[target.id] = Object.assign({}, srcCell);
            logs.push({
              id: Date.now() + '-' + Math.random().toString(36).slice(2, 8),
              timestamp: new Date().toISOString(),
              date: self.dateIso,
              dayName: self.dayName,
              shift: self.shift,
              jam: target.jam,
              timeRange: target.w,
              kelas: target.kelas,
              kode: target.kode,
              guru: target.guru,
              status: srcCell.s || (self.autoPresent ? 'Hadir' : 'Belum diisi'),
              jamMasuk: srcCell.j || '',
              keterangan: srcCell.k || '',
              pengganti: srcCell.p || '',
              guruPiket: existingRec.p,
              synced: false,
            });
          });

          var nextRecords = Object.assign({}, this.state.records);
          nextRecords[this.recordKey] = Object.assign({}, existingRec, {
            r: nextMap,
            updatedAt: new Date().toISOString(),
          });

          this.state = Object.assign({}, this.state, {
            records: nextRecords,
            changeLog: this.state.changeLog.concat(logs).slice(-2000),
          });
          this.persistState();
          this.showToast(
            'Diterapkan ke ' + matchingRows.length + ' jam mengajar ' + sourceRow.guru
          );
        },

        sendPendingToSheet: function () {
          var self = this;
          if (!this.scriptConfigured) {
            this.activeTab = 'sheets';
            this.showToast('Pasang URL Apps Script terlebih dahulu');
            return;
          }
          var pending = this.pendingLogs;
          if (pending.length === 0) return;

          this.isSendingBatch = true;
          var payloadRows = pending.map(function (log) {
            return {
              id: log.id,
              tanggal: log.date,
              shift: log.shift,
              guru_piket: log.guruPiket,
              jam_pelajaran: log.timeRange
                ? 'Jam ke-' + log.jam + ' (' + log.timeRange + ')'
                : 'Jam ke-' + log.jam,
              kelas_mengajar: log.kelas + ' — ' + log.guru + ' (Kode ' + log.kode + ')',
              status_kehadiran: log.status,
              jam_masuk: log.jamMasuk,
              keterangan: log.keterangan,
              guru_pengganti: log.pengganti,
            };
          });

          submitBatchRowsToGoogleSheet(this.state.scriptUrl, payloadRows)
            .then(function () {
              var sentIds = {};
              pending.forEach(function (l) {
                sentIds[l.id] = true;
              });
              self.state = Object.assign({}, self.state, {
                changeLog: self.state.changeLog.map(function (entry) {
                  return sentIds[entry.id]
                    ? Object.assign({}, entry, { synced: true })
                    : entry;
                }),
                lastSubmittedAt: new Date().toISOString(),
              });
              self.persistState();
              var okMsg = payloadRows.length + ' baris berhasil dikirim ke Google Sheets';
              self.showAlert('success', 'Berhasil Terkirim', okMsg);
              self.showToast(okMsg, 'success');
            })
            .catch(function (err) {
              var errMsg =
                err && err.message
                  ? err.message
                  : 'Gagal mengirim data ke Google Sheets';
              self.showAlert('error', 'Gagal Terkirim', errMsg);
              self.showToast(errMsg, 'error');
            })
            .finally(function () {
              self.isSendingBatch = false;
            });
        },

        get absentRows() {
          return this.rows.filter(function (r) {
            return r.s && r.s !== 'Hadir';
          });
        },

        get monthlySummary() {
          return getMonthSummary(this.state.records, this.month);
        },

        downloadDailyCsv: function () {
          var self = this;
          downloadCsv(
            'ketidakhadiran-' + this.dateIso + '-' + this.shift + '.csv',
            [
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
            ].concat(
              this.absentRows.map(function (r) {
                return [
                  self.dateIso,
                  self.shift,
                  r.jam,
                  r.w,
                  r.kelas,
                  r.kode,
                  r.guru,
                  r.s,
                  r.j,
                  r.k,
                  r.p,
                ];
              })
            )
          );
        },

        downloadMonthlyCsv: function () {
          downloadCsv(
            'rekap-bulanan-' + this.month + '.csv',
            [['Kode', 'Guru', 'Total JP'].concat(ATTENDANCE_STATUSES).concat(['Persentase Hadir'])].concat(
              this.monthlySummary.map(function (item) {
                return [item.kode, item.name, item.total]
                  .concat(
                    ATTENDANCE_STATUSES.map(function (st) {
                      return item[st];
                    })
                  )
                  .concat([
                    item.total > 0 ? Math.round((item.Hadir / item.total) * 100) + '%' : '0%',
                  ]);
              })
            )
          );
        },

        printRekap: function () {
          window.print();
        },

        saveScriptUrl: function () {
          var trimmed = this.scriptUrlInput.trim();
          this.state = Object.assign({}, this.state, { scriptUrl: trimmed });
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

        copyAppsScript: function () {
          var self = this;
          navigator.clipboard
            .writeText(JAMIEWILSON_APPS_SCRIPT_CODE)
            .then(function () {
              self.copiedScript = true;
              window.setTimeout(function () {
                self.copiedScript = false;
              }, 2000);
              self.showToast('Kode Apps Script berhasil disalin');
            })
            .catch(function () {
              self.showToast('Gagal menyalin otomatis. Pilih teks kode lalu Ctrl+C.');
            });
        },

        copyHeaders: function () {
          var self = this;
          navigator.clipboard
            .writeText(SHEET_HEADERS.join('\t'))
            .then(function () {
              self.copiedHeaders = true;
              window.setTimeout(function () {
                self.copiedHeaders = false;
              }, 2000);
              self.showToast('Header 11 kolom disalin (siap ditempel ke sel A1)');
            })
            .catch(function () {
              self.showToast('Gagal menyalin header.');
            });
        },

        testSheetPost: function () {
          var self = this;
          var target = this.scriptUrlInput.trim();
          if (!isValidScriptUrl(target)) {
            this.showToast(
              'Masukkan URL Web App Apps Script yang valid terlebih dahulu.'
            );
            return;
          }
          this.isTesting = true;
          this.state = Object.assign({}, this.state, { scriptUrl: target });
          this.persistState();

          var fd = new FormData();
          var todayDate = new Date().toISOString().split('T')[0];
          fd.append('id', 'TES-' + Date.now());
          fd.append('tanggal', todayDate);
          fd.append('shift', 'PAGI');
          fd.append('guru_piket', 'Admin');
          fd.append('jam_pelajaran', 'Jam ke-1 (07.30-08.00)');
          fd.append('kelas_mengajar', 'TES — Uji Koneksi Google Sheets');
          fd.append('status_kehadiran', 'Hadir');
          fd.append('jam_masuk', '');
          fd.append('keterangan', 'Uji koneksi jamiewilson/form-to-google-sheets');
          fd.append('guru_pengganti', '');

          submitFormDataToGoogleSheet(target, fd)
            .then(function (res) {
              var okMsg =
                'Tes berhasil! Baris ke-' +
                (res.row != null ? res.row : 'baru') +
                ' ditulis ke Google Sheets.';
              self.showAlert('success', 'Berhasil Terkirim', okMsg);
              self.showToast(okMsg, 'success');
            })
            .catch(function (err) {
              var errMsg = err && err.message ? err.message : 'Tes koneksi gagal';
              self.showAlert('error', 'Gagal Terkirim', errMsg);
              self.showToast(errMsg, 'error');
            })
            .finally(function () {
              self.isTesting = false;
            });
        },

        fetchSheetRows: function () {
          var self = this;
          var target = this.scriptUrlInput.trim();
          if (!isValidScriptUrl(target)) {
            this.showToast(
              'Masukkan URL Web App Apps Script yang valid terlebih dahulu.',
              'error'
            );
            return;
          }
          this.isLoadingSheetRows = true;
          fetchRowsFromGoogleSheet(target)
            .then(function (rows) {
              self.sheetRows = rows;
              var okMsg =
                'Berhasil memuat ' + rows.length + ' baris terbaru dari Google Sheets';
              self.showAlert('success', 'Berhasil Terhubung', okMsg);
              self.showToast(okMsg, 'success');
            })
            .catch(function (err) {
              var errMsg =
                err && err.message ? err.message : 'Gagal membaca Google Sheets';
              self.showAlert('error', 'Gagal Membaca Google Sheets', errMsg);
              self.showToast(errMsg, 'error');
            })
            .finally(function () {
              self.isLoadingSheetRows = false;
            });
        },

        copyShareLink: function () {
          var self = this;
          navigator.clipboard
            .writeText(this.effectiveShareUrl)
            .then(function () {
              self.linkCopied = true;
              window.setTimeout(function () {
                self.linkCopied = false;
              }, 2000);
              self.showToast('Link berhasil disalin');
            })
            .catch(function () {
              self.showToast('Salin link langsung dari kotak alamat');
            });
        },

        nativeShare: function () {
          if (!this.canNativeShare) return;
          navigator
            .share({
              title: 'Absensi Guru Piket SMA/SMK Mulia Buana',
              text: 'Silakan isi absensi guru piket langsung di Chrome:',
              url: this.effectiveShareUrl,
            })
            .catch(function () {
              // user cancelled
            });
        },
      };
    });
  }

  document.addEventListener('alpine:init', registerAlpineComponent);
  if (window.Alpine) {
    registerAlpineComponent();
  }
})();
