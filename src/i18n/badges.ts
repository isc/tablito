import { pickStrings, type Lang } from './lang';
import { TENSE_NAMES, tenseFr } from './tense';
import type { ConjTense } from '../types';
import type { IrrFamily } from '../lib/irregularVerbs';
import { IRR_FAMILY_NAMES } from './irregular';

// Traductions des badges. Les métadonnées non textuelles (id, icône, couleur,
// logique de progression) vivent dans lib/badges.ts ; ici, uniquement les
// chaînes affichées (nom, description, condition) et les libellés d'unité de
// progression. Les badges « Table de N » / « Divisions par N » sont générés,
// d'où les helpers paramétrés par n.

export interface BadgeText {
  name: string;
  description: string;
  conditionText: string;
}

export interface BadgeUnitLabels {
  session: string;
  box4: string;
  box5: string;
  days: string;
  discovered: string;
  box4plus: string;
}

export interface BadgeI18n {
  premierPas: BadgeText;
  premiereCase: BadgeText;
  premiereMaitrise: BadgeText;
  regulier: BadgeText;
  machine: BadgeText;
  exploration: BadgeText;
  table: (n: number) => BadgeText;
  genieMaths: BadgeText;
  veloce: BadgeText;
  perseverance: BadgeText;
  flammeEternelle: BadgeText;
  divPremiereMaitrise: BadgeText;
  divTable: (n: number) => BadgeText;
  divGenie: BadgeText;
  remPremiereMaitrise: BadgeText;
  remTable: (n: number) => BadgeText;
  remGenie: BadgeText;
  extPremiereMaitrise: BadgeText;
  extTable: (n: number) => BadgeText;
  extGenie: BadgeText;
  // Matière conjugaison (spec Verbito §7.2) : un badge par temps (3), un par
  // verbe irrégulier (7). La matière est fr-only — l'entrée `en` existe pour
  // que la table reste totale, elle n'est jamais affichée (les badges de
  // conjugaison sont masqués quand la langue d'interface est l'anglais).
  conjTense: (tense: ConjTense) => BadgeText;
  conjVerb: (verb: string) => BadgeText;
  conjGroup2: BadgeText;
  // Niveau 3 : la paire participe en -é / infinitif en -er.
  conjEOuEr: BadgeText;
  // Verbes irréguliers anglais (specs §16.9) : un badge par famille. Matière
  // masquée en anglais, l'entrée `en` n'est là que pour que la table reste
  // totale.
  irrFamily: (family: IrrFamily) => BadgeText;
  units: BadgeUnitLabels;
}

