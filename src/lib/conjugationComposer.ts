import type {
  Badge,
  ConjFact,
  ConjLevel,
  ConjPerson,
  ConjSessionQuestion,
  ConjSimpleTense,
  UserProfile,
} from '../types';
import {
  isDue,
  newFactBudget,
  prioritizeByBoxLevel,
  pickBonusReviewFacts,
  allMastered,
} from './leitner';
import {
  CONJ_IRREGULAR_VERBS,
  CONJ_LEVEL2_VERBS,
  CONJ_PERSONS,
  CONJ_TENSES,
  allConjQuestionViews,
  conjFactDef,
  conjFactDefs,
  conjFactsOfLevel,
  conjWrittenForm,
  createConjFact,
  isConjSimpleTense,
  isPhoneticallyClose,
  normalizeConjAnswer,
  regularStem,
  stripAccents,
  type ConjCarrier,
  type ConjFactDef,
  type ConjQuestionView,
} from './conjugationFacts';
import {
  CONJ_CONTRAST_PAIRS,
  CONJ_E_ER_PAIR,
  CONJ_INTRO_SPACING_DAYS,
  canConjBeAdjacent,
  canConjCoexist,
  conjFactsInterfere,
  isConjContrastPair,
} from './conjugationInterference';
import { areNeighborKeys } from './letterKeys';
import { daysBetween, firstFreeSlot, interleaveOrder } from './utils';

// === Séance de conjugaison (spec Verbito §5, §6.2) ===
//
// Mêmes bornes que les niveaux de maths (12-15 questions, 2 intros max), même
// anatomie : [Intro] → [Pratique] → [Récap]. La conjugaison étant une MATIÈRE
// et non un niveau, cette séance ne se mélange jamais aux questions de maths ;
// seule la flamme de série est partagée entre matières (§7.2).

export const CONJ_MIN_QUESTIONS = 12;
export const CONJ_MAX_QUESTIONS = 15;
export const CONJ_MAX_NEW_FACTS = 2;

// Plafond dur de la séance, REPRISES COMPRISES (§5.1) : une question ratée est
// re-posée, mais la séance ne s'allonge jamais au-delà de 20 questions — 4 à
// 6 minutes, budget temps saturé par ailleurs (§1). C'est exactement la borne
// des séances de maths : cf. MAX_SESSION_QUESTIONS (lib/utils).

/**
 * Écarts de re-pose après une erreur ou une intro : 2 à 3 questions (§5.2),
 * par ordre de préférence — cf. `scheduleRetry`, qui prend le premier créneau
 * libre. L'ordre CROISSANT porte le correctif : les deux intros du jour
 * ouvrent la séance dos à dos, donc la seconde re-pose ne peut s'écarter de la
 * première qu'en prenant un écart PLUS GRAND. Avec 3 en tête, les deux seuls
 * créneaux de la fenêtre touchent la première reprise et les re-tests
 * revenaient collés (avis parent du 23/08/2026).
 */
export const CONJ_RETRY_GAPS = [2, 3] as const;

/**
 * Entretien des temps déjà travaillés, plafonné (§6.2) : la séance du jour est
 * celle du temps ACTIF, avec au plus ~6 faits des temps précédents entrelacés.
 * Il n'y a jamais deux séances de conjugaison à faire.
 */
export const CONJ_MAINTENANCE_CAP = 6;

// --- Déblocages par badges (§6.2) -------------------------------------------
//
// Les déblocages reposent sur des badges PERMANENTS, jamais sur l'état Leitner
// en direct : une mauvaise journée ne referme pas un temps. Même mécanique que
// isDivisionUnlocked / isRemainderUnlocked côté maths.
//
// Ces constantes et prédicats sont le contrat que `lib/badges.ts` consommera :
// c'est lui qui décernera les badges, ici on ne fait que définir le critère et
// le lire.

/** Badge « temps maîtrisé », un par temps — la clé du déblocage du suivant. */
export const CONJ_TENSE_BADGE_ID: Record<ConjSimpleTense, string> = {
  present: 'conj-temps-present',
  imparfait: 'conj-temps-imparfait',
  futur: 'conj-temps-futur',
};

