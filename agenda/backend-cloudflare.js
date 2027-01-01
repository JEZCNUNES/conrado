// Acesso à API da agenda na Cloudflare: login da recepção, profissionais, dias e fotos.
import { AGENDA_API_URL } from './config.js?v=20270101';
import { AgendaError } from './backend.js?v=20270101';
import { todayISO } from './utils.js?v=20270101';

const TOKEN_KEY = 'conrado-agenda-token';
const CODES = { 400: 'invalid', 401: 'auth', 403: 'forbidden', 404: 'invalid', 429: 'rate' };

export function createCloudflareBackend() {
  const authListeners = new Set();
  const listeners = new Set();
  // Link de primeiro acesso: /recepcao#setup=CODIGO (uso único)
  let setupCode = new URLSearchParams(location.hash.slice(1)).get('setup');
  let timer = null, version = null, offline = false;

  const getToken = () => { try { return localStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; } };
  const setToken = (t) => {
    try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch { /* sem armazenamento */ }
  };

  async function call(path, { method = 'GET', data, blob } = {}) {
    const headers = {};
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
    if (data) headers['Content-Type'] = 'application/json';
    if (blob) headers['Content-Type'] = blob.type || 'image/jpeg';
    let res;
    try {
      res = await fetch(AGENDA_API_URL + path, { method, headers, body: blob || (data ? JSON.stringify(data) : undefined) });
    } catch (cause) {
      throw new AgendaError('Sem conexão com o servidor. Verifique a internet e tente de novo.', { code: 'network', cause });
    }
    const out = await res.json().catch(() => ({}));
    if (res.ok) return out;
    if (res.status === 401 && token) { setToken(''); authListeners.forEach((cb) => cb(null)); }
    throw new AgendaError(out.error || 'Erro no servidor. Tente de novo.', { code: CODES[res.status] || 'unknown' });
  }

  async function check() {
    if (document.visibilityState !== 'visible') return;
    try {
      const v = (await call('/agenda/version')).version;
      if (offline) { offline = false; listeners.forEach((l) => l.onReconnect?.()); }
      else if (version !== null && v !== version) listeners.forEach((l) => l.onChange?.());
      version = v;
    } catch { offline = true; }
  }

  const api = {
    mode: 'cloudflare',
    PUBLIC_CHANNEL: 'agenda-publica',

    // ---------- Autenticação ----------
    async getSession() { return setupCode || getToken() ? { userId: 'recepcao' } : null; },
    onAuthChange(cb) { authListeners.add(cb); return () => authListeners.delete(cb); },
    async signIn(username, password) {
      setToken('');
      setToken((await call('/agenda/login', { method: 'POST', data: { username, password } })).token);
    },
    async signOut() {
      setupCode = null;
      if (getToken()) await call('/agenda/logout', { method: 'POST' }).catch(() => {});
      setToken('');
    },
    async changePassword(password) {
      const data = setupCode ? { code: setupCode, password } : { password };
      setToken((await call(setupCode ? '/agenda/setup' : '/agenda/password', { method: 'POST', data })).token);
      setupCode = null;
      history.replaceState(null, '', location.pathname + location.search);
    },
    async getMyAccount() {
      if (setupCode) return { username: '', canEditAgenda: true, canManageProfessionals: false, mustChangePassword: true };
      const a = await call('/agenda/me');
      return { username: a.username, canEditAgenda: a.can_edit_agenda, canManageProfessionals: a.can_manage_professionals, mustChangePassword: false };
    },

    // ---------- Profissionais ----------
    listProfessionals: ({ includeInactive = false } = {}) => call(`/agenda/professionals${includeInactive ? '?all=1' : ''}`),
    getProfessionalDetails: (id) => call(`/agenda/professionals/${id}`),
    async saveProfessionalProfile(id, data) {
      return (await call(id == null ? '/agenda/professionals' : `/agenda/professionals/${id}`, { method: id == null ? 'POST' : 'PATCH', data })).id;
    },
    async deleteProfessional(id) { await call(`/agenda/professionals/${id}`, { method: 'DELETE' }); },
    async uploadPhoto(blob) { return (await call('/images', { method: 'POST', blob })).url; },
    async deletePhoto(url) {
      const prefix = `${AGENDA_API_URL}/images/`;
      if (!String(url || '').startsWith(prefix)) return; // foto do próprio site (assets/): não mexe
      await call(`/agenda/photos/${url.slice(prefix.length)}`, { method: 'DELETE' }).catch(() => {});
    },

    // ---------- Agenda ----------
    getProfessionalDays: (id) => call(`/agenda/professionals/${id}/days`),
    saveAttendanceChanges: (id, add, remove, periods = {}) => call(`/agenda/professionals/${id}/days`, { method: 'POST', data: { add, remove, periods } }),
    listUpcoming: () => api.listRange(todayISO(), null),
    /** Atendimentos entre duas datas (a recepção logada também vê dias passados). */
    listRange: (start, end) => call(`/agenda/upcoming?start=${start}${end ? `&end=${end}` : ''}`),

    /** Avisa quando algo muda: confere a versão da agenda a cada 15 s (recepção) ou 60 s (site). */
    subscribe(_name, handlers) {
      listeners.add(handlers);
      if (!timer) { check(); timer = setInterval(check, getToken() ? 15_000 : 60_000); }
      return () => {
        listeners.delete(handlers);
        if (!listeners.size) { clearInterval(timer); timer = null; version = null; }
      };
    }
  };
  return api;
}
