import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as engine from './src/engine.js';
import { reportMd } from './src/report.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const pub = path.join(root, 'public');
if (process.argv.includes('--mock')) process.env.MOCK_LLM = '1';
const PORT = Number(process.env.PORT || 3000);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };

const send = (res, code, body, type = 'application/json; charset=utf-8', extra = {}) => {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', ...extra });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
};
const readBody = (req) => new Promise((resolve, reject) => {
  let n = 0; const chunks = [];
  req.on('data', (c) => { n += c.length; if (n > 1_000_000) { reject(Object.assign(new Error('内容太大'), { status: 413 })); req.destroy(); } else chunks.push(c); });
  req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch { reject(Object.assign(new Error('请求格式不对'), { status: 400 })); } });
});

async function api(req, res, url) {
  const m = url.pathname.match(/^\/api\/sessions(?:\/([\w-]+)(?:\/(\w+(?:\.\w+)?))?)?$/);
  if (!m) return send(res, 404, { error: '没有这个接口' });
  const [, id, act] = m;
  if (req.method === 'POST' && !id) {
    const sid = engine.createSession(await readBody(req));
    engine.runPrep(sid).catch((e) => console.error('备题失败', e)); // 后台跑，前端轮询进度
    return send(res, 200, { id: sid });
  }
  if (req.method === 'GET' && id && !act) return send(res, 200, engine.publicView(id));
  if (req.method === 'GET' && act === 'report.md') {
    const { session, report } = engine.getReportData(id);
    return send(res, 200, reportMd(session, report), 'text/markdown; charset=utf-8', { 'Content-Disposition': `attachment; filename="report-${id}.md"` });
  }
  if (req.method === 'POST' && act === 'release') { await engine.submitRelease(id, await readBody(req)); return send(res, 200, engine.publicView(id)); }
  if (req.method === 'POST' && act === 'followup') { engine.submitFollowup(id, (await readBody(req)).answers); return send(res, 200, engine.publicView(id)); }
  if (req.method === 'POST' && act === 'next') {
    const st = engine.nextRound(id);
    if (st === 'judging') engine.runJudge(id).catch((e) => console.error('评分失败', e));
    return send(res, 200, engine.publicView(id));
  }
  return send(res, 404, { error: '没有这个接口' });
}

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    const rel = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname.slice(1));
    const file = path.resolve(pub, rel);
    if (!file.startsWith(pub + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return send(res, 404, '404', 'text/plain');
    send(res, 200, fs.readFileSync(file), MIME[path.extname(file)] || 'application/octet-stream');
  } catch (e) {
    send(res, e.status || 500, { error: e.message });
  }
}).listen(PORT, '127.0.0.1', () => console.log(`学习效果检测 MVP：http://localhost:${PORT}${process.env.MOCK_LLM === '1' ? '（假数据模式）' : ''}`));