/** Badge du présent du 2e groupe (niveau 2, specs §15.8). */
export const CONJ_GROUP2_BADGE_ID = 'conj-groupe-2';

/** Badges du niveau 3 (specs §15.8) : la paire é / er, puis tout le niveau. */
export const CONJ_E_ER_BADGE_ID = 'conj-e-ou-er';
export const CONJ_PASSE_BADGE_ID = 'conj-temps-passe';

/** Les deux faits du badge « é ou er ? » : la paire de contraste du niveau 3. */
export function conjEOuErFacts<T extends { key: string }>(facts: readonly T[]): T[] {
  return facts.filter((f) => CONJ_E_ER_PAIR.includes(f.key));
}

/** Badge par verbe irrégulier (§7.2, specs §15.8) : `conj-verbe-etre`, … */
export const CONJ_VERB_BADGE_PREFIX = 'conj-verbe-';

export function conjVerbBadgeId(verb: string): string {
  return `${CONJ_VERB_BADGE_PREFIX}${stripAccents(verb)}`;
}

/**
 * Critère de maîtrise d'un GROUPE de faits (un temps, un verbe) : le groupe est
 * non vide et tous ses faits sont en boîte ≥ 4 (MASTERY_BOX, le même seuil que
 * les badges « Table de N »). Une seule définition pour les deux familles de
 * badges de la matière — temps et verbe irrégulier.
 */
export function allConjMastered(facts: ConjFact[]): boolean {
  return allMastered(facts);
}

/**
 * Temps ouverts à l'INTRODUCTION de faits nouveaux. Le présent est toujours
 * ouvert ; chaque temps suivant s'ouvre sur le badge du précédent.
 */
export function unlockedConjTenses(badges: Badge[]): ConjSimpleTense[] {
  const owned = new Set(badges.map((b) => b.id));
  const unlocked: ConjSimpleTense[] = [];
  // Ordre d'introduction des temps : présent → imparfait → futur (§6.2).
  for (const tense of CONJ_TENSES) {
    unlocked.push(tense);
    if (!owned.has(CONJ_TENSE_BADGE_ID[tense])) break;
  }
  return unlocked;
}

/**
 * Le niveau 2 est-il ouvert ? Les trois badges de temps, comme chaque temps
 * s'ouvre sur le badge du précédent : permanents, ils ne se referment pas sur une
 * mauvaise journée (specs §15.7).
 */
export function isConjLevel2Unlocked(badges: Badge[]): boolean {
  const owned = new Set(badges.map((b) => b.id));
  return CONJ_TENSES.every((tense) => owned.has(CONJ_TENSE_BADGE_ID[tense]));
}

/** Les badges du niveau 2 : ses trois verbes et le 2e groupe. */
const CONJ_LEVEL2_BADGE_IDS: readonly string[] = [
  CONJ_GROUP2_BADGE_ID,
  ...CONJ_LEVEL2_VERBS.map(conjVerbBadgeId),
];

/**
 * Le niveau 3 est-il ouvert ? Tous les badges du niveau 2, sur le même principe
 * (specs §15.7). Le niveau 2 lui-même doit l'être : ses badges ne se gagnent pas
 * sans lui, mais un profil importé n'a pas à le prouver.
 */
export function isConjLevel3Unlocked(badges: Badge[]): boolean {
  const owned = new Set(badges.map((b) => b.id));
  return isConjLevel2Unlocked(badges) && CONJ_LEVEL2_BADGE_IDS.every((id) => owned.has(id));
}

/** Le niveau en cours : le dernier ouvert. */
export function conjOpenLevel(badges: Badge[]): ConjLevel {
  if (isConjLevel3Unlocked(badges)) return 3;
  return isConjLevel2Unlocked(badges) ? 2 : 1;
}

/** Tout ce que la composition lit d'un profil. */
export type ConjProfile = Pick<UserProfile, 'conjFacts' | 'badges'>;

