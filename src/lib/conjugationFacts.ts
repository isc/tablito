import type { ConjFact, ConjFactKind, ConjLevel, ConjPerson, ConjSimpleTense, ConjTense } from '../types';

// === Matière conjugaison — l'inventaire (spec Verbito §3) ===
//
// 63 faits, exactement l'ordre de grandeur d'un niveau de Tablito :
//   présent 1er groupe   6 terminaisons                                    →  6
//   présent irréguliers  7 verbes × 6 personnes − 4 fusions je/tu          → 38
//   imparfait            6 terminaisons + 1 radical irrégulier (ét-)       →  7
//   futur                6 terminaisons + 6 radicaux irréguliers           → 12
//
// Le niveau 2 (specs §15.3) ajoute 23 faits du programme de CM1, ouverts une fois
// les trois temps maîtrisés :
//   présent 2e groupe    6 terminaisons                                    →  6
//   présent irréguliers  3 verbes × 6 personnes − 3 fusions je/tu          → 15
//   futur                2 radicaux irréguliers (pourr-, voudr-)           →  2
//
// Le niveau 3 ajoute le passé composé, auxiliaire affiché, participe à taper :
// 20 faits, ouverts une fois le niveau 2 maîtrisé :
//   règles               -é (chanté), -i (fini), -u (attendu), et l'infinitif
//                        en -er après un autre verbe (il va chanter)       →  4
//   participes stockés   été, eu, fait, dit, pris, venu, vu, pu, voulu,
//                        mis, écrit, lu, su, bu, ouvert, parti             → 16
//
// Deux systèmes cohabitent (Pinker 1999, spec §2.1) : les RÈGLES productives
// (terminaisons, marques de personne — cf. conjugationRules.ts) et les
// FORMES stockées (les irréguliers fréquents). Les deux sont des faits Leitner,
// mais ils ne se tapent pas pareil (§4.2) : terminaison seule quand le radical
// est régulier et affiché, forme entière quand c'est la forme elle-même qui est
// le fait — ou, au futur, quand afficher le radical (l'infinitif) reviendrait à
// donner la règle testée (cf. resolveConjQuestion).

export const CONJ_PERSONS: readonly ConjPerson[] = ['je', 'tu', 'il', 'nous', 'vous', 'ils'];

// Les trois temps simples du socle, dans l'ordre où ils s'ouvrent. Le passé
// composé et l'infinitif du niveau 3 n'en sont pas : ni chaîne de déblocage, ni
// terminaisons de personne.
export const CONJ_TENSES: readonly ConjSimpleTense[] = ['present', 'imparfait', 'futur'];

export function isConjSimpleTense(tense: ConjTense): tense is ConjSimpleTense {
  return (CONJ_TENSES as readonly ConjTense[]).includes(tense);
}

// Verbes support du 1er groupe (spec §3.1) : fréquents, concrets, imageables.
// `manger` est là EXPRÈS, pour le piège orthographique « nous man|geons ».
export const CONJ_GROUP1_VERBS: readonly string[] = [
  'chanter',
  'jouer',
  'regarder',
  'aimer',
  'donner',
  'parler',
  'trouver',
  'manger',
];

// Les 7 irréguliers fréquents du programme (spec §3.1), dans l'ordre
// d'introduction (fréquence décroissante) — cet ordre pilote `conjIntroRank`.
export const CONJ_IRREGULAR_VERBS: readonly string[] = [
  'être',
  'avoir',
  'aller',
  'faire',
  'dire',
  'venir',
  'voir',
];

// Les 3 irréguliers du niveau 2 (specs §15.3), à la suite des précédents dans
// le même ordre d'introduction.
export const CONJ_LEVEL2_VERBS: readonly string[] = ['pouvoir', 'vouloir', 'prendre'];

// Terminaisons régulières, par temps. Les deux tables imparfait/futur sont
// universelles (elles s'appliquent à TOUS les verbes du périmètre, y compris
// aux radicaux irréguliers ser-, ét-… — c'est tout l'intérêt de la
// factorisation) ; la table du présent est propre au 1er groupe.
export const CONJ_PRESENT_G1_ENDINGS: Record<ConjPerson, string> = {
  je: 'e',
  tu: 'es',
  il: 'e',
  nous: 'ons',
  vous: 'ez',
  ils: 'ent',
};

// Niveau 2 : le présent du 2e groupe. Le -iss- du pluriel appartient à la
// terminaison à taper : le radical affiché reste celui de l'infinitif (fin-).
const CONJ_PRESENT_G2_ENDINGS: Record<ConjPerson, string> = {
  je: 'is',
  tu: 'is',
  il: 'it',
  nous: 'issons',
  vous: 'issez',
  ils: 'issent',
};

export const CONJ_IMPARFAIT_ENDINGS: Record<ConjPerson, string> = {
  je: 'ais',
  tu: 'ais',
  il: 'ait',
  nous: 'ions',
  vous: 'iez',
  ils: 'aient',
};

export const CONJ_FUTUR_ENDINGS: Record<ConjPerson, string> = {
  je: 'ai',
  tu: 'as',
  il: 'a',
  nous: 'ons',
  vous: 'ez',
  ils: 'ont',
};

export function conjEndings(tense: ConjSimpleTense): Record<ConjPerson, string> {
  if (tense === 'imparfait') return CONJ_IMPARFAIT_ENDINGS;
  if (tense === 'futur') return CONJ_FUTUR_ENDINGS;
  return CONJ_PRESENT_G1_ENDINGS;
}

const TENSE_SLUG: Record<ConjSimpleTense, string> = {
  present: 'pres',
  imparfait: 'imp',
  futur: 'fut',
};

