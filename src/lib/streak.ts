import type { SessionResult, UserProfile } from '../types';
import { addDays, dayReached, daysBetween, isToday } from './utils';

// Gel de série : 1 gagné tous les 7 jours JOUÉS d'affilée, plafonné à 2 en réserve
// (pour borner le feature et éviter qu'un enfant régulier accumule
// indéfiniment une protection invisible). Un gel couvre 1 jour d'absence, et
// les gels se consomment un par jour manqué (modèle Duolingo) : 2 gels en
// réserve protègent donc 2 jours d'absence consécutifs. Au-delà, la série
// casse — et les gels dépensés en chemin le restent (cf. settleStreak).
export const STREAK_FREEZE_INTERVAL = 7;
export const STREAK_FREEZE_MAX = 2;

export interface StreakSettlement {
  currentStreak: number;
  streakFreezes: number;
  // Dernier jour d'absence déjà payé (null tant qu'aucun jour n'a été manqué
  // depuis la dernière séance).
  freezeSettledDate: string | null;
  // Jours entiers écoulés depuis la dernière séance sans séance (0 si la
  // dernière séance est d'aujourd'hui ou d'hier). Évite aux lecteurs de
  // recalculer leur propre `daysBetween`.
  missedDays: number;
  // Vrai si ce règlement change l'état du profil — le caller doit persister.
  changed: boolean;
}

// Projette un règlement sur le profil : ce que le caller persiste.
export function applySettlement(profile: UserProfile, s: StreakSettlement): UserProfile {
  return {
    ...profile,
    currentStreak: s.currentStreak,
    streakFreezes: s.streakFreezes,
    freezeSettledDate: s.freezeSettledDate,
  };
}

/**
 * Le jour `date`, vu d'ici, pour une séance dont on ne connaît que le jour UTC
 * (écrite par une version d'avant décembre 2026, cf. SessionResult.localDay) :
 * c'était ce jour-là ou, à l'est de Greenwich, le lendemain (le matin), à
 * l'ouest la veille (le soir). Rend les deux bornes.
 */
function possibleDays(date: string): { earliest: string; latest: string } {
  const west = new Date().getTimezoneOffset(); // positif à l'ouest
  return {
    earliest: west > 0 ? addDays(date, -1) : date,
    latest: west < 0 ? addDays(date, 1) : date,
  };
}

/** A-t-on joué ce jour-là à coup sûr, d'après une séance datée en jour local ? */
function hasLocalSession(sessions: SessionResult[], date: string): boolean {
  return sessions.some((s) => s.date === date && s.localDay);
}

/** Une séance de ce jour a-t-elle pu être datée en UTC ? */
function maybeUtcDay(sessions: SessionResult[], date: string): boolean {
  return !hasLocalSession(sessions, date) || sessions.some((s) => s.date === date && !s.localDay);
}

/**
 * La séance d'aujourd'hui est-elle faite, la dernière étant datée `last` ? À
 * New York, une date UTC d'aujourd'hui est peut-être celle d'hier soir : dans le
 * doute la séance reste proposée, sinon l'enfant perdrait un jour sans y pouvoir
 * rien. `sessions` : celles de la matière, ou toutes pour la flamme.
 */
export function playedToday(sessions: SessionResult[], last: string | null | undefined, today: string): boolean {
  if (!isToday(last, today)) return false;
  return last !== today || possibleDays(last).earliest === last || hasLocalSession(sessions, last);
}

// Dernier jour joué, au plus tard : le doute sur une date UTC ne doit pas
// inventer un jour manqué (un enfant de Tokyo qui joue à 8 h était daté de la
// veille : sa série cassait au passage au jour local).
function lastPlayedDay(profile: UserProfile): string | null {
  const last = profile.lastSessionDate;
  return last && maybeUtcDay(profile.sessionHistory, last) ? possibleDays(last).latest : last;
}

