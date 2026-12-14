// === Multiplix — Types partagés ===

export interface Attempt {
  date: string;
  correct: boolean;
  responseTimeMs: number;
  // Réponse donnée : le nombre tapé en maths, la forme ÉCRITE en conjugaison
  // (« chanterais » — radical affiché compris quand seule la terminaison était
  // à taper, cf. conjWrittenForm). null dans les tentatives antérieures à
  // l'enregistrement des réponses de conjugaison.
  answeredWith: number | string | null;
  // Conjugaison uniquement : la forme attendue par la question POSÉE. La
  // phrase porteuse (donc le verbe) tourne d'une question à l'autre, et un fait
  // blâmé par ricochet (-ons derrière « seron ») n'était même pas le fait posé :
  // sans elle, « seron » serait illisible dans l'historique de `fut-nous`.
  expectedForm?: string;
}

export interface MultiFact {
  a: number;           // premier opérande (2-9)
  b: number;           // second opérande (a ≤ b), (2-9)
  product: number;
  box: 1 | 2 | 3 | 4 | 5;
  lastSeen: string;    // ISO date
  nextDue: string;     // ISO date
  history: Attempt[];
  introduced: boolean; // le fait a-t-il été présenté conceptuellement ?
  introducedAt?: string; // ISO date de l'écran d'intro réel (≠ 1ʳᵉ révision).
                         // Absent pour les faits dominés au placement (jamais
                         // introduits par un écran) → ils ne déclenchent pas
                         // l'espacement 48h des intros similaires (§1.2).
}

// === Niveau 2 — division (cf. specs §11) ===
// La division n'est PAS commutative : 56÷7 et 56÷8 sont deux faits distincts.
// On stocke (dividend, divisor, quotient) sans normalisation. 64 faits au
// total (un par couple (a,b) ∈ [2..9]², via (a×b) ÷ a = b).
export interface DivisionFact {
  dividend: number;   // le nombre à diviser (P = divisor × quotient) : 24, 56…
  divisor: number;    // diviseur affiché (2-9)
  quotient: number;   // réponse attendue (2-9)
  box: 1 | 2 | 3 | 4 | 5;
  lastSeen: string;    // ISO date
  nextDue: string;     // ISO date
  history: Attempt[];
  introduced: boolean;
  // Date de l'écran d'intro réel : sert au plafond journalier des intros
  // (newFactBudget), pas à une fenêtre 48 h, absente en division (§11.6).
  introducedAt?: string;
}

// === Niveau 3 — division avec reste (cf. specs §12) ===
// L'unité de maîtrise n'est pas un énoncé figé mais une ZONE : la case
// (divisor, quotient) couvre les dividendes de divisor×quotient inclus à
// divisor×(quotient+1) exclu. Le reste est tiré au sort à chaque présentation
// (specs §12.2) — il vit sur la question (RemainderSessionQuestion), jamais
// ici : l'état Leitner est porté par la zone, quel que soit le reste tiré.
// 64 zones, non commutatives comme la division ((7,6) ≠ (6,7)).
export interface RemainderFact {
  divisor: number;    // diviseur (2-9)
  quotient: number;   // quotient attendu (2-9) ; dividende de base = divisor × quotient
  box: 1 | 2 | 3 | 4 | 5;
  lastSeen: string;    // ISO date
  nextDue: string;     // ISO date
  history: Attempt[];
  introduced: boolean;
  // Comme DivisionFact : ne sert qu'au plafond journalier des intros.
  introducedAt?: string;
}

// === Niveau 4 — tables étendues aux dizaines (cf. specs §12bis) ===
// La case (factor, tens) porte le produit d'un chiffre par un nombre entier de
// dizaines : (7, 8) est « 7 × 80 = 560 ». Elle se pose sous deux formes, tirées
// au sort à chaque présentation (la forme vit sur la question, jamais ici) :
// la multiplication (7 × 80 ou 80 × 7) et la division (560 ÷ 7 = 80).
// 64 cases, non commutatives comme la division : (7, 8) et (8, 7) partagent le
// produit 560 mais pas leur division (560 ÷ 7 = 80, 560 ÷ 8 = 70).
export interface ExtendedFact {
  factor: number;     // le chiffre (2-9) : multiplicateur, et diviseur de la forme ÷
  tens: number;       // le nombre de dizaines (2-9) : l'autre facteur vaut tens × 10
  box: 1 | 2 | 3 | 4 | 5;
  lastSeen: string;    // ISO date
  nextDue: string;     // ISO date
  history: Attempt[];
  introduced: boolean;
  // Comme DivisionFact : ne sert qu'au plafond journalier des intros.
  introducedAt?: string;
}

