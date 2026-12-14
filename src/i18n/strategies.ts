import { pickStrings, useStrings, type Lang } from './lang';
import type { StrategyKind } from '../lib/strategies';

// Textes des stratégies de dérivation (titre, étapes de calcul, consigne). Les
// étapes sont de la notation mathématique (langue-neutre) ; seuls les titres et
// la consigne du × 5 (« On compte : » / "Count:") sont traduits. KEEP IN
// SYNC conceptuellement avec scripts/generate-tts.mjs (strategyText) qui énonce
// ces mêmes astuces à l'oral.

export interface StrategyTemplate {
  kind: StrategyKind;
  title: string;
  /** Les étapes du calcul, une par ligne : `n × 9 = …`, puis `= …`. */
  steps: (other: number, product: number) => string[];
  /** Consigne glissée après la première étape (× 5 : « On compte : 5 → 10 → … »). */
  aside?: (other: number) => string;
}

const fr: ReadonlyArray<readonly [number, StrategyTemplate]> = [
  [9, {
    kind: 'near-ten',
    title: '× 9, c’est comme × 10 mais on enlève une fois.',
    steps: (n, p) => [`${n} × 9 = ${n} × 10 − ${n}`, `= ${n * 10} − ${n}`, `= ${p}`],
  }],
  [5, {
    kind: 'skip-count',
    title: '× 5, c’est compter par 5.',
    steps: (n, p) => [`${n} × 5 = ${Array.from({ length: n }, () => '5').join(' + ')}`, `= ${p}`],
    aside: (n) => `On compte : ${Array.from({ length: n }, (_, i) => (i + 1) * 5).join(' → ')}`,
  }],
  [3, {
    kind: 'double-add',
    title: '× 3, c’est × 2 plus une fois.',
    steps: (n, p) => [`${n} × 3 = ${n} × 2 + ${n}`, `= ${n * 2} + ${n}`, `= ${p}`],
  }],
  [4, {
    kind: 'double-double',
    title: '× 4, c’est le double de × 2.',
    steps: (n, p) => [`${n} × 4 = (${n} × 2) × 2`, `= ${n * 2} × 2`, `= ${p}`],
  }],
  [6, {
    kind: 'five-plus-one',
    title: '× 6, c’est × 5 plus une fois.',
    steps: (n, p) => [`${n} × 6 = ${n} × 5 + ${n}`, `= ${n * 5} + ${n}`, `= ${p}`],
  }],
  [7, {
    kind: 'five-plus-two',
    title: '× 7, c’est × 5 plus × 2.',
    steps: (n, p) => [`${n} × 7 = ${n} × 5 + ${n} × 2`, `= ${n * 5} + ${n * 2}`, `= ${p}`],
  }],
  [8, {
    kind: 'double-double-double',
    title: '× 8, c’est doubler trois fois.',
    steps: (n, p) => [
      `${n} × 8 = ${n} × 2 × 2 × 2`,
      `= ${n * 2} × 2 × 2`,
      `= ${n * 4} × 2`,
      `= ${p}`,
    ],
  }],
];

