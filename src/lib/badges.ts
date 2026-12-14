import type {
  UserProfile,
  Badge,
  BoxLevel,
  MultiFact,
  DivisionFact,
  RemainderFact,
  ExtendedFact,
  ConjFact,
  ConjSimpleTense,
  FactKind,
} from '../types';
import { BADGE_IDS } from '../types';
import {
  CONJ_GROUP2_BADGE_ID,
  CONJ_TENSE_BADGE_ID,
  allConjMastered,
  conjVerbBadgeId,
  isConjLevel2Unlocked,
  withUnlockedConjFacts,
  isConjLevel3Unlocked,
  CONJ_E_ER_BADGE_ID,
  conjEOuErFacts,
  CONJ_PASSE_BADGE_ID,
} from './conjugationComposer';
import {
  CONJ_IRREGULAR_VERBS,
  CONJ_LEVEL2_VERBS,
  CONJ_TENSES,
  conjFactDef,
  conjFactsOfLevel,
  conjFactsOfTense,
  conjFactsOfVerb,
  isConjGroup2Def,
  isConjSimpleTense,
} from './conjugationFacts';
import { allMastered, countMastered } from './leitner';
import { IRR_FAMILIES, type IrrFamily } from './irregularVerbs';
import { irrFactsOfFamily, irrFamilyBadgeId } from './irregularComposer';
import { todayISO, daysBetween } from './utils';
import { getBadgeI18n } from '../i18n/badges';
import { getLang, type Lang } from '../i18n/lang';
import type { Subject } from './hardestFacts';

function hasBadge(profile: UserProfile, id: string): boolean {
  return profile.badges.some((b) => b.id === id);
}

// Faits de division d'une « table » (regroupés par diviseur) : ÷2, ÷3, …, ÷9.
export function factsForDivisionTable(facts: DivisionFact[], divisor: number): DivisionFact[] {
  return facts.filter((f) => f.divisor === divisor);
}

const NUM_DIV_TABLE_BADGES = 8;

/**
 * Vrai quand le niveau 2 (division) est débloqué : on gate sur l'obtention des
 * 8 badges « Table de N » (toutes les multiplications en boîte 4+), et NON sur
 * « Génie de la multiplication » (boîte 5 partout).
 *
 * Pourquoi pas Génie : la division est avant tout un outil d'entretien des
 * multiplications (les faits dus sont entrelacés dans chaque séance, cf.
 * dailyComposer). Exiger la boîte 5 partout AVANT d'ouvrir le niveau, c'est
 * imposer un long palier de pur grind boîte 4→5 sans contenu nouveau — trop
 * sévère. Une fois toutes les tables maîtrisées (8 badges = le moment « je
 * connais toutes mes tables »), on ouvre la division ; le passage boîte 4→5
 * continue ensuite via l'entretien, et Génie reste un trophée de complétion
 * décroché PENDANT le niveau 2.
 *
 * Critère basé sur des badges ⇒ permanent (specs §11.3), même condition que
 * la règle bonus ×11 (isRule11Unlocked).
 */
export function isDivisionUnlocked(profile: UserProfile): boolean {
  return hasAllTableBadges(profile);
}

// Zones de division avec reste d'une « table » (regroupées par diviseur).
export function factsForRemainderTable(facts: RemainderFact[], divisor: number): RemainderFact[] {
  return facts.filter((f) => f.divisor === divisor);
}

const NUM_REM_TABLE_BADGES = 8;

/**
 * Vrai quand les 8 badges « Divisions par N » (toutes les divisions exactes en
 * boîte 4+) ont été obtenus. Compté sur les badges (permanents) — même logique
 * que hasAllTableBadges pour le déblocage du niveau 2.
 */
export function hasAllDivisionTableBadges(profile: UserProfile): boolean {
  return hasAllBadgesWithPrefix(profile, BADGE_IDS.DIV_TABLE_PREFIX, NUM_DIV_TABLE_BADGES);
}

/**
 * Vrai quand le niveau 3 (division avec reste) est débloqué : les 8 badges
 * « Divisions par N » — même logique, translatée d'un niveau, que le déblocage
 * de la division par les 8 badges « Table de N » (specs §12.3). On n'exige pas
 * « Maître de la division » (boîte 5 partout) : ce serait un long palier de
 * pur grind sans contenu nouveau ; le passage boîte 4→5 des divisions continue
 * via l'entretien intégré aux séances du niveau 3, et « Maître de la
 * division » devient un trophée décroché en route.
 */
export function isRemainderUnlocked(profile: UserProfile): boolean {
  return hasAllDivisionTableBadges(profile);
}

// Cases du niveau 4 d'une « table » (regroupées par chiffre : 7 × 20 … 7 × 90).
export function factsForExtendedTable(facts: ExtendedFact[], factor: number): ExtendedFact[] {
  return facts.filter((f) => f.factor === factor);
}

/**
 * Vrai quand le niveau 4 (tables étendues) est débloqué : les 8 badges
 * « Division avec reste par N », même logique translatée d'un niveau (specs
 * §12bis.3). « Grand maître de la division » (boîte 5 partout) n'est pas exigé.
 */
export function isExtendedUnlocked(profile: UserProfile): boolean {
  return hasAllBadgesWithPrefix(profile, BADGE_IDS.REM_TABLE_PREFIX, NUM_REM_TABLE_BADGES);
}

const NUM_EXT_TABLE_BADGES = 8;

