// Seção pública "Próximos atendimentos" (página inicial):
// filtros por período, calendário com as fotos dos profissionais nos dias,
// lista compacta por profissional e janela com as datas de cada profissional.
// Carrega ao abrir, atualiza sozinha pelo Supabase Realtime e reconsulta ao reconectar.
import { getBackend } from './backend.js?v=20261208l';
import { CLINIC_WHATSAPP } from './config.js?v=20261208l';
import {
  todayISO, addDaysISO, weekdayOf, monthKey, addMonths, daysInMonth, monthLabel, longDateLabel,
  dayMonthLabel, matchesSearch, normalize as normalizeTxt, h, avatar, debounce, isoToUTC
} from './utils.js?v=20261208l';

const EMPTY_TEXT = 'Novos dias de atendimento serão divulgados em breve';
const WD = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const WD_FULL = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const fmtWdShort = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', timeZone: 'UTC' });
const wdShort = (iso) => { const s = fmtWdShort.format(isoToUTC(iso)).replace('.', ''); return s.charAt(0).toUpperCase() + s.slice(1); };
const chipLabel = (iso) => `${wdShort(iso)} ${dayMonthLabel(iso)}`;
const PERIOD = { morning: 'Manhã', afternoon: 'Tarde' };
const periodChip = (iso, period) => (PERIOD[period] ? `${wdShort(iso)} · ${PERIOD[period]} ${dayMonthLabel(iso)}` : chipLabel(iso));
const periodText = (period) => (PERIOD[period] ? ` (${PERIOD[period].toLowerCase()})` : '');

// Página inicial: inicia sozinho. Na área da recepção, admin.js chama initPublicAgenda().
const homeRoot = document.getElementById('proximos-atendimentos');
if (homeRoot && !homeRoot.dataset.manual) initPublicAgenda(homeRoot, document.getElementById('paProDialog'));

