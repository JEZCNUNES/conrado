// Página de Agendamento: login, seleção de profissional, calendário e gestão.
import { getBackend } from './backend.js?v=20261208m';
import { initPublicAgenda } from './public-agenda.js?v=20261208m';
import { initArtPanel } from './arte.js?v=20261208m';
import {
  todayISO, monthKey, addMonths, daysInMonth, weekdayOf, addDaysISO, monthLabel, longDateLabel,
  normalize, matchesSearch, h, avatar, telHref, whatsappHref, mapsHref, prepareSquarePhoto, debounce
} from './utils.js?v=20261208m';

const $ = (id) => document.getElementById(id);
const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const WEEKDAYS_FULL = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const mobileQuery = matchMedia('(max-width: 959px)');

const state = {
  api: null,
  account: null,
  professionals: [],
  selected: null,           // profissional selecionado
  saved: new Map(),         // datas salvas do selecionado → turno (full | morning | afternoon)
  pending: new Map(),       // alterações não salvas: data → turno, ou null = remover
  markPeriod: 'full',       // turno usado ao tocar num dia ("+ Período")
  month: monthKey(todayISO()),
  focusDate: todayISO(),
  saving: false,
  unsubscribe: null,
  manageAll: []
};

// ---------------------------------------------------------------- Views
function show(view) {
  for (const id of ['viewLoading', 'viewLogin', 'viewChangePw', 'viewApp']) $(id).hidden = id !== view;
}

// Mostrar/ocultar senha
document.querySelectorAll('.ag-pw-toggle').forEach((btn) => {
  btn.addEventListener('click', () => {
    const input = $(btn.getAttribute('aria-controls'));
    const visible = input.type === 'password';
    input.type = visible ? 'text' : 'password';
    btn.textContent = visible ? 'Ocultar' : 'Mostrar';
    btn.setAttribute('aria-pressed', String(visible));
    btn.setAttribute('aria-label', visible ? 'Ocultar senha' : 'Mostrar senha');
  });
  btn.setAttribute('aria-label', 'Mostrar senha');
});

function showError(el, msg) {
  el.textContent = msg || '';
  el.hidden = !msg;
}

// Botões funcionam mesmo onde o "envio de formulário" é bloqueado
// (ex.: visualizadores de arquivo em modo restrito): nada depende do submit nativo.
function bindForm(form, handler) {
  let busy = false;
  const run = async (e) => {
    e.preventDefault();
    if (busy) return;
    busy = true;
    try { await handler(); } finally { busy = false; }
  };
  form.addEventListener('submit', run);
  form.querySelectorAll('button[type="submit"]').forEach((b) => b.addEventListener('click', run));
  form.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.matches('input:not([type="checkbox"]):not([type="file"])')) run(e);
  });
}

// ---------------------------------------------------------------- Início
async function boot() {
  try {
    state.api = await getBackend();
  } catch (err) {
    console.error(err);
    show('viewLogin');
    showError($('loginError'), 'Não foi possível conectar ao servidor. Verifique a internet e recarregue a página.');
    return;
  }
  $('demoBanner').hidden = state.api.mode !== 'demo';
  state.api.onAuthChange((session) => {
    if (!session && !$('viewApp').hidden) { teardown(); show('viewLogin'); }
  });
  const session = await state.api.getSession();
  if (session) await enterApp();
  else { show('viewLogin'); $('loginUser').focus(); }
}

async function enterApp() {
  show('viewLoading');
  try {
    state.account = await state.api.getMyAccount();
  } catch (err) {
    show('viewLogin');
    showError($('loginError'), err.message);
    return;
  }
  if (!state.account || !state.account.canEditAgenda) {
    await state.api.signOut();
    show('viewLogin');
    showError($('loginError'), 'Esta conta não tem acesso à agenda.');
    return;
  }
  if (state.account.mustChangePassword) {
    show('viewChangePw');
    $('pwNew').focus();
    return;
  }
  $('whoAmI').textContent = state.account.username;
  $('tabBtnPros').hidden = !state.account.canManageProfessionals;
  show('viewApp');
  await loadProfessionals();
  $('proSearch').focus();
  state.unsubscribe = state.api.subscribe(state.api.PUBLIC_CHANNEL, {
    onChange: () => { refreshFromServer(); artPanel?.refresh(); },
    onReconnect: refreshFromServer
  });
}

function teardown() {
  state.unsubscribe?.();
  state.unsubscribe = null;
  state.selected = null;
  state.pending.clear(); state.saved.clear();
}

// ---------------------------------------------------------------- Login
bindForm($('loginForm'), async () => {
  const user = $('loginUser').value.trim();
  const pass = $('loginPass').value;
  if (!user || !pass) {
    showError($('loginError'), 'Informe usuário e senha.');
    (user ? $('loginPass') : $('loginUser')).focus();
    return;
  }
  const btn = $('loginSubmit');
  btn.disabled = true; btn.textContent = 'Entrando…';
  showError($('loginError'), '');
  try {
    await state.api.signIn(user, pass);
    $('loginPass').value = '';
    await enterApp();
  } catch (err) {
    showError($('loginError'), err.message || 'Não foi possível entrar.');
    $('loginPass').select();
  } finally {
    btn.disabled = false; btn.textContent = 'Entrar';
  }
});