// Règle les jours d'absence ÉCOULÉS : chaque jour manqué non encore payé
// consomme un gel tout de suite, et à défaut de gel la série tombe à 0.
//
// Le débit a lieu au jour manqué (au chargement de l'app), pas à la séance
// suivante : sinon le compteur affiche une réserve intacte à côté d'un message
// disant qu'un gel protège déjà la série — incohérence remontée en feedback le
// 22/08/2026. `freezeSettledDate` mémorise jusqu'où on a payé, sans quoi
// chaque chargement redébiterait les mêmes jours.
//
// Fonction pure et IDEMPOTENTE : la rappeler le même jour ne change rien.
export function settleStreak(profile: UserProfile, today: string): StreakSettlement {
  const currentStreak = profile.currentStreak;
  const streakFreezes = profile.streakFreezes;
  const freezeSettledDate = profile.freezeSettledDate ?? null;
  // Jours entiers écoulés sans séance : la journée en cours reste rattrapable,
  // donc jamais comptée. `daysBetween` peut être négatif si l'horloge recule
  // (voyage vers l'ouest, réglage manuel) — d'où le plancher à 0.
  const lastPlayed = lastPlayedDay(profile);
  const missedDays = lastPlayed ? Math.max(0, daysBetween(lastPlayed, today) - 1) : 0;
  const unchanged = {
    currentStreak,
    streakFreezes,
    freezeSettledDate,
    missedDays,
    changed: false,
  };

  // Série déjà cassée (ou jamais commencée) : plus rien à protéger, donc plus
  // aucun gel à débiter — sans ce garde-fou, une longue absence après une
  // casse viderait la réserve pour rien.
  if (!lastPlayed || currentStreak <= 0) return unchanged;

  // Jours manqués pas encore facturés (`freezeSettledDate` = dernier jour payé).
  const paidDays = freezeSettledDate
    ? Math.max(0, daysBetween(lastPlayed, freezeSettledDate))
    : 0;
  const unpaid = missedDays - paidDays;
  if (unpaid <= 0) return unchanged;

  // Les gels se consomment jour après jour jusqu'à épuisement, puis la série
  // casse. On débite donc AUSSI quand la couverture est insuffisante : sans
  // ça, le solde final dépendrait du fait d'avoir ouvert l'app pendant
  // l'absence (règlement au fil de l'eau = réserve vidée) ou non (règlement en
  // un bloc = réserve intacte).
  const spent = Math.min(unpaid, streakFreezes);
  return {
    currentStreak: streakFreezes < unpaid ? 0 : currentStreak,
    streakFreezes: streakFreezes - spent,
    freezeSettledDate: addDays(today, -1),
    missedDays,
    changed: true,
  };
}

// Renvoie la série affichable à `today`. La valeur stockée
// (`profile.currentStreak`) est figée à la dernière séance complétée et ne
// décroît pas toute seule — sans cette dérivation, un utilisateur qui rate
// plusieurs jours voit toujours sa vieille série affichée jusqu'à ce que le
// règlement passe. La série est « active » si la dernière séance date
// d'aujourd'hui/hier, OU si les jours manqués depuis ont été couverts par
// autant de gels (la série est alors « protégée » : elle repart dès la
// prochaine séance).
export function getActiveStreak(profile: UserProfile, today: string): number {
  return settleStreak(profile, today).currentStreak;
}

// Vrai si la série est encore là uniquement parce que des gels l'ont protégée
// (= l'enfant a manqué au moins 1 jour, et les gels ont couvert). Utile pour
// signaler visuellement « un gel a sauvé ta série, joue aujourd'hui ».
// Ne regarde plus la réserve : après règlement les gels sont déjà partis, et
// « série vivante malgré un trou » implique qu'ils ont fait leur travail.
export function isStreakProtectedByFreeze(profile: UserProfile, today: string): boolean {
  const settled = settleStreak(profile, today);
  return settled.missedDays >= 1 && settled.currentStreak > 0;
}

export interface StreakUpdate extends Omit<StreakSettlement, 'missedDays' | 'changed'> {
  freezeProgress: number;
  freezeJustUsed: boolean;
  freezeJustEarned: boolean;
}