export function initPublicAgenda(root, dlg) {
  const $ = (sel) => root.querySelector(sel);
  const els = {
    chips: $('.pa-chips'), search: $('#paSearch'), summary: $('.pa-summary'),
    calMonth: $('.pa-cal-month'), calGrid: $('.pa-cal-grid'), calPrev: $('.pa-cal-prev'), calNext: $('.pa-cal-next'),
    calHint: $('.pa-cal-hint'), list: $('.pa-list'), empty: $('.pa-empty'), status: $('.pa-status'), body: $('.pa-body')
  };

  const state = {
    items: [],            // { professional_id, attendance_date, name, specialty, photo_url, sort_order }
    mode: 'week',         // week | next | month | all | custom
    start: null, end: null,
    anchor: null,         // 1º clique no calendário (escolha de período)
    query: '',
    month: monthKey(todayISO()),
    focusDate: todayISO(),
    userPicked: false,
    dlgPro: null, dlgMonth: null
  };
  let api = null, loading = false, again = false, lastToday = todayISO();

  // ---------- Períodos ----------
  // Semana da clínica: segunda a sábado.
  const mondayOf = (d) => addDaysISO(d, -((weekdayOf(d) + 6) % 7));
  function currentMonday() {
    const t = todayISO(), wd = weekdayOf(t);
    return wd === 0 ? addDaysISO(t, 1) : mondayOf(t); // domingo: já vale a semana seguinte
  }
  function rangeFor(mode) {
    const t = todayISO(), mon = currentMonday();
    // Clínica abre de segunda a sábado: domingo nunca entra no destaque
    if (mode === 'week') return [t > mon ? t : mon, addDaysISO(mon, 5)];
    if (mode === 'next') return [addDaysISO(mon, 7), addDaysISO(mon, 12)];
    if (mode === 'month') return [t, `${monthKey(t)}-${String(daysInMonth(monthKey(t))).padStart(2, '0')}`];
    if (mode === 'all') return [t, null];
    return [state.start, state.end];
  }
  function setMode(mode, { fromUser = true } = {}) {
    state.mode = mode;
    state.anchor = null;
    if (mode !== 'custom') {
      [state.start, state.end] = rangeFor(mode);
      state.month = monthKey(mode === 'next' || mode === 'week' ? state.start : todayISO());
    }
    if (fromUser) state.userPicked = true;
    renderAll();
  }

  // specRe: filtro exato vindo de um botão de especialidade (ex.: "Pediatria" sem trazer odontopediatras)
  const matchPro = (it) => (state.specRe ? state.specRe.test(normalizeTxt(it.specialty)) : matchesSearch(it, state.query));
  const visibleItems = () => state.items.filter((it) => it.attendance_date >= todayISO() && matchPro(it));
  const inRange = (d) => d >= state.start && (!state.end || d <= state.end);

  // ---------- Filtros ----------
  els.chips.addEventListener('click', (e) => {
    const b = e.target.closest('[data-mode]');
    if (b) setMode(b.dataset.mode);
  });
  els.search.addEventListener('input', debounce(() => { state.query = els.search.value; state.specRe = null; renderAll(); }, 120));
  // Botões de especialidade da seção "Serviços": mostram todas as datas dessa especialidade
  document.addEventListener('pa:specialty', (e) => {
    const { label, pattern } = e.detail || {};
    els.search.value = label || '';
    state.query = label || '';
    try { state.specRe = pattern ? new RegExp(pattern) : null; } catch { state.specRe = null; }
    setMode('all');
  });

  function renderChips() {
    els.chips.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === state.mode)));
    const custom = els.chips.querySelector('.pa-chip-custom');
    if (state.mode === 'custom') {
      custom.hidden = false;
      custom.querySelector('span').textContent = state.start === state.end
        ? chipLabel(state.start) : `${chipLabel(state.start)} a ${chipLabel(state.end)}`;
    } else custom.hidden = true;
  }
  els.chips.querySelector('.pa-chip-clear').addEventListener('click', () => setMode('week'));

  // ---------- Calendário com fotos ----------
  function byDate(list) {
    const m = new Map();
    for (const it of list) { if (!m.has(it.attendance_date)) m.set(it.attendance_date, []); m.get(it.attendance_date).push(it); }
    return m;
  }

  function dayButton(d, pros, t) {
    const past = d < t;
    const cls = ['pa-day'];
    if (pros.length) cls.push('has-pros');
    if (past) cls.push('is-past');
    if (d === t) cls.push('is-today');
    const closed = weekdayOf(d) === 0 && !pros.length; // domingo sem atendimento fica apagado
    if (closed) cls.push('is-closed');
    if (state.start && state.end && inRange(d) && !past && !closed) cls.push('in-range');
    if (d === state.start && !closed) cls.push('is-start');
    if (d === (state.end || state.start) && !closed) cls.push('is-end');
    const max = 2;
    const faces = h('span', { class: 'pa-faces', 'aria-hidden': 'true' },
      pros.slice(0, max).map((it) => avatar(it, `ag-avatar pa-face${PERIOD[it.period] ? ' is-half' : ''}`)),
      pros.length > max ? h('span', { class: 'pa-more', text: `+${pros.length - max}` }) : null);
    const label = `${longDateLabel(d)}${d === t ? ', hoje' : ''}: ${pros.length
      ? `${pros.length} profissiona${pros.length > 1 ? 'is' : 'l'} — ${pros.map((p) => p.name + periodText(p.period)).join(', ')}` : 'sem atendimentos'}`;
    return h('button', {
      type: 'button', class: cls.join(' '), dataset: { date: d }, 'aria-label': label,
      'aria-disabled': past ? 'true' : null, 'aria-pressed': String(!!(state.start && state.mode === 'custom' && inRange(d))),
      tabindex: d === state.focusDate ? '0' : '-1'
    }, h('span', { class: 'pa-day-num', text: Number(d.slice(8)) }), pros.length ? faces : null);
  }
  function renderCalendar() {
    const ym = state.month, t = todayISO();
    const map = byDate(visibleItems());
    els.calMonth.textContent = monthLabel(ym);
    els.calPrev.disabled = ym <= monthKey(t);
    if (monthKey(state.focusDate) !== ym) state.focusDate = ym === monthKey(t) ? t : `${ym}-01`;
    const head = h('div', { role: 'row', class: 'pa-cal-row' },
      WD.map((w, i) => h('span', { role: 'columnheader', class: 'pa-cal-wd', 'aria-label': WD_FULL[i], text: w })));
    const cells = [];
    const lead = weekdayOf(`${ym}-01`);
    for (let i = 0; i < lead; i++) cells.push(h('span', { role: 'gridcell', class: 'pa-cal-cell' }));
    for (let n = 1; n <= daysInMonth(ym); n++) {
      const d = `${ym}-${String(n).padStart(2, '0')}`;
      cells.push(h('span', { role: 'gridcell', class: 'pa-cal-cell' }, dayButton(d, map.get(d) || [], t)));
    }
    while (cells.length % 7) cells.push(h('span', { role: 'gridcell', class: 'pa-cal-cell' }));
    const rows = [];
    for (let i = 0; i < cells.length; i += 7) rows.push(h('div', { role: 'row', class: 'pa-cal-row' }, cells.slice(i, i + 7)));
    els.calGrid.replaceChildren(head, ...rows);
    els.calHint.textContent = state.anchor
      ? 'Agora toque no último dia do período (ou no mesmo dia para ver só ele).'
      : 'Toque num dia para ver quem atende. Toque em dois dias para escolher um período.';
  }

  function pickDate(d) {
    if (d < todayISO()) return;
    if (!state.anchor) {
      state.anchor = d; state.start = d; state.end = d;
    } else {
      if (d < state.anchor) { state.start = d; state.end = state.anchor; } else { state.start = state.anchor; state.end = d; }
      state.anchor = null;
    }
    state.mode = 'custom'; state.userPicked = true; state.focusDate = d;
    renderAll();
    els.calGrid.querySelector(`[data-date="${d}"]`)?.focus({ preventScroll: true });
  }

  els.calGrid.addEventListener('click', (e) => {
    const b = e.target.closest('.pa-day');
    if (b && b.getAttribute('aria-disabled') !== 'true') pickDate(b.dataset.date);
  });
  els.calGrid.addEventListener('keydown', (e) => {
    const b = e.target.closest('.pa-day'); if (!b) return;
    const d = b.dataset.date;
    const mv = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    let next = mv ? addDaysISO(d, mv) : null;
    if (e.key === 'PageDown' || e.key === 'PageUp') {
      const ym = addMonths(monthKey(d), e.key === 'PageDown' ? 1 : -1);
      next = `${ym}-${String(Math.min(Number(d.slice(8)), daysInMonth(ym))).padStart(2, '0')}`;
    }
    if (!next) return;
    e.preventDefault();
    if (monthKey(next) < monthKey(todayISO())) return;
    state.focusDate = next; state.month = monthKey(next);
    renderCalendar();
    els.calGrid.querySelector(`[data-date="${next}"]`)?.focus();
  });
  const goMonth = (n) => { const ym = addMonths(state.month, n); if (ym < monthKey(todayISO())) return; state.month = ym; renderCalendar(); };
  els.calPrev.addEventListener('click', () => goMonth(-1));
  els.calNext.addEventListener('click', () => goMonth(1));
  swipe(els.calGrid, goMonth);

  // ---------- Lista compacta por profissional ----------
  function groups(list) {
    const m = new Map();
    for (const it of list) {
      if (!m.has(it.professional_id)) m.set(it.professional_id, { ...it, dates: [] });
      m.get(it.professional_id).dates.push({ d: it.attendance_date, p: it.period || 'full' });
    }
    return [...m.values()].sort((a, b) => a.dates[0].d.localeCompare(b.dates[0].d) || (a.sort_order ?? 0) - (b.sort_order ?? 0));
  }

  // Resume as datas de um profissional em poucos chips:
  // semana com todos os dias úteis (seg–sex, de hoje em diante) → "Todos os dias".
  function chipsFor(dates) {
    const t = todayISO();
    const byWeek = new Map();
    for (const x of dates) {
      const wk = addDaysISO(x.d, -((weekdayOf(x.d) + 6) % 7));
      if (!byWeek.has(wk)) byWeek.set(wk, []);
      byWeek.get(wk).push(x);
    }
    const spanDays = state.end ? Math.round((isoToUTC(state.end) - isoToUTC(state.start)) / 864e5) : Infinity;
    const multiWeek = byWeek.size > 1 || spanDays > 6; // período maior que uma semana: mostra as datas
    const chips = [];
    for (const [wk, xs] of byWeek) {
      const need = [0, 1, 2, 3, 4].map((i) => addDaysISO(wk, i)).filter((d) => d >= t && inRange(d));
      const have = new Map(xs.map((x) => [x.d, x.p]));
      const covered = need.length >= 2 && need.every((d) => have.has(d));
      let rest = xs;
      if (covered) {
        const pers = new Set(need.map((d) => have.get(d)));
        const per = pers.size === 1 ? [...pers][0] : 'full';
        chips.push({
          text: multiWeek ? `Todos os dias ${need[0].slice(8)}–${dayMonthLabel(need[need.length - 1])}` : 'Todos os dias',
          p: per, label: `todos os dias úteis de ${longDateLabel(need[0])} a ${longDateLabel(need[need.length - 1])}${periodText(per)}`
        });
        rest = xs.filter((x) => !need.includes(x.d));
      }
      for (const x of rest) {
        chips.push({ text: x.d === t ? 'Hoje' : chipLabel(x.d), p: x.p, today: x.d === t, label: longDateLabel(x.d) + periodText(x.p) });
      }
    }
    return chips;
  }

  function chipEl(c) {
    return h('span', { class: `pa-date-chip${c.today ? ' is-today' : ''}${PERIOD[c.p] ? ` is-${c.p}` : ''}` },
      c.text, PERIOD[c.p] ? h('small', { class: 'pa-chip-per', text: PERIOD[c.p].toLowerCase() }) : null);
  }

  function renderList() {
    const all = visibleItems();
    const list = all.filter((it) => inRange(it.attendance_date));
    const gs = groups(list);
    const period = state.end
      ? (state.start === state.end ? longDateLabel(state.start) : `${dayMonthLabel(state.start)} a ${dayMonthLabel(state.end)}`)
      : 'a partir de hoje';
    if (!state.items.length) {
      els.body.hidden = true; els.empty.hidden = false; els.empty.replaceChildren(EMPTY_TEXT);
      els.summary.textContent = '';
      return;
    }
    els.body.hidden = false; els.empty.hidden = true;
    els.summary.textContent = gs.length
      ? `${gs.length} profissiona${gs.length > 1 ? 'is' : 'l'} · ${list.length} atendimento${list.length > 1 ? 's' : ''} · ${period}`
      : `Nenhum atendimento ${state.end ? 'em ' + period : 'encontrado'}`;
    if (!gs.length) {
      const nextItem = all.find((it) => it.attendance_date > (state.end || '9999'));
      els.list.replaceChildren(h('li', { class: 'pa-none' },
        h('p', { text: state.specRe
          ? `Ainda não há datas de ${state.query} divulgadas. Fale com a recepção pelo WhatsApp para agendar.`
          : state.query ? 'Nenhum profissional encontrado com essa busca.' : 'Sem atendimentos neste período.' }),
        nextItem ? h('button', { type: 'button', class: 'pa-link', text: 'Ver todos os próximos', onclick: () => setMode('all') }) : null));
      return;
    }
    els.list.replaceChildren(...gs.map((g) => {
      const chips = chipsFor(g.dates);
      return h('li', {},
        h('button', {
          type: 'button', class: 'pa-row', onclick: () => openPro(g.professional_id),
          'aria-label': `${g.name}${g.specialty ? ', ' + g.specialty : ''}. Atende ${chips.map((c) => c.label).join('; ')}. Ver todas as datas.`
        },
          avatar(g, 'ag-avatar pa-row-photo'),
          h('span', { class: 'pa-row-text' },
            h('span', { class: 'pa-row-name', text: g.name }),
            h('span', { class: 'pa-row-spec', text: g.specialty || '\u00a0' })),
          h('span', { class: 'pa-row-dates', 'aria-hidden': 'true' },
            chips.map(chipEl),
            h('span', { class: 'pa-date-chip is-more', hidden: true })),
          h('span', { class: 'pa-row-cta', 'aria-hidden': 'true', text: 'Ver datas' })));
    }));
    fitAll();
    document.fonts?.ready?.then(fitAll);
  }

  // Datas sempre numa linha só: mostra os chips que couberem e "+N" para o resto.
  function fitRow(box) {
    const chips = [...box.querySelectorAll('.pa-date-chip:not(.is-more)')];
    const more = box.querySelector('.is-more');
    chips.forEach((c) => { c.hidden = false; });
    more.hidden = true;
    if (!box.clientWidth) return;
    let hiddenCount = 0;
    const overflow = () => box.scrollWidth > box.clientWidth + 1;
    if (!overflow()) return;
    more.hidden = false;
    for (let i = chips.length - 1; i >= 1 && overflow(); i--) {
      chips[i].hidden = true; hiddenCount++;
      more.textContent = `+${hiddenCount}`;
    }
    if (!hiddenCount) more.hidden = true;
    more.setAttribute('aria-hidden', 'true');
    more.title = `Mais ${hiddenCount} data${hiddenCount > 1 ? 's' : ''}`;
  }
  const fitAll = () => els.list.querySelectorAll('.pa-row-dates').forEach(fitRow);
  if ('ResizeObserver' in window) new ResizeObserver(debounce(fitAll, 60)).observe(els.list);
  else window.addEventListener('resize', debounce(fitAll, 120));

  // ---------- Janela do profissional ----------
  function proEntries(id) {
    return state.items.filter((it) => it.professional_id === id && it.attendance_date >= todayISO());
  }
  function proDates(id) { return proEntries(id).map((it) => it.attendance_date); }
  function openPro(id) {
    const it = state.items.find((x) => x.professional_id === id);
    if (!it) return;
    state.dlgPro = it;
    state.dlgDate = null;
    const dates = proDates(id);
    state.dlgMonth = monthKey(dates[0] || todayISO());
    renderPro();
    dlg.showModal();
  }
  function renderPro() {
    const p = state.dlgPro; if (!p) return;
    const entries = proEntries(p.professional_id);
    const dates = entries.map((e) => e.attendance_date);
    if (!dates.length) { dlg.close(); return; }
    const per = new Map(entries.map((e) => [e.attendance_date, e.period || 'full']));
    const set = new Set(dates);
    if (state.dlgDate && !set.has(state.dlgDate)) state.dlgDate = null; // data removida pela recepção
    const picked = state.dlgDate;
    const pick = (d) => {
      state.dlgDate = state.dlgDate === d ? null : d; // tocar de novo desmarca
      state.dlgMonth = monthKey(d);
      renderPro();
      dlg.querySelector(`[data-pick="${d}"]`)?.focus({ preventScroll: true });
    };
    const pickCls = (d) => (picked ? (d === picked ? ' is-picked' : ' is-dim') : '');
    const ym = state.dlgMonth, t = todayISO();
    const cells = [];
    for (let i = 0; i < weekdayOf(`${ym}-01`); i++) cells.push(h('span', { class: 'pa-cal-cell' }));
    for (let n = 1; n <= daysInMonth(ym); n++) {
      const d = `${ym}-${String(n).padStart(2, '0')}`;
      const on = set.has(d);
      const half = on && PERIOD[per.get(d)];
      const cls = `pa-pday${on ? ' is-on' : ''}${half ? ' is-half' : ''}${d < t ? ' is-past' : ''}${d === t ? ' is-today' : ''}${on ? pickCls(d) : ''}`;
      cells.push(h('span', { class: 'pa-cal-cell' },
        h(on ? 'button' : 'span', on
          ? { type: 'button', class: cls, dataset: { pick: d }, 'aria-pressed': String(d === picked),
              'aria-label': `${longDateLabel(d)}: atende${periodText(per.get(d))}. Escolher esta data`, onclick: () => pick(d) }
          : { class: cls, 'aria-hidden': 'true' },
          on ? avatar(p, 'ag-avatar pa-pday-photo') : null,
          half ? h('span', { class: 'pa-pday-period', text: half }) : null,
          h('span', { class: 'pa-day-num', text: n }))));
    }
    const msg = picked
      ? `Olá! Gostaria de agendar com ${p.name} no dia ${longDateLabel(picked)}${periodText(per.get(picked))} no Centro Clínico Conrado Almeida.`
      : `Olá! Gostaria de agendar com ${p.name} no Centro Clínico Conrado Almeida. Datas disponíveis: ${entries.slice(0, 6).map((e) => dayMonthLabel(e.attendance_date) + periodText(e.period)).join(', ')}.`;
    const monthHas = (m) => dates.some((d) => monthKey(d) === m);
    const body = dlg.querySelector('.pa-dlg-body');
    body.replaceChildren(...[
      h('div', { class: 'pa-dlg-head' },
        avatar(p, 'ag-avatar pa-dlg-photo'),
        h('div', {},
          h('h3', { id: 'paProDialogTitle', class: 'pa-dlg-name', text: p.name }),
          p.specialty ? h('p', { class: 'pa-row-spec', text: p.specialty }) : null,
          h('p', { class: 'pa-dlg-count', text: `${dates.length} data${dates.length > 1 ? 's' : ''} de atendimento` })),
        h('button', { type: 'button', class: 'ag-close', 'aria-label': 'Fechar', text: '×', onclick: () => dlg.close() })),
      h('div', { class: 'pa-cal-head' },
        h('button', { type: 'button', class: 'carousel-btn', 'aria-label': 'Mês anterior', disabled: ym <= monthKey(t),
          onclick: () => { state.dlgMonth = addMonths(ym, -1); renderPro(); } }, arrow('M15 19l-7-7 7-7')),
        h('p', { class: 'pa-cal-month', 'aria-live': 'polite', text: monthLabel(ym) }),
        h('button', { type: 'button', class: 'carousel-btn', 'aria-label': 'Próximo mês',
          disabled: !dates.some((d) => monthKey(d) > ym),
          onclick: () => { state.dlgMonth = addMonths(ym, 1); renderPro(); } }, arrow('M9 5l7 7-7 7'))),
      h('div', { class: 'pa-pcal' },
        h('div', { class: 'pa-cal-row', 'aria-hidden': 'true' }, WD.map((w) => h('span', { class: 'pa-cal-wd', text: w }))),
        h('div', { class: 'pa-pcal-grid' }, cells)),
      monthHas(ym) ? null : h('p', { class: 'pa-cal-hint', text: 'Sem atendimentos neste mês.' }),
      h('h4', { class: 'pa-dlg-sub', text: picked ? 'Data escolhida' : 'Próximas datas — toque para escolher' }),
      h('ul', { class: 'pa-dlg-dates' }, entries.slice(0, 12).map(({ attendance_date: d, period: pp }) => h('li', {},
        h('button', { type: 'button', class: `pa-date-chip is-btn${!picked && monthKey(d) === ym ? ' is-month' : ''}${PERIOD[pp] ? ` is-${pp}` : ''}${pickCls(d)}`, text: periodChip(d, pp),
          dataset: { pick: d }, 'aria-pressed': String(d === picked),
          'aria-label': `${longDateLabel(d)}${periodText(pp)} — escolher esta data`,
          onclick: () => pick(d) })))),
      h('a', { class: 'button primary pa-dlg-cta', href: `https://wa.me/${CLINIC_WHATSAPP}?text=${encodeURIComponent(msg)}`,
        target: '_blank', rel: 'noreferrer', text: picked ? `Agendar ${dayMonthLabel(picked)} pelo WhatsApp` : 'Agendar pelo WhatsApp' })].filter(Boolean));
    swipe(body.querySelector('.pa-pcal'), (n) => {
      const nm = addMonths(state.dlgMonth, n);
      if (nm < monthKey(t) || (n > 0 && !dates.some((d) => monthKey(d) > state.dlgMonth))) return;
      state.dlgMonth = nm; renderPro();
    });
  }
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', () => { state.dlgPro = null; state.dlgDate = null; });

  // ---------- Render geral ----------
  function renderAll() {
    if (state.mode !== 'custom') [state.start, state.end] = rangeFor(state.mode);
    renderChips(); renderCalendar(); renderList();
    if (dlg.open) renderPro();
  }

  // Remoção recebida pelo Realtime: some na hora
  function removeKey(key) {
    const before = state.items.length;
    state.items = state.items.filter((it) => `${it.professional_id}|${it.attendance_date}` !== key);
    if (state.items.length !== before) renderAll();
  }

  async function load() {
    if (!api) return;
    if (loading) { again = true; return; }
    loading = true;
    try {
      const data = await api.listUpcoming();
      state.items = data.sort((a, b) => a.attendance_date.localeCompare(b.attendance_date)
        || (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.name.localeCompare(b.name));
      // Se a semana estiver vazia e a pessoa ainda não escolheu nada, mostra todos os próximos
      if (!state.userPicked) {
        const [s, e] = rangeFor('week');
        const weekHas = state.items.some((it) => it.attendance_date >= s && it.attendance_date <= e);
        state.mode = weekHas ? 'week' : 'all';
        state.month = monthKey(weekHas ? s : todayISO());
      }
      els.status.textContent = '';
      renderAll();
    } catch (err) {
      console.warn(err);
      if (!state.items.length) renderAll();
      els.status.textContent = 'Não foi possível atualizar agora. Tentaremos de novo em instantes.';
    } finally {
      loading = false;
      if (again) { again = false; load(); }
    }
  }
  const loadSoon = debounce(load, 200);

  (async () => {
    try { api = await getBackend(); } catch (err) { console.warn(err); renderAll(); return; }
    await load();
    root.classList.remove('is-loading');
    api.subscribe(api.PUBLIC_CHANNEL, { onChange: loadSoon, onDelete: removeKey, onReconnect: load });
  })();

  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') loadSoon(); });
  window.addEventListener('online', load);
  window.addEventListener('pageshow', (e) => { if (e.persisted) load(); });
  setInterval(() => { const t = todayISO(); if (t !== lastToday) { lastToday = t; renderAll(); load(); } }, 60_000);
  setInterval(() => { if (document.visibilityState === 'visible') load(); }, 5 * 60_000);
}

function arrow(d) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', d); path.setAttribute('stroke', 'currentColor'); path.setAttribute('stroke-width', '2');
  path.setAttribute('fill', 'none'); path.setAttribute('stroke-linecap', 'round'); path.setAttribute('stroke-linejoin', 'round');
  svg.append(path);
  return svg;
}

function swipe(el, cb) {
  if (!el) return;
  let x0 = null, y0 = null;
  el.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  el.addEventListener('touchend', (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) cb(dx < 0 ? 1 : -1);
    x0 = null;
  }, { passive: true });
}