/**
 * Les faits du profil, complétés de ceux des niveaux ouverts. Rend le même
 * tableau quand il n'y a rien à ajouter : une matière jamais ouverte reste
 * absente du profil (cf. lib/storage), un profil à jour n'est pas recopié.
 */
export function withUnlockedConjFacts(profile: ConjProfile): ConjFact[] | undefined {
  const facts = profile.conjFacts;
  const open = conjOpenLevel(profile.badges);
  if (!facts || open === 1) return facts;
  const known = new Set(facts.map((f) => f.key));
  const missing = conjFactDefs().filter((def) => def.level > 1 && def.level <= open && !known.has(def.key));
  return missing.length > 0 ? [...facts, ...missing.map(createConjFact)] : facts;
}

/** Niveau ouvert et encore jamais commencé : la pastille de la tuile d'accueil. */
export function hasNewConjLevel(profile: ConjProfile): boolean {
  const open = conjOpenLevel(profile.badges);
  if (open === 1) return false;
  return !conjFactsOfLevel(profile.conjFacts ?? [], open).some((f) => f.introduced);
}

// --- Ordre d'introduction à l'intérieur d'un temps --------------------------

const TENSE_RANK: Record<ConjSimpleTense, number> = { present: 0, imparfait: 1, futur: 2 };
const KIND_RANK = { ending: 0, stem: 1, irregular: 2 } as const;

function personRank(person: ConjPerson): number {
  return CONJ_PERSONS.indexOf(person);
}

const VERB_ORDER: readonly string[] = [...CONJ_IRREGULAR_VERBS, ...CONJ_LEVEL2_VERBS];

function verbRank(verb: string | null): number {
  const i = verb ? VERB_ORDER.indexOf(verb) : -1;
  return i === -1 ? 0 : i;
}

/**
 * Rang canonique d'introduction (§6.2) : temps dans l'ordre du CE2, puis les
 * RÈGLES avant les formes stockées (on enseigne la régularité d'abord, les
 * exceptions ensuite), puis les verbes par fréquence, puis les personnes dans
 * l'ordre de la conjugaison. Équivalent de `vanDeWalleStage` côté maths.
 *
 * Le niveau 3 suit l'ordre de son inventaire, écrit à la main : ses participes
 * ne se rangent ni par personne ni par temps, et l'infinitif en -er doit venir
 * tôt, juste après les deux règles et les deux auxiliaires.
 */
export function conjIntroRank(def: ConjFactDef): number {
  if (!isConjSimpleTense(def.tense)) return 10000 + conjFactDefs().indexOf(def);
  return (
    TENSE_RANK[def.tense] * 1000 +
    KIND_RANK[def.kind] * 100 +
    verbRank(def.verb) * 10 +
    personRank(def.persons[0])
  );
}

// --- Composition ------------------------------------------------------------

/**
 * Rang de la phrase porteuse à utiliser : rotation sur le nombre de fois où le
 * fait a été POSÉ, pour que les 2-3 phrases tournent (§10, mitigation de
 * l'apprentissage contextuel) sans jamais dépendre du hasard — le MP3
 * pré-généré doit coller à la phrase affichée, et un test doit pouvoir prédire
 * laquelle.
 *
 * `seen` plutôt que `history.length` : `processAnswer` tronque l'historique à
 * 30 tentatives, et 30 % 2 = 30 % 3 = 0 — un fait fragile entretenu longtemps
 * serait resté collé à sa première porteuse, exactement ce que la rotation
 * doit éviter. Repli sur l'historique pour les profils antérieurs au compteur.
 */
export function conjCarrierIndex(fact: ConjFact): number {
  const def = conjFactDef(fact.key);
  if (!def) return 0;
  return (fact.seen ?? fact.history.length) % def.carriers.length;
}

function makeQuestion(
  fact: ConjFact,
  carrierIndex: number,
  flags: Partial<ConjSessionQuestion> = {},
): ConjSessionQuestion {
  return {
    fact,
    carrierIndex,
    isIntroduction: false,
    isRetry: false,
    isBonusReview: false,
    ...flags,
  };
}