// === Matière conjugaison (cf. spec Verbito) ===
// La conjugaison n'est PAS un niveau empilé sur les maths : c'est une MATIÈRE
// séparée (séance propre, image mystère propre, badges propres ; seule la
// flamme de série est partagée). Elle est fr-only — masquée quand la langue
// d'interface est l'anglais.
// Les trois temps simples du socle : ils s'ouvrent l'un après l'autre et ont
// chacun leurs terminaisons de personne.
export type ConjSimpleTense = 'present' | 'imparfait' | 'futur';

// Le niveau 3 (specs §15.3) ajoute le passé composé, dont on tape le participe,
// et l'infinitif qui se confond avec lui à l'oreille (« il a chanté » / « il va
// chanter »).
export type ConjTense = ConjSimpleTense | 'passe' | 'infinitif';

export type ConjPerson = 'je' | 'tu' | 'il' | 'nous' | 'vous' | 'ils';

// Niveau de la matière (specs §15.3) : 1 = le socle, 2 = le programme de CM1 qui
// s'ouvre une fois les trois temps maîtrisés, 3 = le passé composé, participe seul.
export type ConjLevel = 1 | 2 | 3;

/**
 * Nature d'un fait de conjugaison (spec §2.1, §3.3) :
 * - `ending`   : une TERMINAISON régulière — « présent 1er groupe -ons ». Le
 *                radical est affiché et l'enfant ne tape que la terminaison…
 *                SAUF au futur, où le radical régulier est l'infinitif entier :
 *                l'afficher donnerait la règle même qu'on teste, donc la forme
 *                entière est tapée (cf. resolveConjQuestion) ;
 * - `irregular`: une FORME irrégulière entière, stockée telle quelle en mémoire
 *                (« vous faites ») — l'enfant tape la forme complète ;
 * - `stem`     : un RADICAL irrégulier (« ser- », « ét- ») porté par des
 *                terminaisons régulières — l'enfant tape la forme complète, et
 *                la segmentation radical|terminaison permet l'attribution
 *                d'erreur diagnostique (§4.5).
 */
export type ConjFactKind = 'ending' | 'irregular' | 'stem';

/**
 * État Leitner d'un fait de conjugaison.
 *
 * Contrairement à MultiFact/DivisionFact, le fait persisté ne porte QUE sa clé :
 * la définition (temps, personne, verbe, phrases porteuses…) vit dans
 * l'inventaire statique de `lib/conjugationFacts.ts`, résolue par
 * `conjFactDef(key)`. Un inventaire de 106 entrées avec 2-3 phrases porteuses
 * chacune n'a rien à faire dans le localStorage de chaque profil, et cette
 * indirection rend les corrections de l'inventaire (typo dans une phrase,
 * ajout d'une porteuse) rétro-actives sans migration.
 */
export interface ConjFact {
  key: string;         // clé stable du fait (cf. lib/conjugationFacts.ts)
  box: BoxLevel;
  lastSeen: string;    // ISO date
  nextDue: string;     // ISO date
  history: Attempt[];
  introduced: boolean;
  // Date de l'écran d'introduction réel (≠ 1ʳᵉ révision), comme MultiFact :
  // sert l'espacement 48 h des introductions de faits en interférence (§3.4).
  // Absent pour les faits ensemencés par dominance au placement.
  introducedAt?: string;
  // Nombre de fois où le fait a été POSÉ, révisions bonus comprises : pilote la
  // rotation des phrases porteuses (cf. conjCarrierIndex). Distinct de
  // `history.length`, tronqué à 30 tentatives par `processAnswer`. Absent des
  // profils antérieurs à ce compteur.
  seen?: number;
}

// === Matière verbes irréguliers anglais (cf. specs §16) ===
// Une troisième matière, sur le modèle de la conjugaison : séance, image
// mystère et badges propres, flamme de série partagée. Proposée dans toute
// langue d'interface SAUF l'anglais (un enfant anglophone n'apprend pas ses
// irréguliers en liste, cf. specs §16).

/**
 * État Leitner d'un verbe irrégulier. Un fait = un VERBE (specs §16.3) : la
 * question donne l'infinitif, l'enfant produit le prétérit ET le participe.
 * Comme ConjFact, le fait ne porte que sa clé (l'infinitif) ; formes,
 * traduction et famille vivent dans l'inventaire statique de
 * `lib/irregularVerbs.ts`.
 */
export interface IrrFact {
  key: string;         // l'infinitif (« go »), clé stable de l'inventaire
  box: BoxLevel;
  lastSeen: string;    // ISO date
  nextDue: string;     // ISO date
  history: Attempt[];
  introduced: boolean;
  // Date de l'écran d'introduction réel : sert l'espacement 48 h des
  // introductions de verbes en interférence (specs §16.4). Absent pour les
  // verbes ensemencés par le placement.
  introducedAt?: string;
}

