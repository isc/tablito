import type {
  UserProfile,
  SessionItem,
  DivisionFact,
  DivisionSessionQuestion,
  RemainderSessionQuestion,
  ExtendedSessionQuestion,
} from '../types';
import { remainderDividend, extendedProduct } from '../types';
import { isDue, pickBonusReviewFacts, prioritizeByBoxLevel } from './leitner';
import {
  selectDivisionQuestions,
  divisionConflict,
  divisionCoexistsWithAll,
} from './divisionComposer';
import { selectRemainderQuestions } from './remainderComposer';
import { selectExtendedQuestions } from './extendedComposer';
import { getExtendedFactKey, drawExtendedForm } from './extendedFacts';
import { randomDisplayOrder, MIN_QUESTIONS } from './sessionComposer';
import { getFactKey } from './facts';
import { getRemainderFactKey, drawRemainder } from './remainderFacts';
import { isRemainderUnlocked, isExtendedUnlocked } from './badges';
import { computeSimilarity } from './similarity';
import { interleaveOrder } from './utils';

// Plafond de faits des niveaux précédents en entretien par séance : on ne noie
// pas le niveau actif (le vrai apprentissage) sous la maintenance. Les faits
// dus au-delà sont repris la séance suivante — sans danger en boîte 5. Au
// niveau 3, le régime de croisière (36 tables + 64 divisions revues tous les
// 21 jours ≈ 5 dus/jour) tient sous ce plafond (specs §12.3).
export const MAX_MAINTENANCE = 6;

// ⚠ Ce plafond ne suffit QUE si les slots vont aux bons faits — voir la
// priorisation ci-dessous. Vécu en prod : un profil ouvre la division avec ses
// 36 tables en boîte 4+ (condition du déblocage), puis 14 d'entre elles
// repassent sous la maîtrise en trois mois, et comme une division n'est
// introduite que si son parent est en boîte 4+, 12 divisions sur 64 restent
// verrouillées derrière. Le budget n'était pas en cause : le tirage l'était.
//
// Tentation écartée, mesurée : relever le plafond quand la fondation s'effrite.
// Ça DÉGRADE la fondation (9,4 faits sous la maîtrise contre 6,6) tout en
// amputant le niveau actif de 3 questions par séance. La raison est contre-
// intuitive et vaut d'être retenue : une fois les faits fragiles servis, les
// slots en trop vont à des faits déjà maîtrisés, où une révision n'a aucun gain
// possible (on est déjà en haut) mais 20 % de chances de faire retomber le fait
// en boîte 1. Au-delà du fragile, réviser plus est un risque net.
// Chiffres et protocole : specs §11.3.

function multItem(fact: UserProfile['facts'][number], isBonusReview = false): SessionItem {
  return {
    kind: 'mult',
    fact,
    ...randomDisplayOrder(fact),
    isIntroduction: false,
    isRetry: false,
    isBonusReview,
  };
}

function divItem(fact: DivisionFact, isBonusReview = false): SessionItem {
  return { kind: 'div', fact, isIntroduction: false, isRetry: false, isBonusReview };
}

function remBonusItem(fact: NonNullable<UserProfile['remainderFacts']>[number]): SessionItem {
  return {
    kind: 'rem',
    fact,
    remainder: drawRemainder(fact.divisor),
    isIntroduction: false,
    isRetry: false,
    isBonusReview: true,
  };
}

function remItem(fact: NonNullable<UserProfile['remainderFacts']>[number]): SessionItem {
  return { ...remBonusItem(fact), isBonusReview: false };
}

function extBonusItem(fact: NonNullable<UserProfile['extendedFacts']>[number]): SessionItem {
  return {
    kind: 'ext',
    fact,
    ...drawExtendedForm(),
    isIntroduction: false,
    isRetry: false,
    isBonusReview: true,
  };
}

function itemTable(item: Extract<SessionItem, { kind: 'mult' }>): number {
  return Math.min(item.displayA, item.displayB);
}

// Paire de chiffres (normalisée) sur laquelle repose une question, quel que
// soit son niveau : 7×8, 56÷7, la zone (7,8) et 7×80 reposent toutes sur
// « 7x8 ».
function anchorKey(item: SessionItem): string {
  switch (item.kind) {
    case 'mult':
      return getFactKey(item.fact.a, item.fact.b);
    case 'ext':
      return getFactKey(item.fact.factor, item.fact.tens);
    default:
      return getFactKey(item.fact.divisor, item.fact.quotient);
  }
}

