// Acesso ao Supabase: Auth, banco (RLS + funções RPC), Storage e Realtime.
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_JS_URL, PHOTO_BUCKET } from './config.js?v=20261208c';
import { AgendaError } from './backend.js?v=20261208c';
import { todayISO, debounce } from './utils.js?v=20261208c';

function friendly(error, fallback) {
  const code = error?.code || error?.status;
  const msg = String(error?.message || '');
  if (code === '42501' || /permiss/i.test(msg)) return new AgendaError('Sua conta não tem permissão para esta ação.', { code: 'forbidden', cause: error });
  if (/fetch|network|Failed to fetch|timeout/i.test(msg)) return new AgendaError('Sem conexão com o servidor. Verifique a internet e tente de novo.', { code: 'network', cause: error });
  if (code === '22023' || code === 'P0002') return new AgendaError(msg, { code: 'invalid', cause: error });
  return new AgendaError(fallback, { cause: error });
}

export async function createSupabaseBackend() {
  const { createClient } = await import(SUPABASE_JS_URL);
  const sb = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: 'conrado-agenda-auth' }
  });

  const listeners = new Set();
  let channel = null, wasConnected = false;

  const api = {
    mode: 'supabase',

    // ---------- Autenticação ----------
    async getSession() {
      const { data } = await sb.auth.getSession();
      return data.session ? { userId: data.session.user.id } : null;
    },

    onAuthChange(cb) {
      const { data } = sb.auth.onAuthStateChange((_event, session) => cb(session ? { userId: session.user.id } : null));
      return () => data.subscription.unsubscribe();
    },

    async signIn(username, password) {
      const user = String(username || '').trim();
      if (!user || !password) throw new AgendaError('Informe usuário e senha.', { code: 'invalid' });
      const { data: email, error: e1 } = await sb.rpc('agenda_login_email', { p_username: user });
      if (e1) throw friendly(e1, 'Não foi possível entrar agora. Tente de novo.');
      if (!email) throw new AgendaError('Usuário ou senha incorretos.', { code: 'auth' });
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) {
        if (error.status === 429) throw new AgendaError('Muitas tentativas. Aguarde alguns minutos.', { code: 'rate' });
        if (error.status === 400 || /invalid/i.test(error.message)) throw new AgendaError('Usuário ou senha incorretos.', { code: 'auth' });
        throw friendly(error, 'Não foi possível entrar agora. Tente de novo.');
      }
    },

    async signOut() {
      await sb.auth.signOut({ scope: 'local' });
    },

    async changePassword(newPassword) {
      const { error } = await sb.auth.updateUser({ password: newPassword });
      if (error) {
        if (/same|different/i.test(error.message)) throw new AgendaError('A nova senha precisa ser diferente da temporária.', { code: 'invalid' });
        if (/weak|short|characters/i.test(error.message)) throw new AgendaError('Senha fraca. Use pelo menos 8 caracteres, misturando letras e números.', { code: 'invalid' });
        throw friendly(error, 'Não foi possível trocar a senha.');
      }
    },

    async getMyAccount() {
      const { data, error } = await sb.rpc('agenda_my_account');
      if (error) throw friendly(error, 'Não foi possível carregar sua conta.');
      const row = Array.isArray(data) ? data[0] : data;
      if (!row) return null;
      return {
        username: row.username,
        canEditAgenda: !!row.can_edit_agenda,
        canManageProfessionals: !!row.can_manage_professionals,
        mustChangePassword: !!row.must_change_password
      };
    },

    // ---------- Profissionais ----------
    async listProfessionals({ includeInactive = false } = {}) {
      let q = sb.from('professionals')
        .select('id, name, specialty, photo_url, is_active, sort_order')
        .order('sort_order').order('name');
      if (!includeInactive) q = q.eq('is_active', true);
      const { data, error } = await q;
      if (error) throw friendly(error, 'Não foi possível carregar os profissionais.');
      return data;
    },

    async getProfessionalDetails(id) {
      const { data, error } = await sb.rpc('get_professional_details', { p_professional_id: id });
      if (error) throw friendly(error, 'Não foi possível carregar os dados do profissional.');
      return data;
    },

    async saveProfessionalProfile(id, payload) {
      const { data, error } = await sb.rpc('save_professional_profile', { p_professional_id: id ?? null, p_data: payload });
      if (error) throw friendly(error, 'Não foi possível salvar o profissional.');
      return data;
    },

    async deleteProfessional(id) {
      const { error } = await sb.rpc('delete_professional', { p_professional_id: id });
      if (error) throw friendly(error, 'Não foi possível apagar o profissional.');
    },

    async uploadPhoto(blob, baseName) {
      const path = `${baseName}-${Date.now()}.jpg`;
      const { error } = await sb.storage.from(PHOTO_BUCKET).upload(path, blob, { contentType: 'image/jpeg', upsert: false });
      if (error) throw friendly(error, 'Não foi possível enviar a foto.');
      return sb.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;
    },

    async deletePhoto(url) {
      const marker = `/storage/v1/object/public/${PHOTO_BUCKET}/`;
      const i = String(url || '').indexOf(marker);
      if (i < 0) return; // foto do próprio site (assets/): não mexe
      const path = decodeURIComponent(url.slice(i + marker.length));
      await sb.storage.from(PHOTO_BUCKET).remove([path]).catch(() => {});
    },

    // ---------- Agenda ----------
    async getProfessionalDays(id) {
      const { data, error } = await sb.from('professional_attendance_days')
        .select('attendance_date, period').eq('professional_id', id).order('attendance_date');
      if (error) throw friendly(error, 'Não foi possível carregar a agenda.');
      return data.map((r) => ({ date: r.attendance_date, period: r.period || 'full' }));
    },

    async saveAttendanceChanges(id, add, remove, periods = {}) {
      const { data, error } = await sb.rpc('save_attendance_changes', {
        p_professional_id: id, p_add: add, p_remove: remove, p_periods: periods
      });
      if (error) throw friendly(error, 'Não foi possível salvar a agenda.');
      return data.map((r) => ({ date: r.saved_date, period: r.period || 'full' }));
    },

    async listUpcoming() { return api.listRange(todayISO(), null); },

    /** Atendimentos entre duas datas (a recepção logada também vê dias passados). */
    async listRange(start, end) {
      let q = sb.from('professional_attendance_days')
        .select('professional_id, attendance_date, period, professionals!inner(name, specialty, photo_url, is_active, sort_order)')
        .gte('attendance_date', start)
        .eq('professionals.is_active', true)
        .order('attendance_date')
        .limit(500);
      if (end) q = q.lte('attendance_date', end);
      const { data, error } = await q;
      if (error) throw friendly(error, 'Não foi possível carregar os próximos atendimentos.');
      return data.map((r) => ({
        professional_id: r.professional_id,
        attendance_date: r.attendance_date,
        period: r.period || 'full',
        name: r.professionals.name,
        specialty: r.professionals.specialty,
        photo_url: r.professionals.photo_url,
        sort_order: r.professionals.sort_order
      }));
    },

    /**
     * Assina as mudanças da agenda. Várias partes da mesma página podem assinar:
     * todas compartilham um único canal Realtime.
     *  onChange()        → algo mudou: reconsultar
     *  onDelete(key)     → remoção recebida (key = "id|data"): pode sumir já
     *  onReconnect()     → conexão voltou: reconsultar
     */
    subscribe(name, handlers) {
      const l = { ...handlers, changed: debounce(() => handlers.onChange?.(), 250) };
      listeners.add(l);
      if (!channel) {
        wasConnected = false;
        channel = sb.channel(name)
          // Aviso de reserva emitido pelo próprio banco (cobre remoções que não cheguem)
          .on('broadcast', { event: 'agenda_changed' }, () => listeners.forEach((x) => x.changed()))
          .on('postgres_changes', { event: '*', schema: 'public', table: 'professional_attendance_days' }, (payload) => {
            const key = payload.eventType === 'DELETE' && payload.old?.professional_id
              ? `${payload.old.professional_id}|${payload.old.attendance_date}` : null;
            listeners.forEach((x) => { if (key) x.onDelete?.(key); x.changed(); });
          })
          .on('postgres_changes', { event: '*', schema: 'public', table: 'professionals' }, () => listeners.forEach((x) => x.changed()))
          .subscribe((status) => {
            listeners.forEach((x) => x.onStatus?.(status));
            if (status === 'SUBSCRIBED') {
              if (wasConnected) listeners.forEach((x) => x.onReconnect?.());
              wasConnected = true;
            }
          });
      }
      return () => {
        listeners.delete(l);
        if (!listeners.size && channel) { sb.removeChannel(channel); channel = null; }
      };
    }
  };

  // O nome do canal público precisa ser o mesmo usado pelo banco em realtime.send.
  api.PUBLIC_CHANNEL = 'agenda-publica';
  return api;
}