export interface Badge {
  // Un badge persisté ne porte que sa clé de progression (`id`), sa date et son
  // `icon` (affiché tel quel au recap). Le libellé est toujours re-résolu par
  // `id` selon la langue courante (cf. badgeName / visibleBadgeDefinitions) :
  // pas de `name`/`description` figés. Les anciens profils peuvent en contenir,
  // c'est sans effet — l'import ne valide pas la forme des badges et rien ne les
  // lit.
  id: string;
  earnedDate: string;
  icon: string;
}

// `village` est réservé au guide utilisateur (pour ne pas spoiler) ;
// les profils réels tirent aléatoirement dans MYSTERY_POOL à la création.
export const MYSTERY_POOL = [
  'market',
  'ocean',
  'garden',
  'savanna',
  'city',
  'space',
  // Série storybook générée en local (scripts/generate-mystery-master.mjs,
  // août 2026) — masters dans masters/, le fichier commité fait foi.
  'forest',
  'mountain',
  'castle',
  'harbor',
  'circus',
] as const;

export type MysteryTheme = (typeof MYSTERY_POOL)[number] | 'village';

// Les champs du profil qui portent une image mystère.
export const MYSTERY_THEME_FIELDS = [
  'mysteryTheme',
  'divisionMysteryTheme',
  'remainderMysteryTheme',
  'extendedMysteryTheme',
  'conjMysteryTheme',
  'conj2MysteryTheme',
  'conj3MysteryTheme',
  'irrMysteryTheme',
] as const;