const en: ReadonlyArray<readonly [number, StrategyTemplate]> = [
  [9, {
    kind: 'near-ten',
    title: '× 9 is like × 10, then take one away.',
    steps: (n, p) => [`${n} × 9 = ${n} × 10 − ${n}`, `= ${n * 10} − ${n}`, `= ${p}`],
  }],
  [5, {
    kind: 'skip-count',
    title: '× 5 is counting by 5s.',
    steps: (n, p) => [`${n} × 5 = ${Array.from({ length: n }, () => '5').join(' + ')}`, `= ${p}`],
    aside: (n) => `Count: ${Array.from({ length: n }, (_, i) => (i + 1) * 5).join(' → ')}`,
  }],
  [3, {
    kind: 'double-add',
    title: '× 3 is × 2 plus one more.',
    steps: (n, p) => [`${n} × 3 = ${n} × 2 + ${n}`, `= ${n * 2} + ${n}`, `= ${p}`],
  }],
  [4, {
    kind: 'double-double',
    title: '× 4 is double of × 2.',
    steps: (n, p) => [`${n} × 4 = (${n} × 2) × 2`, `= ${n * 2} × 2`, `= ${p}`],
  }],
  [6, {
    kind: 'five-plus-one',
    title: '× 6 is × 5 plus one more.',
    steps: (n, p) => [`${n} × 6 = ${n} × 5 + ${n}`, `= ${n * 5} + ${n}`, `= ${p}`],
  }],
  [7, {
    kind: 'five-plus-two',
    title: '× 7 is × 5 plus × 2.',
    steps: (n, p) => [`${n} × 7 = ${n} × 5 + ${n} × 2`, `= ${n * 5} + ${n * 2}`, `= ${p}`],
  }],
  [8, {
    kind: 'double-double-double',
    title: '× 8 is doubling three times.',
    steps: (n, p) => [
      `${n} × 8 = ${n} × 2 × 2 × 2`,
      `= ${n * 2} × 2 × 2`,
      `= ${n * 4} × 2`,
      `= ${p}`,
    ],
  }],
];

const strategyTemplates: Record<Lang, ReadonlyArray<readonly [number, StrategyTemplate]>> = {
  fr,
  en,
};

export function getStrategyTemplates(): ReadonlyArray<readonly [number, StrategyTemplate]> {
  return pickStrings(strategyTemplates);
}

// === Division : « pense à la multiplication » ===
interface DivisionStrategyText {
  title: string;
  intro: (dividend: number, divisor: number) => string;
  conclusion: (dividend: number, divisor: number, quotient: number) => string;
}

const divisionFr: DivisionStrategyText = {
  title: 'Pense à la multiplication',
  intro: (dividend, divisor) =>
    `${dividend} ÷ ${divisor}, c'est : ${divisor} fois combien font ${dividend} ?`,
  conclusion: (dividend, divisor, quotient) => `Donc ${dividend} ÷ ${divisor} = ${quotient}.`,
};

const divisionEn: DivisionStrategyText = {
  title: 'Think multiplication',
  intro: (dividend, divisor) =>
    `${dividend} ÷ ${divisor} means: ${divisor} times what makes ${dividend}?`,
  conclusion: (dividend, divisor, quotient) => `So ${dividend} ÷ ${divisor} = ${quotient}.`,
};

const divisionStrategyText: Record<Lang, DivisionStrategyText> = {
  fr: divisionFr,
  en: divisionEn,
};

export function getDivisionStrategyText(): DivisionStrategyText {
  return pickStrings(divisionStrategyText);
}

// === Niveau 3 : « cherche le multiple juste en dessous » (specs §12.4) ===
interface RemainderStrategyText {
  title: string;
  intro: (dividend: number, divisor: number) => string;
  // Égalité euclidienne en conclusion — la forme que l'enfant retrouvera en
  // CM1 : « 45 = 7 × 6 + 3. Donc 45 ÷ 7 = 6, reste 3. »
  conclusion: (dividend: number, divisor: number, quotient: number, remainder: number) => string;
}

const remainderFr: RemainderStrategyText = {
  title: 'Cherche le multiple juste en dessous',
  intro: (dividend, divisor) =>
    `${dividend} ÷ ${divisor}, c'est : ${divisor} fois combien font presque ${dividend}, sans dépasser ?`,
  conclusion: (dividend, divisor, quotient, remainder) =>
    remainder === 0
      ? `${dividend} = ${divisor} × ${quotient} tout juste. Donc ${dividend} ÷ ${divisor} = ${quotient}, ça tombe juste !`
      : `${dividend} = ${divisor} × ${quotient} + ${remainder}. Donc ${dividend} ÷ ${divisor} = ${quotient}, reste ${remainder}.`,
};

const remainderEn: RemainderStrategyText = {
  title: 'Find the multiple just below',
  intro: (dividend, divisor) =>
    `${dividend} ÷ ${divisor} means: ${divisor} times what makes almost ${dividend}, without going over?`,
  conclusion: (dividend, divisor, quotient, remainder) =>
    remainder === 0
      ? `${dividend} = ${divisor} × ${quotient} exactly. So ${dividend} ÷ ${divisor} = ${quotient}, no remainder!`
      : `${dividend} = ${divisor} × ${quotient} + ${remainder}. So ${dividend} ÷ ${divisor} = ${quotient}, remainder ${remainder}.`,
};

