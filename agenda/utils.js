// Utilitários compartilhados da agenda (datas, texto, DOM).

const TZ = 'America/Sao_Paulo';

/** Hoje (AAAA-MM-DD) no fuso da clínica, independente do fuso do aparelho. */
export function todayISO(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(now);
}

// As datas são tratadas como dias de calendário: toda conta é feita em UTC
// para nunca haver deslocamento de um dia por causa do fuso.
export const isoToUTC = (iso) => new Date(`${iso}T00:00:00Z`);
export const utcToISO = (d) => d.toISOString().slice(0, 10);
export function addDaysISO(iso, n) {
  const d = isoToUTC(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return utcToISO(d);
}
export function monthKey(iso) { return iso.slice(0, 7); }
export function addMonths(ym, n) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return utcToISO(d).slice(0, 7);
}
export function daysInMonth(ym) {
  const [y, m] = ym.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}
export function weekdayOf(iso) { return isoToUTC(iso).getUTCDay(); }

const fmt = (opts) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', ...opts });
const fmtMonth = fmt({ month: 'long', year: 'numeric' });
const fmtLong = fmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const fmtWeekday = fmt({ weekday: 'long' });
const fmtShortMonth = fmt({ month: 'short' });
const fmtDayMonth = fmt({ day: '2-digit', month: '2-digit' });

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const monthLabel = (ym) => cap(fmtMonth.format(isoToUTC(`${ym}-01`)));
export const longDateLabel = (iso) => fmtLong.format(isoToUTC(iso));
export const weekdayLabel = (iso) => cap(fmtWeekday.format(isoToUTC(iso)));
export const shortMonthLabel = (iso) => fmtShortMonth.format(isoToUTC(iso)).replace('.', '');
export const dayMonthLabel = (iso) => fmtDayMonth.format(isoToUTC(iso));

/** Texto para busca: minúsculo e sem acentos. */
export function normalize(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

export function matchesSearch(pro, query) {
  const q = normalize(query);
  if (!q) return true;
  const hay = normalize(`${pro.name} ${pro.specialty}`);
  return q.split(/\s+/).every((part) => hay.includes(part));
}

/** Iniciais do nome, ignorando "Dr." / "Dra.". */
export function initials(name) {
  const parts = String(name || '')
    .replace(/^(dra?|dr)\.?\s+/i, '')
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return '?';
  const first = parts[0][0];
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return (first + last).toUpperCase();
}

/** Só aceita fotos do próprio site, https ou imagens embutidas (modo demonstração). */
export function safePhotoUrl(url) {
  if (!url) return '';
  const u = String(url).trim();
  if (/^https:\/\//i.test(u) || /^assets\//.test(u) || /^data:image\/(jpeg|png|webp);base64,/i.test(u)) return u;
  return '';
}

/** Cria elementos sem usar innerHTML com dados (evita injeção de código). */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v === null || v === undefined) continue;
    if (k === 'class') el.className = v;
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'text') el.textContent = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

/** Avatar: foto quando houver, senão as iniciais. */
export function avatar(pro, cls = 'ag-avatar') {
  const wrap = h('span', { class: cls, 'aria-hidden': 'true' });
  const url = safePhotoUrl(pro.photo_url);
  const fallback = () => {
    wrap.replaceChildren(h('span', { class: 'ag-initials', text: initials(pro.name) }));
    wrap.classList.add('is-initials');
  };
  if (url) {
    const img = h('img', { src: url, alt: '', loading: 'lazy', decoding: 'async' });
    img.addEventListener('error', fallback, { once: true });
    wrap.append(img);
  } else {
    fallback();
  }
  return wrap;
}

export function onlyDigits(s) { return String(s || '').replace(/\D/g, ''); }

export function telHref(phone) {
  const d = onlyDigits(phone);
  return d.length >= 8 ? `tel:+${d.length <= 11 ? '55' + d : d}` : '';
}
export function whatsappHref(phone, text = '') {
  let d = onlyDigits(phone);
  if (d.length === 10 || d.length === 11) d = '55' + d;
  if (d.length < 12) return '';
  return `https://wa.me/${d}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}
export function mapsHref(address) {
  const a = String(address || '').trim();
  return a ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(a)}` : '';
}

export function debounce(fn, ms) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

/** Recorta e reduz a foto para 480×480 (JPEG) antes de enviar. */
export async function prepareSquarePhoto(file, size = 480) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
    throw new Error('Envie uma imagem JPG, PNG ou WebP.');
  }
  if (file.size > 15 * 1024 * 1024) throw new Error('Imagem muito grande (máximo 15 MB).');
  const bmp = await createImageBitmap(file);
  const side = Math.min(bmp.width, bmp.height);
  const sx = (bmp.width - side) / 2;
  // Em fotos verticais, prioriza a parte de cima (rosto).
  const sy = bmp.height > bmp.width ? Math.max(0, (bmp.height - side) * 0.2) : (bmp.height - side) / 2;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  canvas.getContext('2d').drawImage(bmp, sx, sy, side, side, 0, 0, size, size);
  bmp.close?.();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Não foi possível processar a imagem.'))), 'image/jpeg', 0.85)
  );
}