export interface UserProfile {
  name: string;
  // Version de l'app qui a PRODUIT cet instantané. Purement diagnostique : rien
  // ne la lit à l'exécution, et elle n'est JAMAIS stockée — elle est posée au
  // moment où l'instantané quitte l'appareil (publication d'un suivi à
  // distance, ou avis joignant le profil local), donc elle décrit toujours le
  // code qui tournait à cet instant. L'estamper à l'écriture du profil aurait
  // décrit le boot PRÉCÉDENT : juste après une mise à jour, elle aurait annoncé
  // l'ancienne version — le contresens exact qu'elle doit éviter.
  //
  // Elle répond à la question qu'on ne pouvait pas trancher autrement :
  // « l'enfant a-t-il déjà la version qui corrige ça ? » Vécu le 17/09/2026 :
  // il a fallu reconstituer sa séance question par question pour établir
  // qu'elle tournait encore sur l'ancien code, alors que l'appareil du parent
  // qui envoyait l'avis, lui, était à jour.
  appVersion?: string;
  // Format de fusion de l'instantané, posé comme `appVersion` au dépôt et
  // jamais stocké : un appareil qui reçoit un format plus récent que le sien
  // ne fusionne pas, il attend sa mise à jour (cf. lib/sync).
  syncFormat?: number;
  // Identité stable de l'enfant d'un appareil à l'autre, tirée à la création.
  // Absente des profils antérieurs : on retombe alors sur prénom + date de
  // début (cf. lib/sync, sameChild).
  childId?: string;
  // Appareils qui font jouer ce profil, quand il est synchronisé (specs §14.4),
  // par identifiant d'appareil (cf. watchStore.getDeviceId). Sert à savoir,
  // quand on retire l'enfant d'un appareil, s'il en reste un autre — sinon on
  // arrête aussi le partage.
  players?: Record<string, PlayerEntry>;
  startDate: string;
  facts: MultiFact[];
  totalSessions: number;
  currentStreak: number;
  longestStreak: number;
  lastSessionDate: string | null;
  // Gels de série en réserve, consommés automatiquement quand l'enfant manque
  // 1 jour. Cf. STREAK_FREEZE_* et applyStreakUpdate dans lib/streak.ts.
  streakFreezes: number;
  // Dernier jour d'absence déjà payé par un gel (« YYYY-MM-DD »), absent tant
  // qu'aucun jour n'a été manqué depuis la dernière séance. Sert uniquement à
  // empêcher `settleStreak` de débiter deux fois le même jour manqué.
  freezeSettledDate?: string | null;
  // Jours JOUÉS d'affilée comptés vers le prochain gel (0..6). Un jour protégé
  // par un gel remet le compteur à zéro. Absent sur les profils antérieurs :
  // repli sur `currentStreak % 7` (cf. applyStreakUpdate).
  freezeProgress?: number;
  badges: Badge[];
  sessionHistory: SessionResult[];
  // Le parcours de l'enfant (specs §5.2) : le bilan de CHAQUE séance, sans
  // plafond, là où `sessionHistory` ne garde que les dernières et chaque fait
  // ses dernières réponses. Absent des profils antérieurs : reconstitué au
  // chargement (cf. lib/journey).
  journey?: JourneyEntry[];
  hasSeenRulesIntro: boolean;
  // Vrai dès que l'enfant a ouvert l'écran Règles APRÈS le déblocage de la
  // règle bonus ×11 (cf. lib/badges.ts:isRule11Unlocked). Sert uniquement
  // à éteindre la pastille « Nouveau » sur le bouton Règles — la carte
  // elle-même reste visible dès le déblocage.
  hasSeenRule11: boolean;
  mysteryTheme: MysteryTheme;
  // === Niveau 2 — division (cf. specs §11). Champs optionnels : absents des
  // profils v1, backfillés par normalizeProfile au chargement. ===
  // Les 64 faits de division. Toujours présents après migration (même tant
  // que le niveau n'est pas débloqué — ils restent box 1 / non introduits).
  divisionFacts?: DivisionFact[];
  // Image mystère dédiée à la division (specs §11.5), tirée distincte de
  // `mysteryTheme` pour ne jamais re-flouter l'image multiplication conquise.
  divisionMysteryTheme?: MysteryTheme;
  hasSeenDivisionIntro?: boolean;
  // === Niveau 3 — division avec reste (cf. specs §12). Optionnels : absents
  // des profils antérieurs, backfillés par normalizeProfile au chargement. ===
  remainderFacts?: RemainderFact[];
  // Image mystère dédiée au niveau 3 (specs §12.6), distincte des deux autres.
  remainderMysteryTheme?: MysteryTheme;
  // === Niveau 4 — tables étendues (cf. specs §12bis). Optionnels, backfillés. ===
  extendedFacts?: ExtendedFact[];
  // Image mystère dédiée au niveau 4, distincte de toutes les autres.
  extendedMysteryTheme?: MysteryTheme;
  // === Matière conjugaison (cf. spec Verbito). Optionnels : absents des
  // profils antérieurs, backfillés par normalizeProfile au chargement. ===
  // Les faits de conjugaison : les 63 du niveau 1 (cf. createInitialConjFacts),
  // plus les 23 du niveau 2 et les 20 du niveau 3 une fois ouverts (cf.
  // withUnlockedConjFacts).
  conjFacts?: ConjFact[];
  // Image mystère dédiée à la conjugaison (spec §7.1) : matière séparée ⇒ pool
  // propre, tiré distinct des thèmes des niveaux de maths.
  conjMysteryTheme?: MysteryTheme;
  // Image mystère du niveau 2 de la matière (specs §15.8), distincte de la première.
  conj2MysteryTheme?: MysteryTheme;
  // …et celle du niveau 3, le passé composé.
  conj3MysteryTheme?: MysteryTheme;
  hasSeenConjIntro?: boolean;
  // Le test de placement de la conjugaison (spec §6.1) a-t-il été passé ? Flag
  // explicite plutôt qu'une inférence sur les boîtes : un enfant qui échoue à
  // TOUTES les sondes ne doit pas repasser le test à chaque ouverture.
  hasDoneConjPlacement?: boolean;
  // === Séance quotidienne par matière ===
  // `lastSessionDate` reste la date de la dernière séance TOUTES MATIÈRES
  // CONFONDUES : c'est l'ancre de la flamme de série, partagée entre matières
  // (spec §7.2 — une séance quelconque maintient la série). Ces deux champs
  // disent, eux, quelle matière a déjà eu sa séance aujourd'hui : sans eux,
  // faire ses maths fermerait la conjugaison du jour, et réciproquement.
  // Backfill : `lastMathSessionDate` reprend `lastSessionDate` (avant la
  // conjugaison, toute séance était une séance de maths).
  lastMathSessionDate?: string | null;
  lastConjSessionDate?: string | null;
  // === Matière verbes irréguliers anglais (cf. specs §16). Optionnels, même
  // statut que la conjugaison : `irrFacts` absent = matière jamais ouverte
  // (les 64 verbes sont ensemencés à la première entrée). ===
  irrFacts?: IrrFact[];
  irrMysteryTheme?: MysteryTheme;
  // Verbes « vus en classe », cochés par le parent dans l'ordre de la classe
  // (specs §16.3) : introduits avant tous les autres. Absent = aucun.
  irrClassVerbs?: string[];
  hasSeenIrrIntro?: boolean;
  hasDoneIrrPlacement?: boolean;
  lastIrrSessionDate?: string | null;
}