// === Matière conjugaison (spec Verbito §7.2, §9) ==========================
//
// La conjugaison n'est pas un niveau empilé sur les maths mais une MATIÈRE :
// elle ne se « débloque » pas par la progression, elle est simplement là — à
// deux conditions.

/**
 * La matière est-elle proposée par cette installation ? Elle est **fr-only**
 * (§9 : app publique et bilingue, matière française) : en anglais, rien ne doit
 * en transparaître — ni tuile d'accueil, ni onglet d'image, ni badge.
 *
 * `lang` est explicite pour les appelants React : `getLang()` est un singleton
 * module, il ne re-rend rien quand la langue change. Les composants passent la
 * langue du contexte (`useLang()`), les modules hors-React laissent le défaut.
 */
export function isConjAvailable(lang: Lang = getLang()): boolean {
  return lang === 'fr';
}

/** L'enfant a-t-il déjà ouvert la matière ? (pilote la pastille de découverte) */
export function hasOpenedConj(profile: UserProfile): boolean {
  return profile.hasSeenConjIntro === true;
}

/**
 * La matière est-elle visible dans les écrans transverses (badges, images,
 * espace parent) ? Révélation différée, comme la règle bonus ×11 et le niveau 2
 * : on ne montre pas les onglets d'une matière jamais ouverte.
 */
export function isConjVisible(profile: UserProfile, lang: Lang = getLang()): boolean {
  return isConjAvailable(lang) && hasOpenedConj(profile);
}

// === Matière verbes irréguliers anglais (specs §16) ========================
//
// Même statut que la conjugaison, condition de langue inversée : la matière
// est proposée dans toute langue d'interface SAUF l'anglais — un enfant
// anglophone n'apprend pas ses irréguliers en liste, et une interface en
// anglais signale avant tout une famille anglophone.

export function isIrrAvailable(lang: Lang = getLang()): boolean {
  return lang !== 'en';
}

/** L'enfant a-t-il déjà ouvert la matière ? (pilote la pastille de découverte) */
export function hasOpenedIrr(profile: UserProfile): boolean {
  return profile.hasSeenIrrIntro === true;
}

/** Visible dans les écrans transverses (badges, images, espace parent). */
export function isIrrVisible(profile: UserProfile, lang: Lang = getLang()): boolean {
  return isIrrAvailable(lang) && hasOpenedIrr(profile);
}

/** Les trois niveaux de la matière maths (conjugaison et verbes irréguliers sont des matières à part). */
export type MathLevel = Exclude<FactKind, 'conj' | 'irr'>;

/**
 * Niveaux de maths débloqués, dans l'ordre de progression : ceux qu'un écran
 * peut montrer, jamais un niveau verrouillé (specs §11.3). Source unique de la
 * règle de précédence entre niveaux (specs §11.3, §12.3).
 */
export function unlockedMathLevels(profile: UserProfile): MathLevel[] {
  return [
    'mult',
    ...(isDivisionUnlocked(profile) ? (['div'] as const) : []),
    ...(isRemainderUnlocked(profile) ? (['rem'] as const) : []),
    ...(isExtendedUnlocked(profile) ? (['ext'] as const) : []),
  ];
}

/**
 * Niveau d'apprentissage ACTIF du profil — le dernier débloqué : l'activité de
 * la séance du jour et l'onglet ouvert par défaut sur les écrans à sélecteur.
 */
export function activeLevel(profile: UserProfile): MathLevel {
  const levels = unlockedMathLevels(profile);
  return levels[levels.length - 1];
}

function makeBadge(def: BadgeDefinition, now: string): Badge {
  // On ne persiste que ce qui est lu : `id` (clé de progression), `earnedDate`
  // et `icon` (affiché tel quel au recap). Le libellé est toujours re-résolu par
  // `id` selon la langue courante — inutile de figer un `name`/`description`.
  return { id: def.id, earnedDate: now, icon: def.icon };
}

export function factsForTable(facts: MultiFact[], table: number): MultiFact[] {
  return facts.filter((f) => f.a === table || f.b === table);
}

// Tables 2..9 ⇒ 8 badges TABLE_N possibles. Source de vérité partagée
// entre la génération des badges (ALL_BADGE_DEFINITIONS) et le critère
// de déblocage de la règle bonus ×11.
const NUM_TABLE_BADGES = 8;

export function getCompletedTables(facts: MultiFact[]): Set<number> {
  return completedTables(facts, factsForTable);
}

// Pendant division de getCompletedTables : une « table » de division regroupe
// les faits d'un même diviseur (÷2, …, ÷9), complète quand tous sont en boîte 5.
// Alimente la célébration « Tu as maîtrisé les divisions par N ! » du récap.
export function getCompletedDivisionTables(facts: DivisionFact[]): Set<number> {
  return completedTables(facts, factsForDivisionTable);
}

// Pendant niveau 3 : les zones d'un même diviseur, complètes quand toutes en
// boîte 5. Alimente la célébration du récap en mode 'rem'.
export function getCompletedRemainderTables(facts: RemainderFact[]): Set<number> {
  return completedTables(facts, factsForRemainderTable);
}

// Pendant niveau 4 : les cases d'un même chiffre, complètes en boîte 5.
export function getCompletedExtendedTables(facts: ExtendedFact[]): Set<number> {
  return completedTables(facts, factsForExtendedTable);
}