bindForm($('pwForm'), async () => {
  const pw = $('pwNew').value;
  const pw2 = $('pwConfirm').value;
  if (pw.length < 8 || !/[a-z]/i.test(pw) || !/\d/.test(pw)) {
    showError($('pwError'), 'Use pelo menos 8 caracteres, com letras e números.');
    $('pwNew').focus(); return;
  }
  if (pw !== pw2) { showError($('pwError'), 'As senhas não conferem.'); $('pwConfirm').focus(); return; }
  const btn = $('pwSubmit');
  btn.disabled = true; btn.textContent = 'Salvando…';
  try {
    await state.api.changePassword(pw);
    $('pwNew').value = $('pwConfirm').value = '';
    showError($('pwError'), '');
    await enterApp();
  } catch (err) {
    showError($('pwError'), err.message);
  } finally {
    btn.disabled = false; btn.textContent = 'Salvar nova senha';
  }
});

document.querySelectorAll('[data-action="logout"]').forEach((b) => b.addEventListener('click', async () => {
  if (hasPending() && !confirm('Há alterações não salvas na agenda. Sair mesmo assim?')) return;
  teardown();
  await state.api.signOut();
  show('viewLogin');
  $('loginUser').focus();
}));

window.addEventListener('beforeunload', (e) => {
  if (hasPending()) { e.preventDefault(); e.returnValue = ''; }
});

// ---------------------------------------------------------------- Abas
const tabs = [$('tabBtnAgenda'), $('tabBtnFull'), $('tabBtnPros'), $('tabBtnArt')];
let fullStarted = false, artPanel = null;
function selectTab(btn, focus = false) {
  tabs.forEach((t) => {
    const on = t === btn;
    t.setAttribute('aria-selected', String(on));
    t.tabIndex = on ? 0 : -1;
    $(t.getAttribute('aria-controls')).hidden = !on;
  });
  if (focus) btn.focus();
  if (btn === $('tabBtnPros')) renderManageList();
  if (btn === $('tabBtnFull') && !fullStarted) {
    fullStarted = true;
    initPublicAgenda($('agendaCompleta'), $('paProDialog'));
  }
  if (btn === $('tabBtnArt')) {
    artPanel ||= initArtPanel($('tabArt'), state.api);
    artPanel.show();
  }
}
tabs.forEach((t) => {
  t.addEventListener('click', () => selectTab(t));
  t.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const visible = tabs.filter((x) => !x.hidden);
    const i = visible.indexOf(t);
    selectTab(visible[(i + (e.key === 'ArrowRight' ? 1 : visible.length - 1)) % visible.length], true);
  });
});

// ---------------------------------------------------------------- Profissionais (lista da agenda)
async function loadProfessionals() {
  try {
    state.professionals = await state.api.listProfessionals({ includeInactive: !!state.account?.canManageProfessionals });
  } catch (err) {
    $('proCount').textContent = err.message;
    return;
  }
  renderProList();
  if (!$('tabPros').hidden) renderManageList();
}

function activePros() { return state.professionals.filter((p) => p.is_active); }

function renderProList() {
  const q = $('proSearch').value;
  const list = activePros().filter((p) => matchesSearch(p, q));
  $('proCount').textContent = list.length
    ? `${list.length} profissiona${list.length === 1 ? 'l' : 'is'}`
    : 'Nenhum profissional encontrado.';
  $('proList').replaceChildren(...list.map((p) => {
    const current = state.selected?.id === p.id;
    return h('li', {},
      h('button', {
        type: 'button', class: 'ag-pro-item', 'aria-pressed': String(current),
        dataset: { id: p.id }, onclick: () => requestSelect(p.id)
      },
        avatar(p),
        h('span', { class: 'ag-pro-text' },
          h('span', { class: 'ag-pro-name', text: p.name }),
          h('span', { class: 'ag-pro-spec', text: p.specialty || 'Especialidade não informada' })
        )
      )
    );
  }));
}
$('proSearch').addEventListener('input', renderProList);

// Setas ↑/↓ andam na lista
$('proList').addEventListener('keydown', (e) => {
  if (!['ArrowDown', 'ArrowUp'].includes(e.key)) return;
  const items = [...$('proList').querySelectorAll('.ag-pro-item')];
  const i = items.indexOf(document.activeElement);
  if (i < 0) return;
  e.preventDefault();
  items[Math.max(0, Math.min(items.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))].focus();
});
$('proSearch').addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown') { e.preventDefault(); $('proList').querySelector('.ag-pro-item')?.focus(); }
  if (e.key === 'Enter') {
    e.preventDefault();
    const first = $('proList').querySelector('.ag-pro-item');
    if (first) requestSelect(Number(first.dataset.id));
  }
});

// ---------------------------------------------------------------- Seleção com pendências
function hasPending() { return state.pending.size > 0; }

async function requestSelect(id) {
  if (state.selected?.id === id) { focusCalendar(); setPickerOpen(false); return; }
  if (hasPending()) {
    const target = state.professionals.find((p) => p.id === id);
    $('dlgPendingText').textContent =
      `Há ${pendingText()} para ${state.selected.name}. O que deseja fazer antes de abrir ${target?.name || 'outro profissional'}?`;
    const choice = await openChoice($('dlgPending'));
    if (choice === 'save') {
      const ok = await save();
      if (!ok) return;
    } else if (choice === 'discard') {
      discard(false);
    } else {
      focusCalendar();
      return;
    }
  }
  await selectProfessional(id);
}

function openChoice(dialog) {
  return new Promise((resolve) => {
    let choice = '';
    const buttons = [...dialog.querySelectorAll('button[value]')];
    const onClick = (e) => { e.preventDefault(); choice = e.currentTarget.value; dialog.close(); };
    buttons.forEach((b) => b.addEventListener('click', onClick));
    dialog.addEventListener('close', () => {
      buttons.forEach((b) => b.removeEventListener('click', onClick));
      resolve(choice || 'continue');
    }, { once: true });
    dialog.showModal();
  });
}

