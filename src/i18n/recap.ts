import { formatList, useStrings, type Lang } from './lang';

interface Strings {
  title: string;
  message: (name: string) => string;
  milestoneDivTitle: string;
  milestoneMultTitle: string;
  milestoneDivSubtitle: string;
  milestoneMultSubtitle: string;
  // Niveau 3 : carte de déblocage (fin du niveau 2) et jalon ultime (les 64
  // zones en boîte 5, badge Grand maître de la division).
  milestoneRemUnlockTitle: string;
  milestoneRemUnlockSubtitle: string;
  milestoneRemTitle: string;
  milestoneRemSubtitle: string;
  // Niveau 4 : carte de déblocage (fin du niveau 3) et jalon de complétion.
  milestoneExtUnlockTitle: string;
  milestoneExtUnlockSubtitle: string;
  milestoneExtTitle: string;
  milestoneExtSubtitle: string;
  tableCompleteExtTitle: (tables: number[]) => string;
  tableCompleteExtSubtitle: string;
  extended: string;
  tableCompleteDivTitle: (tables: number[]) => string;
  tableCompleteMultTitle: (tables: number[]) => string;
  tableCompleteRemTitle: (tables: number[]) => string;
  tableCompleteDivSubtitle: string;
  tableCompleteMultSubtitle: string;
  tableCompleteRemSubtitle: string;
  freezeUsedTitle: string;
  freezeUsedSubtitle: (streak: number) => string;
  freezeEarnedTitle: string;
  freezeEarnedSubtitle: string;
  imageChangedTeaser: string;
  imageChangedCta: string;
  progressEyebrow: string;
  multiplications: string;
  divisions: string;
  remainders: string;
  // Matière conjugaison : nom affiché dans la jauge « Tu connais X / Y … ».
  // Entrée `en` pour garder la table totale ; jamais rendue (matière fr-only).
  conjugations: string;
  // Verbes irréguliers anglais (specs §16) — jamais rendu en anglais.
  irregularVerbs: string;
  newBadgeEyebrow: string;
  seeImage: string;
  finish: string;
}

const fr: Strings = {
  title: 'Séance terminée !',
  message: (name) => `Bravo ${name}, tu as bien travaillé.`,
  milestoneDivTitle: 'Tu maîtrises toutes les divisions !',
  milestoneMultTitle: 'Tu débloques les divisions !',
  milestoneDivSubtitle:
    "Tu as révélé toute l'image des divisions — les 64 divisions sont en boîte 5. Un énorme accomplissement. Bravo !",
  milestoneMultSubtitle:
    "Tu connais toutes tes tables ! Tu vas maintenant les réviser autrement : en divisions (comme 56 ÷ 7). Une nouvelle image mystère t'attend.",
  milestoneRemUnlockTitle: 'Tu débloques la division avec reste !',
  milestoneRemUnlockSubtitle:
    "Tu connais toutes tes divisions ! Prochain défi : quand ça ne tombe pas juste (comme 45 ÷ 7 = 6, reste 3). Une nouvelle image mystère t'attend.",
  milestoneRemTitle: 'Tu maîtrises la division avec reste !',
  milestoneRemSubtitle:
    "Tu as révélé toute l'image des divisions avec reste — les 64 cases sont en boîte 5. Le sommet de la division. Bravo !",
  milestoneExtUnlockTitle: 'Tu débloques les grandes tables\u00a0!',
  milestoneExtUnlockSubtitle:
    "Tu sais diviser, même quand ça ne tombe pas juste\u00a0! Prochain défi\u00a0: tes tables avec des dizaines (comme 7 × 80 = 560). Une nouvelle image mystère t'attend.",
  milestoneExtTitle: 'Tu maîtrises les grandes tables\u00a0!',
  milestoneExtSubtitle:
    "Tu as révélé toute l'image des grandes tables — les 64 cases sont en boîte 5. Tu es prêt pour les opérations posées. Bravo\u00a0!",
  tableCompleteExtTitle: (tables) =>
    `Tu as maîtrisé les grandes tables de ${formatList(tables, 'fr')}\u00a0!`,
  tableCompleteExtSubtitle: 'Toutes ces cases sont en boîte 5.',
  extended: 'grandes tables',
  tableCompleteDivTitle: (tables) =>
    `Tu as maîtrisé les divisions par ${formatList(tables, 'fr')} !`,
  tableCompleteMultTitle: (tables) =>
    tables.length === 1
      ? `Tu as maîtrisé la table de ${tables[0]} !`
      : `Tu as maîtrisé les tables de ${formatList(tables, 'fr')} !`,
  tableCompleteRemTitle: (tables) =>
    `Tu as maîtrisé les divisions avec reste par ${formatList(tables, 'fr')} !`,
  tableCompleteDivSubtitle: 'Toutes ces divisions sont en boîte 5.',
  tableCompleteMultSubtitle: 'Toutes les multiplications sont en boîte 5.',
  tableCompleteRemSubtitle: 'Toutes ces divisions avec reste sont en boîte 5.',
  freezeUsedTitle: 'Ton gel a sauvé ta série !',
  freezeUsedSubtitle: (streak) =>
    `Tu n'as pas joué hier, mais ta série de ${streak} ${streak > 1 ? 'jours' : 'jour'} continue.`,
  freezeEarnedTitle: 'Tu as gagné un gel de série !',
  // Rappelle le palier : un gel se gagne en jouant, jamais grâce à un jour
  // protégé par un gel (feedback du 21/09/2026, cf. lib/streak).
  freezeEarnedSubtitle:
    'Tu as joué 7 jours de suite ! Il te protégera la prochaine fois que tu manqueras un jour.',
  imageChangedTeaser: 'Ton image a changé !',
  imageChangedCta: 'Viens la voir →',
  progressEyebrow: 'Tu connais',
  multiplications: 'multiplications',
  divisions: 'divisions',
  remainders: 'divisions avec reste',
  conjugations: 'formes verbales',
  irregularVerbs: 'verbes anglais',
  newBadgeEyebrow: 'Nouveau badge',
  seeImage: 'Voir mon image →',
  finish: 'À demain !',
};