// Tables (2 à 9) dont tous les faits sont en boîte 5, selon le regroupement
// du niveau.
function completedTables<F extends { box: number }>(
  facts: F[],
  tableOf: (facts: F[], n: number) => F[],
): Set<number> {
  const completed = new Set<number>();
  for (let n = 2; n <= 9; n++) {
    const tf = tableOf(facts, n);
    if (tf.length > 0 && tf.every((f) => f.box >= 5)) completed.add(n);
  }
  return completed;
}

/**
 * Vrai quand les 8 badges « Table de N » (n=2..9) ont été obtenus.
 *
 * On compte les badges plutôt que de tester `facts.every(box >= 4)` :
 * les badges sont permanents, donc le déblocage persiste même si des
 * faits régressent ensuite — c'est un événement one-shot, jamais repris.
 * Sert à la fois au déblocage de la règle bonus ×11 et du niveau 2 division.
 */
export function hasAllTableBadges(profile: UserProfile): boolean {
  return hasAllBadgesWithPrefix(profile, BADGE_IDS.TABLE_PREFIX, NUM_TABLE_BADGES);
}

// Les badges « par table » d'un niveau (préfixe commun) sont-ils tous là ?
// Fonction déclarée (hissée) : les trois déblocages de niveau s'en servent.
function hasAllBadgesWithPrefix(profile: UserProfile, prefix: string, count: number): boolean {
  return profile.badges.filter((b) => b.id.startsWith(prefix)).length === count;
}

export function isRule11Unlocked(profile: UserProfile): boolean {
  return hasAllTableBadges(profile);
}

// Single source of truth for all badge metadata
export interface BadgeDefinition {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  conditionText: string;
  progressFor?: (profile: UserProfile) => { current: number; target: number; unitLabel: string };
}

// Badges d'aucune matière : assiduité (séances, série de jours, retour après
// une absence) et exploits d'une séance, gagnés en conjugaison comme en maths.
function buildGeneralBadgeDefinitions(): BadgeDefinition[] {
  const i = getBadgeI18n();
  const u = i.units;
  return [
    {
      id: BADGE_IDS.PREMIER_PAS,
      ...i.premierPas,
      icon: '🌱',
      color: 'var(--sage)',
      progressFor: (p) => ({ current: Math.min(p.totalSessions, 1), target: 1, unitLabel: u.session }),
    },
    {
      id: BADGE_IDS.REGULIER,
      ...i.regulier,
      icon: '🔥',
      color: 'var(--coral)',
      progressFor: (p) => ({ current: Math.min(p.currentStreak, 7), target: 7, unitLabel: u.days }),
    },
    {
      id: BADGE_IDS.MACHINE,
      ...i.machine,
      icon: '⚡',
      color: 'var(--honey)',
    },
    {
      id: BADGE_IDS.VELOCE,
      ...i.veloce,
      icon: '🚀',
      color: 'var(--coral)',
    },
    {
      id: BADGE_IDS.PERSEVERANCE,
      ...i.perseverance,
      icon: '💪',
      color: 'var(--sage)',
    },
    {
      id: BADGE_IDS.FLAMME_ETERNELLE,
      ...i.flammeEternelle,
      icon: '🌟',
      color: 'var(--coral)',
      progressFor: (p) => ({ current: Math.min(p.currentStreak, 30), target: 30, unitLabel: u.days }),
    },
  ];
}

// Définitions des badges de multiplication, construites pour la langue
// d'interface courante (les chaînes viennent de i18n/badges, le reste — icône,
// couleur, logique de progression — est figé ici).
function buildMultBadgeDefinitions(): BadgeDefinition[] {
  const i = getBadgeI18n();
  const u = i.units;
  return [
    {
      id: BADGE_IDS.PREMIERE_CASE,
      ...i.premiereCase,
      icon: '🖼️',
      color: 'var(--sky)',
      progressFor: (p) => {
        const ready = p.facts.filter((f) => f.box >= 4).length;
        return { current: Math.min(ready, 1), target: 1, unitLabel: u.box4 };
      },
    },
    {
      id: BADGE_IDS.PREMIERE_MAITRISE,
      ...i.premiereMaitrise,
      icon: '🥇',
      color: 'var(--honey)',
      progressFor: (p) => {
        const ready = p.facts.filter((f) => f.box === 5).length;
        return { current: Math.min(ready, 1), target: 1, unitLabel: u.box5 };
      },
    },
    {
      id: BADGE_IDS.EXPLORATION,
      ...i.exploration,
      icon: '🗺️',
      color: 'var(--sky)',
      progressFor: (p) => ({
        current: p.facts.filter((f) => f.introduced).length,
        target: p.facts.length,
        unitLabel: u.discovered,
      }),
    },
    ...Array.from({ length: NUM_TABLE_BADGES }, (_, idx) => {
      const n = idx + 2;
      return {
        id: `${BADGE_IDS.TABLE_PREFIX}${n}`,
        ...i.table(n),
        // Glyphe texte « ×N » blanc serif, cohérent avec les badges de
        // division « ÷N » : plutôt que le keycap emoji ${n}️⃣ (sticker coloré
        // qui jurait à côté des médaillons de division épurés).
        icon: `×${n}`,
        color: 'var(--indigo)',
        progressFor: (p: UserProfile) => {
          const tableFacts = factsForTable(p.facts, n);
          return {
            current: tableFacts.filter((f) => f.box >= 4).length,
            target: tableFacts.length,
            unitLabel: u.box4plus,
          };
        },
      };
    }),
    {
      id: BADGE_IDS.GENIE_MATHS,
      ...i.genieMaths,
      icon: '🏆',
      color: 'var(--honey)',
      progressFor: (p) => ({
        current: p.facts.filter((f) => f.box === 5).length,
        target: p.facts.length,
        unitLabel: u.box5,
      }),
    },
  ];
}

