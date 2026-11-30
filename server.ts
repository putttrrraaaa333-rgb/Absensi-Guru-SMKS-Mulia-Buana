import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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