/** Un appareil qui fait jouer un profil synchronisé. Horodatages ISO complets :
 *  il est actif tant qu'il n'est pas parti, ou s'il est revenu depuis. */
export interface PlayerEntry {
  joined: string;
  left?: string;
}

export type BoxLevel = 1 | 2 | 3 | 4 | 5;

export const BOX_INTERVALS: Record<BoxLevel, number> = {
  1: 0,
  2: 1,
  3: 3,
  4: 7,
  5: 21,
};

// Seuils de temps de réponse (ms) — utilisés par le test de placement (qui
// est clavier-only et a sa propre logique de notation). Comptés jusqu'à
// « OK », comme FAST_THRESHOLD_MS ci-dessous.
export const RESPONSE_TIME = {
  FAST: 4000,
  SLOW: 6000,
} as const;

// Seuil unique par mode pour les séances : décrocher l'étoile rayonnante ET
// faire monter la boîte (cf. spec §3.3 + §3.7). En voix le seuil est plus bas
// car la prononciation et le STT introduisent peu de latence d'output ; au
// clavier on tolère ~1 s par touche pour absorber le surcoût moteur du pavé
// numérique chez un enfant de 7-9 ans : 2 chiffres et « OK », d'où 3 s de plus.
export const FAST_THRESHOLD_MS: Record<'keypad' | 'voice', number> = {
  keypad: 6000,
  voice: 3000,
};

// Niveau 2 — division : seuil plus généreux que la multiplication (specs §11.6).
// La division reste plus lente même maîtrisée (effet de taille du problème plus
// marqué, Curtis et al. 2016) : on tolère ~1 s de plus avant de retirer l'étoile
// rayonnante / bloquer la montée de boîte. Au clavier, le chiffre est le même
// qu'en multiplication, mais la réponse a un chiffre de moins à taper (toujours
// 2 à 9) : la seconde gagnée sur la frappe va à la réflexion. La magnitude
// (+1 s) est un choix d'implémentation, la spec ne fixant que « plus généreux ».
export const DIVISION_FAST_THRESHOLD_MS: Record<'keypad' | 'voice', number> = {
  keypad: 6000,
  voice: 4000,
};

// Niveau 3 — division avec reste : deux saisies (quotient puis reste) et un
// geste en deux temps (encadrement puis écart), mesurés de l'affichage de la
// question à la validation du reste (specs §12.7). +2 s sur le seuil division.
export const REMAINDER_FAST_THRESHOLD_MS: Record<'keypad' | 'voice', number> = {
  keypad: 8000,
  voice: 6000,
};

// Niveau 4 — tables étendues : une récupération (le fait de table) puis une
// transformation (les dizaines), et une réponse de deux ou trois chiffres
// (specs §12bis.7). +1 s sur les seuils de la division exacte.
export const EXTENDED_FAST_THRESHOLD_MS: Record<'keypad' | 'voice', number> = {
  keypad: 7000,
  voice: 5000,
};

// Matière conjugaison — seuil de rapidité (spec §4.5). Contrairement aux maths,
// le seuil n'est pas une constante : la réponse n'est pas un nombre de 1-2
// chiffres tapé sur un pavé numérique mais une chaîne de 1 à 8 caractères
// tapée sur un clavier alphabétique. Le coût moteur est donc proportionnel à
// la longueur — d'où « base + coût par caractère », proposition initiale de la
// spec, explicitement donnée comme à calibrer en conditions réelles.
export const CONJ_FAST_BASE_MS = 5000;
export const CONJ_FAST_PER_CHAR_MS = 1000;

/**
 * Seuil « rapide » (étoile rayonnante + montée de boîte) d'une question de
 * conjugaison, fonction de la réponse attendue (spec §4.5).
 *
 * En mode vocal épelé, le coût moteur disparaît : le chrono s'arrête au DÉBUT
 * de l'épellation (latence de rappel pur), donc pas de terme par caractère —
 * seule la base subsiste.
 */
export function conjFastThresholdMs(
  expected: string,
  inputMode: 'keypad' | 'voice' = 'keypad',
): number {
  return typedFastThresholdMs(expected.length, inputMode);
}

/**
 * Le même seuil, en nombre de lettres à produire : c'est lui que les verbes
 * irréguliers appliquent aux deux formes réunies (specs §16.6). À la voix, le
 * chrono s'y arrête à l'apparition du prétérit, d'où la base seule aussi.
 */
export function typedFastThresholdMs(
  letters: number,
  inputMode: 'keypad' | 'voice' = 'keypad',
): number {
  if (inputMode === 'voice') return CONJ_FAST_BASE_MS;
  return CONJ_FAST_BASE_MS + CONJ_FAST_PER_CHAR_MS * letters;
}

