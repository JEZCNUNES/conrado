// Gerador de artes de divulgação "Atendimentos da semana" (stories 1080×1920).
// Segue o padrão das artes da clínica: fundo claro, logo, título, até 6
// profissionais por arte com foto, nome, especialidade, ícone e datas.
import { todayISO, addDaysISO, weekdayOf, dayMonthLabel, normalize, initials, safePhotoUrl, h, avatar, debounce } from './utils.js?v=20261208c';

const W = 1080, H = 1920;
const TEAL = '#1fa4a9', TEAL_DARK = '#17827e', INK = '#2f3436';
const PER_ART = 6;
const ICON_KEY = 'conrado-arte-icones';

// ---------------------------------------------------------------- Ícones (traço branco, grade 24×24)
export const ICONS = {
  dente:       { label: 'Dente',                path: 'M7.5 3.5c-2.6 0-4 2-4 4.4 0 2 .9 3.4 1.4 5.5.6 2.6.8 7.6 2.6 7.6 1.7 0 1.6-5 3.1-5h2.8c1.5 0 1.4 5 3.1 5 1.8 0 2-5 2.6-7.6.5-2.1 1.4-3.5 1.4-5.5 0-2.4-1.4-4.4-4-4.4-1.9 0-2.7 1-4.5 1s-2.6-1-4.5-1z' },
  aparelho:    { label: 'Aparelho (ortodontia)', path: 'M7.5 3.5c-2.6 0-4 2-4 4.4 0 2 .9 3.4 1.4 5.5.6 2.6.8 7.6 2.6 7.6 1.7 0 1.6-5 3.1-5h2.8c1.5 0 1.4 5 3.1 5 1.8 0 2-5 2.6-7.6.5-2.1 1.4-3.5 1.4-5.5 0-2.4-1.4-4.4-4-4.4-1.9 0-2.7 1-4.5 1s-2.6-1-4.5-1z M3.8 10h16.4 M10 8.5h4v3h-4z' },
  implante:    { label: 'Implante / prótese',   path: 'M6.5 3h11c1.6 0 2.3 1.4 1.7 2.9L17.8 9.5H6.2L4.8 5.9C4.2 4.4 4.9 3 6.5 3z M8 12.5h8 M8.8 15.5h6.4 M9.6 18.5h4.8 M12 9.5v12' },
  radiologia:  { label: 'Radiologia',           path: 'M3 4h18v12H3z M8 20.5h8 M12 16v4.5 M10 7.2c-1 0-1.6.8-1.6 1.8 0 1.5.8 4.3 1.6 4.3.7 0 .7-2 2-2s1.3 2 2 2c.8 0 1.6-2.8 1.6-4.3 0-1-.6-1.8-1.6-1.8-.8 0-1.2.4-2 .4s-1.2-.4-2-.4z' },
  cerebro:     { label: 'Cérebro (psicologia)', path: 'M12 4.5v15 M12 5.5a3 3 0 0 0-5.2 1A3 3 0 0 0 4 10.3a3 3 0 0 0 .4 4.9A3 3 0 0 0 7.5 19a3 3 0 0 0 4.5.8 M12 5.5a3 3 0 0 1 5.2 1 3 3 0 0 1 2.8 3.8 3 3 0 0 1-.4 4.9 3 3 0 0 1-3.1 3.8 3 3 0 0 1-4.5.8 M8 10.5c1.2 0 2 .8 2 2 M16 10.5c-1.2 0-2 .8-2 2' },
  gota:        { label: 'Gota (dermatologia)',  path: 'M11 3.5s-6 6.8-6 10.8a6 6 0 0 0 12 0c0-4-6-10.8-6-10.8z M8.3 14.5a2.8 2.8 0 0 0 2.7 2.7 M19 3v4 M17 5h4' },
  brilho:      { label: 'Brilho (estética)',    path: 'M11 3l1.9 5.3L18 10l-5.1 1.8L11 17l-1.9-5.2L4 10l5.1-1.7z M18.5 14.5l.9 2.3 2.1.9-2.1.8-.9 2.3-.8-2.3-2.2-.8 2.2-.9z' },
  pulmao:      { label: 'Pulmão',               path: 'M12 3v8.5 M12 11.5l-2.8 2 M12 11.5l2.8 2 M9.2 7C6.3 7 4 12 4 17.2c0 2 1 3.3 3 3.3s3.2-1.2 3.2-3.2V9.5 M14.8 7C17.7 7 20 12 20 17.2c0 2-1 3.3-3 3.3s-3.2-1.2-3.2-3.2V9.5' },
  coracao:     { label: 'Coração',              path: 'M12 20.5s-8.5-5.2-8.5-11.2A4.6 4.6 0 0 1 12 6.6a4.6 4.6 0 0 1 8.5 2.7c0 6-8.5 11.2-8.5 11.2z M7 11.5h2.5l1.2-2.2 2 4.4 1.3-2.2H17' },
  osso:        { label: 'Osso (ortopedia)',     path: 'M8.2 4.2a2.3 2.3 0 0 0-3.9 1.9 2.3 2.3 0 0 0 1.9 3.9l7.8 7.8a2.3 2.3 0 0 0 3.9 1.9 2.3 2.3 0 0 0 1.9-3.9 2.3 2.3 0 0 0-1.9-3.9L10.1 6.1a2.3 2.3 0 0 0-1.9-1.9z' },
  crianca:     { label: 'Criança (pediatria)',  path: 'M12 20.5a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15z M9.3 12.2h.01 M14.7 12.2h.01 M9.6 15.3a3 3 0 0 0 4.8 0 M12 5.5c0-1.4.9-2.2 2.2-2.2' },
  maca:        { label: 'Maçã (nutrição)',      path: 'M12 7.3c-2-1.8-7-1.5-7 4.2 0 5 3 9.5 5 9.5 1 0 1.4-.5 2-.5s1 .5 2 .5c2 0 5-4.5 5-9.5 0-5.7-5-6-7-4.2z M12 7.3c0-2 1-3.8 3-4.3' },
  olho:        { label: 'Olho (oftalmologia)',  path: 'M2.5 12s3.8-6.5 9.5-6.5S21.5 12 21.5 12 17.7 18.5 12 18.5 2.5 12 2.5 12z M14.8 12a2.8 2.8 0 1 1-5.6 0 2.8 2.8 0 0 1 5.6 0z' },
  feminino:    { label: 'Saúde da mulher',      path: 'M12 13.5a4.8 4.8 0 1 0 0-9.6 4.8 4.8 0 0 0 0 9.6z M12 13.5v7.5 M8.8 17.8h6.4' },
  folha:       { label: 'Folha (integrativa)',  path: 'M5 19.5C5 10.5 11 5 20 5c0 9-5.5 15-14.5 15 M5 19.5l8.5-8.5' },
  frasco:      { label: 'Frasco (exames/endócrino)', path: 'M9 3.5h6 M10.2 3.5v6L5.4 18a2 2 0 0 0 1.8 3h9.6a2 2 0 0 0 1.8-3l-4.8-8.5v-6 M7.6 15h8.8' },
  estetoscopio:{ label: 'Estetoscópio (geral)', path: 'M6 3.5v5a4 4 0 0 0 8 0v-5 M10 12.5v2.5a5 5 0 0 0 10 0v-2 M21.8 11a1.8 1.8 0 1 1-3.6 0 1.8 1.8 0 0 1 3.6 0z' }
};