async function selectProfessional(id) {
  const pro = state.professionals.find((p) => p.id === id);
  if (!pro) return;
  state.selected = pro;
  state.pending.clear(); state.saved.clear();
  state.month = monthKey(todayISO());
  state.focusDate = todayISO();
  setStatus('');
  $('calEmpty').hidden = true;
  $('calBody').hidden = false;
  $('selAvatar').replaceChildren(avatar(pro, 'ag-avatar ag-avatar-lg'));
  $('selName').textContent = pro.name;
  $('selSpecialty').textContent = pro.specialty || 'Especialidade não informada';
  $('tabAgenda').classList.add('has-selection');
  setPickerOpen(false);
  renderProList();
  renderCalendar();
  updateSaveBar();
  $('calGrid').setAttribute('aria-busy', 'true');
  try {
    state.saved = toMap(await state.api.getProfessionalDays(pro.id));
  } catch (err) {
    setStatus(err.message, 'error', () => selectProfessional(id));
  }
  $('calGrid').removeAttribute('aria-busy');
  renderCalendar();
  if (mobileQuery.matches) $('calPanel').scrollIntoView({ behavior: 'smooth', block: 'start' });
  focusCalendar();
}

function setPickerOpen(open) {
  $('tabAgenda').classList.toggle('picker-open', open);
  $('btnChangePro').setAttribute('aria-expanded', String(open));
}
$('btnChangePro').addEventListener('click', () => {
  const open = !$('tabAgenda').classList.contains('picker-open');
  setPickerOpen(open);
  if (open) { $('picker').scrollIntoView({ behavior: 'smooth', block: 'start' }); $('proSearch').focus(); }
});

// ---------------------------------------------------------------- Calendário
const PERIOD_LABEL = { full: 'dia todo', morning: 'manhã', afternoon: 'tarde' };
const toMap = (list) => new Map(list.map((x) => [x.date, x.period || 'full']));

/** Turno em vigor na tela (salvo + pendente), ou undefined se o dia não está marcado. */
function effective(d) {
  if (state.pending.has(d)) return state.pending.get(d) ?? undefined;
  return state.saved.get(d);
}
function isMarked(d) { return effective(d) !== undefined; }

function setPending(d, value) {
  const saved = state.saved.get(d);
  if ((value === null && saved === undefined) || value === saved) state.pending.delete(d);
  else state.pending.set(d, value);
}

// Toque num dia: marca com o turno escolhido; no mesmo turno, desmarca; em outro turno, troca.
function toggleDate(d) {
  if (d < todayISO()) return;
  const cur = effective(d);
  const mode = state.markPeriod;
  if (cur === undefined) setPending(d, mode);
  else if (cur === mode) setPending(d, null);
  else setPending(d, mode);
  state.focusDate = d;
  setStatus('');
  renderCalendar();
  updateSaveBar();
  focusCalendar();
}

function dayLabel(d) {
  const parts = [longDateLabel(d)];
  if (d === todayISO()) parts.push('hoje');
  const cur = effective(d), saved = state.saved.get(d);
  if (state.pending.has(d)) {
    if (cur === undefined) parts.push('será removido ao salvar');
    else if (saved === undefined) parts.push(`marcado, ${PERIOD_LABEL[cur]}, ainda não salvo`);
    else parts.push(`turno alterado para ${PERIOD_LABEL[cur]}, ainda não salvo`);
  } else if (saved !== undefined) parts.push(`dia de atendimento, ${PERIOD_LABEL[saved]}`);
  if (d < todayISO()) parts.push('data passada, não editável');
  return parts.join(', ');
}

function renderCalendar() {
  const grid = $('calGrid');
  const ym = state.month;
  const today = todayISO();
  $('calMonth').textContent = monthLabel(ym);
  $('calPrev').disabled = ym <= monthKey(today);
  if (monthKey(state.focusDate) !== ym) {
    state.focusDate = ym === monthKey(today) ? today : `${ym}-01`;
  }

  const head = h('div', { role: 'row', class: 'ag-cal-row ag-cal-weekdays' },
    WEEKDAYS.map((w, i) => h('span', { role: 'columnheader', class: 'ag-cal-wd', 'aria-label': WEEKDAYS_FULL[i], text: w })));

  const first = `${ym}-01`;
  const lead = weekdayOf(first);
  const total = daysInMonth(ym);
  const cells = [];
  for (let i = 0; i < lead; i++) cells.push(h('span', { role: 'gridcell', class: 'ag-cal-cell is-blank' }));
  for (let n = 1; n <= total; n++) {
    const d = `${ym}-${String(n).padStart(2, '0')}`;
    const past = d < today;
    const cls = ['ag-day'];
    const cur = effective(d), saved = state.saved.get(d), pend = state.pending.has(d);
    if (cur !== undefined && !pend) cls.push('is-saved');
    if (pend && cur !== undefined && saved === undefined) cls.push('is-add');
    if (pend && cur !== undefined && saved !== undefined) cls.push('is-change');
    if (pend && cur === undefined) cls.push('is-remove');
    const shown = cur ?? (pend ? saved : undefined);
    if (shown === 'morning') cls.push('is-morning');
    if (shown === 'afternoon') cls.push('is-afternoon');
    if (d === today) cls.push('is-today');
    if (past) cls.push('is-past');
    cells.push(h('span', { role: 'gridcell', class: 'ag-cal-cell' },
      h('button', {
        type: 'button', class: cls.join(' '), dataset: { date: d },
        'aria-pressed': String(isMarked(d)), 'aria-disabled': past ? 'true' : null,
        'aria-label': dayLabel(d), tabindex: d === state.focusDate ? '0' : '-1'
      }, h('span', { class: 'ag-day-num', text: n }),
        shown === 'morning' || shown === 'afternoon'
          ? h('span', { class: 'ag-day-period', 'aria-hidden': 'true' },
              h('span', { class: 'ag-pl-long', text: shown === 'morning' ? 'Manhã' : 'Tarde' }),
              h('span', { class: 'ag-pl-short', text: shown === 'morning' ? 'M' : 'T' }))
          : null)));
  }
  while (cells.length % 7) cells.push(h('span', { role: 'gridcell', class: 'ag-cal-cell is-blank' }));
  const rows = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(h('div', { role: 'row', class: 'ag-cal-row' }, cells.slice(i, i + 7)));
  grid.replaceChildren(head, ...rows);
}