// Badges du niveau 2 — division. Tenus à part des badges multiplication pour
// rester MASQUÉS tant que le niveau n'est pas débloqué (cf.
// visibleBadgeDefinitions), mais inclus dans la map pour pouvoir être
// attribués par checkBadges.
function buildDivisionBadgeDefinitions(): BadgeDefinition[] {
  const i = getBadgeI18n();
  const u = i.units;
  return [
    {
      id: BADGE_IDS.DIV_PREMIERE_MAITRISE,
      ...i.divPremiereMaitrise,
      icon: '🥈',
      color: 'var(--honey)',
      progressFor: (p) => {
        const ready = (p.divisionFacts ?? []).filter((f) => f.box === 5).length;
        return { current: Math.min(ready, 1), target: 1, unitLabel: u.box5 };
      },
    },
    ...Array.from({ length: NUM_DIV_TABLE_BADGES }, (_, idx) => {
      const n = idx + 2;
      return {
        id: `${BADGE_IDS.DIV_TABLE_PREFIX}${n}`,
        ...i.divTable(n),
        // Glyphe texte « ÷N » (rendu blanc serif par .badge-medallion) plutôt
        // que l'emoji ➗ : sur iOS celui-ci s'affiche en sombre — quasi noir sur
        // le médaillon indigo (#4F46BA) — et les 8 badges étaient tous
        // identiques. « ÷2 »… « ÷9 » les rend lisibles ET distincts, en miroir
        // des badges multiplication numérotés.
        icon: `÷${n}`,
        color: 'var(--indigo)',
        progressFor: (p: UserProfile) => {
          const tableFacts = factsForDivisionTable(p.divisionFacts ?? [], n);
          return {
            current: tableFacts.filter((f) => f.box >= 4).length,
            target: tableFacts.length,
            unitLabel: u.box4plus,
          };
        },
      };
    }),
    {
      id: BADGE_IDS.DIV_GENIE,
      ...i.divGenie,
      icon: '🎓',
      color: 'var(--honey)',
      progressFor: (p) => {
        const facts = p.divisionFacts ?? [];
        return {
          current: facts.filter((f) => f.box === 5).length,
          target: facts.length,
          unitLabel: u.box5,
        };
      },
    },
  ];
}

// Badges du niveau 3 — division avec reste. Même logique que les badges de
// division : tenus à part pour rester MASQUÉS tant que le niveau n'est pas
// débloqué, mais inclus dans la map pour pouvoir être attribués par checkBadges.
function buildRemainderBadgeDefinitions(): BadgeDefinition[] {
  const i = getBadgeI18n();
  const u = i.units;
  return [
    {
      id: BADGE_IDS.REM_PREMIERE_MAITRISE,
      ...i.remPremiereMaitrise,
      icon: '🥉',
      color: 'var(--honey)',
      progressFor: (p) => {
        const ready = (p.remainderFacts ?? []).filter((f) => f.box === 5).length;
        return { current: Math.min(ready, 1), target: 1, unitLabel: u.box5 };
      },
    },
    ...Array.from({ length: NUM_REM_TABLE_BADGES }, (_, idx) => {
      const n = idx + 2;
      return {
        id: `${BADGE_IDS.REM_TABLE_PREFIX}${n}`,
        ...i.remTable(n),
        // Glyphe texte « ÷Nʳ » (le ʳ de « reste » en exposant) : distinct des
        // badges « ÷N » de la division exacte tout en restant dans la même
        // famille visuelle que les médaillons ×N / ÷N (cf. le choix anti-emoji
        // documenté sur les badges de division).
        icon: `÷${n}ʳ`,
        color: 'var(--coral)',
        progressFor: (p: UserProfile) => {
          const tableFacts = factsForRemainderTable(p.remainderFacts ?? [], n);
          return {
            current: tableFacts.filter((f) => f.box >= 4).length,
            target: tableFacts.length,
            unitLabel: u.box4plus,
          };
        },
      };
    }),
    {
      id: BADGE_IDS.REM_GENIE,
      ...i.remGenie,
      icon: '👑',
      color: 'var(--honey)',
      progressFor: (p) => {
        const facts = p.remainderFacts ?? [];
        return {
          current: facts.filter((f) => f.box === 5).length,
          target: facts.length,
          unitLabel: u.box5,
        };
      },
    },
  ];
}