/**
 * Le couple (verbe, personne) que la question fera lire à l'écran. C'est la
 * PORTEUSE qui les porte : inutile de dériver la question entière (forme
 * attendue, segmentation, phrases, clés TTS) pour comparer deux questions —
 * l'entrelacement en compare des centaines de paires par séance.
 */
function carrierOf(question: ConjSessionQuestion): ConjCarrier | null {
  const def = conjFactDef(question.fact.key);
  if (!def) return null;
  const carriers = def.carriers;
  const i = ((question.carrierIndex % carriers.length) + carriers.length) % carriers.length;
  return carriers[i];
}

/**
 * Deux questions ne doivent pas se suivre (§5.1, §3.4) si elles partagent le
 * VERBE ou la PERSONNE (entrelacement), ou si leurs faits sont en interférence
 * non encore désamorcée par la consolidation.
 */
export function conjQuestionConflict(a: ConjSessionQuestion, b: ConjSessionQuestion): boolean {
  const carrierA = carrierOf(a);
  const carrierB = carrierOf(b);
  if (!carrierA || !carrierB) return false;
  // Paire de contraste : consolidée, son voisinage est voulu (§3.4), même
  // personne comprise — cf. placeContrastPair.
  if (isConjContrastPair(a.fact, b.fact)) return !canConjBeAdjacent(a.fact, b.fact);
  if (carrierA.verb === carrierB.verb) return true;
  if (carrierA.person === carrierB.person) return true;
  return !canConjBeAdjacent(a.fact, b.fact);
}

/**
 * Le fait peut-il entrer dans la séance à côté de TOUT ce qui y est déjà ?
 * (§3.4 : deux faits confusibles non consolidés ne s'y croisent jamais.) Le
 * même filtre s'applique aux intros, aux révisions dues et aux bonus.
 */
function conjCoexistsWithAll(fact: ConjFact, ...groups: ConjFact[][]): boolean {
  return groups.every((group) => group.every((other) => canConjCoexist(other, fact)));
}

/**
 * Compose la séance de conjugaison du jour (12-15 questions).
 *
 * - intro : au plus 2 faits nouveaux, pris dans les temps débloqués, dans
 *   l'ordre canonique, jamais en interférence avec un fait introduit il y a
 *   moins de 48 h (§3.4) ni entre eux ;
 * - révisions : faits dus, priorisés par boîte, avec l'entretien des temps
 *   précédents plafonné à `CONJ_MAINTENANCE_CAP` (§6.2) ;
 * - anti-interférence : deux faits confusibles non consolidés ne sont jamais
 *   dans la même séance, et jamais adjacents tant qu'ils ne le sont pas ;
 * - padding par révisions bonus, qui ne touchent pas au calendrier Leitner.
 *
 * Renvoie une liste vide si le profil n'a pas encore de faits de conjugaison.
 */
