import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { calculateWesternChart } from './engines/western.mjs';
import { calculateThaiChart } from './engines/thai.mjs';
import { drawTarot, TAROT_DECK_VERSION } from './engines/tarot.mjs';
import { getSwissEphemeris } from './engines/swiss.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
const publicDir = join(here, '../public');
const port = Number(process.env.PORT || 3000);

const status = {
  product: 'AnDao',
  channels: {
    line: { state: process.env.LINE_CHANNEL_ACCESS_TOKEN ? 'configured' : 'not_configured' },
    voice: { state: process.env.ELEVENLABS_API_KEY ? 'configured' : 'not_configured' },
  },
};

async function currentStatus() {
  let swissReady = false;
  let swissVersion = null;
  try {
    const swiss = await getSwissEphemeris();
    swissReady = true;
    swissVersion = swiss.version?.() || '3.00.00';
  } catch { /* status explains the missing optional runtime dependency */ }
  return {
    ...status,
    engines: {
      western: { state: swissReady ? 'ready' : 'dependency_required', label: 'Western chart engine', version: swissVersion },
      thai: { state: swissReady ? 'provisional' : 'dependency_required', label: 'Thai astrology engine', methodology: 'THAI_LAHIRI_V1', validationStatus: 'PROVISIONAL', version: swissVersion },
      tarot: { state: 'ready', label: 'Tarot draw engine', deckVersion: TAROT_DECK_VERSION },
    },
  };
}

async function readJson(req) {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 20_000) throw Object.assign(new Error('คำขอมีขนาดใหญ่เกินไป'), { statusCode: 413 });
  }
  try { return JSON.parse(body || '{}'); }
  catch { throw Object.assign(new Error('ข้อมูลคำขอไม่ถูกต้อง'), { statusCode: 400 }); }
}

async function handleEngineRoute(req, res, calculate) {
  try {
    const input = await readJson(req);
    json(res, 200, await calculate(input));
  } catch (error) {
    json(res, error.statusCode || 500, { error: error.statusCode ? error.message : 'การคำนวณไม่สำเร็จ', code: error.name || 'EngineError' });
  }
}

const json = (res, code, value) => {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(value));
};

const server = createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  if (req.method === 'GET' && url.pathname === '/api/health') return json(res, 200, { ok: true });
  if (req.method === 'GET' && url.pathname === '/api/status') return json(res, 200, await currentStatus());
  if (req.method === 'POST' && url.pathname === '/api/engines/tarot/draw') return handleEngineRoute(req, res, drawTarot);
  if (req.method === 'POST' && url.pathname === '/api/engines/western/chart') return handleEngineRoute(req, res, calculateWesternChart);
  if (req.method === 'POST' && url.pathname === '/api/engines/thai/chart') return handleEngineRoute(req, res, calculateThaiChart);
  if (req.method === 'POST' && url.pathname === '/api/readings') {
    let input;
    try {
      input = await readJson(req);
      if (!input.focus || !['general', 'love', 'career', 'finance'].includes(input.focus)) {
        return json(res, 400, { error: 'กรุณาเลือกหัวข้อที่ต้องการอ่าน' });
      }
    } catch (error) {
      return json(res, error.statusCode || 400, { error: error.message });
    }
    return json(res, 503, {
      error: 'ระบบคำนวณและตรวจสอบความพร้อมก่อนเปิดให้บริการ',
      blockers: ['western_engine_not_configured', 'tarot_engine_not_configured', 'thai_methodology_provisional'],
    });
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, { error: 'Method not allowed' });
  const requested = normalize(decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname)).replace(/^([.][.][/\\])+/, '');
  const file = join(publicDir, requested);
  if (!file.startsWith(publicDir)) return json(res, 403, { error: 'Forbidden' });
  try {
    const info = await stat(file);
    if (!info.isFile()) return json(res, 404, { error: 'Not found' });
    const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg' };
    res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' });
    if (req.method === 'HEAD') return res.end();
    res.end(await readFile(file));
  } catch {
    json(res, 404, { error: 'Not found' });
  }
});

server.listen(port, '127.0.0.1', () => console.log(`AnDao listening on http://localhost:${port}`));