const remainderStrategyText: Record<Lang, RemainderStrategyText> = {
  fr: remainderFr,
  en: remainderEn,
};

export function getRemainderStrategyText(): RemainderStrategyText {
  return pickStrings(remainderStrategyText);
}

// === Niveau 4 : « pense en dizaines » (specs §12bis.4) ===
type ExtendedLine = (factor: number, tens: number, product: number) => string;
interface ExtendedStrategyLines {
  intro: ExtendedLine;
  pivot: ExtendedLine;
  conclusion: ExtendedLine;
}
interface ExtendedStrategyText {
  title: string;
  mult: ExtendedStrategyLines;
  div: ExtendedStrategyLines;
}

const extendedFr: ExtendedStrategyText = {
  title: 'Pense en dizaines',
  mult: {
    intro: (_f, tens) => `${tens * 10}, c'est ${tens} dizaines.`,
    pivot: (factor, tens) => `${factor} × ${tens} dizaines = ${factor * tens} dizaines`,
    conclusion: (factor, tens, product) =>
      `${factor * tens} dizaines, c'est ${product}. Donc ${factor} × ${tens * 10} = ${product}.`,
  },
  div: {
    intro: (factor, tens, product) => `${product}, c'est ${factor * tens} dizaines.`,
    pivot: (factor, tens) => `${factor * tens} dizaines ÷ ${factor} = ${tens} dizaines`,
    conclusion: (factor, tens, product) =>
      `${tens} dizaines, c'est ${tens * 10}. Donc ${product} ÷ ${factor} = ${tens * 10}.`,
  },
};

const extendedEn: ExtendedStrategyText = {
  title: 'Think in tens',
  mult: {
    intro: (_f, tens) => `${tens * 10} is ${tens} tens.`,
    pivot: (factor, tens) => `${factor} × ${tens} tens = ${factor * tens} tens`,
    conclusion: (factor, tens, product) =>
      `${factor * tens} tens is ${product}. So ${factor} × ${tens * 10} = ${product}.`,
  },
  div: {
    intro: (factor, tens, product) => `${product} is ${factor * tens} tens.`,
    pivot: (factor, tens) => `${factor * tens} tens ÷ ${factor} = ${tens} tens`,
    conclusion: (factor, tens, product) =>
      `${tens} tens is ${tens * 10}. So ${product} ÷ ${factor} = ${tens * 10}.`,
  },
};

const extendedStrategyText: Record<Lang, ExtendedStrategyText> = { fr: extendedFr, en: extendedEn };

export function getExtendedStrategyText(): ExtendedStrategyText {
  return pickStrings(extendedStrategyText);
}

// === Strings d'UI des cartes d'astuce (StrategyHint / DivisionStrategyHint) ===
interface StrategyHintStrings {
  eyebrowMult: (label: string) => string;
  eyebrowDiv: string;
  tenRecall: string;
  missingFactorAria: string;
}

const hintFr: StrategyHintStrings = {
  eyebrowMult: (label) => `L'astuce du ${label}`,
  eyebrowDiv: "L'astuce",
  tenRecall:
    "Rappel : pour × 10, les chiffres glissent d'une place vers la gauche et un 0 prend la place des unités.",
  missingFactorAria: 'le nombre à trouver',
};

const hintEn: StrategyHintStrings = {
  eyebrowMult: (label) => `The ${label} trick`,
  eyebrowDiv: 'The trick',
  tenRecall:
    'Reminder: for × 10, the digits shift one place to the left and a 0 takes the units place.',
  missingFactorAria: 'the number to find',
};

const strategyHintStrings: Record<Lang, StrategyHintStrings> = { fr: hintFr, en: hintEn };

export function useStrategyHintStrings(): StrategyHintStrings {
  return useStrings(strategyHintStrings);
}