export function composeConjSession(profile: ConjProfile, now: string): ConjSessionQuestion[] {
  const facts = profile.conjFacts ?? [];
  if (facts.length === 0) return [];
  const today = now.slice(0, 10);

  const unlockedTenses = unlockedConjTenses(profile.badges);
  const unlocked = new Set(unlockedTenses);
  // Temps ACTIF du jour : le dernier temps débloqué (§6.2, « un seul bouton »).
  const active = unlockedTenses[unlockedTenses.length - 1];
  // Niveau 2 ou 3 ouvert : c'est lui le travail du jour, les niveaux d'avant
  // deviennent de l'entretien, plafonné comme celui des temps précédents (specs
  // §15.7).
  const level = conjOpenLevel(profile.badges);

  // Intros choisies AVANT les révisions (même raison que sessionComposer : les
  // révisions saturent sinon le budget et affament l'introduction).
  const recentlyIntroduced = facts.filter(
    (f) => f.introducedAt && daysBetween(f.introducedAt, today) < CONJ_INTRO_SPACING_DAYS,
  );

  const newFacts: ConjFact[] = [];
  // Mesuré sur le seul niveau en cours, comme en maths : la fin de parcours est le
  // dernier cinquième de CE jeu de faits, pas de tout l'inventaire.
  const introBudget = newFactBudget(level > 1 ? conjFactsOfLevel(facts, level) : facts, today, CONJ_MAX_NEW_FACTS);
  if (introBudget > 0) {
    const candidates = facts
      .filter((f) => !f.introduced)
      .map((f) => ({ fact: f, def: conjFactDef(f.key) }))
      .filter((c): c is { fact: ConjFact; def: ConjFactDef } => !!c.def)
      // Un fait d'un niveau suivant n'est dans le profil que si ce niveau est ouvert.
      .filter((c) => !isConjSimpleTense(c.def.tense) || unlocked.has(c.def.tense))
      .sort((a, b) => conjIntroRank(a.def) - conjIntroRank(b.def));

    for (const { fact, def } of candidates) {
      if (newFacts.length >= introBudget) break;
      // 48 h d'écart entre deux introductions de faits en interférence (§3.4).
      const clashesWithRecent = recentlyIntroduced.some((recent) => {
        const recentDef = conjFactDef(recent.key);
        return recentDef ? conjFactsInterfere(recentDef, def) : false;
      });
      if (clashesWithRecent) continue;
      // …et a fortiori pas deux faits en interférence dans la même intro.
      const clashesWithNew = newFacts.some((nf) => {
        const nfDef = conjFactDef(nf.key);
        return nfDef ? conjFactsInterfere(nfDef, def) : false;
      });
      if (clashesWithNew) continue;
      newFacts.push(fact);
    }
  }

  const reviewBudget = CONJ_MAX_QUESTIONS - newFacts.length;
  const due = prioritizeByBoxLevel(facts.filter((f) => f.introduced && isDue(f, today)));

  const selected: ConjFact[] = [];
  let maintenance = 0;
  for (const fact of due) {
    if (selected.length >= reviewBudget) break;
    const def = conjFactDef(fact.key);
    if (!def) continue;
    const isMaintenance = level > 1 ? def.level < level : def.tense !== active;
    if (isMaintenance && maintenance >= CONJ_MAINTENANCE_CAP) continue;
    if (!conjCoexistsWithAll(fact, newFacts, selected)) continue;
    selected.push(fact);
    if (isMaintenance) maintenance++;
  }

  // Contraste futur -ai / imparfait -ais, ou participe -é / infinitif -er
  // (§3.4) : une fois les deux faits consolidés, l'un retenu appelle l'autre, posé juste après lui — c'est ce
  // voisinage qui construit la discrimination. En bonus : le partenaire n'a
  // pas été retenu (pas dû, ou écarté par le plafond d'entretien), la séance
  // ne touche pas à son calendrier.
  const partner = contrastPartner(facts, selected, newFacts);
  const contrastFacts =
    partner && selected.length + newFacts.length < CONJ_MAX_QUESTIONS ? [partner] : [];

  // Padding par révisions bonus, qui ne touchent pas au calendrier Leitner.
  // Elles passent par le MÊME filtre d'interférence que les révisions dues :
  // `pickBonusReviewFacts` trie les plus faibles d'abord, donc exactement les
  // faits non consolidés que le §3.4 protège — sans ce filtre, une séance
  // courte (les premiers jours) repêchait en bonus le fait que la sélection
  // venait d'écarter, et « tu es » / « il est » se retrouvaient ensemble.
  const bonusFacts: ConjFact[] = [];
  const planned = selected.length + newFacts.length + contrastFacts.length;
  if (planned < CONJ_MIN_QUESTIONS) {
    const need = CONJ_MIN_QUESTIONS - planned;
    const used = new Set([...newFacts, ...selected, ...contrastFacts].map((f) => f.key));
    const ranked = pickBonusReviewFacts(
      facts,
      (f) => used.has(f.key) || !conjFactDef(f.key),
      facts.length,
    );
    for (const fact of ranked) {
      if (bonusFacts.length >= need) break;
      if (!conjCoexistsWithAll(fact, newFacts, selected, contrastFacts, bonusFacts)) continue;
      bonusFacts.push(fact);
    }
  }

  // Intro : toujours la 1ʳᵉ porteuse (déterministe — l'écran d'introduction et
  // son MP3 sont pré-générés, comme `introRemainder` au niveau 3).
  const intros = newFacts.map((fact) => makeQuestion(fact, 0, { isIntroduction: true }));
  // Révisions dues puis bonus, entrelacés d'un seul tenant à la suite de la
  // dernière intro (specs §1.3) : aucune jonction n'échappe à la règle du
  // verbe et de la personne (§5.1) ni à l'anti-interférence.
  //
  // La paire de contraste, quand la séance la contient, reste hors de
  // l'entrelacement : elle est posée d'un bloc ensuite (placeContrastPair).
  const reviewQuestions = selected.map((fact) => makeQuestion(fact, conjCarrierIndex(fact)));
  const bonusQuestions = [...contrastFacts, ...bonusFacts].map((fact) =>
    makeQuestion(fact, conjCarrierIndex(fact), { isBonusReview: true }),
  );
  const all = [...reviewQuestions, ...bonusQuestions];
  // Une seule paire posée d'un bloc par séance : la première complète.
  const pair = CONJ_CONTRAST_PAIRS.map((keys) =>
    keys.flatMap((key) => all.find((q) => q.fact.key === key) ?? []),
  ).find((found) => found.length === 2);

  const questions = [
    ...intros,
    ...interleaveOrder(all.filter((q) => !pair?.includes(q)), conjQuestionConflict, intros.at(-1)),
  ];
  if (!pair) return questions;
  // Le fait dû d'abord, son partenaire de contraste juste après.
  const unit = pair.sort((a, b) => Number(a.isBonusReview) - Number(b.isBonusReview));
  return placeContrastPair(questions, unit, intros.length);
}