// Badges du niveau 4 — tables étendues (specs §12bis.8). Même logique, masqués
// tant que le niveau n'est pas débloqué.
function buildExtendedBadgeDefinitions(): BadgeDefinition[] {
  const i = getBadgeI18n();
  const u = i.units;
  const box5 = (p: UserProfile) => (p.extendedFacts ?? []).filter((f) => f.box === 5).length;
  return [
    {
      id: BADGE_IDS.EXT_PREMIERE_MAITRISE,
      ...i.extPremiereMaitrise,
      icon: '🔟',
      color: 'var(--honey)',
      progressFor: (p) => ({ current: Math.min(box5(p), 1), target: 1, unitLabel: u.box5 }),
    },
    ...Array.from({ length: NUM_EXT_TABLE_BADGES }, (_, idx) => {
      const n = idx + 2;
      return {
        id: `${BADGE_IDS.EXT_TABLE_PREFIX}${n}`,
        ...i.extTable(n),
        // « ×N0 » : la table de N passée aux dizaines, même famille que ×N / ÷N.
        icon: `×${n}0`,
        color: 'var(--coral)',
        progressFor: (p: UserProfile) => {
          const tableFacts = factsForExtendedTable(p.extendedFacts ?? [], n);
          return {
            current: tableFacts.filter((f) => f.box >= 4).length,
            target: tableFacts.length,
            unitLabel: u.box4plus,
          };
        },
      };
    }),
    {
      id: BADGE_IDS.EXT_GENIE,
      ...i.extGenie,
      icon: '🚀',
      color: 'var(--honey)',
      progressFor: (p) => ({
        current: box5(p),
        target: (p.extendedFacts ?? []).length,
        unitLabel: u.box5,
      }),
    },
  ];
}

// Badges de la matière conjugaison (spec §7.2) : 3 badges de temps + 7 badges
// de verbe irrégulier. Les badges de TEMPS ne sont pas décoratifs — ce sont eux
// qui débloquent le temps suivant (unlockedConjTenses), et c'est exactement le
// point de la spec : les déblocages reposent sur des badges PERMANENTS, jamais
// sur l'état Leitner en direct, pour qu'une mauvaise journée ne referme pas un
// temps déjà conquis.
// Glyphes des médaillons. Le disque est petit : il ne tient qu'un emoji ou
// deux caractères (cf. ×N / ÷N). D'où un pictogramme par temps — le marqueur
// temporel de la phrase porteuse : hier, aujourd'hui, demain…
const CONJ_TENSE_ICON: Record<ConjSimpleTense, string> = {
  present: '☀️',
  imparfait: '🕰️',
  futur: '🔮',
};

// …et un pictogramme par verbe irrégulier, choisi pour être reconnaissable
// d'un coup d'œil par un enfant (l'œil = voir, la bulle = dire). Repli sur une
// plume pour tout verbe ajouté plus tard sans son emoji.
const CONJ_VERB_ICON: Record<string, string> = {
  'être': '🧍',
  'avoir': '🤲',
  'aller': '🚶',
  'faire': '🔨',
  'dire': '💬',
  'venir': '🚪',
  'voir': '👁️',
  'pouvoir': '💪',
  'vouloir': '🙋',
  'prendre': '✊',
};

// Le 2e groupe : le drapeau d'arrivée, comme son verbe modèle, finir.
const CONJ_GROUP2_ICON = '🏁';

// Badges des verbes irréguliers (specs §16.9) : un par famille consolidée.
// Un pictogramme par famille, tiré d'un de ses verbes (sing → 🎵, sleep → 😴).
const IRR_FAMILY_ICON: Record<IrrFamily, string> = {
  same: '🔁',
  ought: '💭',
  iau: '🎵',
  ew: '🌱',
  back: '↩️',
  en: '✍️',
  t: '😴',
  d: '💬',
  vowel: '🏆',
  unique: '⭐',
};

function masteryProgress(facts: { box: BoxLevel }[], unitLabel: string) {
  return { current: countMastered(facts), target: facts.length, unitLabel };
}

function buildIrrBadgeDefinitions(): BadgeDefinition[] {
  const i = getBadgeI18n();
  const u = i.units;
  return IRR_FAMILIES.map((family) => ({
    id: irrFamilyBadgeId(family),
    ...i.irrFamily(family),
    icon: IRR_FAMILY_ICON[family],
    color: 'var(--coral)',
    progressFor: (p: UserProfile) => masteryProgress(irrFactsOfFamily(p.irrFacts ?? [], family), u.box4plus),
  }));
}

function buildConjVerbBadge(verb: string): BadgeDefinition {
  const i = getBadgeI18n();
  return {
    id: conjVerbBadgeId(verb),
    ...i.conjVerb(verb),
    icon: CONJ_VERB_ICON[verb] ?? '🪶',
    color: 'var(--sage)',
    progressFor: (p: UserProfile) => masteryProgress(conjFactsOfVerb(p.conjFacts ?? [], verb), i.units.box4plus),
  };
}

// Les badges du niveau 2 sont à part : on ne les montre pas tant qu'il n'est pas
// ouvert, comme ceux d'un niveau de maths (cf. visibleBadges).
function buildConjLevel2BadgeDefinitions(): BadgeDefinition[] {
  const i = getBadgeI18n();
  return [
    {
      id: CONJ_GROUP2_BADGE_ID,
      ...i.conjGroup2,
      icon: CONJ_GROUP2_ICON,
      color: 'var(--indigo)',
      progressFor: (p: UserProfile) => masteryProgress((p.conjFacts ?? []).filter(isConjGroup2Def), i.units.box4plus),
    },
    ...CONJ_LEVEL2_VERBS.map(buildConjVerbBadge),
  ];
}

// Niveau 3 : la paire é / er, puis le passé composé en entier.
function buildConjLevel3BadgeDefinitions(): BadgeDefinition[] {
  const i = getBadgeI18n();
  return [
    {
      id: CONJ_E_ER_BADGE_ID,
      ...i.conjEOuEr,
      icon: '✏️',
      color: 'var(--sage)',
      progressFor: (p: UserProfile) => masteryProgress(conjEOuErFacts(p.conjFacts ?? []), i.units.box4plus),
    },
    {
      id: CONJ_PASSE_BADGE_ID,
      ...i.conjTense('passe'),
      icon: '⏪',
      color: 'var(--indigo)',
      progressFor: (p: UserProfile) => masteryProgress(conjFactsOfLevel(p.conjFacts ?? [], 3), i.units.box4plus),
    },
  ];
}

