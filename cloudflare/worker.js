// API do blog e da agenda — Centro Clínico Conrado Almeida (Cloudflare Worker + D1)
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
    db.prepare("DELETE FROM login_attempts WHERE at < ?1 AND (ip NOT LIKE 'user:%' OR at < ?1 - 2700000)").bind(since),
    db.prepare('INSERT INTO login_attempts (ip, at) VALUES (?, ?)').bind(ip, Date.now())
  ]);
  const n = await db.prepare('SELECT COUNT(*) AS n FROM login_attempts WHERE ip = ?').bind(ip).first('n');
  if (n > 8) throw new HttpError(429, 'Muitas tentativas. Aguarde 15 minutos.');
  return () => db.prepare('DELETE FROM login_attempts WHERE ip = ?').bind(ip).run();
}
async function savePassword(db, password) {
  if (typeof password !== 'string' || password.length < 4 || password.length > 200) throw new HttpError(400, 'A senha precisa ter pelo menos 4 caracteres.');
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
// ---------------------------------------------------------------- Agenda de atendimentos
const STAFF_DAYS = 30;
const PERIODS = ['full', 'morning', 'afternoon'];
const todayISO = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
const plusDays = (iso, n) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const isDate = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(Date.parse(`${d}T00:00:00Z`)) && plusDays(d, 0) === d;
const bool = (r, ...ks) => { for (const k of ks) r[k] = !!r[k]; return r; };
const bumpAgenda = (db) => db.prepare("INSERT INTO settings (key, value) VALUES ('agenda_version', '1') ON CONFLICT(key) DO UPDATE SET value = CAST(value AS INTEGER) + 1");

async function staffOf(req, db) {
  const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const a = await db.prepare('SELECT a.username, a.can_edit_agenda, a.can_manage_professionals FROM staff_sessions s JOIN staff_accounts a ON a.username = s.username WHERE s.token_hash = ? AND s.expires_at > ? AND a.is_active = 1').bind(await sha256(token), Date.now()).first();
  return a && bool(a, 'can_edit_agenda', 'can_manage_professionals');
}
async function requireStaff(req, db, right) {
  const a = await staffOf(req, db);
  if (!a) throw new HttpError(401, 'Sessão expirada. Entre de novo.');
  if (right && !a[right]) throw new HttpError(403, 'Sua conta não tem permissão para esta ação.');
  return a;
}
async function newStaffSession(db, username) {
  const token = randomHex(32);
  await db.batch([
    db.prepare('DELETE FROM staff_sessions WHERE expires_at <= ?').bind(Date.now()),
    db.prepare('INSERT INTO staff_sessions (token_hash, username, expires_at) VALUES (?, ?, ?)').bind(await sha256(token), username, Date.now() + STAFF_DAYS * 864e5)
  ]);
  return { token };
}
function checkStaffPassword(pw) {
  if (typeof pw !== 'string' || pw.length < 4 || pw.length > 200) throw new HttpError(400, 'A senha precisa ter pelo menos 4 caracteres.');
}
// Senhas curtas são aceitas, então cada login também trava após 15 erros em 1 hora, venham de onde vierem.
async function limitAccount(db, username) {
  const key = `user:${username}`;
  const since = Date.now() - 60 * 60e3;
  const n = await db.prepare('SELECT COUNT(*) AS n FROM login_attempts WHERE ip = ? AND at > ?').bind(key, since).first('n');
  if (n >= 15) throw new HttpError(429, 'Muitas tentativas neste login. Aguarde 1 hora.');
  await db.prepare('INSERT INTO login_attempts (ip, at) VALUES (?, ?)').bind(key, Date.now()).run();
  return () => db.prepare('DELETE FROM login_attempts WHERE ip = ?').bind(key).run();
}
async function setStaffPassword(db, username, pw) {
  const salt = randomHex(16);
  await db.batch([
    db.prepare('UPDATE staff_accounts SET password = ?, setup_hash = NULL WHERE username = ?').bind(`${salt}:${await hashPassword(pw, salt)}`, username),
    db.prepare('DELETE FROM staff_sessions WHERE username = ?').bind(username)
  ]);
}
function cleanProfile(d) {
  const t = (v, max, label) => {
    const x = String(v ?? '').trim();
    if (x.length > max) throw new HttpError(400, `${label}: texto longo demais (máximo ${max} caracteres).`);
    return x;
  };
  const name = t(d.name, 120, 'Nome');
  if (name.length < 2) throw new HttpError(400, 'Informe o nome do profissional.');
  const photo = t(d.photo_url, 500, 'Foto') || null;
  if (photo && !/^(https:\/\/|assets\/)/.test(photo)) throw new HttpError(400, 'Endereço de foto inválido.');
  const list = d.exam_clinics ?? [];
  if (!Array.isArray(list) || list.length > 50) throw new HttpError(400, 'Lista de clínicas inválida (máximo 50).');
  const clinics = list.filter((c) => c && String(c.clinic_name || '').trim()).map((c) => ({
    clinic_name: t(c.clinic_name, 160, 'Clínica'), exams: t(c.exams, 1000, 'Exames'), phone: t(c.phone, 60, 'Telefone'), address: t(c.address, 300, 'Endereço'), notes: t(c.notes, 1000, 'Observações')
  }));
  return [name, t(d.specialty, 200, 'Especialidade'), photo, d.is_active === false ? 0 : 1, t(d.contact_phone, 60, 'Telefone'), t(d.notes, 4000, 'Observações'), JSON.stringify(clinics)];
}

async function agendaRoute(req, db, url, path, m) {
  if (path === '/agenda/version' && m === 'GET') return json({ version: (await getSetting(db, 'agenda_version')) || '0' });
  if (path === '/agenda/upcoming' && m === 'GET') {
    // Dias passados só para a recepção logada.
    const today = todayISO();
    let start = url.searchParams.get('start') || today;
    const end = url.searchParams.get('end') || '9999-12-31';
    if (start < today && !(await staffOf(req, db))) start = today;
    const q = await db.prepare('SELECT d.professional_id, d.attendance_date, d.period, p.name, p.specialty, p.photo_url, p.sort_order FROM attendance_days d JOIN professionals p ON p.id = d.professional_id WHERE p.is_active = 1 AND d.attendance_date >= ? AND d.attendance_date <= ? ORDER BY d.attendance_date, p.sort_order LIMIT 2000').bind(start, end).all();
    return json(q.results);
  }
  if (path === '/agenda/professionals' && m === 'GET') {
    const all = url.searchParams.get('all') === '1' && (await staffOf(req, db))?.can_manage_professionals;
    const q = await db.prepare(`SELECT id, name, specialty, photo_url, is_active, sort_order FROM professionals ${all ? '' : 'WHERE is_active = 1'} ORDER BY sort_order, name`).all();
    return json(q.results.map((r) => bool(r, 'is_active')));
  }
  if (path === '/agenda/login' && m === 'POST') {
    const clear = await limitAttempts(req, db);
    const { username, password } = await body(req);
    const user = String(username || '').trim().toLowerCase().slice(0, 32);
    const clearAccount = await limitAccount(db, user);
    const a = await db.prepare('SELECT password FROM staff_accounts WHERE username = ? AND is_active = 1').bind(user).first();
    const [salt, hash] = (a?.password || 'x:').split(':');
    if (!sameText(hash, await hashPassword(String(password || '').slice(0, 200), salt))) throw new HttpError(401, 'Usuário ou senha incorretos.');
    await clear();
    await clearAccount();
    return json(await newStaffSession(db, user));
  }
  // Primeiro acesso da recepção: link de uso único para a pessoa criar a senha.
  if (path === '/agenda/setup' && m === 'POST') {
    const clear = await limitAttempts(req, db);
    const { code, password } = await body(req);
    const a = await db.prepare('SELECT username FROM staff_accounts WHERE setup_hash = ? AND is_active = 1').bind(await sha256(String(code || ''))).first();
    if (!code || !a) throw new HttpError(403, 'Link de primeiro acesso inválido ou já usado.');
    checkStaffPassword(password);
    await setStaffPassword(db, a.username, password);
    await clear();
    return json(await newStaffSession(db, a.username));
  }
  if (path === '/agenda/me' && m === 'GET') return json(await requireStaff(req, db));
  if (path === '/agenda/password' && m === 'POST') {
    const a = await requireStaff(req, db);
    const { password } = await body(req);
    checkStaffPassword(password);
    await setStaffPassword(db, a.username, password);
    return json(await newStaffSession(db, a.username));
  }
  if (path === '/agenda/logout' && m === 'POST') {
    const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    await db.prepare('DELETE FROM staff_sessions WHERE token_hash = ?').bind(await sha256(token)).run();
    return json({ ok: true });
  }
  if (path === '/agenda/professionals' && m === 'POST') {
    await requireStaff(req, db, 'can_manage_professionals');
    const v = cleanProfile(await body(req));
    const [res] = await db.batch([
      db.prepare('INSERT INTO professionals (name, specialty, photo_url, is_active, contact_phone, notes, exam_clinics, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, (SELECT COALESCE(MAX(sort_order), 0) + 10 FROM professionals)) RETURNING id').bind(...v),
      bumpAgenda(db)
    ]);
    return json({ id: res.results[0].id }, 201);
  }
  const pro = path.match(/^\/agenda\/professionals\/(\d+)(\/days)?$/);
  if (pro) {
    const id = Number(pro[1]);
    const days = async () => (await db.prepare('SELECT attendance_date AS date, period FROM attendance_days WHERE professional_id = ? ORDER BY attendance_date').bind(id).all()).results;
    if (pro[2]) {
      await requireStaff(req, db, 'can_edit_agenda');
      if (m === 'GET') return json(await days());
      if (m === 'POST') {
        const b = await body(req);
        const add = b.add ?? [], remove = b.remove ?? [], periods = b.periods ?? {};
        if (!Array.isArray(add) || !Array.isArray(remove) || typeof periods !== 'object' || Array.isArray(periods)) throw new HttpError(400, 'Dados inválidos.');
        const changed = [...new Set([...add, ...Object.keys(periods)])];
        if (changed.length + remove.length > 1000) throw new HttpError(400, 'Muitas alterações de uma vez (máximo 1000).');
        if (![...changed, ...remove].every(isDate)) throw new HttpError(400, 'Data inválida.');
        if (!Object.values(periods).every((p) => PERIODS.includes(p))) throw new HttpError(400, 'Turno inválido (use dia todo, manhã ou tarde).');
        if (changed.some((d) => remove.includes(d))) throw new HttpError(400, 'A mesma data não pode ser incluída e removida ao mesmo tempo.');
        if (changed.length) {
          if (!(await db.prepare('SELECT 1 AS ok FROM professionals WHERE id = ? AND is_active = 1').bind(id).first())) throw new HttpError(404, 'Profissional não encontrado ou inativo.');
          const today = todayISO(), max = plusDays(today, 730);
          if (changed.some((d) => d < today || d > max)) throw new HttpError(400, 'Só é possível marcar datas de hoje até 2 anos à frente.');
        }
        const isNew = new Set(add);
        const put = changed.filter((d) => isNew.has(d)).map((d) => [d, periods[d] || 'full']);
        const upd = changed.filter((d) => !isNew.has(d)).map((d) => [d, periods[d]]);
        await db.batch([
          db.prepare('DELETE FROM attendance_days WHERE professional_id = ? AND attendance_date IN (SELECT value FROM json_each(?))').bind(id, JSON.stringify(remove)),
          db.prepare("INSERT INTO attendance_days (professional_id, attendance_date, period) SELECT ?, json_extract(value, '$[0]'), json_extract(value, '$[1]') FROM json_each(?) WHERE true ON CONFLICT(professional_id, attendance_date) DO UPDATE SET period = excluded.period").bind(id, JSON.stringify(put)),
          db.prepare("UPDATE attendance_days SET period = (SELECT json_extract(j.value, '$[1]') FROM json_each(?1) j WHERE json_extract(j.value, '$[0]') = attendance_date) WHERE professional_id = ?2 AND attendance_date IN (SELECT json_extract(j.value, '$[0]') FROM json_each(?1) j)").bind(JSON.stringify(upd), id),
          bumpAgenda(db)
        ]);
        return json(await days());
      }
    } else if (m === 'GET') {
      await requireStaff(req, db);
      const row = await db.prepare('SELECT id, name, specialty, photo_url, is_active, sort_order, contact_phone, notes, exam_clinics FROM professionals WHERE id = ?').bind(id).first();
      if (!row) throw new HttpError(404, 'Profissional não encontrado.');
      return json({ ...bool(row, 'is_active'), exam_clinics: JSON.parse(row.exam_clinics) });
    } else if (m === 'PATCH') {
      await requireStaff(req, db, 'can_manage_professionals');
      const v = cleanProfile(await body(req));
      const [res] = await db.batch([
        db.prepare('UPDATE professionals SET name = ?, specialty = ?, photo_url = ?, is_active = ?, contact_phone = ?, notes = ?, exam_clinics = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? RETURNING id').bind(...v, id),
        bumpAgenda(db)
      ]);
      if (!res.results.length) throw new HttpError(404, 'Profissional não encontrado.');
      return json({ id });
    } else if (m === 'DELETE') {
      await requireStaff(req, db, 'can_manage_professionals');
      await db.batch([
        db.prepare('DELETE FROM attendance_days WHERE professional_id = ?').bind(id),
        db.prepare('DELETE FROM professionals WHERE id = ?').bind(id),
        bumpAgenda(db)
      ]);
      return json({ ok: true });
    }
  }
  const photo = path.match(/^\/agenda\/photos\/([a-f0-9]{24}\.(?:webp|jpg|png))$/);
  if (photo && m === 'DELETE') {
    await requireStaff(req, db, 'can_manage_professionals');
    const like = `%/images/${photo[1]}`;
    await db.prepare('DELETE FROM images WHERE name = ?1 AND NOT EXISTS (SELECT 1 FROM professionals WHERE photo_url LIKE ?2) AND NOT EXISTS (SELECT 1 FROM posts WHERE cover_image LIKE ?2)').bind(photo[1], like).run();
    return json({ ok: true });
  }
  // Cópia inicial vinda do Supabase: só funciona com a agenda ainda vazia.
  if (path === '/agenda/import' && m === 'POST') {
    await requireStaff(req, db, 'can_manage_professionals');
    if (await db.prepare('SELECT 1 AS ok FROM professionals').first()) throw new HttpError(409, 'A agenda já tem dados.');
    const { professionals, days } = await body(req);
    if (!days.every((d) => isDate(d.date) && PERIODS.includes(d.period))) throw new HttpError(400, 'Dias inválidos.');
    await db.batch([
      ...professionals.map((p) => db.prepare('INSERT INTO professionals (name, specialty, photo_url, is_active, contact_phone, notes, exam_clinics, id, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(...cleanProfile(p), p.id, p.sort_order)),
      db.prepare("INSERT INTO attendance_days (professional_id, attendance_date, period) SELECT json_extract(value, '$.id'), json_extract(value, '$.date'), json_extract(value, '$.period') FROM json_each(?)").bind(JSON.stringify(days)),
      bumpAgenda(db)
    ]);
    return json({ professionals: professionals.length, days: days.length });
  }
  throw new HttpError(404, 'Não encontrado.');
}

const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });

async function route(req, env) {
  const db = env.DB;
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const m = req.method;
  if (path.startsWith('/agenda/')) return agendaRoute(req, db, url, path, m);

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
    if (!(await staffOf(req, db))?.can_manage_professionals) await requireAdmin(req, db);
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