const fr: BadgeI18n = {
  premierPas: {
    name: 'Premier pas',
    description: 'Terminer la première séance',
    conditionText: 'Termine ta toute première séance.',
  },
  premiereCase: {
    name: 'Première case révélée',
    description: 'Une multiplication presque maîtrisée',
    conditionText:
      'Place ta toute première multiplication en boîte 4 — une case s’éclaircit sur ton image mystère !',
  },
  premiereMaitrise: {
    name: 'Première multiplication maîtrisée',
    description: 'Une multiplication au top niveau',
    conditionText:
      'Place ta toute première multiplication en boîte 5 — la case est complètement dévoilée !',
  },
  regulier: {
    name: 'Régularité',
    description: '7 jours consécutifs',
    conditionText: 'Joue 7 jours d’affilée sans en sauter un seul.',
  },
  machine: {
    name: 'Machine',
    description: '10 bonnes réponses de suite',
    conditionText:
      'Enchaîne 10 bonnes réponses de suite, sans aucune faute, dans une même séance.',
  },
  exploration: {
    name: 'Exploration',
    description: 'Avoir vu tous les faits',
    conditionText: 'Découvre toutes les multiplications du jeu.',
  },
  table: (n) => ({
    name: `Table de ${n}`,
    description: `Maîtriser la table de ${n}`,
    conditionText: `Place toutes les multiplications de la table de ${n} dans la boîte 4 ou 5.`,
  }),
  genieMaths: {
    name: 'Génie de la multiplication',
    description: 'Toutes les multiplications maîtrisées',
    conditionText: 'Place toutes les multiplications dans la boîte 5 (le top niveau !).',
  },
  veloce: {
    name: 'Véloce',
    description: '5 étoiles dorées de suite',
    conditionText:
      'Décroche 5 étoiles dorées d’affilée — une réponse rapide ET correcte à la suite, sans faute ni hésitation.',
  },
  perseverance: {
    name: 'Persévérance',
    description: 'Revenir après 3+ jours',
    conditionText: 'Reviens jouer après une pause de 3 jours ou plus. Le retour du champion !',
  },
  flammeEternelle: {
    name: 'Flamme éternelle',
    description: '30 jours consécutifs',
    conditionText: 'Joue 30 jours d’affilée. La grande flamme !',
  },
  divPremiereMaitrise: {
    name: 'Première division maîtrisée',
    description: 'Une division au top niveau',
    conditionText: 'Place ta toute première division en boîte 5.',
  },
  divTable: (n) => ({
    name: `Divisions par ${n}`,
    description: `Maîtriser les divisions par ${n}`,
    conditionText: `Place toutes les divisions par ${n} dans la boîte 4 ou 5.`,
  }),
  divGenie: {
    name: 'Maître de la division',
    description: 'Toutes les divisions en boîte 5',
    conditionText: 'Place toutes les divisions dans la boîte 5 (le top niveau !).',
  },
  remPremiereMaitrise: {
    name: 'Premier reste maîtrisé',
    description: 'Une division avec reste au top niveau',
    conditionText: 'Place ta toute première division avec reste en boîte 5.',
  },
  remTable: (n) => ({
    name: `Division avec reste par ${n}`,
    description: `Maîtriser les divisions avec reste par ${n}`,
    conditionText: `Place toutes les divisions avec reste par ${n} dans la boîte 4 ou 5.`,
  }),
  remGenie: {
    name: 'Grand maître de la division',
    description: 'Toutes les divisions avec reste en boîte 5',
    conditionText: 'Place toutes les divisions avec reste dans la boîte 5 (le top niveau !).',
  },
  extPremiereMaitrise: {
    name: 'Première grande table maîtrisée',
    description: 'Une case des grandes tables au top niveau',
    conditionText: 'Place ta toute première case des grandes tables en boîte 5.',
  },
  extTable: (n) => ({
    name: `Grande table de ${n}`,
    description: `Maîtriser ${n} × 20, ${n} × 30… jusqu'à ${n} × 90`,
    conditionText: `Place toutes les cases de ${n} fois des dizaines dans la boîte 4 ou 5.`,
  }),
  extGenie: {
    name: 'As des dizaines',
    description: 'Toutes les grandes tables en boîte 5',
    conditionText: 'Place toutes les cases des grandes tables dans la boîte 5 (le top niveau !).',
  },
  conjTense: (tense) => {
    const le = tenseFr(tense);
    return {
      name: `${le.charAt(0).toUpperCase()}${le.slice(1)}, c’est fait !`,
      description: `Maîtriser tout ${le}`,
      conditionText: `Place toutes les formes ${tenseFr(tense, 'de')} dans la boîte 4 ou 5.`,
    };
  },
  conjVerb: (verb) => ({
    name: `Le verbe « ${verb} »`,
    description: `Maîtriser le verbe ${verb}`,
    conditionText: `Place toutes les formes du verbe « ${verb} » dans la boîte 4 ou 5.`,
  }),
  conjGroup2: {
    name: 'Les verbes comme finir',
    description: 'Maîtriser le présent des verbes comme finir',
    conditionText: 'Place les 6 terminaisons des verbes comme finir dans la boîte 4 ou 5.',
  },
  conjEOuEr: {
    name: 'é ou er ?',
    description: 'Ne plus confondre « il a chanté » et « il va chanter »',
    conditionText: 'Place le participe en é et l’infinitif en er dans la boîte 4 ou 5.',
  },
  irrFamily: (family) => ({
    name: IRR_FAMILY_NAMES[family],
    description: `Maîtriser les verbes anglais « ${IRR_FAMILY_NAMES[family]} »`,
    conditionText: `Place tous les verbes anglais « ${IRR_FAMILY_NAMES[family]} » dans la boîte 4 ou 5.`,
  }),
  units: {
    session: 'séance',
    box4: 'en boîte 4',
    box5: 'en boîte 5',
    days: 'jours',
    discovered: 'découvertes',
    box4plus: 'en boîte 4+',
  },
};

