// Blocos do painel do perfil: ficha, fileira de cargos, próximo compromisso, barras de atuação,
// identidade, linha do tempo e atalhos. Só monta DOM; os dados chegam prontos de perfil.js.
import { h, icon } from '../dom.js';
import { formatDate } from '../components.js';
import { formatMeetingDate } from '../../core/agenda.js';
import { ROLE_LIST, roleLabel } from '../../core/permissions.js';
import { CITY_CLASSES, timelineDays } from '../../core/perfil.js';

const ROLE_ICONS = Object.freeze({
  allowlist: 'file-check', lore: 'book', suporte: 'users', moderador: 'shield-lock',
  head_staff: 'star', admin: 'users-group', manager: 'adjustments-alt', ceo: 'crown',
});

const row = (label, value) => h('div', { class: 'perfil-row' }, h('dt', {}, label), h('dd', {}, value));
const block = (id, title, ico, ...children) => h('section', { class: 'perfil-block', id, 'aria-label': title },
  h('h2', { class: 'perfil-block-title' }, icon(ico), title), ...children);

export function sheetRows(p, panel) {
  const areas = p.areas.filter((a) => a.status === 'ativa').map((a) => a.nome);
  return h('dl', { class: 'perfil-rows' },
    panel && row('Classe', panel.classe ?? 'Não escolhida'),
    row('Áreas', areas.length ? areas.join(', ') : 'Nenhuma'),
    p.entrou_em && row('Na staff desde', formatDate(p.entrou_em)));
}

/** Todos os cargos, com o da pessoa aceso; embaixo, a classe na cidade (o dono escolhe). */
export function roleRow(p, panel, onClass) {
  let classLine = null;
  if (panel && p.self) {
    const select = h('select', { class: 'input', id: 'perfil-classe' },
      h('option', { value: '' }, 'Escolha sua classe'),
      CITY_CLASSES.map((c) => h('option', { value: c }, c)));
    select.value = panel.classe ?? '';
    select.addEventListener('change', () => onClass(select));
    classLine = h('div', { class: 'perfil-class' }, h('label', { class: 'field-label', for: 'perfil-classe' }, 'Minha classe na cidade'), select);
  }
  return block('perfil-cargos', 'Cargo na staff', 'shield-lock',
    h('ul', { class: 'perfil-roles' }, ROLE_LIST.map((r) => h('li', { class: 'perfil-role', 'aria-current': r.code === p.role ? 'true' : null },
      h('span', { class: 'perfil-role-mark', 'aria-hidden': 'true' }, icon(ROLE_ICONS[r.code])),
      h('span', { class: 'perfil-role-name' }, r.label)))),
    classLine);
}

export function appointmentCard(next) {
  const card = next
    ? block('perfil-proximo', 'Próximo compromisso', 'calendar-event',
      h('div', { class: 'perfil-next-body' },
        h('div', {},
          h('p', { class: 'perfil-next-title' }, next.title),
          h('p', { class: 'panel-text' }, next.live ? '● Acontecendo agora' : formatMeetingDate(next.at.toISOString()))),
        h('a', { class: 'btn btn--primary', href: next.kind === 'entrevista' ? `#/entrevistas/sessao/${next.id}` : '#/agenda' },
          next.kind === 'entrevista' ? 'Abrir a entrevista' : 'Abrir a agenda')))
    : block('perfil-proximo', 'Próximo compromisso', 'calendar-event', h('p', { class: 'panel-text' }, 'Nada marcado para você por enquanto.'));
  card.classList.add('perfil-next');
  return card;
}

export function workBars(p) {
  const items = [
    ['reunioes_criadas', 'Reuniões criadas'], ['reunioes_convocado', 'Reuniões convocado'],
    ['procedimentos', 'Procedimentos'], ['acoes', 'Ações no histórico'],
  ];
  const top = Math.max(1, ...items.map(([key]) => p.stats[key] ?? 0));
  return block('perfil-atuacao', 'Atuação', 'chart-bar', items.map(([key, label]) => {
    const value = p.stats[key];
    const fill = h('span', { class: 'perfil-bar-fill' });
    fill.style.setProperty('--perfil-parte', `${Math.round(((value ?? 0) / top) * 100)}%`);
    return h('div', { class: 'perfil-stat perfil-bar', dataset: { stat: key } },
      h('span', { class: 'perfil-stat-label' }, label),
      h('span', { class: 'perfil-stat-value' }, value == null ? '–' : String(value)),
      h('span', { class: 'perfil-bar-track', 'aria-hidden': 'true' }, fill));
  }));
}