const RULES = [
  [/ortodon/, 'aparelho'], [/protese|implant/, 'implante'], [/radiolog|imaginolog/, 'radiologia'],
  [/odonto|dentist|dentis|dental/, 'dente'], [/dermat/, 'gota'], [/estetic|pele/, 'brilho'],
  [/psic|neuro|psiquiat|aba\b/, 'cerebro'], [/pneumo/, 'pulmao'], [/cardio/, 'coracao'],
  [/ortoped|traumat/, 'osso'], [/pediat/, 'crianca'], [/nutri/, 'maca'], [/oftalm/, 'olho'],
  [/ginec|obstet|mulher/, 'feminino'], [/integrativ/, 'folha'], [/endocr|biomed|exame/, 'frasco']
];
export function iconFor(specialty) {
  const s = normalize(specialty);
  for (const [re, key] of RULES) if (re.test(s)) return key;
  return 'estetoscopio';
}

// ---------------------------------------------------------------- Semana e ordem
export function weekStartOf(iso) { return addDaysISO(iso, -((weekdayOf(iso) + 6) % 7)); } // segunda
const sortName = (n) => normalize(n).replace(/^(dra?|dr)\.?\s+/, '');

/** Agrupa por profissional e ordena: quem atende todos os dias (seg–sex) primeiro, em ordem
 *  alfabética; depois pela primeira data da semana e, no empate, alfabética. */