// Deux éléments à ne pas rendre adjacents. Même type : règles de chaque piste
// (dividende/diviseur partagés en ÷ et reste, table partagée / forte similarité
// en ×). En reste (§12.7), le même diviseur couvre aussi les zones à quotients
// adjacents ((7,6) et (7,7) se touchent à un point près : 48÷7 contre 49÷7), et
// le même dividende TIRÉ (45÷7 vs 45÷6) donne deux lectures du même nombre,
// hautement confusibles dans la même série. Entre types : un élément du niveau
// 3 est en conflit avec la division de même diviseur ou de même dividende (45÷7
// juste à côté de 42÷7 ou de 45÷9 serait confusible) et avec la multiplication
// ancre de sa zone (7×6 juste avant la zone (7,6) soufflerait l'encadrement).
// × vs ÷ exacts : pas de conflit (inchangé, specs §11.6).
function itemConflict(a: SessionItem, b: SessionItem): boolean {
  if (a.kind === 'div' && b.kind === 'div') return divisionConflict(a.fact, b.fact);
  if (a.kind === 'mult' && b.kind === 'mult') {
    return itemTable(a) === itemTable(b) || computeSimilarity(a.fact, b.fact) === 'strong';
  }
  if (a.kind === 'rem' && b.kind === 'rem') {
    return (
      a.fact.divisor === b.fact.divisor || remainderDividend(a) === remainderDividend(b)
    );
  }
  // Niveau 4 (§12bis.7) : entre elles, deux cases de même chiffre ou de même
  // produit (7 × 80 et 8 × 70, dont les divisions se confondent) ; face aux
  // niveaux précédents, la question qui repose sur le même fait de table (7×8
  // juste avant 7 × 80 soufflerait la réponse).
  if (a.kind === 'ext' && b.kind === 'ext') {
    return a.fact.factor === b.fact.factor || extendedProduct(a.fact) === extendedProduct(b.fact);
  }
  if (a.kind === 'ext' || b.kind === 'ext') return anchorKey(a) === anchorKey(b);
  if (a.kind === 'rem') return remCrossConflict(a, b);
  if (b.kind === 'rem') return remCrossConflict(b, a);
  return false;
}

/**
 * Écarts de re-pose après une erreur en maths, par ordre de préférence : « 2-3
 * questions plus tard » (§3.3). Le 3 d'abord : c'est l'écart historique du
 * chemin maths, et le resserrer par défaut n'apporterait rien ici — les intros
 * de maths ne sont pas re-testées (seules les erreurs le sont), donc deux
 * reprises dos à dos y supposent deux erreurs sur deux questions consécutives.
 * Dans ce cas-là seulement, la fenêtre est trop étroite pour les séparer et la
 * reprise reste collée : c'est assumé, contrairement à `CONJ_RETRY_GAPS`, dont
 * l'ordre croissant sépare les re-tests des deux intros du jour.
 */
export const MATH_RETRY_GAPS = [3, 2] as const;

// Conflit entre un item niveau 3 et un item d'entretien (× ou ÷ exact).
function remCrossConflict(
  rem: Extract<SessionItem, { kind: 'rem' }>,
  other: SessionItem,
): boolean {
  if (other.kind === 'div') {
    return (
      other.fact.divisor === rem.fact.divisor ||
      other.fact.dividend === remainderDividend(rem)
    );
  }
  if (other.kind === 'mult') {
    // Conflit si c'est le fait ancre de la zone (7×6 juste avant la zone (7,6)) —
    // getFactKey normalise la paire (min×max) des deux côtés.
    return getFactKey(other.fact.a, other.fact.b) === getFactKey(rem.fact.divisor, rem.fact.quotient);
  }
  return false;
}

/**
 * Compose la séance quotidienne post-déblocage (specs §11.6, §12.3).
 *
 * Principe : le niveau actif est l'activité du jour — division exacte
 * (niveau 2), puis division avec reste dès que ses 8 badges « Divisions
 * par N » sont acquis (niveau 3). On y intègre les faits des niveaux
 * précédents RÉELLEMENT dus en révision (entretien) plutôt que de leur
 * consacrer une séance entière — le niveau actif n'est jamais préempté, et
 * la maintenance n'est jamais en retard. Tous types entrelacés.
 *
 * Les intros du niveau actif passent en tête (comme en multiplication) ; le
 * reste (révisions + entretien + éventuel padding bonus) est entrelacé d'un
 * seul tenant, à la suite de la dernière intro.
 *
 * Plancher de longueur : les premiers jours post-déblocage, peu de faits du
 * niveau actif sont introduits (rythme 2/séance) et peu d'entretien est dû —
 * sans filet, la séance tomberait à 2-5 questions. On comble donc sous
 * MIN_QUESTIONS par des révisions bonus (sans toucher au Leitner, cf.
 * pickBonusReviewFacts) : niveau actif d'abord, puis niveaux précédents
 * (réserve inépuisable). Le filet se résorbe quand le niveau grossit.
 *
 * L'entretien est retenu en premier (il ne dépend pas du niveau actif), et la
 * sélection du niveau actif compte ses places : budget de révisions, fallback
 * de dividende et plancher voient la séance entière. Comptés sur la seule part
 * du niveau actif, ils gonflaient la séance de bonus (specs §11.3).
 */