function focusCalendar() {
  const btn = $('calGrid').querySelector(`[data-date="${state.focusDate}"]`);
  btn?.focus({ preventScroll: true });
}

$('calGrid').addEventListener('click', (e) => {
  const btn = e.target.closest('.ag-day');
  if (!btn) return;
  if (btn.getAttribute('aria-disabled') === 'true') { setStatus('Datas passadas não podem ser alteradas.', 'info'); return; }
  toggleDate(btn.dataset.date);
});

$('calGrid').addEventListener('keydown', (e) => {
  const btn = e.target.closest('.ag-day');
  if (!btn) return;
  const d = btn.dataset.date;
  const moves = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
  let next = null;
  if (e.key in moves) next = addDaysISO(d, moves[e.key]);
  else if (e.key === 'Home') next = addDaysISO(d, -weekdayOf(d));
  else if (e.key === 'End') next = addDaysISO(d, 6 - weekdayOf(d));
  else if (e.key === 'PageUp' || e.key === 'PageDown') {
    const ym = addMonths(monthKey(d), e.key === 'PageDown' ? 1 : -1);
    if (ym < monthKey(todayISO())) { e.preventDefault(); return; }
    const day = Math.min(Number(d.slice(8)), daysInMonth(ym));
    next = `${ym}-${String(day).padStart(2, '0')}`;
  }
  if (!next) return;
  e.preventDefault();
  if (monthKey(next) < monthKey(todayISO())) return;
  state.focusDate = next;
  if (monthKey(next) !== state.month) state.month = monthKey(next);
  renderCalendar();
  focusCalendar();
});

function goMonth(delta) {
  const ym = addMonths(state.month, delta);
  if (ym < monthKey(todayISO())) return;
  state.month = ym;
  renderCalendar();
}
$('calPrev').addEventListener('click', () => goMonth(-1));
$('calNext').addEventListener('click', () => goMonth(1));
$('calToday').addEventListener('click', () => {
  state.month = monthKey(todayISO()); state.focusDate = todayISO();
  renderCalendar(); focusCalendar();
});

// "+ Período": escolhe o turno usado nos próximos toques
function setMarkPeriod(period) {
  state.markPeriod = period;
  document.querySelectorAll('#periodOptions [data-period]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.period === period)));
  const btn = $('btnPeriod');
  btn.classList.toggle('is-active', period !== 'full');
  btn.querySelector('.ag-period-label').textContent = period === 'full' ? '+ Período' : `Marcando: ${PERIOD_LABEL[period]}`;
}
$('btnPeriod').addEventListener('click', () => {
  const open = $('periodOptions').hidden;
  $('periodOptions').hidden = !open;
  $('btnPeriod').setAttribute('aria-expanded', String(open));
  if (open) $('periodOptions').querySelector('[aria-pressed="true"]')?.focus();
});
$('periodOptions').addEventListener('click', (e) => {
  const b = e.target.closest('[data-period]');
  if (!b) return;
  setMarkPeriod(b.dataset.period);
  setStatus(b.dataset.period === 'full'
    ? 'Toque nos dias para marcar o dia todo.'
    : `Toque nos dias para marcar só ${PERIOD_LABEL[b.dataset.period]}. Toque de novo para desmarcar.`, 'info');
});

// Deslizar o dedo no calendário troca o mês (celular)
(() => {
  let x0 = null, y0 = null;
  $('calGrid').addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  $('calGrid').addEventListener('touchend', (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) goMonth(dx < 0 ? 1 : -1);
    x0 = null;
  }, { passive: true });
})();