const en: BadgeI18n = {
  premierPas: {
    name: 'First step',
    description: 'Finish your first session',
    conditionText: 'Finish your very first session.',
  },
  premiereCase: {
    name: 'First tile revealed',
    description: 'A multiplication almost mastered',
    conditionText:
      'Move your very first multiplication to box 4 — a tile clears up on your mystery picture!',
  },
  premiereMaitrise: {
    name: 'First multiplication mastered',
    description: 'A multiplication at the top level',
    conditionText:
      'Move your very first multiplication to box 5 — the tile is fully revealed!',
  },
  regulier: {
    name: 'Consistency',
    description: '7 days in a row',
    conditionText: 'Play 7 days in a row without skipping a single one.',
  },
  machine: {
    name: 'Machine',
    description: '10 correct answers in a row',
    conditionText: 'Get 10 correct answers in a row, with no mistakes, in a single session.',
  },
  exploration: {
    name: 'Exploration',
    description: 'See every fact',
    conditionText: 'Discover every multiplication in the game.',
  },
  table: (n) => ({
    name: `${n} times table`,
    description: `Master the ${n} times table`,
    conditionText: `Move every multiplication in the ${n} times table to box 4 or 5.`,
  }),
  genieMaths: {
    name: 'Multiplication genius',
    description: 'Every multiplication mastered',
    conditionText: 'Move every multiplication to box 5 (the top level!).',
  },
  veloce: {
    name: 'Speedy',
    description: '5 golden stars in a row',
    conditionText:
      'Earn 5 golden stars in a row — a fast AND correct answer each time, with no mistakes or hesitation.',
  },
  perseverance: {
    name: 'Perseverance',
    description: 'Come back after 3+ days',
    conditionText: 'Come back to play after a break of 3 days or more. The champion returns!',
  },
  flammeEternelle: {
    name: 'Eternal flame',
    description: '30 days in a row',
    conditionText: 'Play 30 days in a row. The great flame!',
  },
  divPremiereMaitrise: {
    name: 'First division mastered',
    description: 'A division at the top level',
    conditionText: 'Move your very first division to box 5.',
  },
  divTable: (n) => ({
    name: `Dividing by ${n}`,
    description: `Master dividing by ${n}`,
    conditionText: `Move every division by ${n} to box 4 or 5.`,
  }),
  divGenie: {
    name: 'Division master',
    description: 'Every division in box 5',
    conditionText: 'Move every division to box 5 (the top level!).',
  },
  remPremiereMaitrise: {
    name: 'First remainder mastered',
    description: 'A division with remainder at the top level',
    conditionText: 'Move your very first division with remainder to box 5.',
  },
  remTable: (n) => ({
    name: `Remainders when dividing by ${n}`,
    description: `Master dividing by ${n} with remainders`,
    conditionText: `Move every division with remainder by ${n} to box 4 or 5.`,
  }),
  remGenie: {
    name: 'Grand master of division',
    description: 'Every division with remainder in box 5',
    conditionText: 'Move every division with remainder to box 5 (the top level!).',
  },
  extPremiereMaitrise: {
    name: 'First big table mastered',
    description: 'A big tables square at the top level',
    conditionText: 'Move your very first big tables square to box 5.',
  },
  extTable: (n) => ({
    name: `Big ${n} times table`,
    description: `Master ${n} × 20, ${n} × 30… up to ${n} × 90`,
    conditionText: `Move every square of ${n} times tens to box 4 or 5.`,
  }),
  extGenie: {
    name: 'Ace of tens',
    description: 'Every big table in box 5',
    conditionText: 'Move every big tables square to box 5 (the top level!).',
  },
  conjTense: (tense) => ({
    name: `The ${TENSE_NAMES.en[tense]} tense, done!`,
    description: `Master the whole ${TENSE_NAMES.en[tense]} tense`,
    conditionText: `Move every ${TENSE_NAMES.en[tense]}-tense form to box 4 or 5.`,
  }),
  conjVerb: (verb) => ({
    name: `The verb “${verb}”`,
    description: `Master the verb ${verb}`,
    conditionText: `Move every form of the verb “${verb}” to box 4 or 5.`,
  }),
  conjGroup2: {
    name: 'Verbs like finir',
    description: 'Master the present tense of verbs like finir',
    conditionText: 'Move the 6 endings of verbs like finir to box 4 or 5.',
  },
  conjEOuEr: {
    name: 'é or er?',
    description: 'Tell “il a chanté” from “il va chanter”',
    conditionText: 'Move the -é participle and the -er infinitive to box 4 or 5.',
  },
  irrFamily: (family) => ({
    name: `Irregular verbs: ${family}`,
    description: `Master the “${family}” irregular verbs`,
    conditionText: `Move every “${family}” irregular verb to box 4 or 5.`,
  }),
  units: {
    session: 'session',
    box4: 'in box 4',
    box5: 'in box 5',
    days: 'days',
    discovered: 'discovered',
    box4plus: 'in box 4+',
  },
};

export const badgeI18n: Record<Lang, BadgeI18n> = { fr, en };

/** Traductions des badges pour la langue courante (consommateur hors-React). */
export function getBadgeI18n(): BadgeI18n {
  return pickStrings(badgeI18n);
}