export function buildRows(items, weekStart) {
  const weekdays = [0, 1, 2, 3, 4].map((i) => addDaysISO(weekStart, i));
  const m = new Map();
  for (const it of items) {
    if (!m.has(it.professional_id)) m.set(it.professional_id, { ...it, dates: [] });
    m.get(it.professional_id).dates.push({ d: it.attendance_date, p: it.period || 'full' });
  }
  const rows = [...m.values()];
  for (const r of rows) {
    r.dates.sort((a, b) => a.d.localeCompare(b.d));
    const set = new Set(r.dates.map((x) => x.d));
    r.everyDay = weekdays.every((d) => set.has(d));
  }
  return rows.sort((a, b) =>
    (b.everyDay - a.everyDay)
    || (a.everyDay ? 0 : a.dates[0].d.localeCompare(b.dates[0].d))
    || sortName(a.name).localeCompare(sortName(b.name), 'pt-BR'));
}

/** Texto das datas no padrão das artes: "02/12", "02/12 e 04/12", "30/11 a 02/12", "TODOS OS DIAS". */
export function dateLabel(row) {
  const ds = row.dates.map((x) => x.d);
  const halves = new Set(row.dates.map((x) => x.p));
  let sub = '';
  if (halves.size === 1 && halves.has('afternoon')) sub = 'À TARDE';
  else if (halves.size === 1 && halves.has('morning')) sub = 'PELA MANHÃ';
  else if (halves.has('morning') || halves.has('afternoon')) sub = 'VER TURNOS';
  if (row.everyDay) return { small: 'TODOS OS', lines: ['DIAS'], sub };
  const consecutive = ds.every((d, i) => i === 0 || addDaysISO(ds[i - 1], 1) === d);
  if (ds.length === 1) return { lines: [dayMonthLabel(ds[0])], sub };
  if (ds.length === 2) return { lines: [`${dayMonthLabel(ds[0])} e`, dayMonthLabel(ds[1])], sub };
  if (consecutive) return { lines: [`${dayMonthLabel(ds[0])} a`, dayMonthLabel(ds[ds.length - 1])], sub };
  const sameMonth = ds.every((d) => d.slice(5, 7) === ds[0].slice(5, 7));
  const parts = ds.map((d, i) => (sameMonth && i < ds.length - 1 ? d.slice(8) : dayMonthLabel(d)));
  const half = Math.ceil(parts.length / 2);
  return { lines: [`${parts.slice(0, half).join(', ')}${half < parts.length ? ',' : ''}`, parts.slice(half).join(', ').replace(/, ([^,]*)$/, ' e $1')], sub };
}

// ---------------------------------------------------------------- Desenho
const imgCache = new Map();
function loadImage(src) {
  if (!src) return Promise.resolve(null);
  if (!imgCache.has(src)) {
    imgCache.set(src, new Promise((resolve) => {
      const img = new Image();
      if (/^https:/.test(src)) img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    }));
  }
  return imgCache.get(src);
}

function spaced(ctx, px) { if ('letterSpacing' in ctx) ctx.letterSpacing = `${px}px`; }

function fitFont(ctx, text, weight, size, family, maxW, min = 18) {
  let s = size;
  do { ctx.font = `${weight} ${s}px ${family}`; if (ctx.measureText(text).width <= maxW) break; s -= 1; } while (s > min);
  return s;
}