/**
 * Le partenaire de contraste à ajouter à la séance : l'un des deux faits d'une
 * paire de contraste est retenu, l'autre non, et les deux sont consolidés. Un
 * seul par séance, celui de la première paire dans ce cas.
 */
function contrastPartner(facts: ConjFact[], selected: ConjFact[], newFacts: ConjFact[]): ConjFact | null {
  for (const [x, y] of CONJ_CONTRAST_PAIRS) {
    const fx = facts.find((f) => f.key === x);
    const fy = facts.find((f) => f.key === y);
    // Adjacence permise ⇔ paire consolidée (canConjBeAdjacent).
    if (!fx?.introduced || !fy?.introduced || !canConjBeAdjacent(fx, fy)) continue;
    const hasX = selected.some((f) => f.key === x);
    if (hasX === selected.some((f) => f.key === y)) continue;
    const partner = hasX ? fy : fx;
    if (conjCoexistsWithAll(partner, newFacts, selected)) return partner;
  }
  return null;
}

/**
 * Insère la paire de contraste, d'un bloc, au premier créneau après les intros
 * dont les deux jonctions sont sans conflit (§5.1) ; à la fin à défaut. La
 * séance ne peut la contenir que consolidée — l'anti-interférence écarte sinon
 * l'un des deux faits (§3.4).
 */
function placeContrastPair(
  questions: ConjSessionQuestion[],
  pair: ConjSessionQuestion[],
  from: number,
): ConjSessionQuestion[] {
  const slot = firstFreeSlot(questions, pair, conjQuestionConflict, { from });
  const at = slot === -1 ? questions.length : slot;
  return [...questions.slice(0, at), ...pair, ...questions.slice(at)];
}

/**
 * Question de re-test d'une intro RÉUSSIE : même fait, phrase porteuse
 * SUIVANTE. L'enfant vient de voir la forme dans la porteuse 0 (l'intro les
 * fixe toutes à 0) ; la re-poser à l'identique testerait la mémoire de l'écran
 * plutôt que le fait (§10, apprentissage contextuel). Après une ERREUR au
 * contraire, la question revient telle quelle — c'est la correction qu'on
 * re-teste. Le choix de la porteuse reste ainsi entièrement dans ce module,
 * avec `conjCarrierIndex` et la rotation qu'il documente.
 */