export interface SessionQuestion {
  fact: MultiFact;
  displayA: number;  // peut être inversé pour varier a×b / b×a
  displayB: number;
  isIntroduction: boolean;
  isRetry: boolean;   // re-posée après erreur dans la même séance
  isBonusReview: boolean; // révision bonus (pas de changement de boîte)
}

// Question de division. Pas de displayA/displayB inversables : la division
// n'étant pas commutative (specs §11.2), la question est toujours posée
// « dividend ÷ divisor = ? ».
export interface DivisionSessionQuestion {
  fact: DivisionFact;
  isIntroduction: boolean;
  isRetry: boolean;
  isBonusReview: boolean;
}

// Question de division avec reste (niveau 3, specs §12). Le reste est tiré au
// sort à la composition de la séance : le dividende affiché vaut
// divisor × quotient + remainder. Deux réponses attendues (quotient puis reste).
export interface RemainderSessionQuestion {
  fact: RemainderFact;
  remainder: number;  // 0..divisor-1 ; 0 garde vivante la discrimination « ça tombe juste »
  isIntroduction: boolean;
  isRetry: boolean;
  isBonusReview: boolean;
}

/** Dividende affiché d'une question de division avec reste. */
export function remainderDividend(q: {
  fact: Pick<RemainderFact, 'divisor' | 'quotient'>;
  remainder: number;
}): number {
  return q.fact.divisor * q.fact.quotient + q.remainder;
}

// Question du niveau 4 (specs §12bis.2). La forme est tirée à la composition :
// 'mult' pose « factor × tens0 » (ou « tens0 × factor » si `swapped`), 'div'
// pose « produit ÷ factor » et attend tens0.
export type ExtendedForm = 'mult' | 'div';

export interface ExtendedSessionQuestion {
  fact: ExtendedFact;
  form: ExtendedForm;
  swapped: boolean;
  isIntroduction: boolean;
  isRetry: boolean;
  isBonusReview: boolean;
}

/** Produit d'une case du niveau 4 : 7 × 80 = 560. */
export function extendedProduct(fact: Pick<ExtendedFact, 'factor' | 'tens'>): number {
  return fact.factor * fact.tens * 10;
}

/** Réponse attendue : le produit en multiplication, les dizaines en division. */
export function extendedAnswer(q: {
  fact: Pick<ExtendedFact, 'factor' | 'tens'>;
  form: ExtendedForm;
}): number {
  return q.form === 'mult' ? extendedProduct(q.fact) : q.fact.tens * 10;
}

// Élément d'une séance mixte (specs §11.6, §12.3) : après déblocage, la séance
// du jour est le niveau actif (division, puis division avec reste) mais peut
// intégrer des révisions d'entretien des niveaux précédents, entrelacées. Le
// discriminant `kind` permet à l'écran de séance de rendre chaque question
// selon son type.
// Question de conjugaison (spec §4.1). La question = un fait + UNE de ses 2-3
// phrases porteuses (le choix de la phrase est fait à la composition, pas au
// rendu : le MP3 pré-généré doit coller à la phrase affichée). Tout le reste
// (pronom, radical affiché, réponse attendue, segmentation) se dérive du couple
// (fait, porteuse) via `resolveConjQuestion`.
export interface ConjSessionQuestion {
  fact: ConjFact;
  carrierIndex: number;
  isIntroduction: boolean;
  isRetry: boolean;
  isBonusReview: boolean;
}

/**
 * Nature d'une question : les trois niveaux de maths, plus la matière
 * conjugaison. Un seul alias plutôt que l'union recopiée à chaque écran qui
 * pilote un sélecteur d'opération (récap, images, espace parent, logs).
 */
export type FactKind = 'mult' | 'div' | 'rem' | 'ext' | 'conj' | 'irr';

export type SessionItem =
  | ({ kind: 'mult' } & SessionQuestion)
  | ({ kind: 'div' } & DivisionSessionQuestion)
  | ({ kind: 'rem' } & RemainderSessionQuestion)
  | ({ kind: 'ext' } & ExtendedSessionQuestion);

// Variante conjugaison de la même famille de discriminants `kind` — c'est elle
// que l'écran de séance unifié rendra pour une séance de conjugaison.
//
// Pourquoi PAS dans `SessionItem` : la conjugaison est une MATIÈRE, pas un
// niveau. Une séance ne mélange jamais 'conj' avec les kinds mathématiques
// (§7.2 : matières séparées, seule la flamme de série est partagée), et
// `SessionItem` est précisément le type « une question de la séance de maths »
// que lisent dailyComposer, itemDisplay, itemTable/itemConflict — tous
// mathématiques par nature. Élargir ce type-là forcerait chacun de ces
// consommateurs à écarter un cas qui ne peut pas se produire.
// L'écran de séance, lui, prend `AnySessionItem` et dispatche par `kind`.
export type ConjSessionItem = { kind: 'conj' } & ConjSessionQuestion;