function buildConjBadgeDefinitions(): BadgeDefinition[] {
  const i = getBadgeI18n();
  return [
    ...CONJ_TENSES.map((tense) => ({
      id: CONJ_TENSE_BADGE_ID[tense],
      ...i.conjTense(tense),
      icon: CONJ_TENSE_ICON[tense],
      color: 'var(--indigo)',
      progressFor: (p: UserProfile) => masteryProgress(conjFactsOfTense(p.conjFacts ?? [], tense), i.units.box4plus),
    })),
    ...CONJ_IRREGULAR_VERBS.map(buildConjVerbBadge),
  ];
}

// Cache mémoïsé par langue : les définitions ne dépendent que de la langue
// (les chaînes), pas du profil (passé en argument à progressFor). On les
// reconstruit donc seulement au changement de langue, pas à chaque appel —
// medallionColorFor/getBadgeDetail sont appelés une fois par badge dans les
// boucles de rendu de BadgesScreen.
let cacheLang: Lang | null = null;
let cachedGeneral: BadgeDefinition[] = [];
let cachedMult: BadgeDefinition[] = [];
let cachedDivision: BadgeDefinition[] = [];
let cachedRemainder: BadgeDefinition[] = [];
let cachedExtended: BadgeDefinition[] = [];
let cachedConj: BadgeDefinition[] = [];
let cachedConjLevel2: BadgeDefinition[] = [];
let cachedConjLevel3: BadgeDefinition[] = [];
let cachedIrr: BadgeDefinition[] = [];
let cachedMap: Map<string, BadgeDefinition> = new Map();

function ensureCache(): void {
  const lang = getLang();
  if (cacheLang === lang) return;
  cachedGeneral = buildGeneralBadgeDefinitions();
  cachedMult = buildMultBadgeDefinitions();
  cachedDivision = buildDivisionBadgeDefinitions();
  cachedRemainder = buildRemainderBadgeDefinitions();
  cachedExtended = buildExtendedBadgeDefinitions();
  cachedConj = buildConjBadgeDefinitions();
  cachedConjLevel2 = buildConjLevel2BadgeDefinitions();
  cachedConjLevel3 = buildConjLevel3BadgeDefinitions();
  cachedIrr = buildIrrBadgeDefinitions();
  cachedMap = new Map(
    [
      ...cachedGeneral,
      ...cachedMult,
      ...cachedDivision,
      ...cachedRemainder,
      ...cachedExtended,
      ...cachedConj,
      ...cachedConjLevel2,
      ...cachedConjLevel3,
      ...cachedIrr,
    ].map((d) => [d.id, d]),
  );
  cacheLang = lang;
}

export function getGeneralBadgeDefinitions(): BadgeDefinition[] {
  ensureCache();
  return cachedGeneral;
}

export function getMultBadgeDefinitions(): BadgeDefinition[] {
  ensureCache();
  return cachedMult;
}

export function getDivisionBadgeDefinitions(): BadgeDefinition[] {
  ensureCache();
  return cachedDivision;
}

export function getRemainderBadgeDefinitions(): BadgeDefinition[] {
  ensureCache();
  return cachedRemainder;
}

export function getExtendedBadgeDefinitions(): BadgeDefinition[] {
  ensureCache();
  return cachedExtended;
}

export function getConjBadgeDefinitions(): BadgeDefinition[] {
  ensureCache();
  return cachedConj;
}

function getConjLevel2BadgeDefinitions(): BadgeDefinition[] {
  ensureCache();
  return cachedConjLevel2;
}

function getConjLevel3BadgeDefinitions(): BadgeDefinition[] {
  ensureCache();
  return cachedConjLevel3;
}

export function getIrrBadgeDefinitions(): BadgeDefinition[] {
  ensureCache();
  return cachedIrr;
}

function badgeMap(): Map<string, BadgeDefinition> {
  ensureCache();
  return cachedMap;
}

export type BadgeSection = MathLevel | 'conj' | 'irr';

export interface BadgeGroup {
  section: BadgeSection;
  defs: BadgeDefinition[];
}

export interface VisibleBadges {
  /** Badges de toutes les matières, montrés au-dessus des onglets. */
  general: BadgeDefinition[];
  /** Sections de chaque matière visible, dans l'ordre des onglets. */
  bySubject: Map<Subject, BadgeGroup[]>;
}

const MATH_LEVEL_BADGES: Record<MathLevel, () => BadgeDefinition[]> = {
  mult: getMultBadgeDefinitions,
  div: getDivisionBadgeDefinitions,
  rem: getRemainderBadgeDefinitions,
  ext: getExtendedBadgeDefinitions,
};

/**
 * Badges à afficher pour ce profil, rangés par matière (specs §4.2) : les
 * badges multiplication toujours, ceux d'un niveau de maths suivant une fois
 * ce niveau débloqué — on ne spoile pas la division à un enfant qui apprend
 * encore ses tables (même logique que la révélation différée de la règle ×11,
 * §2.3).
 */