export function conjRetryQuestion<T extends ConjSessionQuestion>(question: T): T {
  return { ...question, carrierIndex: question.carrierIndex + 1 };
}

// --- Attribution d'erreur (spec §4.5) ---------------------------------------

/**
 * Verdict d'une réponse.
 *
 * - `correct` : la réponse attendue, au caractère près ;
 * - `almost`  : terminaison juste, coquille phonétiquement plausible dans le
 *               radical (« cerons » pour « serons »), ou faute de frappe — une
 *               lettre remplacée par sa voisine du clavier (« alljz » pour
 *               « allez ») → ACCEPTÉ pour le Leitner, forme correcte réaffichée
 *               en couleurs, sans commentaire. On ne pénalise jamais
 *               l'orthographe lexicale dans un jeu de conjugaison ;
 * - `ending`  : erreur de terminaison (« seron » pour « serons ») ;
 * - `stem`    : erreur de radical (« saurons » pour « serons ») — pour les
 *               formes irrégulières insécables (sommes, êtes…), toute erreur
 *               est une erreur de forme, donc de « radical » ;
 * - `both`    : ni le radical ni la terminaison ne tombent juste (« vais » pour
 *               « suis ») — le fait n'est tout simplement pas su.
 */
export type ConjVerdict = 'correct' | 'almost' | 'ending' | 'stem' | 'both';

/**
 * Le Leitner traite-t-il ce verdict comme une bonne réponse ? Les deux verdicts
 * acceptés sont `correct` et `almost` — on ne pénalise jamais l'orthographe
 * lexicale dans un jeu de conjugaison.
 */
export function isConjAccepted(verdict: ConjVerdict): boolean {
  return verdict === 'correct' || verdict === 'almost';
}

export interface ConjJudgement {
  verdict: ConjVerdict;
  /**
   * Faits à faire redescendre. PAS forcément celui posé : sur « seron » pour
   * « serons », c'est la terminaison -ons qui a lâché, pas le radical ser-
   * (§4.5) — donc le fait `fut-nous`, pas `fut-etre`.
   */
  blamedKeys: string[];
}

/**
 * Clé du fait « terminaison » correspondant au temps et à la personne d'une
 * question, quand la terminaison de la forme est EXACTEMENT celle enseignée par
 * ce fait. Renvoie null sinon (« fais » porte un -s qui n'est pas la
 * terminaison -es du présent 1er groupe : rien à blâmer d'autre que le fait).
 */
export function conjEndingFactKeyFor(view: ConjQuestionView): string | null {
  // Un participe n'a pas de terminaison de personne : rien d'autre à blâmer.
  if (!isConjSimpleTense(view.def.tense)) return null;
  const prefix =
    view.def.tense === 'present' ? 'pres-g1' : view.def.tense === 'imparfait' ? 'imp' : 'fut';
  const def = conjFactDef(`${prefix}-${view.person}`);
  if (!def || def.kind !== 'ending') return null;
  return def.ending === view.segment[1] ? def.key : null;
}

/**
 * Ce qu'un enfant peut écrire EXPRÈS en se trompant de conjugaison : les
 * formes de l'inventaire et leurs terminaisons, plus celles de l'infinitif
 * (-er) et du participe (-é). Calculé une fois, à la première réponse.
 */
let conjInventory: { forms: Set<string>; endings: string[] } | null = null;

function getConjInventory() {
  if (!conjInventory) {
    const views = allConjQuestionViews();
    conjInventory = {
      forms: new Set(views.map((v) => normalizeConjAnswer(v.form))),
      endings: [...new Set([...views.map((v) => v.segment[1]), 'er', 'é'])].filter(Boolean),
    };
  }
  return conjInventory;
}

