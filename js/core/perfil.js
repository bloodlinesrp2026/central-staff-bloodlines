// Perfil da staff (plano 09): funções puras. A tela, o mock e o banco (20_perfil.sql) usam as mesmas regras.
// Mensagens das travas IGUAIS às do SQL (tests/db/banco.test.mjs confere).
import { sessionStart } from './escalas.js';
import { NO_EMOJI_MESSAGE, hasEmoji } from './workflow.js';

export const PROFILE_LIMITS = Object.freeze({ bio: 180 });
export const DEFAULT_BANNER = '#8b0000';

/** Cores prontas do banner (a pessoa também pode digitar um hex). */
export const BANNER_PALETTE = Object.freeze([
  '#8b0000', '#c0392b', '#e67e22', '#2980b9', '#27ae60', '#8e44ad', '#7f8c8d', '#1a1a1a',
]);

export const PROFILE_ERRORS = Object.freeze({
  bioMax: `Até ${PROFILE_LIMITS.bio} caracteres.`,
  banner: 'Use uma cor no formato #rrggbb.',
  notFound: 'Perfil não encontrado.',
  private: 'Este perfil é privado: só a própria pessoa e a gestão podem ver.',
  avatar: 'Endereço de avatar inválido.',
  classe: 'Escolha uma classe da lista.',
});

/** Classes do personagem na cidade (mesma lista do CHECK do 28_perfil_painel.sql). */
export const CITY_CLASSES = Object.freeze([
  'Bruxas', 'Voodoo', 'Herege', 'Vampiros', 'Lupinos', 'Succubus', 'Shadowhunter', 'Dark Witch',
  'Sirens', 'Onis', 'Fallens', 'Banshee', 'Necromancer',
]);

/** Um compromisso continua sendo "o próximo" até 1 hora depois de começar. */
const GRACE_MS = 3_600_000;
const CLOSED_SESSIONS = ['cancelada', 'concluida', 'registro_pendente', 'registro_concluido'];

/** O compromisso mais próximo da pessoa: reunião ou sessão de entrevista em que ela está escalada. null = nenhum. */
export function nextAppointment({ meetings = [], sessions = [], me, now = new Date() }) {
  const limit = new Date(now).getTime() - GRACE_MS;
  const list = [
    ...meetings.filter((m) => m.status !== 'concluida')
      .map((m) => ({ kind: 'reuniao', id: m.id, title: m.title, at: new Date(m.starts_at), live: m.status === 'em_andamento' })),
    ...sessions.filter((s) => !CLOSED_SESSIONS.includes(s.view ?? s.status) && s.participantes.some((p) => p.discord_id === me))
      .map((s) => ({ kind: 'entrevista', id: s.id, title: 'Entrevista de allowlist', at: sessionStart(s.data_entrevista, s.horario), live: (s.view ?? s.status) === 'em_andamento' })),
  ].filter((x) => x.live || x.at.getTime() >= limit);
  list.sort((a, b) => Number(b.live) - Number(a.live) || a.at - b.at);
  return list[0] ?? null;
}

export const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
/** Só imagens do CDN do Discord (mesma regra do CHECK do banco). */
export const AVATAR_URL = /^https:\/\/cdn\.discordapp\.com\/[^\s]+$/;

export const safeBanner = (c) => (HEX_COLOR.test(String(c ?? '')) ? c : DEFAULT_BANNER);
export const safeAvatar = (u) => (AVATAR_URL.test(String(u ?? '')) && String(u).length <= 300 ? u : null);

/**
 * Valida o que a pessoa pode mudar no próprio perfil. Campos ausentes não mudam.
 * @returns {{ valid: boolean, errors: Record<string, string> }}
 */
export function validateProfileEdit(data = {}) {
  const errors = {};
  if ('bio' in data && data.bio != null) {
    const bio = String(data.bio).trim();
    if (bio.length > PROFILE_LIMITS.bio) errors.bio = PROFILE_ERRORS.bioMax;
    else if (hasEmoji(bio)) errors.bio = NO_EMOJI_MESSAGE;
  }
  if ('banner_color' in data && data.banner_color != null && !HEX_COLOR.test(String(data.banner_color))) {
    errors.banner_color = PROFILE_ERRORS.banner;
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

/** Só os campos editáveis, aparados. */
export function pickProfileEdit(data = {}) {
  const src = data && typeof data === 'object' ? data : {};
  const out = {};
  if ('bio' in src) out.bio = String(src.bio ?? '').trim();
  if ('banner_color' in src) out.banner_color = String(src.banner_color ?? '').trim().toLowerCase();
  if ('perfil_publico' in src) out.perfil_publico = Boolean(src.perfil_publico);
  return out;
}

/** Iniciais para o avatar quando não há foto (até 2 letras). */
export const initialsOf = (name) => String(name ?? '').split(/\s+/).filter(Boolean).map((w) => [...w][0]).slice(0, 2).join('').toUpperCase() || '?';

export const MEETING_KIND_LABELS = Object.freeze({ criada: 'Criou', convocado: 'Convocado' });

/** Quem pode ver este perfil (a mesma conta do banco): público, o próprio dono ou a gestão. */
export const canSeeProfile = ({ publico, self, manager }) => Boolean(publico || self || manager);

/** Dia em Brasília (AAAA-MM-DD) de um instante. */
const brasiliaDay = (at) => new Date(new Date(at).getTime() - 3 * 3_600_000).toISOString().slice(0, 10);

/**
 * Linha do tempo resumida, uma entrada por dia, da mais recente para a mais antiga.
 * Várias mudanças no mesmo dia viram uma só: do primeiro cargo ao último (total = quantas foram).
 */
export function timelineDays({ entrou_em: joined, mudancas = [] } = {}) {
  const days = new Map();
  for (const m of [...mudancas].sort((a, b) => new Date(a.em) - new Date(b.em))) {
    const day = brasiliaDay(m.em);
    const entry = days.get(day);
    if (entry) Object.assign(entry, { para: m.para, total: entry.total + 1 });
    else days.set(day, { day, de: m.de, para: m.para, total: 1 });
  }
  const list = [...days.values()];
  if (joined) list.push({ day: brasiliaDay(joined), cadastro: true });
  return list.sort((a, b) => b.day.localeCompare(a.day) || Number(Boolean(a.cadastro)) - Number(Boolean(b.cadastro)));
}