/** Retire les diacritiques : « être » → « etre » (clés et comparaisons). */
export function stripAccents(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

// --- Phrases porteuses (spec §4.1) -----------------------------------------
//
// Une phrase porteuse est TOUJOURS de la forme
//   « <marqueur temporel>, <pronom><forme> <suite> »
// ce qui garantit par construction une phrase grammaticale et un marqueur
// temporel franc en tête (hier / demain / en ce moment), et permet de dériver
// mécaniquement le pronom (avec élision) de la personne.
export interface ConjCarrier {
  /** Verbe conjugué dans cette phrase (infinitif). */
  verb: string;
  /** Personne portée par cette phrase (les faits fusionnés je/tu varient). */
  person: ConjPerson;
  /** Marqueur temporel, ponctuation comprise : « Hier, ». */
  before: string;
  /**
   * Niveau 3 : le verbe conjugué affiché devant la forme à taper. L'auxiliaire
   * du passé composé (« ai », « est »), ou le verbe qui commande l'infinitif
   * (« va », « veux »). Avec être, la personne est toujours « il » : l'accord du
   * participe ne se pose pas (specs §15.3).
   */
  aux?: string;
  /** Fin de phrase, après la forme verbale : « une chanson. ». */
  after: string;
}

/**
 * Définition statique d'un fait. Vit ici, hors des profils : `ConjFact` ne
 * porte que la clé + l'état Leitner.
 */
export interface ConjFactDef {
  key: string;
  /** Niveau de la matière : le 2 s'ouvre une fois le 1 maîtrisé (§15.3, §15.7). */
  level: ConjLevel;
  kind: ConjFactKind;
  tense: ConjTense;
  /** Verbe du fait ('irregular'/'stem') ; null pour les terminaisons. */
  verb: string | null;
  /** Personnes couvertes : 1, 2 (fusion je/tu), ou celles des porteuses. */
  persons: readonly ConjPerson[];
  /** 'ending' : la terminaison enseignée (avant euphonie). */
  ending: string | null;
  /** 'stem' : le radical irrégulier (« ser », « ét »). */
  stem: string | null;
  /** 'irregular' : la forme entière stockée (« sommes »). */
  form: string | null;
  /**
   * 'irregular' : segmentation radical|marque de personne. La marque n'est
   * renseignée que quand c'est une VRAIE marque régulière (-s, -ons, -ez, -nt,
   * -ent) ; sinon la forme entière est le « radical » et la marque est vide —
   * les exceptions (sommes, êtes, faites, dites) sont précisément les formes
   * qu'on ne peut pas décomposer, et c'est ce que la segmentation doit montrer.
   */
  segment: readonly [string, string] | null;
  carriers: readonly ConjCarrier[];
}

// --- Constructeurs ----------------------------------------------------------

type CarrierSpec = readonly [verb: string, before: string, after: string];
type PersonCarrierSpec = readonly [person: ConjPerson, before: string, after: string];

function endingFact(
  tense: ConjSimpleTense,
  person: ConjPerson,
  carriers: readonly CarrierSpec[],
): ConjFactDef {
  const key = tense === 'present' ? `pres-g1-${person}` : `${TENSE_SLUG[tense]}-${person}`;
  return {
    key,
    level: 1,
    kind: 'ending',
    tense,
    verb: null,
    persons: [person],
    ending: conjEndings(tense)[person],
    stem: null,
    form: null,
    segment: null,
    carriers: carriers.map(([verb, before, after]) => ({ verb, person, before, after })),
  };
}

function irregularFact(
  verb: string,
  persons: readonly ConjPerson[],
  form: string,
  segment: readonly [string, string],
  carriers: readonly PersonCarrierSpec[],
): ConjFactDef {
  return {
    key: `pres-${stripAccents(verb)}-${persons.join('')}`,
    level: 1,
    kind: 'irregular',
    tense: 'present',
    verb,
    persons,
    ending: null,
    stem: null,
    form,
    segment,
    carriers: carriers.map(([person, before, after]) => ({ verb, person, before, after })),
  };
}

function stemFact(
  tense: ConjSimpleTense,
  verb: string,
  stem: string,
  carriers: readonly PersonCarrierSpec[],
): ConjFactDef {
  return {
    key: `${TENSE_SLUG[tense]}-${stripAccents(verb)}`,
    level: 1,
    kind: 'stem',
    tense,
    verb,
    persons: [...new Set(carriers.map(([person]) => person))],
    ending: null,
    stem,
    form: null,
    segment: null,
    carriers: carriers.map(([person, before, after]) => ({ verb, person, before, after })),
  };
}

const GROUP2_KEY_PREFIX = 'pres-g2-';

/** Terminaison du présent du 2e groupe : même forme qu'une terminaison du 1er. */
function group2Fact(person: ConjPerson, carriers: readonly CarrierSpec[]): ConjFactDef {
  return {
    ...endingFact('present', person, carriers),
    key: `${GROUP2_KEY_PREFIX}${person}`,
    ending: CONJ_PRESENT_G2_ENDINGS[person],
  };
}

/** Le fait est-il une terminaison du 2e groupe (badge dédié, règle dédiée) ? */
export function isConjGroup2Def(def: Pick<ConjFactDef, 'key'>): boolean {
  return def.key.startsWith(GROUP2_KEY_PREFIX);
}

// --- Niveau 3 : le passé composé, participe seul (specs §15.3) ----------------

/** Porteuse du niveau 3 : le verbe, la personne, et le verbe conjugué affiché. */
type AuxCarrierSpec = readonly [verb: string, person: ConjPerson, aux: string, before: string, after: string];

function auxCarriers(specs: readonly AuxCarrierSpec[]): ConjCarrier[] {
  return specs.map(([verb, person, aux, before, after]) => ({ verb, person, aux, before, after }));
}

/**
 * Une règle du niveau 3 : le radical est affiché (chant-, fin-, attend-),
 * l'enfant tape la fin du mot. `tense` vaut 'infinitif' pour le seul fait qui
 * n'est pas un participe : le -er qui suit un autre verbe.
 */
function participleRuleFact(
  slug: string,
  ending: string,
  carriers: readonly AuxCarrierSpec[],
  tense: ConjTense = 'passe',
): ConjFactDef {
  return {
    key: `pc-${slug}`,
    level: 3,
    kind: 'ending',
    tense,
    verb: null,
    persons: [...new Set(carriers.map(([, person]) => person))],
    ending,
    stem: null,
    form: null,
    segment: null,
    carriers: auxCarriers(carriers),
  };
}

/**
 * Un participe stocké, tapé en entier. La segmentation met en couleur ce qui
 * est à retenir : la lettre muette (fai|t, pri|s) ou le -u (ven|u).
 */
function participleFact(
  verb: string,
  segment: readonly [string, string],
  carriers: readonly (readonly [person: ConjPerson, aux: string, before: string, after: string])[],
): ConjFactDef {
  const persons = [...new Set(carriers.map(([person]) => person))];
  return {
    ...irregularFact(verb, persons, segment.join(''), segment, []),
    key: `pc-${stripAccents(verb)}`,
    level: 3,
    tense: 'passe',
    carriers: auxCarriers(carriers.map(([person, ...rest]) => [verb, person, ...rest])),
  };
}

/**
 * Construit l'inventaire. Appelé au plus une fois, à la PREMIÈRE lecture de
 * `conjFactDefs()` : les 106 définitions et leurs ~250 phrases porteuses ne
 * s'évaluent pas au chargement du module. La conjugaison est une matière qu'on
 * n'ouvre pas tous les jours (et jamais en anglais) — un boot qui ne la touche
 * pas ne paie rien.
 */
function buildConjFactDefs(): ConjFactDef[] {
// --- Bloc 1 — présent, 1er groupe : 6 terminaisons --------------------------

const PRESENT_G1: ConjFactDef[] = [
  endingFact('present', 'je', [
    ['chanter', 'En ce moment,', 'une chanson.'],
    ['aimer', 'Aujourd’hui,', 'ce livre.'],
    ['jouer', 'Maintenant,', 'dans le jardin.'],
  ]),
  endingFact('present', 'tu', [
    ['regarder', 'En ce moment,', 'la télé.'],
    ['donner', 'Aujourd’hui,', 'ton goûter.'],
    ['parler', 'Maintenant,', 'très fort.'],
  ]),
  endingFact('present', 'il', [
    ['trouver', 'En ce moment,', 'son sac.'],
    ['chanter', 'Aujourd’hui,', 'à l’école.'],
    ['jouer', 'Maintenant,', 'au ballon.'],
  ]),
  endingFact('present', 'nous', [
    // Le piège -geons est posé dès la première porteuse (spec §3.1).
    ['manger', 'En ce moment,', 'des crêpes.'],
    ['chanter', 'Aujourd’hui,', 'ensemble.'],
    ['regarder', 'Maintenant,', 'un film.'],
  ]),
  endingFact('present', 'vous', [
    ['parler', 'En ce moment,', 'trop vite.'],
    ['aimer', 'Aujourd’hui,', 'les gâteaux.'],
    ['trouver', 'Maintenant,', 'la solution.'],
  ]),
  endingFact('present', 'ils', [
    ['jouer', 'En ce moment,', 'aux billes.'],
    ['donner', 'Aujourd’hui,', 'leurs dessins.'],
    ['chanter', 'Maintenant,', 'très fort.'],
  ]),
];

// --- Bloc 2 — présent, irréguliers : 38 faits -------------------------------
//
// 7 verbes × 6 personnes = 42 formes, moins les 4 fusions je/tu (fais, dis,
// viens, vois) : quand je et tu partagent la même forme ÉCRITE, c'est un seul
// fait dont les porteuses varient le pronom — exactement la fusion des paires
// commutatives 3×4/4×3 côté multiplication (spec §3.3).

const PRESENT_ETRE: ConjFactDef[] = [
  irregularFact('être', ['je'], 'suis', ['suis', ''], [
    ['je', 'Aujourd’hui,', 'en retard.'],
    ['je', 'En ce moment,', 'à la maison.'],
  ]),
  irregularFact('être', ['tu'], 'es', ['e', 's'], [
    ['tu', 'Aujourd’hui,', 'très gentil.'],
    ['tu', 'En ce moment,', 'dans la cour.'],
  ]),
  irregularFact('être', ['il'], 'est', ['est', ''], [
    ['il', 'Aujourd’hui,', 'malade.'],
    ['il', 'En ce moment,', 'au tableau.'],
  ]),
  // « sommes » : l'exception à nous → -ons, insécable (spec §3.2).
  irregularFact('être', ['nous'], 'sommes', ['sommes', ''], [
    ['nous', 'Aujourd’hui,', 'huit à table.'],
    ['nous', 'En ce moment,', 'en vacances.'],
  ]),
  // « êtes » : l'exception à vous → -ez.
  irregularFact('être', ['vous'], 'êtes', ['êtes', ''], [
    ['vous', 'Aujourd’hui,', 'les premiers.'],
    ['vous', 'En ce moment,', 'très sages.'],
  ]),
  irregularFact('être', ['ils'], 'sont', ['so', 'nt'], [
    ['ils', 'Aujourd’hui,', 'à la piscine.'],
    ['ils', 'En ce moment,', 'dehors.'],
  ]),
];

const PRESENT_AVOIR: ConjFactDef[] = [
  irregularFact('avoir', ['je'], 'ai', ['ai', ''], [
    ['je', 'Aujourd’hui,', 'faim.'],
    ['je', 'En ce moment,', 'très soif.'],
  ]),
  irregularFact('avoir', ['tu'], 'as', ['a', 's'], [
    ['tu', 'Aujourd’hui,', 'de la chance.'],
    ['tu', 'En ce moment,', 'mal au bras.'],
  ]),
  irregularFact('avoir', ['il'], 'a', ['a', ''], [
    ['il', 'Aujourd’hui,', 'un nouveau vélo.'],
    ['il', 'En ce moment,', 'peur du noir.'],
  ]),
  irregularFact('avoir', ['nous'], 'avons', ['av', 'ons'], [
    ['nous', 'Aujourd’hui,', 'piscine.'],
    ['nous', 'En ce moment,', 'un chat.'],
  ]),
  irregularFact('avoir', ['vous'], 'avez', ['av', 'ez'], [
    ['vous', 'Aujourd’hui,', 'raison.'],
    ['vous', 'En ce moment,', 'de la visite.'],
  ]),
  irregularFact('avoir', ['ils'], 'ont', ['o', 'nt'], [
    ['ils', 'Aujourd’hui,', 'un contrôle.'],
    ['ils', 'En ce moment,', 'des devoirs.'],
  ]),
];

const PRESENT_ALLER: ConjFactDef[] = [
  irregularFact('aller', ['je'], 'vais', ['vais', ''], [
    ['je', 'Aujourd’hui,', 'à l’école.'],
    ['je', 'En ce moment,', 'très bien.'],
  ]),
  irregularFact('aller', ['tu'], 'vas', ['va', 's'], [
    ['tu', 'Aujourd’hui,', 'chez mamie.'],
    ['tu', 'En ce moment,', 'trop vite.'],
  ]),
  irregularFact('aller', ['il'], 'va', ['va', ''], [
    ['il', 'Aujourd’hui,', 'au cinéma.'],
    ['il', 'En ce moment,', 'mieux.'],
  ]),
  irregularFact('aller', ['nous'], 'allons', ['all', 'ons'], [
    ['nous', 'Aujourd’hui,', 'à la mer.'],
    ['nous', 'En ce moment,', 'au marché.'],
  ]),
  irregularFact('aller', ['vous'], 'allez', ['all', 'ez'], [
    ['vous', 'Aujourd’hui,', 'au stade.'],
    ['vous', 'En ce moment,', 'très loin.'],
  ]),
  irregularFact('aller', ['ils'], 'vont', ['vo', 'nt'], [
    ['ils', 'Aujourd’hui,', 'à la cantine.'],
    ['ils', 'En ce moment,', 'dans la forêt.'],
  ]),
];

const PRESENT_FAIRE: ConjFactDef[] = [
  irregularFact('faire', ['je', 'tu'], 'fais', ['fai', 's'], [
    ['je', 'Aujourd’hui,', 'un gâteau.'],
    ['tu', 'En ce moment,', 'tes devoirs.'],
  ]),
  irregularFact('faire', ['il'], 'fait', ['fait', ''], [
    ['il', 'Aujourd’hui,', 'beau.'],
    ['il', 'En ce moment,', 'du vélo.'],
  ]),
  irregularFact('faire', ['nous'], 'faisons', ['fais', 'ons'], [
    ['nous', 'Aujourd’hui,', 'un jeu.'],
    ['nous', 'En ce moment,', 'des crêpes.'],
  ]),
  // « faites » : l'exception à vous → -ez.
  irregularFact('faire', ['vous'], 'faites', ['faites', ''], [
    ['vous', 'Aujourd’hui,', 'du sport.'],
    ['vous', 'En ce moment,', 'trop de bruit.'],
  ]),
  irregularFact('faire', ['ils'], 'font', ['fo', 'nt'], [
    ['ils', 'Aujourd’hui,', 'la course.'],
    ['ils', 'En ce moment,', 'un dessin.'],
  ]),
];

const PRESENT_DIRE: ConjFactDef[] = [
  irregularFact('dire', ['je', 'tu'], 'dis', ['di', 's'], [
    ['je', 'Aujourd’hui,', 'la vérité.'],
    ['tu', 'En ce moment,', 'un secret.'],
  ]),
  irregularFact('dire', ['il'], 'dit', ['dit', ''], [
    ['il', 'Aujourd’hui,', 'bonjour.'],
    ['il', 'En ce moment,', 'un poème.'],
  ]),
  irregularFact('dire', ['nous'], 'disons', ['dis', 'ons'], [
    ['nous', 'Aujourd’hui,', 'merci.'],
    ['nous', 'En ce moment,', 'la vérité.'],
  ]),
  // « dites » : l'exception à vous → -ez.
  irregularFact('dire', ['vous'], 'dites', ['dites', ''], [
    ['vous', 'Aujourd’hui,', 'au revoir.'],
    ['vous', 'En ce moment,', 'la même chose.'],
  ]),
  irregularFact('dire', ['ils'], 'disent', ['dis', 'ent'], [
    ['ils', 'Aujourd’hui,', 'oui.'],
    ['ils', 'En ce moment,', 'une comptine.'],
  ]),
];

const PRESENT_VENIR: ConjFactDef[] = [
  irregularFact('venir', ['je', 'tu'], 'viens', ['vien', 's'], [
    ['je', 'Aujourd’hui,', 'avec toi.'],
    ['tu', 'En ce moment,', 'de la piscine.'],
  ]),
  irregularFact('venir', ['il'], 'vient', ['vient', ''], [
    ['il', 'Aujourd’hui,', 'à la maison.'],
    ['il', 'En ce moment,', 'du jardin.'],
  ]),
  irregularFact('venir', ['nous'], 'venons', ['ven', 'ons'], [
    ['nous', 'Aujourd’hui,', 'en bus.'],
    ['nous', 'En ce moment,', 'de l’école.'],
  ]),
  irregularFact('venir', ['vous'], 'venez', ['ven', 'ez'], [
    ['vous', 'Aujourd’hui,', 'avec nous.'],
    ['vous', 'En ce moment,', 'de loin.'],
  ]),
  irregularFact('venir', ['ils'], 'viennent', ['vienn', 'ent'], [
    ['ils', 'Aujourd’hui,', 'à midi.'],
    ['ils', 'En ce moment,', 'du stade.'],
  ]),
];

const PRESENT_VOIR: ConjFactDef[] = [
  irregularFact('voir', ['je', 'tu'], 'vois', ['voi', 's'], [
    ['je', 'Aujourd’hui,', 'la mer.'],
    ['tu', 'En ce moment,', 'le tableau.'],
  ]),
  irregularFact('voir', ['il'], 'voit', ['voit', ''], [
    ['il', 'Aujourd’hui,', 'ses copains.'],
    ['il', 'En ce moment,', 'un oiseau.'],
  ]),
  irregularFact('voir', ['nous'], 'voyons', ['voy', 'ons'], [
    ['nous', 'Aujourd’hui,', 'un film.'],
    ['nous', 'En ce moment,', 'la montagne.'],
  ]),
  irregularFact('voir', ['vous'], 'voyez', ['voy', 'ez'], [
    ['vous', 'Aujourd’hui,', 'la lune.'],
    ['vous', 'En ce moment,', 'le bateau.'],
  ]),
  irregularFact('voir', ['ils'], 'voient', ['voi', 'ent'], [
    ['ils', 'Aujourd’hui,', 'le spectacle.'],
    ['ils', 'En ce moment,', 'des étoiles.'],
  ]),
];

// --- Bloc 3 — imparfait : 6 terminaisons + 1 radical ------------------------

const IMPARFAIT: ConjFactDef[] = [
  endingFact('imparfait', 'je', [
    ['chanter', 'Hier,', 'sous la douche.'],
    ['aimer', 'Avant,', 'les épinards.'],
    ['jouer', 'L’an dernier,', 'au foot.'],
  ]),
  endingFact('imparfait', 'tu', [
    ['regarder', 'Hier,', 'un dessin animé.'],
    ['parler', 'Avant,', 'moins fort.'],
    ['donner', 'L’an dernier,', 'des bonbons.'],
  ]),
  endingFact('imparfait', 'il', [
    ['trouver', 'Hier,', 'toujours des excuses.'],
    ['chanter', 'Avant,', 'dans une chorale.'],
    ['jouer', 'L’an dernier,', 'du piano.'],
  ]),
  endingFact('imparfait', 'nous', [
    // « nous mangions » : le e de mangeons DISPARAÎT devant le i (§3.2).
    ['manger', 'Hier,', 'à la cantine.'],
    ['regarder', 'Avant,', 'la télé le soir.'],
    ['jouer', 'L’an dernier,', 'ensemble.'],
  ]),
  endingFact('imparfait', 'vous', [
    ['parler', 'Hier,', 'de vos vacances.'],
    ['aimer', 'Avant,', 'ce jeu.'],
    ['chanter', 'L’an dernier,', 'en anglais.'],
  ]),
  endingFact('imparfait', 'ils', [
    ['donner', 'Hier,', 'la main.'],
    ['trouver', 'Avant,', 'ça facile.'],
    // « ils mangeaient » : le e revient devant le a.
    ['manger', 'L’an dernier,', 'à midi.'],
  ]),
  // Le SEUL verbe français dont l'imparfait ne se fabrique pas sur « nous ».
  stemFact('imparfait', 'être', 'ét', [
    ['je', 'Hier,', 'malade.'],
    ['nous', 'Avant,', 'voisins.'],
    ['ils', 'L’an dernier,', 'dans ma classe.'],
  ]),
];

// --- Bloc 4 — futur : 6 terminaisons + 6 radicaux ---------------------------

const FUTUR: ConjFactDef[] = [
  endingFact('futur', 'je', [
    ['chanter', 'Demain,', 'à la fête.'],
    ['jouer', 'Bientôt,', 'avec toi.'],
    ['donner', 'La semaine prochaine,', 'mon dessin.'],
  ]),
  endingFact('futur', 'tu', [
    ['regarder', 'Demain,', 'le match.'],
    ['parler', 'Bientôt,', 'anglais.'],
    ['donner', 'La semaine prochaine,', 'ton cadeau.'],
  ]),
  endingFact('futur', 'il', [
    ['trouver', 'Demain,', 'la réponse.'],
    ['chanter', 'Bientôt,', 'sur scène.'],
    ['jouer', 'La semaine prochaine,', 'au tennis.'],
  ]),
  endingFact('futur', 'nous', [
    // « nous mangerons » : pas de e ajouté, le radical du futur est l'infinitif.
    ['manger', 'Demain,', 'au restaurant.'],
    ['regarder', 'Bientôt,', 'les étoiles.'],
    ['chanter', 'La semaine prochaine,', 'ensemble.'],
  ]),
  endingFact('futur', 'vous', [
    ['parler', 'Demain,', 'au directeur.'],
    ['aimer', 'Bientôt,', 'la piscine.'],
    ['trouver', 'La semaine prochaine,', 'le trésor.'],
  ]),
  endingFact('futur', 'ils', [
    ['jouer', 'Demain,', 'dehors.'],
    ['donner', 'Bientôt,', 'leur réponse.'],
    ['chanter', 'La semaine prochaine,', 'à l’école.'],
  ]),
  stemFact('futur', 'être', 'ser', [
    ['je', 'Demain,', 'en vacances.'],
    ['nous', 'Bientôt,', 'prêts.'],
    ['ils', 'La semaine prochaine,', 'à la maison.'],
  ]),
  stemFact('futur', 'avoir', 'aur', [
    ['je', 'Demain,', 'dix ans.'],
    ['tu', 'Bientôt,', 'une surprise.'],
    ['ils', 'La semaine prochaine,', 'des vacances.'],
  ]),
  stemFact('futur', 'aller', 'ir', [
    ['je', 'Demain,', 'à la piscine.'],
    ['nous', 'Bientôt,', 'au cinéma.'],
    ['vous', 'La semaine prochaine,', 'à Paris.'],
  ]),
  stemFact('futur', 'faire', 'fer', [
    ['je', 'Demain,', 'un gâteau.'],
    ['nous', 'Bientôt,', 'du vélo.'],
    ['ils', 'La semaine prochaine,', 'la course.'],
  ]),
  stemFact('futur', 'venir', 'viendr', [
    ['je', 'Demain,', 'avec toi.'],
    ['tu', 'Bientôt,', 'chez moi.'],
    ['ils', 'La semaine prochaine,', 'à midi.'],
  ]),
  stemFact('futur', 'voir', 'verr', [
    ['je', 'Demain,', 'la mer.'],
    ['nous', 'Bientôt,', 'le spectacle.'],
    ['vous', 'La semaine prochaine,', 'la neige.'],
  ]),
];

// Note : `dire` n'a PAS de radical irrégulier au futur — « je dirai » se
// fabrique par la règle (infinitif moins le e des verbes en -re, §3.2). C'est
// pourquoi le bloc futur compte 6 radicaux pour 7 verbes irréguliers.

// --- Niveau 2 (specs §15.3) -------------------------------------------------
//
// Le programme de CM1 après les 63 faits du socle : 2e groupe, pouvoir, vouloir,
// prendre. Leur imparfait et le futur de finir et prendre ne sont PAS des faits :
// ils se fabriquent par les règles déjà apprises, comme « je faisais » ou
// « je dirai » au niveau 1.

const PRESENT_G2: ConjFactDef[] = [
  group2Fact('je', [
    ['finir', 'En ce moment,', 'mes devoirs.'],
    ['choisir', 'Aujourd’hui,', 'un livre.'],
    ['grandir', 'Maintenant,', 'très vite.'],
  ]),
  group2Fact('tu', [
    ['choisir', 'En ce moment,', 'ton dessert.'],
    ['réussir', 'Aujourd’hui,', 'ton gâteau.'],
    ['remplir', 'Maintenant,', 'ton verre.'],
  ]),
  group2Fact('il', [
    ['finir', 'En ce moment,', 'son assiette.'],
    ['obéir', 'Aujourd’hui,', 'à son père.'],
    ['rougir', 'Maintenant,', 'de plaisir.'],
  ]),
  group2Fact('nous', [
    ['finir', 'En ce moment,', 'le puzzle.'],
    ['choisir', 'Aujourd’hui,', 'nos places.'],
    ['applaudir', 'Maintenant,', 'très fort.'],
  ]),
  group2Fact('vous', [
    ['finir', 'En ce moment,', 'votre dessin.'],
    ['choisir', 'Aujourd’hui,', 'votre équipe.'],
    ['remplir', 'Maintenant,', 'la fiche.'],
  ]),
  group2Fact('ils', [
    ['grandir', 'En ce moment,', 'très vite.'],
    ['finir', 'Aujourd’hui,', 'à midi.'],
    ['applaudir', 'Maintenant,', 'le chanteur.'],
  ]),
];

// « peux », « veux » : le x n'est pas la marque -s de tu, donc la forme reste
// insécable, comme « sommes ». Fusions je/tu : peux, veux, prends.
const PRESENT_POUVOIR: ConjFactDef[] = [
  irregularFact('pouvoir', ['je', 'tu'], 'peux', ['peux', ''], [
    ['je', 'Aujourd’hui,', 'venir avec toi.'],
    ['tu', 'En ce moment,', 'jouer dehors.'],
  ]),
  irregularFact('pouvoir', ['il'], 'peut', ['peut', ''], [
    ['il', 'Aujourd’hui,', 'rester ici.'],
    ['il', 'En ce moment,', 'nager seul.'],
  ]),
  irregularFact('pouvoir', ['nous'], 'pouvons', ['pouv', 'ons'], [
    ['nous', 'Aujourd’hui,', 'rentrer à pied.'],
    ['nous', 'En ce moment,', 'jouer aux cartes.'],
  ]),
  irregularFact('pouvoir', ['vous'], 'pouvez', ['pouv', 'ez'], [
    ['vous', 'Aujourd’hui,', 'entrer.'],
    ['vous', 'En ce moment,', 'lire.'],
  ]),
  irregularFact('pouvoir', ['ils'], 'peuvent', ['peuv', 'ent'], [
    ['ils', 'Aujourd’hui,', 'partir plus tôt.'],
    ['ils', 'En ce moment,', 'regarder la télé.'],
  ]),
];

const PRESENT_VOULOIR: ConjFactDef[] = [
  irregularFact('vouloir', ['je', 'tu'], 'veux', ['veux', ''], [
    ['je', 'Aujourd’hui,', 'une glace.'],
    ['tu', 'En ce moment,', 'un chien.'],
  ]),
  irregularFact('vouloir', ['il'], 'veut', ['veut', ''], [
    ['il', 'Aujourd’hui,', 'du chocolat.'],
    ['il', 'En ce moment,', 'un vélo rouge.'],
  ]),
  irregularFact('vouloir', ['nous'], 'voulons', ['voul', 'ons'], [
    ['nous', 'Aujourd’hui,', 'une histoire.'],
    ['nous', 'En ce moment,', 'un nouveau jeu.'],
  ]),
  irregularFact('vouloir', ['vous'], 'voulez', ['voul', 'ez'], [
    ['vous', 'Aujourd’hui,', 'de l’eau.'],
    ['vous', 'En ce moment,', 'un chat.'],
  ]),
  irregularFact('vouloir', ['ils'], 'veulent', ['veul', 'ent'], [
    ['ils', 'Aujourd’hui,', 'des frites.'],
    ['ils', 'En ce moment,', 'un ballon.'],
  ]),
];

const PRESENT_PRENDRE: ConjFactDef[] = [
  irregularFact('prendre', ['je', 'tu'], 'prends', ['prend', 's'], [
    ['je', 'Aujourd’hui,', 'le bus.'],
    ['tu', 'En ce moment,', 'ton goûter.'],
  ]),
  irregularFact('prendre', ['il'], 'prend', ['prend', ''], [
    ['il', 'Aujourd’hui,', 'son manteau.'],
    ['il', 'En ce moment,', 'sa douche.'],
  ]),
  irregularFact('prendre', ['nous'], 'prenons', ['pren', 'ons'], [
    ['nous', 'Aujourd’hui,', 'le train.'],
    ['nous', 'En ce moment,', 'des photos.'],
  ]),
  irregularFact('prendre', ['vous'], 'prenez', ['pren', 'ez'], [
    ['vous', 'Aujourd’hui,', 'vos cahiers.'],
    ['vous', 'En ce moment,', 'une pause.'],
  ]),
  irregularFact('prendre', ['ils'], 'prennent', ['prenn', 'ent'], [
    ['ils', 'Aujourd’hui,', 'le métro.'],
    ['ils', 'En ce moment,', 'leur temps.'],
  ]),
];

const FUTUR_LEVEL2: ConjFactDef[] = [
  stemFact('futur', 'pouvoir', 'pourr', [
    ['je', 'Demain,', 'venir chez toi.'],
    ['nous', 'Bientôt,', 'nager.'],
    ['ils', 'La semaine prochaine,', 'partir.'],
  ]),
  stemFact('futur', 'vouloir', 'voudr', [
    ['je', 'Demain,', 'une glace.'],
    ['tu', 'Bientôt,', 'un vélo.'],
    ['ils', 'La semaine prochaine,', 'jouer dehors.'],
  ]),
];

const LEVEL2: ConjFactDef[] = [
  ...PRESENT_G2,
  ...PRESENT_POUVOIR,
  ...PRESENT_VOULOIR,
  ...PRESENT_PRENDRE,
  ...FUTUR_LEVEL2,
].map((def) => ({ ...def, level: 2 }));

// --- Niveau 3 (specs §15.3) -------------------------------------------------
//
// Le passé composé, dernier temps du programme de CM1. L'auxiliaire est affiché,
// l'enfant tape le participe : la question reste à un mot. L'ordre de ce tableau
// est l'ordre d'introduction (cf. conjIntroRank) et celui de la grille.
//
// Avec être (aller, venir, partir), la personne est toujours « il » : le
// participe s'accorde avec le sujet, et cet accord est hors périmètre du niveau.
// Avec avoir, aucune porteuse n'a de complément placé avant le verbe.

const LEVEL3: ConjFactDef[] = [
  participleRuleFact('g1', 'é', [
    ['chanter', 'je', 'ai', 'Hier,', 'une chanson.'],
    ['jouer', 'nous', 'avons', 'Ce matin,', 'aux billes.'],
    ['aller', 'il', 'est', 'Hier,', 'à la piscine.'],
  ]),
  participleRuleFact('g2', 'i', [
    ['finir', 'je', 'ai', 'Hier,', 'mes devoirs.'],
    ['choisir', 'tu', 'as', 'Ce matin,', 'ton dessert.'],
    ['grandir', 'ils', 'ont', 'Cette année,', 'très vite.'],
  ]),
  participleFact('être', ['été', ''], [
    ['je', 'ai', 'Hier,', 'malade.'],
    ['tu', 'as', 'Ce matin,', 'très sage.'],
  ]),
  participleFact('avoir', ['e', 'u'], [
    ['je', 'ai', 'Hier,', 'peur.'],
    ['ils', 'ont', 'La semaine dernière,', 'une surprise.'],
  ]),
  // Le piège é / er : le même son, mais après un verbe qui n'est ni avoir ni
  // être, c'est l'infinitif. Seul fait du niveau qui n'est pas un participe.
  participleRuleFact(
    'inf',
    'er',
    [
      ['chanter', 'il', 'va', 'Demain,', 'à la fête.'],
      ['jouer', 'tu', 'veux', 'Maintenant,', 'dehors.'],
      ['regarder', 'nous', 'pouvons', 'Ce soir,', 'un film.'],
    ],
    'infinitif',
  ),
  participleFact('faire', ['fai', 't'], [
    ['je', 'ai', 'Hier,', 'un gâteau.'],
    ['vous', 'avez', 'Ce matin,', 'du vélo.'],
  ]),
  participleFact('dire', ['di', 't'], [
    ['tu', 'as', 'Hier,', 'la vérité.'],
    ['il', 'a', 'Ce matin,', 'bonjour.'],
  ]),
  participleFact('prendre', ['pri', 's'], [
    ['je', 'ai', 'Hier,', 'le bus.'],
    ['nous', 'avons', 'Ce matin,', 'des photos.'],
  ]),
  participleFact('venir', ['ven', 'u'], [
    ['il', 'est', 'Hier,', 'avec moi.'],
    ['il', 'est', 'Ce matin,', 'à pied.'],
  ]),
  participleFact('voir', ['v', 'u'], [
    ['je', 'ai', 'Hier,', 'un film.'],
    ['vous', 'avez', 'Ce matin,', 'la neige.'],
  ]),
  participleFact('pouvoir', ['p', 'u'], [
    ['je', 'ai', 'Hier,', 'venir.'],
    ['ils', 'ont', 'Ce matin,', 'jouer dehors.'],
  ]),
  participleFact('vouloir', ['voul', 'u'], [
    ['tu', 'as', 'Hier,', 'une glace.'],
    ['nous', 'avons', 'Ce matin,', 'rester.'],
  ]),
  // Au-delà de la liste du programme : les verbes en -dre comme attendre, puis
  // les participes les plus fréquents dans ce qu'un enfant écrit.
  participleRuleFact('dre', 'u', [
    ['attendre', 'je', 'ai', 'Hier,', 'le bus.'],
    ['perdre', 'tu', 'as', 'Ce matin,', 'ton écharpe.'],
    ['répondre', 'ils', 'ont', 'Hier,', 'à la question.'],
  ]),
  participleFact('mettre', ['mi', 's'], [
    ['je', 'ai', 'Ce matin,', 'mon manteau.'],
    ['vous', 'avez', 'Hier,', 'la table.'],
  ]),
  participleFact('écrire', ['écri', 't'], [
    ['tu', 'as', 'Hier,', 'une lettre.'],
    ['ils', 'ont', 'Ce matin,', 'leur prénom.'],
  ]),
  participleFact('lire', ['l', 'u'], [
    ['je', 'ai', 'Hier,', 'ce livre.'],
    ['nous', 'avons', 'Ce matin,', 'une histoire.'],
  ]),
  participleFact('savoir', ['s', 'u'], [
    ['tu', 'as', 'Hier,', 'ta leçon.'],
    ['il', 'a', 'Ce matin,', 'répondre.'],
  ]),
  participleFact('boire', ['b', 'u'], [
    ['je', 'ai', 'Ce matin,', 'du lait.'],
    ['vous', 'avez', 'Hier,', 'de l’eau.'],
  ]),
  participleFact('ouvrir', ['ouver', 't'], [
    ['il', 'a', 'Hier,', 'la porte.'],
    ['nous', 'avons', 'Ce matin,', 'les cadeaux.'],
  ]),
  participleFact('partir', ['part', 'i'], [
    ['il', 'est', 'Hier,', 'à midi.'],
    ['il', 'est', 'Ce matin,', 'en avance.'],
  ]),
];

  return [
    ...PRESENT_G1,
    ...PRESENT_ETRE,
    ...PRESENT_AVOIR,
    ...PRESENT_ALLER,
    ...PRESENT_FAIRE,
    ...PRESENT_DIRE,
    ...PRESENT_VENIR,
    ...PRESENT_VOIR,
    ...IMPARFAIT,
    ...FUTUR,
    ...LEVEL2,
    ...LEVEL3,
  ];
}

let cachedDefs: readonly ConjFactDef[] | null = null;
let cachedByKey: Map<string, ConjFactDef> | null = null;

/** L'inventaire complet, les 3 niveaux : 106 faits, construit à la demande. */
export function conjFactDefs(): readonly ConjFactDef[] {
  return (cachedDefs ??= buildConjFactDefs());
}

function defsByKey(): Map<string, ConjFactDef> {
  return (cachedByKey ??= new Map(conjFactDefs().map((d) => [d.key, d])));
}

export function conjFactDef(key: string): ConjFactDef | undefined {
  return defsByKey().get(key);
}

/** Les faits d'un niveau, dans l'ordre de l'inventaire : celui de sa grille. */
export function conjFactDefsOfLevel(level: ConjLevel): ConjFactDef[] {
  return conjFactDefs().filter((def) => def.level === level);
}

/** Les faits du profil qui appartiennent à un niveau. */
export function conjFactsOfLevel<T extends { key: string }>(facts: readonly T[], level: ConjLevel): T[] {
  return facts.filter((f) => conjFactDef(f.key)?.level === level);
}

export interface ConjGrid {
  size: number;
  /** Une question par fait du niveau, porteuse 0, dans l'ordre de l'inventaire. */
  views: ConjQuestionView[];
  /** Le fait de la case (row, col), indices à partir de 0 ; rien pour une case bonus. */
  viewAt: (row: number, col: number) => ConjQuestionView | undefined;
}

/**
 * La grille d'un niveau : le plus petit carré qui contient ses faits (8×8 pour 63,
 * 5×5 pour 23 comme pour 20), en ordre de lecture. L'image mystère de l'enfant et la grille de
 * l'espace parent la partagent (§7.1) : le parent qui regarde la grille et
 * l'enfant qui regarde son image voient la même chose au même endroit.
 */
export function conjGrid(level: ConjLevel): ConjGrid {
  const views = conjFactDefsOfLevel(level).map((def) => resolveConjQuestion(def, 0));
  const size = Math.ceil(Math.sqrt(views.length));
  return { size, views, viewAt: (row, col) => views[row * size + col] };
}

/** Variante stricte, pour les appelants qui savent la clé valide (tests, UI). */
export function requireConjFactDef(key: string): ConjFactDef {
  const def = defsByKey().get(key);
  if (!def) throw new Error(`Fait de conjugaison inconnu : ${key}`);
  return def;
}

/** Un fait neuf : en boîte 1, non introduit. */
export function createConjFact(def: Pick<ConjFactDef, 'key'>): ConjFact {
  return {
    key: def.key,
    box: 1,
    lastSeen: '',
    nextDue: '',
    history: [],
    introduced: false,
  };
}

/**
 * Les 63 faits du niveau 1. Ceux des niveaux suivants n'entrent dans le profil qu'à
 * leur ouverture (cf. `withUnlockedConjFacts`) : tant qu'ils n'y sont pas, aucun compteur,
 * aucune grille et aucun plafond d'introduction n'a à les écarter.
 */
export function createInitialConjFacts(): ConjFact[] {
  return conjFactDefsOfLevel(1).map(createConjFact);
}

/**
 * Faits d'un temps du niveau 1 (badges « temps », déblocages). Le niveau 2 n'y
 * entre pas : « le présent, c'est fait » reste le présent du socle, et sa barre de
 * progression ne recule pas quand s'ouvrent les nouveaux verbes.
 */
export function conjFactsOfTense<T extends { key: string }>(facts: T[], tense: ConjTense): T[] {
  return facts.filter((f) => {
    const def = conjFactDef(f.key);
    return def?.level === 1 && def.tense === tense;
  });
}

/**
 * Faits portés par un verbe irrégulier (badges « par verbe ») : ses formes aux
 * temps simples. Son participe (niveau 3) n'y entre pas, pour la même raison
 * que le niveau 2 n'entre pas dans les badges de temps.
 */
export function conjFactsOfVerb<T extends { key: string }>(facts: T[], verb: string): T[] {
  return facts.filter((f) => {
    const def = conjFactDef(f.key);
    return def?.verb === verb && isConjSimpleTense(def.tense);
  });
}

// --- Dérivation d'une question ---------------------------------------------

/**
 * Radical régulier d'un verbe pour un temps donné (spec §3.2) :
 * - présent / imparfait : le radical de « nous » — pour le 1er groupe,
 *   l'infinitif moins -er (nous chant|ons → je chant|ais) ;
 * - futur : l'infinitif entier, moins le e final des verbes en -re
 *   (chanter → chanterai, dire → dirai).
 */
export function regularStem(verb: string, tense: ConjTense): string {
  if (tense === 'futur') return verb.endsWith('e') ? verb.slice(0, -1) : verb;
  return verb.slice(0, -2);
}

/**
 * Pièges de son (spec §3.2) : le g et le c doivent garder leur son doux devant
 * a, o, u. « mang- + ons → man|geons », « lanc- + ons → lan|çons ».
 *
 * La lettre modifiée BASCULE dans la terminaison à taper — c'est la
 * segmentation de la spec (« nous man|geons ») : le radical affiché est celui
 * qui ne bouge pas, et l'enfant tape ce qui change. Rendre l'enfant
 * responsable du « ge » est précisément l'objet du piège.
 */
export function applyEuphony(stem: string, ending: string): [string, string] {
  if (!/^[aou]/.test(ending)) return [stem, ending];
  if (stem.endsWith('g')) return [stem.slice(0, -1), `ge${ending}`];
  if (stem.endsWith('c')) return [stem.slice(0, -1), `ç${ending}`];
  return [stem, ending];
}

/** Pronom sujet, avec élision devant voyelle : « j’ai », « je chante ». */
export function conjSubject(person: ConjPerson, form: string): string {
  if (person !== 'je') return `${person} `;
  return /^[aeiouâàäéèêëîïôöûùüyh]/i.test(form) ? 'j’' : 'je ';
}

/** Tout ce qu'il faut pour poser, corriger et lire une question. */
export interface ConjQuestionView {
  def: ConjFactDef;
  carrier: ConjCarrier;
  verb: string;
  person: ConjPerson;
  /**
   * Pronom sujet prêt à afficher, élision comprise : « nous », « j’ ». Au
   * niveau 3, le verbe conjugué affiché en fait partie : « j’ai », « il va ».
   * Le mode vocal l'ignore donc, comme le pronom, quand l'enfant le redit avant
   * d'épeler : sans ça, le « a » de « il a fait » compterait pour une lettre.
   */
  subject: string;
  /** Le fait nommé pour un humain : pronom + forme (« nous mangeons »). */
  label: string;
  /** Radical affiché à gauche du blanc ('' quand la forme entière est tapée). */
  displayedStem: string;
  /** Ce que l'enfant doit taper (terminaison seule, ou forme entière). */
  expected: string;
  /** Forme verbale complète, correctement orthographiée. */
  form: string;
  /** Segmentation radical|terminaison de la forme complète (§2.3, §4.5). */
  segment: [string, string];
  /**
   * Vrai si seule la terminaison est à taper (radical affiché) — §4.2. Faux
   * pour les formes et radicaux irréguliers… et pour TOUT le futur régulier,
   * dont le radical est l'infinitif déjà donné.
   */
  endingOnly: boolean;
  /** Début de phrase, pronom compris : « Demain, nous ». */
  lead: string;
  /** Fin de phrase : « des crêpes. » (chaîne vide si la phrase s'arrête là). */
  tail: string;
  /**
   * Texte SYNTHÉTISÉ pour l'énoncé lu quand la question est posée (§15.5) :
   * « Chanter. Demain, je chanterai à la fête. » — le verbe à part, dans
   * l'ordre de l'écran, puis la phrase entière, forme comprise : c'est ce qui
   * lui garde une diction naturelle. Le MP3, lui, ne dit jamais la forme :
   * scripts/generate-tts.mjs la couvre d'un bip (mot n° `promptHiddenWord`).
   * Un MP3 qui dirait « nous serons » dicterait la réponse au moment même où
   * on la demande, et le Leitner promouvrait un rappel jamais testé sur tous
   * les irréguliers non homophones.
   *
   * Le pronom garde son élision, comme à l'écran (« Avant, j’aimais les
   * épinards. ») : le bip ne couvre alors que ce qui suit le « j ». « je
   * aimais », essayé d'abord, s'entendait faux (avis parent du 13/10/2026).
   */
  prompt: string;
  /** Rang, dans `prompt` découpé aux espaces, du mot couvert par le bip : la forme, élision comprise. */
  promptHiddenWord: number;
  /** Clé stable du MP3 de l'énoncé. */
  promptTtsKey: string;
  /** Phrase complète, forme incluse — affichée à l'intro et à la correction. */
  sentence: string;
  /**
   * Clé du MP3 de la phrase COMPLÈTE, lue à l'étape 1 de l'introduction (§5.2 :
   * « la phrase en contexte, affichée et lue à voix haute, forme complète
   * visible »). `null` hors de la 1ʳᵉ porteuse : une introduction utilise
   * toujours la porteuse 0 (cf. composeConjSession), donc les autres n'ont pas
   * de MP3 de forme complète : un par fait, au lieu d'un par porteuse.
   */
  sentenceTtsKey: string | null;
}

/**
 * Dérive la question du couple (fait, phrase porteuse) : réponse attendue,
 * radical affiché, segmentation, phrase lue.
 */
export function resolveConjQuestion(def: ConjFactDef, carrierIndex: number): ConjQuestionView {
  const index = ((carrierIndex % def.carriers.length) + def.carriers.length) % def.carriers.length;
  const carrier = def.carriers[index];
  const { person, verb } = carrier;

  let segment: [string, string];
  let endingOnly: boolean;

  if (def.kind === 'ending') {
    const raw = regularStem(verb, def.tense);
    segment = applyEuphony(raw, def.ending as string);
    // Le radical n'est affiché que s'il est un vrai raccourci. Au FUTUR il n'en
    // est pas un : regularStem rend l'infinitif entier (« trouver » + « ons »,
    // « dire » → « dir »). L'afficher donnerait la moitié de la réponse, et
    // justement la moitié qu'on teste — « le futur se fabrique sur l'infinitif
    // entier, e compris » est LE fait du temps (avis parent du 15/09/2026).
    // L'enfant écrit donc la forme entière, comme pour un radical irrégulier.
    // Aux autres temps le radical ne trahit rien : il se déduit de l'infinitif
    // affiché en tête de la question (chanter → chant), et la connaissance testée
    // est bien la seule terminaison.
    //
    // Condition lue dans la DONNÉE, pas dans le nom du temps : un temps qui se
    // fabriquerait lui aussi sur l'infinitif (le conditionnel, candidat
    // évident) serait couvert sans qu'on ait à repasser ici.
    endingOnly = raw.length < verb.length - 1;
  } else if (def.kind === 'stem') {
    // Un radical irrégulier n'existe qu'aux temps simples (cf. stemFact).
    segment = [def.stem as string, conjEndings(def.tense as ConjSimpleTense)[person]];
    endingOnly = false;
  } else {
    const [stem, mark] = def.segment as readonly [string, string];
    segment = [stem, mark];
    endingOnly = false;
  }

  const form = segment[0] + segment[1];
  // Une seule politique « qu'est-ce que l'enfant tape ? », au lieu d'une par
  // `kind` : ou bien le radical est affiché et seule la terminaison est
  // attendue, ou bien la ligne est vide et la forme entière est attendue.
  const displayedStem = endingOnly ? segment[0] : '';
  const expected = endingOnly ? segment[1] : form;
  const { aux } = carrier;
  const subject = aux ? `${conjSubject(person, aux)}${aux} ` : conjSubject(person, form);
  const lead = `${carrier.before} ${subject}`;
  const tail = carrier.after ? ` ${carrier.after}` : '';
  const sentence = `${lead}${form}${tail}`;
  // L'énoncé synthétisé : le verbe d'abord, puis la phrase entière, dont la
  // forme sera couverte d'un bip (cf. `prompt`).
  const verbFirst = `${verb[0].toUpperCase()}${verb.slice(1)}. `;

  return {
    def,
    carrier,
    verb,
    person,
    subject,
    label: `${subject}${form}`,
    displayedStem,
    expected,
    form,
    segment,
    endingOnly,
    lead,
    tail,
    prompt: `${verbFirst}${sentence}`,
    promptHiddenWord: `${verbFirst}${lead}${form}`.split(/\s+/).length - 1,
    promptTtsKey: conjTtsKey(def.key, index),
    sentence,
    sentenceTtsKey: index === 0 ? conjSentenceTtsKey(def.key) : null,
  };
}

/**
 * Clé du MP3 de l'ÉNONCÉ d'une porteuse. Stable : elle ne dépend que de la clé
 * du fait et du rang de la porteuse — générée par scripts/generate-tts.mjs.
 */
export function conjTtsKey(factKey: string, carrierIndex: number): string {
  return `conj-${factKey}-${carrierIndex}`;
}

/** Clé du MP3 de la phrase COMPLÈTE (introduction), porteuse 0 uniquement. */
export function conjSentenceTtsKey(factKey: string): string {
  return `conj-${factKey}-0-p`;
}

/** Une entrée pour scripts/generate-tts.mjs ; `hide` : rang du mot à couvrir d'un bip. */
interface ConjTtsEntry {
  key: string;
  text: string;
  hide?: number;
}

/**
 * Toutes les entrées TTS de l'inventaire, pour la génération des MP3 :
 * l'énoncé de chaque porteuse, plus la phrase complète de la porteuse 0 de chaque
 * fait, lue à l'étape 1 de l'introduction.
 */
export function allConjCarrierSentences(): ConjTtsEntry[] {
  return allConjQuestionViews().flatMap((view) => {
    const entries: ConjTtsEntry[] = [
      { key: view.promptTtsKey, text: view.prompt, hide: view.promptHiddenWord },
    ];
    if (view.sentenceTtsKey) entries.push({ key: view.sentenceTtsKey, text: view.sentence });
    return entries;
  });
}

/** Chaque question de l'inventaire : tous les faits, toutes leurs porteuses. */
export function allConjQuestionViews(): ConjQuestionView[] {
  return conjFactDefs().flatMap((def) => def.carriers.map((_, i) => resolveConjQuestion(def, i)));
}

// --- Comparaison phonétique (spec §4.5, cas « presque ») --------------------

/**
 * Clé phonétique APPROXIMATIVE d'un radical. Sert uniquement à décider si une
 * coquille dans le radical est « phonétiquement plausible » — auquel cas la
 * réponse est acceptée pour le Leitner : on ne pénalise jamais l'orthographe
 * lexicale dans un jeu de conjugaison.
 *
 * ⚠️ À n'appliquer QU'AU RADICAL, jamais à la terminaison : en français les
 * terminaisons verbales sont massivement homophones (chante / chantes /
 * chantent), et c'est exactement la discrimination que le jeu teste. Une clé
 * phonétique appliquée à la forme entière accepterait « ils chante ».
 *
 * Les accents sont neutralisés (« etes » pour « êtes » passe) : c'est un choix
 * assumé, cohérent avec « jamais de pénalité sur l'orthographe lexicale ».
 */
export function phoneticKey(stem: string): string {
  let s = stripAccents(stem.toLowerCase()).replace(/[’'-]/g, '');
  s = s.replace(/ph/g, 'f');
  s = s.replace(/qu/g, 'k');
  s = s.replace(/ch/g, 'C');
  s = s.replace(/c([eiy])/g, 's$1');
  s = s.replace(/ç/g, 's');
  s = s.replace(/c/g, 'k');
  s = s.replace(/g([eiy])/g, 'j$1');
  s = s.replace(/y/g, 'i');
  s = s.replace(/([aeiou])s([aeiou])/g, '$1z$2');
  s = s.replace(/oi/g, 'wa');
  s = s.replace(/(au|eau)/g, 'o');
  s = s.replace(/(ai|ei)/g, 'e');
  s = s.replace(/h/g, '');
  s = s.replace(/(.)\1+/g, '$1');
  return s;
}

/** Deux radicaux sont-ils la même chose à l'oreille ? (« cer- » ≡ « ser- ») */
export function isPhoneticallyClose(a: string, b: string): boolean {
  return phoneticKey(a) === phoneticKey(b);
}

/** Normalisation d'une saisie avant comparaison (casse, espaces, apostrophes). */
export function normalizeConjAnswer(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, ' ').replace(/’/g, "'");
}

/**
 * La forme que l'enfant a ÉCRITE, telle qu'on la lit à l'écran : radical
 * affiché + saisie quand seule la terminaison était à taper (« chant » + « ai »
 * → « chantai »), la saisie seule sinon. C'est elle qu'on enregistre dans les
 * historiques (Attempt.answeredWith) : une terminaison seule (« ai ») ne dit
 * rien sans le verbe de la phrase porteuse, qui tourne d'une question à l'autre.
 */
export function conjWrittenForm(view: ConjQuestionView, typed: string): string {
  return view.displayedStem + normalizeConjAnswer(typed);
}