export function visibleBadges(profile: UserProfile): VisibleBadges {
  const math = unlockedMathLevels(profile).map((level) => ({
    section: level,
    defs: MATH_LEVEL_BADGES[level](),
  }));
  const bySubject = new Map<Subject, BadgeGroup[]>([['math', math]]);
  // Conjugaison : visible seulement une fois la matière ouverte, et jamais en
  // anglais (matière fr-only) — même révélation différée que ci-dessus.
  if (isConjVisible(profile)) {
    const level2 = isConjLevel2Unlocked(profile.badges) ? getConjLevel2BadgeDefinitions() : [];
    const level3 = isConjLevel3Unlocked(profile.badges) ? getConjLevel3BadgeDefinitions() : [];
    bySubject.set('conj', [{ section: 'conj', defs: [...getConjBadgeDefinitions(), ...level2, ...level3] }]);
  }
  // Verbes irréguliers : même révélation différée, jamais en anglais.
  if (isIrrVisible(profile)) {
    bySubject.set('irr', [{ section: 'irr', defs: getIrrBadgeDefinitions() }]);
  }
  return { general: getGeneralBadgeDefinitions(), bySubject };
}

export function visibleBadgeDefinitions(profile: UserProfile): BadgeDefinition[] {
  const { general, bySubject } = visibleBadges(profile);
  return [...general, ...[...bySubject.values()].flat().flatMap((g) => g.defs)];
}

/**
 * Ajoute des badges au profil, avec ce qu'ils ouvrent : le dernier badge de temps
 * fait entrer dans le profil les faits du niveau 2 de la conjugaison, le dernier
 * badge du niveau 2 ceux du niveau 3. Passer par
 * ici garantit qu'un profil qui a ces badges a aussi ces faits (specs §15.7).
 */
export function addBadges(profile: UserProfile, earned: Badge[]): void {
  profile.badges = [...profile.badges, ...earned];
  const conjFacts = withUnlockedConjFacts(profile);
  if (conjFacts) profile.conjFacts = conjFacts;
}

/**
 * Checks all badge conditions and returns the list of *newly earned* badges.
 *
 * @param previousLastSessionDate - The lastSessionDate BEFORE this session's update,
 *   needed to check the PERSEVERANTE badge (comeback after 3+ days).
 */