// ---------------------------------------------------------------- Salvar
function pendingText() {
  let a = 0, r = 0, c = 0;
  for (const [d, v] of state.pending) {
    if (v === null) r++; else if (state.saved.has(d)) c++; else a++;
  }
  const parts = [];
  if (a) parts.push(`${a} dia${a > 1 ? 's' : ''} para incluir`);
  if (r) parts.push(`${r} dia${r > 1 ? 's' : ''} para remover`);
  if (c) parts.push(`${c} com turno alterado`);
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} e ${parts[parts.length - 1]}` : parts.join('');
}

function updateSaveBar() {
  const pending = hasPending();
  $('pendingInfo').textContent = pending ? `Alterações pendentes: ${pendingText()}` : 'Nenhuma alteração pendente';
  $('saveBar').classList.toggle('has-pending', pending);
  $('btnSave').disabled = !pending || state.saving;
  $('btnDiscard').disabled = !pending || state.saving;
}

function setStatus(msg, kind = 'success', retry) {
  const box = $('saveStatus');
  box.className = `ag-status${msg ? ` is-${kind}` : ''}`;
  box.replaceChildren();
  if (!msg) return;
  box.append(h('span', { text: msg }));
  if (retry) box.append(h('button', { type: 'button', class: 'button secondary ag-retry', onclick: retry, text: 'Tentar novamente' }));
}

async function save() {
  if (!state.selected || !hasPending() || state.saving) return !hasPending();
  state.saving = true;
  $('btnSave').textContent = 'Salvando…';
  updateSaveBar();
  setStatus('');
  const pro = state.selected;
  try {
    const add = [], remove = [], periods = {};
    for (const [d, v] of [...state.pending].sort()) {
      if (v === null) remove.push(d);
      else { periods[d] = v; if (!state.saved.has(d)) add.push(d); }
    }
    const result = await state.api.saveAttendanceChanges(pro.id, add, remove, periods);
    if (state.selected?.id === pro.id) {
      state.saved = toMap(result);
      state.pending.clear();
    }
    setStatus('Agenda atualizada');
    return true;
  } catch (err) {
    setStatus(err.message || 'Não foi possível salvar. Suas marcações foram mantidas.', 'error', () => save());
    return false;
  } finally {
    state.saving = false;
    $('btnSave').textContent = 'Salvar alterações';
    renderCalendar();
    updateSaveBar();
  }
}
$('btnSave').addEventListener('click', save);

function discard(announce = true) {
  state.pending.clear();
  renderCalendar(); updateSaveBar();
  if (announce) setStatus('Alterações descartadas', 'info');
}
$('btnDiscard').addEventListener('click', () => discard());

// Atalho Ctrl/Cmd+S
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && !$('viewApp').hidden) {
    e.preventDefault(); save();
  }
});

// Mudanças feitas por outra recepcionista (Realtime): atualiza o salvo, mantém o pendente
const refreshFromServer = debounce(async () => {
  try {
    const before = state.professionals.map((p) => `${p.id}:${p.name}:${p.specialty}:${p.photo_url}:${p.is_active}`).join();
    const pros = await state.api.listProfessionals({ includeInactive: !!state.account?.canManageProfessionals });
    if (pros.map((p) => `${p.id}:${p.name}:${p.specialty}:${p.photo_url}:${p.is_active}`).join() !== before) {
      state.professionals = pros;
      renderProList();
      if (!$('tabPros').hidden) renderManageList();
      if (state.selected) {
        const fresh = pros.find((p) => p.id === state.selected.id);
        if (fresh) {
          state.selected = fresh;
          $('selName').textContent = fresh.name;
          $('selSpecialty').textContent = fresh.specialty || 'Especialidade não informada';
          $('selAvatar').replaceChildren(avatar(fresh, 'ag-avatar ag-avatar-lg'));
        }
      }
    }
    if (state.selected && !state.saving) {
      state.saved = toMap(await state.api.getProfessionalDays(state.selected.id));
      for (const [d, v] of [...state.pending]) setPending(d, v); // descarta o que já ficou igual ao salvo
      const hadFocus = $('calGrid').contains(document.activeElement);
      renderCalendar(); updateSaveBar();
      if (hadFocus) focusCalendar();
    }
  } catch { /* tenta de novo no próximo aviso */ }
}, 300);

// ---------------------------------------------------------------- Dados do profissional
function linkBtn(href, text, cls = '') {
  return href ? h('a', { class: `ag-action-link ${cls}`, href, target: href.startsWith('http') ? '_blank' : null, rel: 'noopener noreferrer', text }) : null;
}

function renderDetails(det) {
  const box = $('detailsContent');
  const blocks = [
    h('div', { class: 'ag-det-head' },
      avatar(det, 'ag-avatar ag-avatar-lg'),
      h('div', {}, h('h3', { class: 'ag-det-name', text: det.name }), h('p', { class: 'ag-muted', text: det.specialty || 'Especialidade não informada' }),
        det.is_active ? null : h('span', { class: 'ag-badge is-off', text: 'Inativo' })))
  ];
  if (det.contact_phone) {
    blocks.push(h('section', { class: 'ag-det-block' },
      h('h4', { text: 'Contato do profissional' }),
      h('p', { text: det.contact_phone }),
      h('div', { class: 'ag-det-links' },
        linkBtn(telHref(det.contact_phone), 'Ligar'), linkBtn(whatsappHref(det.contact_phone), 'WhatsApp', 'is-wa'))));
  }
  if (det.notes) {
    blocks.push(h('section', { class: 'ag-det-block' }, h('h4', { text: 'Observações' }), h('p', { class: 'ag-prewrap', text: det.notes })));
  }
  const clinics = det.exam_clinics || [];
  blocks.push(h('section', { class: 'ag-det-block' },
    h('h4', { text: 'Clínicas onde pede exames' }),
    clinics.length
      ? h('ul', { class: 'ag-clinic-cards' }, clinics.map((c) => h('li', { class: 'ag-clinic-card' },
          h('p', { class: 'ag-clinic-name', text: c.clinic_name }),
          c.exams ? h('p', {}, h('span', { class: 'ag-muted', text: 'Exames: ' }), c.exams) : null,
          c.phone ? h('p', {}, h('span', { class: 'ag-muted', text: 'Telefone: ' }), c.phone) : null,
          splitAddress(c.address).address ? h('p', {}, h('span', { class: 'ag-muted', text: 'Endereço: ' }), splitAddress(c.address).address) : null,
          c.notes ? h('p', { class: 'ag-prewrap ag-small', text: c.notes }) : null,
          h('div', { class: 'ag-det-links' },
            linkBtn(telHref(c.phone), 'Ligar'),
            linkBtn(whatsappHref(c.phone, `Olá! Sou da recepção do Centro Clínico Conrado Almeida. Gostaria de informações sobre exames solicitados por ${det.name}.`), 'WhatsApp', 'is-wa'),
            linkBtn(splitAddress(c.address).link, 'Ver no mapa'),
            copyButton(() => clinicMessage(det, c))))))
      : h('p', { class: 'ag-muted', text: 'Nenhuma clínica cadastrada.' })));
  box.replaceChildren(...blocks);
}

// ---------------------------------------------------------------- Clínicas indicadas (mensagem para o paciente)
const URL_RE = /https?:\/\/\S+/i;
// O campo "Endereço" aceita o endereço escrito, um link do Google Maps, ou os dois.
function splitAddress(raw) {
  const txt = String(raw || '').trim();
  const link = (txt.match(URL_RE) || [''])[0];
  const address = txt.replace(URL_RE, '').replace(/\s*[-–|,]\s*$/, '').replace(/^\s*[-–|,]\s*/, '').trim();
  // link curto e legível na mensagem (espaços viram +, vírgulas ficam)
  const short = address ? `https://www.google.com/maps?q=${encodeURIComponent(address).replace(/%20/g, '+').replace(/%2C/gi, ',')}` : '';
  return { address, link: link || short };
}
function clinicMessage(det, c) {
  const name = String(det.name || '').trim();
  const art = /^dra\.?\s/i.test(name) ? 'A' : /^dr\.?\s/i.test(name) ? 'O' : '';
  const who = art ? `${art} ${name}` : name;
  const { address, link } = splitAddress(c.address);
  const cn = String(c.clinic_name).trim();
  const place = /^cl[ií]nica\b/i.test(cn) ? `a *${cn}*`
    : /^(laborat[oó]rio|centro|hospital|instituto)\b/i.test(cn) ? `o *${cn}*` : `a clínica *${cn}*`;
  const lines = [`Olá! ${who} indica ${place}${c.exams ? ` para os exames: ${c.exams}` : ''}.`];
  if (c.phone) lines.push(`📞 Contato: ${c.phone}`);
  if (address) lines.push(`📍 Endereço: ${address}`);
  if (link) lines.push(`🗺️ Localização no mapa: ${link}`);
  lines.push('', 'Qualquer dúvida, estamos à disposição. Centro Clínico Conrado Almeida');
  return lines.join('\n');
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* usa o método antigo */ }
  const ta = h('textarea', { 'aria-hidden': 'true', style: 'position:fixed;top:0;left:0;opacity:0;' });
  ta.value = text; document.body.append(ta); ta.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch { ok = false; }
  ta.remove(); return ok;
}
function copyButton(getText, label = 'Copiar mensagem') {
  const btn = h('button', { type: 'button', class: 'ag-chip-btn is-strong ag-copy-btn', text: label });
  btn.addEventListener('click', async () => {
    const ok = await copyText(getText());
    btn.textContent = ok ? 'Copiado! ✓' : 'Não deu para copiar — selecione o texto';
    btn.classList.toggle('is-done', ok);
    clearTimeout(btn._t); btn._t = setTimeout(() => { btn.textContent = label; btn.classList.remove('is-done'); }, 2200);
  });
  return btn;
}
function renderClinics(det) {
  const clinics = (det.exam_clinics || []).filter((c) => c.clinic_name);
  const head = h('div', { class: 'ag-det-head' }, avatar(det, 'ag-avatar ag-avatar-lg'),
    h('div', {}, h('h3', { class: 'ag-det-name', text: det.name }),
      h('p', { class: 'ag-muted', text: clinics.length ? `${clinics.length} clínica${clinics.length > 1 ? 's' : ''} indicada${clinics.length > 1 ? 's' : ''}` : 'Nenhuma clínica cadastrada' })));
  if (!clinics.length) {
    $('clinicsContent').replaceChildren(head, h('p', { class: 'ag-muted', text: 'Cadastre as clínicas em "Editar", no campo "Clínicas onde pede exames".' }));
    return;
  }
  const cards = clinics.map((c) => {
    const msg = clinicMessage(det, c);
    const { address, link } = splitAddress(c.address);
    return h('li', { class: 'ag-clinic-card' },
      h('p', { class: 'ag-clinic-name', text: c.clinic_name }),
      c.exams ? h('p', {}, h('span', { class: 'ag-muted', text: 'Exames: ' }), c.exams) : null,
      c.phone ? h('p', {}, h('span', { class: 'ag-muted', text: 'Contato: ' }), c.phone) : null,
      address ? h('p', {}, h('span', { class: 'ag-muted', text: 'Endereço: ' }), address) : null,
      h('p', { class: 'ag-msg-label', text: 'Mensagem para o paciente' }),
      h('pre', { class: 'ag-msg-preview', text: msg }),
      h('div', { class: 'ag-det-links' },
        copyButton(() => msg),
        linkBtn(link, 'Abrir mapa'),
        linkBtn(whatsappHref(c.phone), 'WhatsApp da clínica', 'is-wa')));
  });
  const all = clinics.length > 1
    ? h('div', { class: 'ag-copy-all' }, copyButton(() => clinics.map((c) => clinicMessage(det, c)).join('\n\n———\n\n'), 'Copiar todas as clínicas'))
    : null;
  $('clinicsContent').replaceChildren(head, h('ul', { class: 'ag-clinic-cards' }, cards), all);
}
async function openClinics(id) {
  $('clinicsContent').replaceChildren(h('p', { class: 'ag-muted', text: 'Carregando…' }));
  $('dlgClinics').showModal();
  try {
    renderClinics(await state.api.getProfessionalDetails(id));
  } catch (err) {
    $('clinicsContent').replaceChildren(h('p', { class: 'ag-error', text: err.message }));
  }
}