/**
 * Faute de frappe (avis parent du 26/10/2026 : « alljz » pour « allez ») : une
 * seule lettre remplacée par sa voisine sur le clavier de l'app (lib/letterKeys),
 * et un résultat que personne n'écrirait exprès. Sans cette dernière condition,
 * la tolérance accepterait les erreurs que le jeu doit justement relever :
 *
 * - une autre forme de l'inventaire (« chantes » pour « chantez », s et z) ;
 * - une terminaison de conjugaison qui n'est pas la sienne (« alles » pour
 *   « allez » : l'enfant a mis le -s du pluriel) ;
 * - une forme bâtie sur l'infinitif quand l'attendue ne l'est pas : le futur
 *   (« dirons » pour « disons ») ou l'infinitif lui-même (« voir » pour « vois ») ;
 * - e, é et ê entre eux : « joué » pour « joue », c'est le participe ;
 * - un mot de moins de 3 lettres, qu'une lettre changée rend méconnaissable.
 *
 * Validé sur les profils joints aux avis : sur 25 réponses fausses distinctes,
 * seules « alljz », « disonz » et « var » (pour « vas ») passent.
 */
function isKeyboardSlip(written: string, view: ConjQuestionView): boolean {
  const form = normalizeConjAnswer(view.form);
  if (written.length !== form.length || form.length < 3) return false;
  const diffs = [...form].flatMap((c, i) => (c === written[i] ? [] : [i]));
  if (diffs.length !== 1) return false;
  const typed = written[diffs[0]];
  const meant = form[diffs[0]];
  if (!areNeighborKeys(typed, meant) || stripAccents(typed) === stripAccents(meant)) return false;

  const { forms, endings } = getConjInventory();
  if (forms.has(written)) return false;
  if (endings.some((e) => written.endsWith(e) && !form.endsWith(e))) return false;
  const builtOnInfinitive = [view.verb, regularStem(view.verb, 'futur')];
  return !builtOnInfinitive.some((s) => written.startsWith(s) && !form.startsWith(s));
}

/**
 * Attribue une réponse (§4.5). La segmentation radical|terminaison rend le
 * diagnostic possible dès que la forme entière est tapée ; quand seule la
 * terminaison est saisie (radical affiché), il n'y a rien à attribuer.
 */
export function judgeConjAnswer(view: ConjQuestionView, typed: string): ConjJudgement {
  const answer = normalizeConjAnswer(typed);
  const expected = normalizeConjAnswer(view.expected);
  const ownKey = view.def.key;

  if (answer === expected) return { verdict: 'correct', blamedKeys: [] };

  // Tolérance : l'enfant qui tape la forme entière alors que le radical est
  // affiché sait ce qu'on lui demande — on ne pénalise pas un malentendu de
  // consigne.
  if (view.endingOnly && answer === normalizeConjAnswer(view.form)) {
    return { verdict: 'correct', blamedKeys: [] };
  }

  if (isKeyboardSlip(conjWrittenForm(view, typed), view)) {
    return { verdict: 'almost', blamedKeys: [] };
  }

  if (view.endingOnly) return { verdict: 'ending', blamedKeys: [ownKey] };

  const [stem, ending] = view.segment.map(normalizeConjAnswer) as [string, string];

  // Forme insécable (sommes, êtes, faites, dites…) : la forme entière EST le
  // radical, il n'y a pas de terminaison à blâmer.
  if (ending === '') {
    return isPhoneticallyClose(answer, stem)
      ? { verdict: 'almost', blamedKeys: [] }
      : { verdict: 'stem', blamedKeys: [ownKey] };
  }

  const endingKey = conjEndingFactKeyFor(view);

  if (answer.startsWith(stem) && !answer.endsWith(ending)) {
    return { verdict: 'ending', blamedKeys: [endingKey ?? ownKey] };
  }

  if (answer.endsWith(ending)) {
    // Le radical tapé est tout ce qui précède la terminaison — y compris quand
    // il commence bien mais dérape ensuite (« serrons »).
    const typedStem = answer.slice(0, answer.length - ending.length);
    return isPhoneticallyClose(typedStem, stem)
      ? { verdict: 'almost', blamedKeys: [] }
      : { verdict: 'stem', blamedKeys: [ownKey] };
  }

  const blamed = endingKey && endingKey !== ownKey ? [ownKey, endingKey] : [ownKey];
  return { verdict: 'both', blamedKeys: blamed };
}