export function composeDailySession(profile: UserProfile, now: string): SessionItem[] {
  const today = now.slice(0, 10);
  if (isExtendedUnlocked(profile)) return composeExtendedDaily(profile, today);
  return isRemainderUnlocked(profile)
    ? composeRemainderDaily(profile, today)
    : composeDivisionDaily(profile, today);
}

// Niveau 2 actif : division + entretien des tables (specs §11.6).
function composeDivisionDaily(profile: UserProfile, today: string): SessionItem[] {
  // Faits de tables dus aujourd'hui → révisions d'entretien (jamais des intros :
  // post-déblocage les tables sont toutes introduites et maîtrisées).
  // Les plus fragiles d'abord, comme partout ailleurs (§6.1) : ce qui déborde
  // du plafond doit être ce qui peut attendre. Au hasard — ce que faisait ce
  // code — un fait en boîte 5, revu tous les 21 jours, prenait le slot d'un
  // fait en boîte 1 qui revient chaque jour jusqu'à en obtenir un. C'était la
  // seule sélection de faits dus du dépôt à ne pas prioriser.
  const maintenance: SessionItem[] = prioritizeByBoxLevel(
    profile.facts.filter((f) => f.introduced && isDue(f, today)),
  )
    .slice(0, MAX_MAINTENANCE)
    .map((fact) => multItem(fact));

  const { intros, due } = selectDivisionQuestions(profile, today, maintenance.length);
  const asItem = (q: DivisionSessionQuestion): SessionItem => ({ kind: 'div', ...q });
  return assemble(profile, intros.map(asItem), due.map(asItem), maintenance);
}

// Niveau 3 actif : division avec reste + entretien des tables ET des divisions
// exactes, plafonnés ensemble (specs §12.3).
function composeRemainderDaily(profile: UserProfile, today: string): SessionItem[] {
  const divisionFacts = profile.divisionFacts ?? [];
  const dueMult = profile.facts.filter((f) => f.introduced && isDue(f, today));
  const dueDiv = divisionFacts.filter((f) => f.introduced && isDue(f, today));
  // Au niveau 3, la fondation est double : tables ET divisions exactes. Les
  // deux jeux sont priorisés ENSEMBLE, sinon les tables passeraient d'office
  // devant des divisions plus fragiles (§6.1).
  const maintenance = prioritizeByBoxLevel([
    ...dueMult.map((f) => ({ box: f.box, item: multItem(f) })),
    ...dueDiv.map((f) => ({ box: f.box, item: divItem(f) })),
  ])
    .slice(0, MAX_MAINTENANCE)
    .map((x) => x.item);

  const { intros, due } = selectRemainderQuestions(profile, today, maintenance.length);
  const asItem = (q: RemainderSessionQuestion): SessionItem => ({ kind: 'rem', ...q });
  return assemble(profile, intros.map(asItem), due.map(asItem), maintenance);
}

// Niveau 4 actif : tables étendues + entretien des trois niveaux précédents,
// priorisés ensemble (specs §12bis.6). 164 faits revus tous les 21 jours donnent
// à eux seuls ~8 dus par jour, plus que le plafond : il reste la règle tant que
// le niveau actif remplit la séance, et cède jusqu'au plancher quand elle
// n'atteindrait MIN_QUESTIONS qu'avec des révisions bonus — une révision due,
// qui fait avancer le calendrier, vaut mieux qu'un bonus qui n'y touche pas.
function composeExtendedDaily(profile: UserProfile, today: string): SessionItem[] {
  const isDueNow = (f: { introduced: boolean; nextDue: string }) => f.introduced && isDue(f, today);
  const dueMaintenance = prioritizeByBoxLevel([
    ...profile.facts.filter(isDueNow).map((f) => ({ box: f.box, item: multItem(f) })),
    ...(profile.divisionFacts ?? []).filter(isDueNow).map((f) => ({ box: f.box, item: divItem(f) })),
    ...(profile.remainderFacts ?? []).filter(isDueNow).map((f) => ({ box: f.box, item: remItem(f) })),
  ]).map((x) => x.item);
  const maintenance = dueMaintenance.slice(0, MAX_MAINTENANCE);

  const { intros, due } = selectExtendedQuestions(profile, today, maintenance.length);
  const asItem = (q: ExtendedSessionQuestion): SessionItem => ({ kind: 'ext', ...q });
  const deficit = MIN_QUESTIONS - (intros.length + due.length + maintenance.length);
  if (deficit > 0) {
    maintenance.push(...dueMaintenance.slice(MAX_MAINTENANCE, MAX_MAINTENANCE + deficit));
  }
  return assemble(profile, intros.map(asItem), due.map(asItem), maintenance);
}

