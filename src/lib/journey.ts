// Le parcours de l'enfant (specs §5.2) : de quoi dire, des mois plus tard,
// d'où il est parti. Le profil voyage chiffré à chaque synchro, alors il ne
// garde que ses 50 dernières séances et les 30 dernières réponses de chaque
// fait : au bout de quelques semaines, les débuts n'y sont plus. Le parcours
// garde, sans plafond, le bilan de chaque séance par type de question (×, ÷,
// reste, conjugaison, verbes) : quelque 130 octets par séance.
//
// Un profil antérieur au parcours a ses mois reconstitués une fois, au
// chargement, à partir des réponses que ses faits gardent encore, avant la plus
// ancienne séance connue. Reconstitution imparfaite : un fait très travaillé a
// perdu ses premières réponses, un fait facile les garde, ce qui flatte les
// débuts (quelques points de réussite sur les mois les plus anciens d'un
// profil réel). Le progrès affiché est donc plutôt sous-estimé.

import type { Attempt, FactKind, JourneyEntry, SessionResult, UserProfile } from '../types';
import { factsOf } from './leitner';

const KINDS: readonly FactKind[] = ['mult', 'div', 'rem', 'ext', 'conj', 'irr'];

/** Un mois ne devient un point de courbe qu'à partir de ce nombre de réponses :
 *  sur une poignée de questions, la réussite fait le yo-yo. */
export const MIN_MONTH_ANSWERS = 10;

// Identifiant d'un mois reconstitué : stable, pour que deux appareils qui
// reconstituent le même mois ne l'ajoutent pas deux fois.
const RECONSTRUCTED = 'month:';

type Answer = Pick<Attempt, 'correct' | 'responseTimeMs'>;

function getOrInit<K, V>(map: Map<K, V>, key: K, init: () => V): V {
  let value = map.get(key);
  if (value === undefined) map.set(key, (value = init()));
  return value;
}

const ascending = (x: number, y: number) => x - y;

