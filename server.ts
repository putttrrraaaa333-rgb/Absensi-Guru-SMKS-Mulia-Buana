import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import type {
  AttendanceStoreState,
  ChangeLogEntry,
  DayShiftRecord,
  SheetConfig,
} from './src/types/attendance.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, 'data');
const STORE_FILE = path.join(DATA_DIR, 'attendance-store.json');

const DEFAULT_STATE: AttendanceStoreState = {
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

function ensureStoreFile(): AttendanceStoreState {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(STORE_FILE)) {
      fs.writeFileSync(STORE_FILE, JSON.stringify(DEFAULT_STATE, null, 2), 'utf8');
      return structuredClone(DEFAULT_STATE);
    }
    const raw = fs.readFileSync(STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<AttendanceStoreState>;
    return {
      records: parsed.records && typeof parsed.records === 'object' ? parsed.records : {},
      changeLog: Array.isArray(parsed.changeLog) ? parsed.changeLog : [],
      sheetConfig: {
        spreadsheetId: parsed.sheetConfig?.spreadsheetId || '',
        spreadsheetUrl: parsed.sheetConfig?.spreadsheetUrl || '',
        spreadsheetTitle: parsed.sheetConfig?.spreadsheetTitle || '',
        lastSyncedAt: parsed.sheetConfig?.lastSyncedAt || null,
        lastSyncedBy: parsed.sheetConfig?.lastSyncedBy || null,
      },
    };
  } catch (err) {
    console.error('Failed to read store file, using defaults:', err);
    return structuredClone(DEFAULT_STATE);
  }
}

let store: AttendanceStoreState = ensureStoreFile();

function persistStore() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STORE_FILE, JSON.stringify(store, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to persist store file:', err);
  }
}

function resolvePublicOrigin(req: Request): string {
  const configured = (process.env.SHARED_APP_URL || process.env.APP_URL || '').trim();
  if (configured) {
    try {
      const parsed = new URL(configured);
      parsed.hostname = parsed.hostname.replace(/^ais-dev-/, 'ais-pre-');
      return parsed.origin;
    } catch {
      // fall through to request headers
    }
  }
  const proto =
    (req.headers['x-forwarded-proto'] as string | undefined)?.split(',')[0]?.trim() ||
    req.protocol ||
    'https';
  const rawHost =
    (req.headers['x-forwarded-host'] as string | undefined)?.split(',')[0]?.trim() ||
    req.get('host') ||
    'localhost:3000';
  const publicHost = rawHost.replace(/^ais-dev-/, 'ais-pre-');
  return `${proto}://${publicHost}`;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '2mb' }));

  app.get('/robots.txt', (req: Request, res: Response) => {
    const origin = resolvePublicOrigin(req);
    res.type('text/plain').send(
      `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`
    );
  });

  app.get('/sitemap.xml', (req: Request, res: Response) => {
    const origin = resolvePublicOrigin(req);
    const lastmod = new Date().toISOString().split('T')[0];
    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${origin}/absensigurusmksmuliabuana</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>${origin}/</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>daily</changefreq>
    <priority>0.8</priority>
  </url>
</urlset>`);
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', app: 'absensigurusmksmuliabuana' });
  });

  app.get('/api/public-info', (req: Request, res: Response) => {
    const publicOrigin = resolvePublicOrigin(req);
    res.json({
      publicOrigin,
      publicUrl: `${publicOrigin}/absensigurusmksmuliabuana`,
    });
  });

  app.get('/api/state', (_req: Request, res: Response) => {
    res.json(store);
  });

  app.post('/api/attendance/save', (req: Request, res: Response) => {
    const body = req.body as {
      recordKey?: string;
      record?: DayShiftRecord;
      logEntries?: ChangeLogEntry[];
    };

    if (
      !body ||
      typeof body.recordKey !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}\|(PAGI|SIANG)$/.test(body.recordKey) ||
      !body.record ||
      typeof body.record !== 'object'
    ) {
      res.status(400).json({ error: 'Format data absensi tidak valid.' });
      return;
    }

    const sanitizedRecord: DayShiftRecord = {
      p: String(body.record.p || '').slice(0, 120),
      a: body.record.a === 0 ? 0 : 1,
      r: body.record.r && typeof body.record.r === 'object' ? body.record.r : {},
      updatedAt: new Date().toISOString(),
    };

    store.records[body.recordKey] = sanitizedRecord;

    if (Array.isArray(body.logEntries) && body.logEntries.length > 0) {
      const validLogs = body.logEntries
        .filter((l) => l && typeof l.id === 'string' && typeof l.date === 'string')
        .map((l) => ({
          ...l,
          synced: false,
        }));
      store.changeLog.push(...validLogs);
      if (store.changeLog.length > 10000) {
        store.changeLog = store.changeLog.slice(-10000);
      }
    }

    persistStore();
    res.json(store);
  });

  app.post('/api/sheet-config', (req: Request, res: Response) => {
    const body = req.body as Partial<SheetConfig>;
    if (!body || typeof body.spreadsheetId !== 'string') {
      res.status(400).json({ error: 'Konfigurasi spreadsheet tidak valid.' });
      return;
    }

    store.sheetConfig = {
      spreadsheetId: body.spreadsheetId.trim().slice(0, 200),
      spreadsheetUrl: String(body.spreadsheetUrl || '').trim().slice(0, 400),
      spreadsheetTitle: String(body.spreadsheetTitle || '').trim().slice(0, 200),
      lastSyncedAt: body.lastSyncedAt ?? store.sheetConfig.lastSyncedAt,
      lastSyncedBy: body.lastSyncedBy ?? store.sheetConfig.lastSyncedBy,
    };

    persistStore();
    res.json(store);
  });

  app.post('/api/sync-complete', (req: Request, res: Response) => {
    const body = req.body as {
      syncedLogIds?: string[];
      syncedBy?: string;
    };

    const syncedSet = new Set(
      Array.isArray(body?.syncedLogIds) ? body.syncedLogIds : []
    );

    if (syncedSet.size > 0) {
      store.changeLog = store.changeLog.map((entry) =>
        syncedSet.has(entry.id) ? { ...entry, synced: true } : entry
      );
    }

    store.sheetConfig.lastSyncedAt = new Date().toISOString();
    store.sheetConfig.lastSyncedBy = String(body?.syncedBy || 'Pengguna').slice(
      0,
      120
    );

    persistStore();
    res.json(store);
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(
      `absensigurusmksmuliabuana server listening on http://0.0.0.0:${port}/absensigurusmksmuliabuana`
    );
  });
}

startServer();