export function identityCard(p) {
  return block('perfil-identidade', 'Identidade', 'user-circle', h('dl', { class: 'perfil-rows' },
    row('Discord ID', h('code', { class: 'staff-id' }, p.discord_id)),
    row('Situação', p.active ? 'Ativo' : 'Inativo'),
    row('Visibilidade', p.perfil_publico ? 'Toda a staff' : 'Privado')));
}

const TIMELINE_VISIBLE = 4;
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const levelOf = (code) => ROLE_LIST.find((r) => r.code === code)?.level ?? 0;

function timelineItem(e) {
  const [year, month, day] = e.day.split('-');
  let title = 'Cadastro na Central';
  let detail = 'Início do registro na equipe';
  let tag = ['inicio', '✦ Entrada'];
  if (!e.cadastro) {
    const diff = levelOf(e.para) - levelOf(e.de);
    title = roleLabel(e.para);
    detail = diff === 0 ? 'Voltou ao mesmo cargo' : `Antes: ${roleLabel(e.de)}`;
    if (e.total > 1) detail += ` · ${e.total} mudanças no dia`;
    tag = diff > 0 ? ['subiu', '↑ Promoção'] : diff < 0 ? ['mudou', '↓ Mudança'] : ['mudou', '● Ajuste'];
  }
  return h('li', { class: 'perfil-tl-item', dataset: { tipo: tag[0] } },
    h('time', { class: 'perfil-tl-date', datetime: e.day },
      h('strong', {}, day), h('span', {}, `${MONTHS[Number(month) - 1]} ${year}`)),
    h('div', { class: 'perfil-tl-card' },
      h('div', { class: 'perfil-tl-text' }, h('strong', {}, title), h('span', {}, detail)),
      h('span', { class: 'perfil-tl-tag' }, tag[1])));
}

/** Uma linha por dia, mais recentes primeiro; o histórico antigo fica recolhido. */
export function timelineCard(trajetoria) {
  const days = timelineDays(trajetoria);
  const list = (items) => h('ol', { class: 'perfil-timeline' }, items.map(timelineItem));
  const older = days.slice(TIMELINE_VISIBLE);
  return block('perfil-trajetoria', 'Linha do tempo', 'history',
    days.length ? list(days.slice(0, TIMELINE_VISIBLE)) : h('p', { class: 'panel-text' }, 'Nada registrado ainda.'),
    older.length > 0 && h('details', { class: 'perfil-older' }, h('summary', {}, `Ver histórico completo (+${older.length})`), list(older)));
}

export function shortcutsCard(app) {
  const interviews = app.can('allowlist.avaliar') || app.can('escalas.gerenciar');
  const links = [
    app.feature('allowlist') && app.can('allowlist.avaliar') && ['#/allowlist', 'file-check', 'Nova análise'],
    app.feature('escalas') && interviews && ['#/entrevistas', 'calendar-time', 'Minha escala'],
    app.feature('agenda') && (app.can('agenda.ler') || app.can('agenda.gerenciar')) && ['#/agenda', 'calendar-event', 'Agenda'],
    app.feature('areas') && ['#/areas', 'users-group', 'Minhas Áreas'],
    ['#/', 'file-text', 'Procedimentos'],
    app.feature('regras') && app.can('regras.ler') && ['#/regras', 'book', 'Livro de Regras'],
  ].filter(Boolean);
  return block('perfil-atalhos', 'Atalhos', 'layout-grid',
    h('nav', { class: 'perfil-shortcuts', 'aria-label': 'Atalhos' },
      links.map(([href, ico, label]) => h('a', { class: 'perfil-shortcut', href }, icon(ico), h('span', {}, label)))));
}