// Calcule l'évolution de la série + des gels suite à une séance complétée
// aujourd'hui. Fonction pure (testable isolément) ; le caller mettra à jour
// le profil et passera les flags au Recap pour les célébrer.
//
// Règles :
//   - même jour (cf. playedToday) : aucun changement (séance bonus, pas de double comptage)
//   - +1 jour : série++ et compteur de gel++ ; à 7 jours joués d'affilée, +1 gel
//     (cap 2) et le compteur repart à 0
//   - jours manqués couverts par autant de gels : série++ (comme si pas de trou),
//     mais le compteur de gel repart de ce jour — un jour sauvé par un gel ne
//     rapproche pas du gel suivant. Sinon la série franchissait un palier de 7
//     grâce au trou et le récap annonçait « gel utilisé » ET « gel gagné »
//     (feedback du 21/09/2026).
//     Les gels ont déjà été débités par `settleStreak` au jour manqué — le
//     règlement est refait ici pour couvrir l'app laissée ouverte à travers
//     minuit, où aucun chargement n'a eu lieu entre-temps.
//   - jours manqués > gels disponibles : série repart à 1, réserve épuisée
//   - jamais joué : série = 1
export function applyStreakUpdate(profile: UserProfile, today: string): StreakUpdate {
  const settled = settleStreak(profile, today);
  let currentStreak = settled.currentStreak;
  let streakFreezes = settled.streakFreezes;
  let freezeJustEarned = false;

  // Séance multiple le même jour : on ne touche à rien.
  if (playedToday(profile.sessionHistory, profile.lastSessionDate, today)) {
    return {
      currentStreak,
      streakFreezes,
      freezeSettledDate: settled.freezeSettledDate,
      freezeProgress: freezeProgressOf(profile),
      freezeJustUsed: false,
      freezeJustEarned: false,
    };
  }

  // Des gels ont couvert le trou (peu importe QUAND ils ont été débités) :
  // il y a eu au moins un jour manqué et la série a survécu.
  const freezeJustUsed = settled.missedDays >= 1 && currentStreak > 0;

  // `currentStreak === 0` = série cassée (jamais jouée, ou règlement à sec).
  const streakAlive = currentStreak > 0;
  currentStreak = streakAlive ? currentStreak + 1 : 1;

  // Série cassée ou sauvée par un gel : le décompte repart d'aujourd'hui.
  let freezeProgress = (streakAlive && !freezeJustUsed ? freezeProgressOf(profile) : 0) + 1;
  if (freezeProgress >= STREAK_FREEZE_INTERVAL) {
    freezeProgress = 0;
    if (streakFreezes < STREAK_FREEZE_MAX) {
      streakFreezes += 1;
      freezeJustEarned = true;
    }
  }

  // La séance d'aujourd'hui solde l'ardoise : plus aucun jour manqué en attente.
  return {
    currentStreak,
    streakFreezes,
    freezeSettledDate: null,
    freezeProgress,
    freezeJustUsed,
    freezeJustEarned,
  };
}

// Profils antérieurs au compteur : la série n'avait jamais été sauvée par un
// gel sans que ça compte, donc `currentStreak % 7` redonne l'ancien décompte.
function freezeProgressOf(profile: UserProfile): number {
  return profile.freezeProgress ?? profile.currentStreak % STREAK_FREEZE_INTERVAL;
}

export type StreakFields = Pick<
  UserProfile,
  'lastSessionDate' | 'currentStreak' | 'longestStreak' | 'streakFreezes' | 'freezeSettledDate' | 'freezeProgress'
>;

/** Les champs de série du profil après une séance terminée `today`. */
export function streakAfterSession(profile: UserProfile, update: StreakUpdate, today: string): StreakFields {
  return {
    // Ne recule jamais d'une date qui avait un jour d'avance.
    lastSessionDate: dayReached(profile.lastSessionDate, today),
    currentStreak: update.currentStreak,
    longestStreak: Math.max(profile.longestStreak, update.currentStreak),
    streakFreezes: update.streakFreezes,
    freezeSettledDate: update.freezeSettledDate,
    freezeProgress: update.freezeProgress,
  };
}

/** Rejoue sur `profile` les jours de `sessions` postérieurs à sa dernière séance. */
export function replayStreak(profile: UserProfile, sessions: SessionResult[]): StreakFields {
  const start = profile.lastSessionDate;
  let state: UserProfile = { ...profile, sessionHistory: sessions };
  const days = [...new Set(sessions.map((s) => s.date))].filter((day) => !start || day > start).sort();
  for (const day of days) {
    // Le soir à New York, un appareil pas encore à jour date sa séance du
    // lendemain : après un jour local, le jour sauté n'en est pas forcément un.
    // Entre deux jours UTC, aucun doute : même décalage que lastPlayedDay.
    const last = state.lastSessionDate;
    let played = day;
    if (maybeUtcDay(sessions, day)) {
      const { earliest, latest } = possibleDays(day);
      if (!last || !hasLocalSession(sessions, last)) played = latest;
      else if (earliest > last) played = earliest;
    }
    const update = applyStreakUpdate(state, played);
    state = { ...state, ...streakAfterSession(state, update, played), lastSessionDate: day };
  }
  return state;
}