let detailsId = null;
async function openDetails(id) {
  detailsId = id;
  $('btnDetailsEdit').hidden = !state.account?.canManageProfessionals;
  $('detailsContent').replaceChildren(h('p', { class: 'ag-muted', text: 'Carregando…' }));
  $('dlgDetails').showModal();
  try {
    renderDetails(await state.api.getProfessionalDetails(id));
  } catch (err) {
    $('detailsContent').replaceChildren(h('p', { class: 'ag-error', text: err.message }));
  }
}
$('btnDetails').addEventListener('click', () => state.selected && openDetails(state.selected.id));
$('btnDetailsEdit').addEventListener('click', () => { $('dlgDetails').close(); openEditor(detailsId); });

document.querySelectorAll('dialog [data-close]').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));
// Clique fora do conteúdo fecha (menos no editor, para não perder o que foi digitado)
document.querySelectorAll('dialog').forEach((dlg) => dlg.addEventListener('click', (e) => {
  if (e.target === dlg && (dlg.id === 'dlgDetails' || dlg.id === 'dlgClinics')) dlg.close();
}));

// ---------------------------------------------------------------- Gestão de profissionais
function renderManageList() {
  const q = $('manageSearch').value;
  const list = state.professionals.filter((p) => matchesSearch(p, q));
  $('manageCount').textContent = `${list.length} de ${state.professionals.length} profissionais`;
  $('manageList').replaceChildren(...list.map((p) => h('li', { class: 'ag-manage-item' },
    avatar(p),
    h('div', { class: 'ag-pro-text' },
      h('span', { class: 'ag-pro-name', text: p.name }),
      h('span', { class: 'ag-pro-spec', text: p.specialty || 'Especialidade não informada' })),
    h('span', { class: `ag-badge ${p.is_active ? 'is-on' : 'is-off'}`, text: p.is_active ? 'Ativo' : 'Inativo' }),
    h('div', { class: 'ag-manage-actions' },
      h('button', { type: 'button', class: 'ag-chip-btn', onclick: () => openClinics(p.id), 'aria-label': `Clínicas indicadas por ${p.name}`, text: 'Clínicas' }),
      h('button', { type: 'button', class: 'ag-chip-btn', onclick: () => openDetails(p.id), 'aria-label': `Dados de ${p.name}`, text: 'Dados' }),
      h('button', { type: 'button', class: 'ag-chip-btn is-strong', onclick: () => openEditor(p.id), 'aria-label': `Editar ${p.name}`, text: 'Editar' })))));
}
$('manageSearch').addEventListener('input', renderManageList);
$('btnNewPro').addEventListener('click', () => openEditor(null));