/** Médiane d'une liste triée non vide. */
function median(sorted: number[]): number {
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

// Ordre total, par date puis par identifiant : deux appareils qui ont les mêmes
// entrées les rangent pareil. Sans lui, deux séances du même jour jouées chacune
// sur un appareil restaient dans deux ordres différents, et chaque synchro
// voyait un profil changé à republier, sans fin.
const canonical = (a: JourneyEntry, b: JourneyEntry) =>
  a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0;

function tallies(groups: Map<FactKind, Answer[]>): JourneyEntry['by'] {
  const by: JourneyEntry['by'] = {};
  for (const [kind, answers] of groups) {
    const times = answers.filter((a) => a.correct).map((a) => Math.round(a.responseTimeMs / 100));
    by[kind] = [answers.length, times.sort(ascending)];
  }
  return by;
}

// Une séance antérieure aux identifiants se reconnaît à son bilan.
const entryId = (s: SessionResult) => s.id ?? `${s.date}|${s.questionsCount}|${s.correctCount}|${s.averageTimeMs}`;

/**
 * Le bilan d'une séance, sans ses révisions bonus : elles ne laissent pas de
 * trace dans les faits, donc un mois reconstitué ne les compte pas non plus.
 * null pour une séance sans journal de questions (antérieure à leur
 * enregistrement) ou faite de révisions bonus seulement.
 */
export function journeyEntryOf(session: SessionResult): JourneyEntry | null {
  const groups = new Map<FactKind, Answer[]>();
  for (const q of session.questions ?? []) {
    if (!q.isBonusReview) getOrInit(groups, q.kind ?? 'mult', () => []).push(q);
  }
  return groups.size === 0 ? null : { id: entryId(session), date: session.date, by: tallies(groups) };
}

/** Les mois d'avant `cutoff` (toute l'histoire sans lui), reconstitués à partir
 *  des réponses que gardent encore les faits. */
function reconstructed(profile: UserProfile, cutoff: string | undefined): JourneyEntry[] {
  const months = new Map<string, Map<FactKind, Answer[]>>();
  for (const kind of KINDS) {
    for (const fact of factsOf(profile, kind)) {
      for (const attempt of fact.history) {
        if (cutoff && attempt.date >= cutoff) continue;
        const groups = getOrInit(months, attempt.date.slice(0, 7), () => new Map<FactKind, Answer[]>());
        getOrInit(groups, kind, () => []).push(attempt);
      }
    }
  }
  return [...months]
    .map(([month, groups]) => ({ id: RECONSTRUCTED + month, date: `${month}-01`, by: tallies(groups) }))
    .sort(canonical);
}

/** Vrai pour un mois reconstitué (cf. reconstructed). */
export function isReconstructed(entry: JourneyEntry): boolean {
  return entry.id.startsWith(RECONSTRUCTED);
}

/** Les entrées de `b` que `a` n'a pas, ajoutées à `a` ; `a` tel quel quand `b`
 *  n'apporte rien. */
export function unionJourney(a: JourneyEntry[], b: JourneyEntry[]): JourneyEntry[] {
  const known = new Set(a.map((e) => e.id));
  const added = b.filter((e) => !known.has(e.id));
  return added.length === 0 ? a : [...a, ...added].sort(canonical);
}

const answersOf = (months: JourneyEntry[]) =>
  months.reduce((sum, e) => sum + Object.values(e.by).reduce((n, [answers]) => n + answers, 0), 0);

/**
 * Les parcours de deux appareils du même enfant (cf. syncMerge). Les séances
 * se réunissent ; les mois reconstitués, eux, viennent d'un seul côté. Deux
 * appareils mis à jour à des moments différents reconstituent jusqu'à des dates
 * différentes, et le mois de l'un recompterait des séances que l'autre a déjà.
 * On garde la reconstitution qui s'arrête le plus tôt (son dernier mois, puis
 * le moins de réponses), départagée au contenu : les deux appareils font le
 * même choix.
 */
export function mergeJourneys(local: JourneyEntry[], remote: JourneyEntry[]): JourneyEntry[] {
  const lMonths = local.filter(isReconstructed);
  const rMonths = remote.filter(isReconstructed);
  const rank = (months: JourneyEntry[]) =>
    [months.at(-1)?.id ?? '', String(answersOf(months)).padStart(12, '0'), JSON.stringify(months)].join('|');
  const months =
    rMonths.length === 0 || (lMonths.length > 0 && rank(lMonths) <= rank(rMonths)) ? lMonths : rMonths;
  const sessions = unionJourney(
    local.filter((e) => !isReconstructed(e)),
    remote.filter((e) => !isReconstructed(e)),
  );
  return [...months, ...sessions].sort(canonical);
}

/**
 * Le parcours d'un profil : celui qu'il tient, ou reconstitué s'il n'en a pas
 * encore, complété des séances de l'historique qu'il n'a pas — celles qu'un
 * appareil resté sur une version antérieure a jouées sans le tenir (il le
 * recopie tel quel à la synchro).
 */
export function journeyOf(profile: UserProfile): JourneyEntry[] {
  const known = profile.journey && new Set(profile.journey.map((e) => e.id));
  const sessions = profile.sessionHistory
    .filter((s) => !known?.has(entryId(s)))
    .map(journeyEntryOf)
    .filter((e): e is JourneyEntry => e !== null);
  // L'historique est chronologique : sa première séance journalisée marque
  // la fin de la reconstitution.
  return unionJourney(profile.journey ?? reconstructed(profile, sessions[0]?.date), sessions);
}

/** Un mois d'un type de question. */
export interface JourneyMonth {
  /** « AAAA-MM » */
  month: string;
  answers: number;
  /** Part des bonnes réponses, de 0 à 1. */
  accuracy: number;
  /** Temps médian d'une bonne réponse, en ms (0 sans bonne réponse). */
  medianMs: number;
}

/**
 * Par type de question, ses mois d'au moins MIN_MONTH_ANSWERS réponses, dans
 * l'ordre. Le temps est la médiane des bonnes réponses du mois : une pause au
 * milieu d'une question ne fait pas un mois lent.
 */
export function journeyMonths(entries: JourneyEntry[]): Partial<Record<FactKind, JourneyMonth[]>> {
  const byKind = new Map<FactKind, Map<string, { answers: number; times: number[] }>>();
  for (const entry of entries) {
    for (const kind of KINDS) {
      const tally = entry.by[kind];
      if (!tally) continue;
      const months = getOrInit(byKind, kind, () => new Map<string, { answers: number; times: number[] }>());
      const month = getOrInit(months, entry.date.slice(0, 7), () => ({ answers: 0, times: [] as number[] }));
      month.answers += tally[0];
      month.times.push(...tally[1]);
    }
  }
  const out: Partial<Record<FactKind, JourneyMonth[]>> = {};
  for (const [kind, months] of byKind) {
    const points = [...months]
      .filter(([, m]) => m.answers >= MIN_MONTH_ANSWERS)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([month, { answers, times }]) => ({
        month,
        answers,
        accuracy: times.length / answers,
        medianMs: times.length ? median(times.sort(ascending)) * 100 : 0,
      }));
    if (points.length > 0) out[kind] = points;
  }
  return out;
}