// Question de verbes irréguliers (specs §16.5) : l'infinitif seul, pas de
// phrase porteuse — tout se dérive de la clé du fait.
export interface IrrSessionQuestion {
  fact: IrrFact;
  isIntroduction: boolean;
  isRetry: boolean;
  isBonusReview: boolean;
}

// Même raisonnement que `ConjSessionItem` : une matière, jamais mêlée aux
// questions de maths ni de conjugaison dans une séance.
export type IrrSessionItem = { kind: 'irr' } & IrrSessionQuestion;

/** Une question de séance, toutes matières confondues. */
export type AnySessionItem = SessionItem | ConjSessionItem | IrrSessionItem;

/**
 * Question d'une matière à formes écrites (conjugaison, verbes irréguliers) :
 * réponse en mots, jamais le canal numérique des maths.
 */
export function isWordItem(item: AnySessionItem): item is ConjSessionItem | IrrSessionItem {
  return item.kind === 'conj' || item.kind === 'irr';
}

// Log par question pour les séances enregistrées depuis l'ajout du champ.
// Permet de diagnostiquer vitesse et mode après coup, y compris pour les
// révisions bonus qui ne créent pas d'entrée dans `fact.history` (cf. App.tsx
// handleAnswer). Champ optionnel sur SessionResult pour rétrocompat avec les
// profils antérieurs.
export interface SessionQuestionLog {
  // Type de question. Absent des logs antérieurs au niveau 2 → traiter comme
  // 'mult'. Indispensable pour ne pas confondre une division avec une
  // multiplication dans le feedback : pour 'div', `a`/`b` portent diviseur et
  // quotient (le dividende = a × b), sinon `56 ÷ 7` serait illisible comme
  // `{a:7, b:8}`, identique à `7 × 8`. Pour 'rem', a = diviseur, b = quotient
  // (la zone), et `remainder` porte le reste tiré pour cette présentation.
  kind?: FactKind;
  // 'mult' : opérandes (canoniques). 'div'/'rem' : a = diviseur, b = quotient.
  // ABSENTS en 'conj' : un fait de conjugaison n'est pas indexé par un couple
  // de nombres, c'est `factKey` qui l'identifie — écrire des `0` sentinelles
  // laissait un log de conjugaison passer pour la multiplication 0×0.
  a?: number;
  b?: number;
  // Conjugaison et verbes irréguliers : clé du fait posé (cf.
  // lib/conjugationFacts, lib/irregularVerbs).
  factKey?: string;
  correct: boolean;
  responseTimeMs: number;
  // Cf. Attempt : nombre en maths, forme écrite en conjugaison.
  answeredWith: number | string | null;
  // Conjugaison uniquement : forme attendue (cf. Attempt.expectedForm).
  expectedForm?: string;
  // Niveau 3 uniquement : reste tiré pour la question, et reste répondu (null
  // si la question s'est arrêtée à un quotient faux). `answeredWith` porte le
  // quotient répondu.
  remainder?: number;
  answeredRemainder?: number | null;
  // Niveau 4 uniquement : forme posée (a = chiffre, b = dizaines de la case).
  // Aucun écran ne la lit : elle sert à voir, dans un profil joint à un avis,
  // si c'est la multiplication ou la division d'une case qui coince.
  form?: ExtendedForm;
  isBonusReview: boolean;
  inputMode: 'keypad' | 'voice';
  // « Étoile dorée » : correct ET sous le seuil de rapidité du type de question
  // (mult ou division). Enregistré au moment de la réponse pour que le badge
  // Véloce s'appuie sur le bon seuil dans une séance mixte. Optionnel (absent
  // des logs antérieurs).
  fast?: boolean;
  // Division : l'enfant avait d'abord multiplié au lieu de diviser (27 pour
  // 9 ÷ 3) et la réponse loggée est sa seconde chance (specs §11.6).
  afterSignSlip?: boolean;
}

/** Conjugaison : ce que l'enfant a écrit, et ce qu'il fallait écrire (formes
 *  entières). Transmis par l'écran de séance, montré dans l'espace parent. */
export interface ConjWrittenAnswer {
  answeredWith: string;
  expectedForm: string;
}