const en: Strings = {
  title: 'Session complete!',
  message: (name) => `Well done ${name}, great work.`,
  milestoneExtUnlockTitle: "You've unlocked the big tables!",
  milestoneExtUnlockSubtitle:
    "You can divide, even when it doesn't come out even! Next challenge: your tables with tens (like 7 × 80 = 560). A new mystery picture is waiting for you.",
  milestoneExtTitle: "You've mastered the big tables!",
  milestoneExtSubtitle:
    "You've revealed the whole big tables picture — all 64 squares are in box 5. You're ready for written multiplication and long division. Well done!",
  tableCompleteExtTitle: (tables) => `You've mastered the big ${formatList(tables, 'en')} times tables!`,
  tableCompleteExtSubtitle: 'All of these squares are in box 5.',
  extended: 'big tables',
  milestoneDivTitle: "You've mastered every division!",
  milestoneMultTitle: "You've unlocked division!",
  milestoneDivSubtitle:
    "You've revealed the whole division picture — all 64 divisions are in box 5. A huge achievement. Well done!",
  milestoneMultSubtitle:
    "You know all your times tables! Now you'll review them a new way: as division (like 56 ÷ 7). A new mystery picture is waiting for you.",
  milestoneRemUnlockTitle: "You've unlocked division with remainders!",
  milestoneRemUnlockSubtitle:
    "You know all your divisions! Next challenge: when it doesn't come out even (like 45 ÷ 7 = 6 r 3). A new mystery picture is waiting for you.",
  milestoneRemTitle: "You've mastered division with remainders!",
  milestoneRemSubtitle:
    "You've revealed the whole remainders picture — all 64 squares are in box 5. The summit of division. Well done!",
  tableCompleteDivTitle: (tables) =>
    `You've mastered dividing by ${formatList(tables, 'en')}!`,
  tableCompleteMultTitle: (tables) =>
    tables.length === 1
      ? `You've mastered the ${tables[0]} times table!`
      : `You've mastered the ${formatList(tables, 'en')} times tables!`,
  tableCompleteRemTitle: (tables) =>
    `You've mastered dividing by ${formatList(tables, 'en')} with remainders!`,
  tableCompleteDivSubtitle: 'All of these divisions are in box 5.',
  tableCompleteMultSubtitle: 'Every multiplication is in box 5.',
  tableCompleteRemSubtitle: 'All of these divisions with remainder are in box 5.',
  freezeUsedTitle: 'Your freeze saved your streak!',
  freezeUsedSubtitle: (streak) =>
    `You didn't play yesterday, but your ${streak}-day streak keeps going.`,
  freezeEarnedTitle: 'You earned a streak freeze!',
  freezeEarnedSubtitle: 'You played 7 days in a row! It will protect you next time you miss a day.',
  imageChangedTeaser: 'Your picture changed!',
  imageChangedCta: 'Come see it →',
  progressEyebrow: 'You know',
  multiplications: 'multiplications',
  divisions: 'divisions',
  remainders: 'divisions with remainder',
  conjugations: 'verb forms',
  irregularVerbs: 'English verbs',
  newBadgeEyebrow: 'New badge',
  seeImage: 'See my picture →',
  finish: 'See you tomorrow!',
};

export const recapStrings: Record<Lang, Strings> = { fr, en };

export function useRecapStrings(): Strings {
  return useStrings(recapStrings);
}