const editor = { id: null, photoUrl: null, originalPhoto: null, photoBlob: null, previewUrl: null };

function clinicRow(c = {}) {
  const n = Math.random().toString(36).slice(2, 8);
  const field = (key, label, type = 'text', extra = {}) => h('div', { class: 'ag-field' },
    h('label', { for: `c-${key}-${n}`, text: label }),
    type === 'textarea'
      ? h('textarea', { id: `c-${key}-${n}`, dataset: { key }, rows: 2, maxlength: 1000, ...extra }, c[key] || '')
      : h('input', { id: `c-${key}-${n}`, type, dataset: { key }, value: c[key] || '', autocomplete: 'off', ...extra }));
  const row = h('div', { class: 'ag-clinic-row' },
    h('div', { class: 'ag-grid-2' },
      field('clinic_name', 'Nome da clínica *', 'text', { maxlength: 160 }),
      field('exams', 'Exames que pede lá', 'text', { maxlength: 1000, placeholder: 'Ex.: ultrassom, ressonância' }),
      field('phone', 'Telefone / WhatsApp', 'tel', { maxlength: 60, inputmode: 'tel' }),
      field('address', 'Endereço ou link do Maps', 'text', { maxlength: 300, placeholder: 'Rua, número, bairro — ou cole o link do Google Maps' })),
    field('notes', 'Observação', 'textarea'),
    h('button', { type: 'button', class: 'ag-link-btn ag-danger-text', text: 'Remover clínica', onclick: () => { row.remove(); $('edAddClinic').focus(); } }));
  return row;
}

function setEditorPhoto(url) {
  if (editor.previewUrl) URL.revokeObjectURL(editor.previewUrl);
  editor.previewUrl = null;
  $('edPhotoPreview').replaceChildren(avatar({ name: $('edName').value || '?', photo_url: url }, 'ag-avatar ag-avatar-xl'));
  $('edPhotoRemove').hidden = !url;
}

async function openEditor(id) {
  Object.assign(editor, { id, photoUrl: null, originalPhoto: null, photoBlob: null });
  showError($('edError'), '');
  $('edDelete').hidden = !id;
  $('dlgEditorTitle').textContent = id ? 'Editar profissional' : 'Novo profissional';
  $('editorForm').reset();
  $('edClinics').replaceChildren();
  $('edActive').checked = true;
  let det = { name: '', specialty: '', photo_url: null, is_active: true, contact_phone: '', notes: '', exam_clinics: [] };
  $('dlgEditor').showModal();
  if (id) {
    try {
      $('edSave').disabled = true;
      det = await state.api.getProfessionalDetails(id);
    } catch (err) {
      showError($('edError'), err.message);
      return;
    } finally { $('edSave').disabled = false; }
  }
  $('edName').value = det.name;
  $('edSpecialty').value = det.specialty || '';
  $('edActive').checked = det.is_active !== false;
  $('edPhone').value = det.contact_phone || '';
  $('edNotes').value = det.notes || '';
  editor.photoUrl = editor.originalPhoto = det.photo_url || null;
  setEditorPhoto(editor.photoUrl);
  (det.exam_clinics || []).forEach((c) => $('edClinics').append(clinicRow(c)));
  $('edName').focus();
}