export interface SessionResult {
  // Identifiant tiré en fin de séance : c'est ce qui dédoublonne une séance
  // présente sur deux appareils synchronisés (cf. lib/syncMerge). Absent des
  // séances antérieures, qui se comparent alors au contenu.
  id?: string;
  date: string;
  // Matière de la séance : une séance n'en mélange jamais deux (§15.1). Sans
  // elle, l'espace parent traçait le temps de réponse moyen des maths et de la
  // conjugaison sur une même courbe — deux gestes qui n'ont ni la même nature
  // ni le même ordre de grandeur. Optionnel dans le JSON stocké (séances
  // antérieures), backfillé par normalizeProfile au chargement.
  kind?: FactKind;
  questionsCount: number;
  correctCount: number;
  averageTimeMs: number;
  newFactsIntroduced: number;
  factsPromoted: number;   // faits dont la boîte finale > boîte initiale dans la séance
  // Log par-question de la séance. ⚠️ NE PAS supprimer comme « champ mort » :
  // aucun code ne le lit par accès direct `.questions`, mais il est embarqué
  // (via tout `sessionHistory`) dans le `profile_snapshot` du feedback opt-in
  // — voir lib/feedback.ts `buildContext(profile, includeFullProfile)`, case à
  // cocher de FeedbackModal. C'est ce qui permet de rejouer « quelles questions
  // ont été programmées dans la séance » lors de l'analyse d'un feedback (les
  // bonus reviews sont absentes de fact.history, et le mode de saisie n'est
  // tracé que là). Optionnel pour rétrocompat (séances pré-feature 32c74e5).
  questions?: SessionQuestionLog[];
}

/** Bilan d'un type de question : le nombre de réponses, et le temps de chaque
 *  bonne réponse en dixièmes de seconde, du plus court au plus long. Les temps
 *  eux-mêmes, pas leur médiane : la médiane d'un mois ne se déduit pas de
 *  celles de ses séances (elle s'en écartait d'une seconde en conjugaison). */
export type JourneyTally = [answers: number, correctTimes: number[]];

/** Une séance du parcours (cf. UserProfile.journey, lib/journey), ou un mois
 *  reconstitué pour un profil antérieur au parcours. */
export interface JourneyEntry {
  // Celui de la séance : c'est ce qui la dédoublonne d'un appareil à l'autre.
  id: string;
  date: string;
  by: Partial<Record<FactKind, JourneyTally>>;
}

// Badges IDs
export const BADGE_IDS = {
  PREMIER_PAS: 'premier-pas',
  PREMIERE_CASE: 'premiere-case',
  PREMIERE_MAITRISE: 'premiere-maitrise',
  REGULIER: 'regulier',
  MACHINE: 'machine',
  EXPLORATION: 'exploration',
  TABLE_PREFIX: 'table-',
  GENIE_MATHS: 'genie-maths',
  VELOCE: 'veloce',
  PERSEVERANCE: 'perseverance',
  FLAMME_ETERNELLE: 'flamme-eternelle',
  // Niveau 2 — division (cf. specs §11). Masqués tant que le niveau n'est pas
  // débloqué (cf. isDivisionUnlocked / visibleBadgeDefinitions).
  DIV_PREMIERE_MAITRISE: 'div-premiere-maitrise',
  DIV_TABLE_PREFIX: 'div-table-',
  DIV_GENIE: 'div-genie',
  // Niveau 3 — division avec reste (cf. specs §12). Masqués tant que le niveau
  // n'est pas débloqué (cf. isRemainderUnlocked / visibleBadgeDefinitions).
  REM_PREMIERE_MAITRISE: 'rem-premiere-maitrise',
  REM_TABLE_PREFIX: 'rem-table-',
  REM_GENIE: 'rem-genie',
  // Niveau 4 — tables étendues (cf. specs §12bis). Masqués tant que le niveau
  // n'est pas débloqué (cf. isExtendedUnlocked).
  EXT_PREMIERE_MAITRISE: 'ext-premiere-maitrise',
  EXT_TABLE_PREFIX: 'ext-table-',
  EXT_GENIE: 'ext-genie',
  // Matière conjugaison (spec Verbito §7.2) : 3 badges de temps + 7 badges de
  // verbe irrégulier. Masqués tant que la matière n'a pas été ouverte (et
  // toujours en anglais, la matière étant fr-only). Les identifiants complets
  // vivent dans lib/conjugationComposer (CONJ_TENSE_BADGE_ID, conjVerbBadgeId)
  // — ces préfixes sont là pour les filtres (`id.startsWith(...)`).
  CONJ_TENSE_PREFIX: 'conj-temps-',
  CONJ_VERB_PREFIX: 'conj-verbe-',
  // Verbes irréguliers anglais (specs §16.9) : un badge par famille
  // consolidée. Masqués tant que la matière n'a pas été ouverte.
  IRR_FAMILY_PREFIX: 'irr-famille-',
} as const;