// Tronc commun : révisions dues du niveau actif, entretien, puis padding bonus
// sous le plancher — l'ordre de préférence de l'entrelacement, fait d'un seul
// tenant à la suite de la dernière intro (specs §1.3).
function assemble(
  profile: UserProfile,
  intros: SessionItem[],
  due: SessionItem[],
  maintenance: SessionItem[],
): SessionItem[] {
  const core = [...due, ...maintenance];
  const deficit = MIN_QUESTIONS - (intros.length + core.length);
  if (deficit > 0) {
    core.push(...bonusPadding(profile, [...intros, ...core], deficit));
  }
  return [...intros, ...interleaveOrder(core, itemConflict, intros.at(-1))];
}

// Révisions bonus pour combler une séance courte : niveau le plus récent
// d'abord (cohérent avec le niveau en cours), puis les précédents. Exclut les
// faits déjà présents dans la séance, et toute division au dividende d'une
// autre division de la séance (§11.6).
function bonusPadding(profile: UserProfile, used: SessionItem[], count: number): SessionItem[] {
  const usedExtKeys = new Set(
    used.flatMap((i) => (i.kind === 'ext' ? [getExtendedFactKey(i.fact.factor, i.fact.tens)] : [])),
  );
  const extBonus = isExtendedUnlocked(profile)
    ? pickBonusReviewFacts(
        profile.extendedFacts ?? [],
        (f) => usedExtKeys.has(getExtendedFactKey(f.factor, f.tens)),
        count,
      ).map(extBonusItem)
    : [];
  if (extBonus.length >= count) return extBonus;
  count -= extBonus.length;
  return [...extBonus, ...lowerLevelPadding(profile, used, count)];
}

function lowerLevelPadding(profile: UserProfile, used: SessionItem[], count: number): SessionItem[] {
  const usedRemKeys = new Set(
    used
      .filter((i) => i.kind === 'rem')
      .map((i) => getRemainderFactKey(i.fact.divisor, i.fact.quotient)),
  );
  const remBonus = isRemainderUnlocked(profile)
    ? pickBonusReviewFacts(
        profile.remainderFacts ?? [],
        (f) => usedRemKeys.has(getRemainderFactKey(f.divisor, f.quotient)),
        count,
      ).map(remBonusItem)
    : [];
  if (remBonus.length >= count) return remBonus;

  // Règle du dividende, jamais relâchée ici : elle ne coûte pas le plancher,
  // les tables (réserve inépuisable) prennent le relais. Un fait déjà présent
  // partage son propre dividende, le même filtre l'écarte.
  const divisionFacts = profile.divisionFacts ?? [];
  const sessionDivs = used.flatMap((i) => (i.kind === 'div' ? [i.fact] : []));
  const ranked = pickBonusReviewFacts(
    divisionFacts,
    (f) => !divisionCoexistsWithAll(f, sessionDivs),
    divisionFacts.length,
  );
  const divBonusFacts: DivisionFact[] = [];
  for (const fact of ranked) {
    if (remBonus.length + divBonusFacts.length >= count) break;
    if (divisionCoexistsWithAll(fact, divBonusFacts)) divBonusFacts.push(fact);
  }
  const divBonus = divBonusFacts.map((fact) => divItem(fact, true));

  if (remBonus.length + divBonus.length >= count) return [...remBonus, ...divBonus];

  const usedMultKeys = new Set(
    used.filter((i) => i.kind === 'mult').map((i) => getFactKey(i.fact.a, i.fact.b)),
  );
  const multBonus = pickBonusReviewFacts(
    profile.facts,
    (f) => usedMultKeys.has(getFactKey(f.a, f.b)),
    count - remBonus.length - divBonus.length,
  ).map((fact) => multItem(fact, true));

  return [...remBonus, ...divBonus, ...multBonus];
}