$('edAddClinic').addEventListener('click', () => {
  const row = clinicRow();
  $('edClinics').append(row);
  row.querySelector('input').focus();
});

$('edPhotoFile').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  try {
    editor.photoBlob = await prepareSquarePhoto(file);
    editor.photoUrl = 'pending';
    if (editor.previewUrl) URL.revokeObjectURL(editor.previewUrl);
    editor.previewUrl = URL.createObjectURL(editor.photoBlob);
    const wrap = h('span', { class: 'ag-avatar ag-avatar-xl', 'aria-hidden': 'true' }, h('img', { src: editor.previewUrl, alt: '' }));
    $('edPhotoPreview').replaceChildren(wrap);
    $('edPhotoRemove').hidden = false;
    showError($('edError'), '');
  } catch (err) {
    showError($('edError'), err.message);
  }
});
$('edPhotoRemove').addEventListener('click', () => {
  editor.photoBlob = null; editor.photoUrl = null;
  setEditorPhoto(null);
});
$('edName').addEventListener('input', () => { if (!editor.photoUrl) setEditorPhoto(null); });

bindForm($('editorForm'), async () => {
  const name = $('edName').value.trim();
  if (name.length < 2) { showError($('edError'), 'Informe o nome do profissional.'); $('edName').focus(); return; }
  const clinics = [...$('edClinics').querySelectorAll('.ag-clinic-row')].map((row) => {
    const o = {};
    row.querySelectorAll('[data-key]').forEach((el) => { o[el.dataset.key] = el.value.trim(); });
    return o;
  });
  const missing = clinics.findIndex((c) => !c.clinic_name && (c.exams || c.phone || c.address || c.notes));
  if (missing >= 0) {
    showError($('edError'), 'Informe o nome da clínica (ou remova a linha vazia).');
    $('edClinics').querySelectorAll('.ag-clinic-row')[missing].querySelector('[data-key="clinic_name"]').focus();
    return;
  }
  const btn = $('edSave');
  btn.disabled = true; btn.textContent = 'Salvando…';
  showError($('edError'), '');
  try {
    let photo = editor.photoUrl;
    if (editor.photoBlob) {
      const base = normalize(name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'profissional';
      photo = await state.api.uploadPhoto(editor.photoBlob, base);
    }
    const id = await state.api.saveProfessionalProfile(editor.id, {
      name, specialty: $('edSpecialty').value.trim(), photo_url: photo || null,
      is_active: $('edActive').checked, contact_phone: $('edPhone').value.trim(),
      notes: $('edNotes').value, exam_clinics: clinics.filter((c) => c.clinic_name)
    });
    if (editor.originalPhoto && editor.originalPhoto !== photo) state.api.deletePhoto(editor.originalPhoto);
    editor.photoBlob = null;
    $('dlgEditor').close();
    await loadProfessionals();
    if (state.selected?.id === id) {
      const fresh = state.professionals.find((p) => p.id === id);
      if (fresh && fresh.is_active) {
        state.selected = fresh;
        $('selName').textContent = fresh.name;
        $('selSpecialty').textContent = fresh.specialty || 'Especialidade não informada';
        $('selAvatar').replaceChildren(avatar(fresh, 'ag-avatar ag-avatar-lg'));
      } else {
        clearSelection();
      }
    }
    announce(editor.id ? 'Profissional atualizado' : 'Profissional adicionado');
  } catch (err) {
    showError($('edError'), err.message);
  } finally {
    btn.disabled = false; btn.textContent = 'Salvar';
  }
});

function clearSelection() {
  state.selected = null;
  state.pending.clear(); state.saved.clear();
  $('calBody').hidden = true; $('calEmpty').hidden = false;
  $('tabAgenda').classList.remove('has-selection');
  renderProList(); updateSaveBar();
}

$('edDelete').addEventListener('click', async () => {
  const name = $('edName').value || 'este profissional';
  $('dlgDeleteText').textContent = `${name} será apagado(a) junto com todos os dias de atendimento e dados internos. Isso não pode ser desfeito. Se for só uma pausa, desmarque "Ativo" em vez de apagar.`;
  const choice = await openChoice($('dlgDelete'));
  if (choice !== 'confirm') { $('edDelete').focus(); return; }
  try {
    await state.api.deleteProfessional(editor.id);
    if (editor.originalPhoto) state.api.deletePhoto(editor.originalPhoto);
    if (state.selected?.id === editor.id) clearSelection();
    $('dlgEditor').close();
    await loadProfessionals();
    announce('Profissional apagado');
  } catch (err) {
    showError($('edError'), err.message);
  }
});

// Aviso rápido (toast acessível)
function announce(msg) {
  let t = document.getElementById('agToast');
  if (!t) {
    t = h('div', { id: 'agToast', class: 'ag-toast', role: 'status', 'aria-live': 'polite' });
    document.body.append(t);
  }
  t.textContent = msg;
  t.classList.add('is-visible');
  clearTimeout(announce.timer);
  announce.timer = setTimeout(() => t.classList.remove('is-visible'), 3200);
}

mobileQuery.addEventListener('change', () => setPickerOpen(false));

boot();