function drawBackground(ctx) {
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#a3d2ce'); g.addColorStop(0.3, '#eef8f7'); g.addColorStop(0.55, '#ffffff'); g.addColorStop(0.8, '#e9f5f4'); g.addColorStop(1, '#95cac7');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const r = ctx.createRadialGradient(W / 2, 760, 50, W / 2, 760, 820);
  r.addColorStop(0, 'rgba(255,255,255,0.85)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = r; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = TEAL_DARK; ctx.lineWidth = 9;
  for (const [x, y, rad] of [[960, -70, 290], [1215, 290, 340], [330, 2560, 900]]) {
    ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.stroke();
  }
}

function pill(ctx, x, y, w, hgt) {
  const r = hgt / 2;
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.arc(x + w - r, y + r, r, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(x + r, y + hgt); ctx.arc(x + r, y + r, r, Math.PI / 2, Math.PI * 1.5); ctx.closePath();
}

function wrap(ctx, text, maxW) {
  const words = text.split(/\s+/); const lines = []; let cur = '';
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(t).width <= maxW || !cur) cur = t; else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}

async function drawRow(ctx, row, y, iconKey) {
  const X = 45, RW = 990, RH = 164, cy = y + RH / 2;
  const SERIF = '"Cormorant Garamond", Georgia, serif';
  // cápsula
  ctx.save();
  ctx.shadowColor = 'rgba(23,130,126,0.18)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
  pill(ctx, X, y, RW, RH); ctx.fillStyle = 'rgba(255,255,255,0.82)'; ctx.fill();
  ctx.restore();
  pill(ctx, X, y, RW, RH); ctx.lineWidth = 5; ctx.strokeStyle = TEAL; ctx.stroke();

  // foto
  const px = X + 94, pr = 68;
  const img = await loadImage(safePhotoUrl(row.photo_url));
  ctx.save(); ctx.beginPath(); ctx.arc(px, cy, pr, 0, Math.PI * 2); ctx.clip();
  if (img) {
    const s = Math.max((pr * 2) / img.width, (pr * 2) / img.height);
    const iw = img.width * s, ih = img.height * s;
    ctx.drawImage(img, px - iw / 2, cy - ih / 2 - (ih > iw ? (ih - iw) * 0.1 : 0), iw, ih);
  } else {
    const g = ctx.createLinearGradient(px - pr, cy - pr, px + pr, cy + pr);
    g.addColorStop(0, '#2bb3b6'); g.addColorStop(1, '#17827e'); ctx.fillStyle = g; ctx.fillRect(px - pr, cy - pr, pr * 2, pr * 2);
    ctx.fillStyle = '#fff'; ctx.font = `600 56px ${SERIF}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; spaced(ctx, 2);
    ctx.fillText(initials(row.name), px, cy + 3);
  }
  ctx.restore();
  ctx.beginPath(); ctx.arc(px, cy, pr + 3, 0, Math.PI * 2); ctx.lineWidth = 6; ctx.strokeStyle = TEAL; ctx.stroke();

  // nome e especialidade
  const tx = X + 196, tw = 395;
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = INK;
  spaced(ctx, 1.5);
  const ns = fitFont(ctx, row.name, 500, 48, SERIF, tw, 30);
  spaced(ctx, 1.5);
  const spec = String(row.specialty || '').toUpperCase();
  let specLines = [], ss = 32;
  if (spec) {
    for (ss = 32; ss >= 21; ss--) {
      ctx.font = `500 ${ss}px ${SERIF}`; spaced(ctx, 1.2);
      specLines = wrap(ctx, spec, tw);
      if (specLines.length <= 2 && specLines.every((l) => ctx.measureText(l).width <= tw)) break;
    }
    if (specLines.length > 2) specLines = [specLines[0], `${specLines.slice(1).join(' ').slice(0, 26)}…`];
  }
  const blockH = ns + (specLines.length ? 8 + specLines.length * ss * 1.05 : 0);
  let ty = cy - blockH / 2 + ns * 0.8;
  ctx.font = `500 ${ns}px ${SERIF}`; spaced(ctx, 1.5); ctx.fillText(row.name, tx, ty);
  ctx.font = `500 ${ss}px ${SERIF}`; spaced(ctx, 1.2); ctx.fillStyle = '#3b4244';
  for (const l of specLines) { ty += ss * 1.05 + (l === specLines[0] ? 8 : 0); ctx.fillText(l, tx, ty); }

  // ícone
  const ix = X + 672;
  const ig = ctx.createLinearGradient(ix - 76, cy - 76, ix + 76, cy + 76);
  ig.addColorStop(0, '#1fb0b6'); ig.addColorStop(1, '#0f9aa1');
  ctx.beginPath(); ctx.arc(ix, cy, 76, 0, Math.PI * 2); ctx.fillStyle = ig; ctx.fill();
  const icon = ICONS[iconKey] || ICONS.estetoscopio;
  ctx.save(); ctx.translate(ix - 44, cy - 44); ctx.scale(88 / 24, 88 / 24);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.7; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.stroke(new Path2D(icon.path)); ctx.restore();

  // datas
  const dx = X + 862, dw = 230;
  const lab = dateLabel(row);
  ctx.textAlign = 'center'; ctx.fillStyle = INK;
  const big = lab.lines.length === 1 ? 54 : 46;
  const sizes = lab.lines.map((l) => { spaced(ctx, 4); return fitFont(ctx, l, 500, big, SERIF, dw, 26); });
  const bs = Math.min(...sizes);
  const smallH = lab.small ? 30 : 0, subH = lab.sub ? 32 : 0;
  const total = smallH + lab.lines.length * bs * 1.05 + subH;
  let dy = cy - total / 2;
  if (lab.small) { ctx.font = `500 28px ${SERIF}`; spaced(ctx, 3); dy += 26; ctx.fillText(lab.small, dx, dy); dy += 4; }
  ctx.font = `500 ${bs}px ${SERIF}`; spaced(ctx, 4);
  for (const l of lab.lines) { dy += bs * 1.0; ctx.fillText(l, dx, dy); dy += bs * 0.05; }
  if (lab.sub) { ctx.font = `500 27px ${SERIF}`; spaced(ctx, 2.5); dy += 30; ctx.fillText(lab.sub, dx, dy); }
}

/** Desenha uma arte. rows: até 6 linhas. */
export async function renderArt(canvas, rows, { title = 'ATENDIMENTOS DA SEMANA', icons = {} } = {}) {
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  try { await Promise.all([document.fonts.load('500 48px "Cormorant Garamond"'), document.fonts.load('500 32px "Cormorant Garamond"')]); } catch { /* usa a fonte reserva */ }
  drawBackground(ctx);
  const logo = await loadImage('assets/logo-ca-arte.png');
  if (logo) { const lw = 210, lh = lw * logo.height / logo.width; ctx.drawImage(logo, (W - lw) / 2, 120, lw, lh); }
  ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  spaced(ctx, 7);
  const ts = fitFont(ctx, title.toUpperCase(), 500, 50, '"Cormorant Garamond", Georgia, serif', 760, 28);
  ctx.font = `500 ${ts}px "Cormorant Garamond", Georgia, serif`;
  ctx.fillText(title.toUpperCase(), W / 2, 505);
  const RH = 164, GAP = 22;
  const blockH = rows.length * RH + (rows.length - 1) * GAP;
  const top = 560 + Math.max(0, (1300 - blockH) / 2); // centraliza as linhas no espaço abaixo do título
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    await drawRow(ctx, r, top + i * (RH + GAP), icons[r.professional_id] || iconFor(r.specialty));
  }
  return canvas;
}

// ---------------------------------------------------------------- Tela "Arte de divulgação"
export function initArtPanel(root, api) {
  const $ = (sel) => root.querySelector(sel);
  const state = { weekStart: weekStartOf(todayISO()), rows: [], icons: loadIcons(), rendering: 0 };

  function loadIcons() { try { return JSON.parse(localStorage.getItem(ICON_KEY)) || {}; } catch { return {}; } }
  function saveIcons() { try { localStorage.setItem(ICON_KEY, JSON.stringify(state.icons)); } catch { /* sem armazenamento */ } }

  const weekEnd = () => addDaysISO(state.weekStart, 6);
  const fileBase = () => `atendimentos-${dayMonthLabel(state.weekStart).replace('/', '-')}-a-${dayMonthLabel(weekEnd()).replace('/', '-')}`;

  async function load() {
    $('.ar-week').textContent = `Semana de ${dayMonthLabel(state.weekStart)} a ${dayMonthLabel(weekEnd())}`;
    $('.ar-status').textContent = 'Carregando…';
    try {
      const items = await api.listRange(state.weekStart, weekEnd());
      state.rows = buildRows(items, state.weekStart);
      $('.ar-status').textContent = '';
    } catch (err) {
      state.rows = [];
      $('.ar-status').textContent = err.message || 'Não foi possível carregar a semana.';
    }
    renderList();
    await renderPreviews();
  }

  function renderList() {
    const list = $('.ar-rows');
    if (!state.rows.length) {
      list.replaceChildren(h('li', { class: 'ar-empty', text: 'Nenhum atendimento nesta semana. Marque os dias na aba Agenda.' }));
      return;
    }
    list.replaceChildren(...state.rows.map((r, i) => {
      const sel = h('select', { class: 'ar-icon-select', 'aria-label': `Ícone da arte para ${r.name}` },
        Object.entries(ICONS).map(([k, v]) => h('option', { value: k, text: v.label })));
      sel.value = state.icons[r.professional_id] || iconFor(r.specialty);
      sel.addEventListener('change', () => {
        if (sel.value === iconFor(r.specialty)) delete state.icons[r.professional_id];
        else state.icons[r.professional_id] = sel.value;
        saveIcons(); renderPreviews();
      });
      const lab = dateLabel(r);
      return h('li', { class: 'ar-row' },
        h('span', { class: 'ar-pos', text: String(i + 1) }),
        avatar(r),
        h('span', { class: 'ag-pro-text' },
          h('span', { class: 'ag-pro-name', text: r.name }),
          h('span', { class: 'ag-pro-spec', text: [lab.small, ...lab.lines, lab.sub].filter(Boolean).join(' ') })),
        sel);
    }));
  }

  async function renderPreviews() {
    const box = $('.ar-previews');
    const ticket = ++state.rendering;
    if (!state.rows.length) { box.replaceChildren(); $('.ar-all').hidden = true; return; }
    // Divide de forma equilibrada (ex.: 13 profissionais → 5, 5 e 3), máximo 6 por arte
    const nPages = Math.ceil(state.rows.length / PER_ART);
    const per = Math.ceil(state.rows.length / nPages);
    const pages = [];
    for (let i = 0; i < state.rows.length; i += per) pages.push(state.rows.slice(i, i + per));
    const title = $('.ar-title').value.trim() || 'ATENDIMENTOS DA SEMANA';
    const cards = [];
    for (let i = 0; i < pages.length; i++) {
      const canvas = document.createElement('canvas');
      canvas.className = 'ar-canvas';
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', `Arte ${i + 1}: ${pages[i].map((r) => r.name).join(', ')}`);
      await renderArt(canvas, pages[i], { title, icons: state.icons });
      if (ticket !== state.rendering) return; // outra atualização começou
      const name = `${fileBase()}${pages.length > 1 ? `-${i + 1}` : ''}.png`;
      cards.push(h('figure', { class: 'ar-card' }, canvas,
        h('figcaption', {},
          h('span', { class: 'ar-cap', text: pages.length > 1 ? `Arte ${i + 1} de ${pages.length}` : 'Arte da semana' }),
          h('span', { class: 'ar-actions' },
            h('button', { type: 'button', class: 'button primary ar-btn', text: 'Baixar', onclick: () => download(canvas, name) }),
            canShareFiles() ? h('button', { type: 'button', class: 'button secondary ar-btn', text: 'Compartilhar', onclick: () => share(canvas, name) }) : null))));
    }
    box.replaceChildren(...cards);
    $('.ar-all').hidden = pages.length < 2;
  }

  const toBlob = (canvas) => new Promise((res, rej) => {
    try { canvas.toBlob((b) => (b ? res(b) : rej(new Error('Falha ao gerar a imagem.'))), 'image/png'); } catch (e) { rej(e); }
  });
  function canShareFiles() {
    try { return !!navigator.canShare && navigator.canShare({ files: [new File([''], 'a.png', { type: 'image/png' })] }); } catch { return false; }
  }
  async function download(canvas, name) {
    try {
      const url = URL.createObjectURL(await toBlob(canvas));
      const a = h('a', { href: url, download: name }); document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch (err) { $('.ar-status').textContent = `Não foi possível baixar: ${err.message}`; }
  }
  async function share(canvas, name) {
    try {
      const file = new File([await toBlob(canvas)], name, { type: 'image/png' });
      await navigator.share({ files: [file], title: 'Atendimentos da semana' });
    } catch (err) { if (err?.name !== 'AbortError') $('.ar-status').textContent = 'Não foi possível compartilhar. Use "Baixar".'; }
  }

  $('.ar-prev').addEventListener('click', () => { state.weekStart = addDaysISO(state.weekStart, -7); load(); });
  $('.ar-next').addEventListener('click', () => { state.weekStart = addDaysISO(state.weekStart, 7); load(); });
  $('.ar-this').addEventListener('click', () => { state.weekStart = weekStartOf(todayISO()); load(); });
  $('.ar-title').addEventListener('input', debounce(renderPreviews, 400));
  $('.ar-all').addEventListener('click', async () => {
    const canvases = [...root.querySelectorAll('.ar-canvas')];
    for (let i = 0; i < canvases.length; i++) { await download(canvases[i], `${fileBase()}-${i + 1}.png`); await new Promise((r) => setTimeout(r, 400)); }
  });

  let started = false;
  return {
    show() { if (!started) { started = true; load(); } },
    refresh: debounce(() => { if (started) load(); }, 400)
  };
}
