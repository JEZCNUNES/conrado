// API do blog — Centro Clínico Conrado Almeida (Cloudflare Worker + D1)
// Binding necessário: DB (banco D1 "conrado-blog"). Nenhuma senha fica neste arquivo.
const ORIGINS = ['https://clinicaconradoalmeida.com.br', 'https://www.clinicaconradoalmeida.com.br'];
const SESSION_DAYS = 7;
const MAX_IMAGE = 1_500_000;
const ITERATIONS = 30_000;
const FIELDS = ['title', 'category', 'published_at', 'read_time', 'cover_image', 'excerpt', 'tldr', 'content', 'author_name', 'author_role', 'author_avatar'];
const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const randomHex = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha256 = async (t) => hex(await crypto.subtle.digest('SHA-256', enc.encode(t)));

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

async function hashPassword(password, salt) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: ITERATIONS }, key, 256));
}
function sameText(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
const getSetting = (db, key) => db.prepare('SELECT value FROM settings WHERE key = ?').bind(key).first('value');

async function isAdmin(req, db) {
  const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return false;
  return !!(await db.prepare('SELECT 1 AS ok FROM sessions WHERE token_hash = ? AND expires_at > ?').bind(await sha256(token), Date.now()).first());
}
async function requireAdmin(req, db) {
  if (!(await isAdmin(req, db))) throw new HttpError(401, 'Sessão expirada. Entre de novo.');
}
async function newSession(db) {
  const token = randomHex(32);
  await db.batch([
    db.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(Date.now()),
    db.prepare('INSERT INTO sessions (token_hash, expires_at) VALUES (?, ?)').bind(await sha256(token), Date.now() + SESSION_DAYS * 864e5)
  ]);
  return { token };
}
// No máximo 8 tentativas de senha por endereço a cada 15 minutos.
async function limitAttempts(req, db) {
  const ip = req.headers.get('CF-Connecting-IP') || 'local';
  const since = Date.now() - 15 * 60e3;
  await db.batch([
    db.prepare('DELETE FROM login_attempts WHERE at < ?').bind(since),
    db.prepare('INSERT INTO login_attempts (ip, at) VALUES (?, ?)').bind(ip, Date.now())
  ]);
  const n = await db.prepare('SELECT COUNT(*) AS n FROM login_attempts WHERE ip = ?').bind(ip).first('n');
  if (n > 8) throw new HttpError(429, 'Muitas tentativas. Aguarde 15 minutos.');
  return () => db.prepare('DELETE FROM login_attempts WHERE ip = ?').bind(ip).run();
}
async function savePassword(db, password) {
  if (typeof password !== 'string' || password.length < 10 || password.length > 200) throw new HttpError(400, 'A senha precisa ter pelo menos 10 caracteres.');
  const salt = randomHex(16);
  const value = `${salt}:${await hashPassword(password, salt)}`;
  await db.batch([
    db.prepare("INSERT INTO settings (key, value) VALUES ('password', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(value),
    db.prepare("DELETE FROM settings WHERE key = 'setup_hash'"),
    db.prepare('DELETE FROM sessions')
  ]);
}
async function body(req) {
  try { const b = await req.json(); if (b && typeof b === 'object') return b; } catch { /* inválido */ }
  throw new HttpError(400, 'Dados inválidos.');
}
function cleanPost(data) {
  const out = {};
  for (const f of FIELDS) if (data[f] !== undefined) out[f] = String(data[f] ?? '');
  if (out.title !== undefined && !out.title.trim()) throw new HttpError(400, 'Informe o título.');
  if (out.published_at !== undefined) {
    const d = new Date(out.published_at);
    if (isNaN(d)) throw new HttpError(400, 'Data de publicação inválida.');
    out.published_at = d.toISOString();
  }
  if (out.cover_image && !/^(https:\/\/|assets\/|imgs\/)/.test(out.cover_image)) throw new HttpError(400, 'Endereço da capa inválido.');
  if ((out.content || '').length > 500_000) throw new HttpError(413, 'Texto grande demais.');
  return out;
}
const slugify = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-').slice(0, 150) || 'artigo';
async function freeSlug(db, wanted) {
  const base = slugify(wanted);
  for (let i = 1; ; i++) {
    const s = i === 1 ? base : `${base}-${i}`;
    if (!(await db.prepare('SELECT 1 AS ok FROM posts WHERE slug = ?').bind(s).first())) return s;
  }
}
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });

async function route(req, env) {
  const db = env.DB;
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const m = req.method;

  if (path === '/posts' && m === 'GET') {
    // Agendados só aparecem para quem está logado.
    const q = (await isAdmin(req, db))
      ? db.prepare('SELECT * FROM posts ORDER BY id DESC')
      : db.prepare('SELECT * FROM posts WHERE published_at <= ? ORDER BY id DESC').bind(new Date().toISOString());
    return json((await q.all()).results);
  }
  if (path === '/posts' && m === 'POST') {
    await requireAdmin(req, db);
    const raw = await body(req);
    const p = cleanPost(raw);
    if (!p.title) throw new HttpError(400, 'Informe o título.');
    p.published_at ||= new Date().toISOString();
    p.slug = await freeSlug(db, raw.slug || p.title);
    const cols = Object.keys(p);
    const row = await db.prepare(`INSERT INTO posts (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')}) RETURNING *`).bind(...Object.values(p)).first();
    return json(row, 201);
  }
  const one = path.match(/^\/posts\/(\d+)$/);
  if (one && m === 'PATCH') {
    await requireAdmin(req, db);
    const p = cleanPost(await body(req)); // o endereço (slug) não muda na edição
    const cols = Object.keys(p);
    if (!cols.length) throw new HttpError(400, 'Nada para salvar.');
    const row = await db.prepare(`UPDATE posts SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE id = ? RETURNING *`).bind(...Object.values(p), Number(one[1])).first();
    if (!row) throw new HttpError(404, 'Artigo não encontrado.');
    return json(row);
  }
  if (one && m === 'DELETE') {
    await requireAdmin(req, db);
    await db.prepare('DELETE FROM posts WHERE id = ?').bind(Number(one[1])).run();
    return json({ ok: true });
  }

  if (path === '/images' && m === 'POST') {
    await requireAdmin(req, db);
    const type = (req.headers.get('Content-Type') || '').split(';')[0];
    if (!['image/webp', 'image/jpeg', 'image/png'].includes(type)) throw new HttpError(415, 'Envie uma imagem WebP, JPG ou PNG.');
    if (Number(req.headers.get('Content-Length')) > MAX_IMAGE) throw new HttpError(413, 'Imagem grande demais (máximo 1,5 MB).');
    const data = await req.arrayBuffer();
    if (!data.byteLength || data.byteLength > MAX_IMAGE) throw new HttpError(413, 'Imagem vazia ou grande demais (máximo 1,5 MB).');
    const name = `${randomHex(12)}.${type.split('/')[1].replace('jpeg', 'jpg')}`;
    await db.prepare('INSERT INTO images (name, type, data) VALUES (?, ?, ?)').bind(name, type, data).run();
    return json({ url: `${url.origin}/images/${name}`, name }, 201);
  }
  const img = path.match(/^\/images\/([a-f0-9]{24}\.(?:webp|jpg|png))$/);
  if (img && m === 'GET') {
    const row = await db.prepare('SELECT type, data FROM images WHERE name = ?').bind(img[1]).first();
    if (!row) throw new HttpError(404, 'Imagem não encontrada.');
    return new Response(new Uint8Array(row.data), { headers: { 'Content-Type': row.type, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' } });
  }

  if (path === '/login' && m === 'POST') {
    const clear = await limitAttempts(req, db);
    const { password } = await body(req);
    const saved = await getSetting(db, 'password');
    if (!saved) throw new HttpError(409, 'A senha do painel ainda não foi criada. Use o link de primeiro acesso.');
    const [salt, hash] = saved.split(':');
    if (!sameText(hash, await hashPassword(String(password || '').slice(0, 200), salt))) throw new HttpError(401, 'Senha incorreta.');
    await clear();
    return json(await newSession(db));
  }
  // Primeiro acesso: o código só funciona uma vez, para a pessoa criar a própria senha.
  if (path === '/setup' && m === 'POST') {
    const clear = await limitAttempts(req, db);
    const { code, password } = await body(req);
    const saved = await getSetting(db, 'setup_hash');
    if (!saved || !sameText(saved, await sha256(String(code || '')))) throw new HttpError(403, 'Link de primeiro acesso inválido ou já usado.');
    await savePassword(db, password);
    await clear();
    return json(await newSession(db));
  }
  if (path === '/session' && m === 'GET') {
    await requireAdmin(req, db);
    return json({ ok: true });
  }
  if (path === '/logout' && m === 'POST') {
    const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(token)).run();
    return json({ ok: true });
  }
  throw new HttpError(404, 'Não encontrado.');
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin');
    const allowed = ORIGINS.includes(origin) || (env.DEV_ORIGIN && origin === env.DEV_ORIGIN);
    const open = req.method === 'GET' && new URL(req.url).pathname.startsWith('/images/');
    let res;
    if (req.method === 'OPTIONS') res = new Response(null, { status: 204 });
    else {
      try { res = await route(req, env); } catch (e) {
        if (!(e instanceof HttpError)) console.error(e);
        res = json({ error: e instanceof HttpError ? e.message : 'Erro no servidor. Tente de novo.' }, e instanceof HttpError ? e.status : 500);
      }
    }
    if (open) res.headers.set('Access-Control-Allow-Origin', '*');
    else if (allowed) {
      res.headers.set('Access-Control-Allow-Origin', origin);
      res.headers.set('Vary', 'Origin');
      res.headers.set('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
      res.headers.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
      res.headers.set('Access-Control-Max-Age', '86400');
    }
    return res;
  }
};