export function checkBadges(
  profile: UserProfile,
  sessionStats?: { consecutiveCorrect: number; wasFast: boolean[] },
  previousLastSessionDate?: string | null,
): Badge[] {
  const now = todayISO();
  const newBadges: Badge[] = [];

  const map = badgeMap();
  function earn(id: string) {
    const def = map.get(id);
    if (def && !hasBadge(profile, id)) {
      newBadges.push(makeBadge(def, now));
    }
  }

  if (profile.totalSessions >= 1) earn(BADGE_IDS.PREMIER_PAS);
  if (profile.currentStreak >= 7) earn(BADGE_IDS.REGULIER);
  if (profile.currentStreak >= 30) earn(BADGE_IDS.FLAMME_ETERNELLE);
  if (profile.facts.some((f) => f.box >= 4)) earn(BADGE_IDS.PREMIERE_CASE);
  if (profile.facts.some((f) => f.box === 5)) earn(BADGE_IDS.PREMIERE_MAITRISE);
  if (profile.facts.every((f) => f.introduced)) earn(BADGE_IDS.EXPLORATION);
  if (profile.facts.every((f) => f.box === 5)) earn(BADGE_IDS.GENIE_MATHS);

  if (sessionStats?.consecutiveCorrect && sessionStats.consecutiveCorrect >= 10) {
    earn(BADGE_IDS.MACHINE);
  }

  if (sessionStats && hasConsecutiveTrue(sessionStats.wasFast, 5)) {
    earn(BADGE_IDS.VELOCE);
  }

  // Persévérance: check against the PREVIOUS lastSessionDate (before this session updated it)
  if (previousLastSessionDate && daysBetween(previousLastSessionDate, now) >= 3) {
    earn(BADGE_IDS.PERSEVERANCE);
  }

  for (let n = 2; n <= 9; n++) {
    const tableFacts = factsForTable(profile.facts, n);
    if (tableFacts.length > 0 && tableFacts.every((f) => f.box >= 4)) {
      earn(`${BADGE_IDS.TABLE_PREFIX}${n}`);
    }
  }

  // Niveau 2 — badges division. Évalués seulement une fois le niveau débloqué :
  // avant cela les faits de division sont tous en boîte 1 (aucun badge gagnable),
  // donc on évite ces passes inutiles pour la grande majorité des profils.
  const divFacts = profile.divisionFacts;
  if (divFacts && divFacts.length > 0 && isDivisionUnlocked(profile)) {
    if (divFacts.some((f) => f.box === 5)) earn(BADGE_IDS.DIV_PREMIERE_MAITRISE);
    if (divFacts.every((f) => f.box === 5)) earn(BADGE_IDS.DIV_GENIE);
    for (let n = 2; n <= 9; n++) {
      const tableFacts = factsForDivisionTable(divFacts, n);
      if (tableFacts.length > 0 && tableFacts.every((f) => f.box >= 4)) {
        earn(`${BADGE_IDS.DIV_TABLE_PREFIX}${n}`);
      }
    }
  }

  // Niveau 3 — badges division avec reste. Même garde que le niveau 2.
  const remFacts = profile.remainderFacts;
  if (remFacts && remFacts.length > 0 && isRemainderUnlocked(profile)) {
    if (remFacts.some((f) => f.box === 5)) earn(BADGE_IDS.REM_PREMIERE_MAITRISE);
    if (remFacts.every((f) => f.box === 5)) earn(BADGE_IDS.REM_GENIE);
    for (let n = 2; n <= 9; n++) {
      const tableFacts = factsForRemainderTable(remFacts, n);
      if (tableFacts.length > 0 && tableFacts.every((f) => f.box >= 4)) {
        earn(`${BADGE_IDS.REM_TABLE_PREFIX}${n}`);
      }
    }
  }

  // Niveau 4 — badges des tables étendues. Même garde.
  const extFacts = profile.extendedFacts;
  if (extFacts && extFacts.length > 0 && isExtendedUnlocked(profile)) {
    if (extFacts.some((f) => f.box === 5)) earn(BADGE_IDS.EXT_PREMIERE_MAITRISE);
    if (extFacts.every((f) => f.box === 5)) earn(BADGE_IDS.EXT_GENIE);
    for (let n = 2; n <= 9; n++) {
      const tableFacts = factsForExtendedTable(extFacts, n);
      if (tableFacts.length > 0 && tableFacts.every((f) => f.box >= 4)) {
        earn(`${BADGE_IDS.EXT_TABLE_PREFIX}${n}`);
      }
    }
  }

  // Matière conjugaison — badges de temps et de verbe. Pas de garde de
  // visibilité ici : ces badges DÉBLOQUENT les temps suivants, ils doivent donc
  // tomber dès que le critère est atteint, indépendamment de la langue
  // d'interface du moment (l'affichage, lui, reste gardé par isConjVisible).
  //
  // Court-circuit tant qu'aucun fait n'a été introduit : aucun badge n'est
  // alors gagnable (un fait jamais posé reste en boîte 1), et c'est le cas de
  // toutes les séances de maths — la matière n'a même pas de faits en mémoire
  // tant qu'elle n'a pas été ouverte.
  const conjFacts = profile.conjFacts;
  if (conjFacts?.some((f) => f.introduced)) {
    // UN passage sur les faits, regroupés à la fois par temps et par verbe, au
    // lieu d'un filtrage de l'inventaire complet par badge. Les temps ne comptent
    // que le niveau 1, comme conjFactsOfTense.
    const byTense = new Map<ConjSimpleTense, ConjFact[]>();
    const byVerb = new Map<string, ConjFact[]>();
    const group2: ConjFact[] = [];
    const level3: ConjFact[] = [];
    for (const fact of conjFacts) {
      const def = conjFactDef(fact.key);
      if (!def) continue;
      if (def.level === 3) level3.push(fact);
      // Ni badge de temps du socle, ni badge de verbe : même critère que
      // conjFactsOfVerb, qui mesure leur barre de progression.
      if (!isConjSimpleTense(def.tense)) continue;
      if (def.level === 1) pushTo(byTense, def.tense, fact);
      if (def.verb) pushTo(byVerb, def.verb, fact);
      if (isConjGroup2Def(def)) group2.push(fact);
    }
    for (const tense of CONJ_TENSES) {
      if (allConjMastered(byTense.get(tense) ?? [])) earn(CONJ_TENSE_BADGE_ID[tense]);
    }
    for (const [verb, facts] of byVerb) {
      if (allConjMastered(facts)) earn(conjVerbBadgeId(verb));
    }
    if (allConjMastered(group2)) earn(CONJ_GROUP2_BADGE_ID);
    if (allConjMastered(conjEOuErFacts(level3))) earn(CONJ_E_ER_BADGE_ID);
    if (allConjMastered(level3)) earn(CONJ_PASSE_BADGE_ID);
  }

  // Verbes irréguliers — un badge par famille consolidée. Même court-circuit
  // que la conjugaison tant qu'aucun verbe n'a été introduit.
  const irrFacts = profile.irrFacts;
  if (irrFacts?.some((f) => f.introduced)) {
    for (const family of IRR_FAMILIES) {
      if (allMastered(irrFactsOfFamily(irrFacts, family))) earn(irrFamilyBadgeId(family));
    }
  }

  return newBadges;
}

function pushTo<K, V>(map: Map<K, V[]>, key: K, value: V): void {
  const bucket = map.get(key);
  if (bucket) bucket.push(value);
  else map.set(key, [value]);
}

function hasConsecutiveTrue(values: boolean[], count: number): boolean {
  let consecutive = 0;
  for (const v of values) {
    if (v) {
      consecutive++;
      if (consecutive >= count) return true;
    } else {
      consecutive = 0;
    }
  }
  return false;
}

export function medallionColorFor(id: string): string {
  return badgeMap().get(id)?.color ?? 'var(--honey)';
}

/**
 * Nom localisé d'un badge par son id (langue d'interface courante). Sert à
 * afficher un badge stocké (dont le nom a pu être figé dans une autre langue
 * au moment du gain) toujours dans la langue active. Renvoie null si l'id est
 * inconnu.
 */
export function badgeName(id: string): string | null {
  return badgeMap().get(id)?.name ?? null;
}

export interface BadgeDetail {
  conditionText: string;
  progress?: { current: number; target: number; unitLabel: string };
}

export function progressPercent(progress: { current: number; target: number }): number {
  if (progress.target <= 0) return 0;
  return Math.min(100, Math.round((progress.current / progress.target) * 100));
}

export function getBadgeDetail(badgeId: string, profile: UserProfile): BadgeDetail {
  const def = badgeMap().get(badgeId);
  if (!def) return { conditionText: '' };
  return { conditionText: def.conditionText, progress: def.progressFor?.(profile) };
}

