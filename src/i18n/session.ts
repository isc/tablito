import { useStrings } from './lang';

// Strings des écrans de séance : SessionScreen, FeedbackOverlay et NumPad.
// Même pattern que voice.ts : un dico `fr` source, un `en` contraint à la
// même forme, et un hook `useXStrings()` par domaine.

// === SessionScreen ===

interface SessionStrings {
  new: string;
  next: string;
  gotIt: string;
  // « <a> × <b>, c'est <b> + <b> + … = <product> » (texte autour des opérandes).
  isShort: string;
  // Commutativité : « <b> × <a>, c'est pareil ! »
  sameThing: string;
  // « C'est aussi <product> »
  alsoEquals: string;
  littleTrick: string;
  // « On partage <dividend> en <divisor> lots égaux — combien dans chaque ? »
  shareInto: (dividend: number, divisor: number) => string;
  // Niveau 3 : « Dans <dividend>, combien de fois <divisor> ? … »
  remIntro: (dividend: number, divisor: number) => string;
  // Niveau 4 : « 7 rangées de 8 barres de dix : 56 dizaines. »
  extIntro: (factor: number, tens: number) => string;
  // Libellés des deux étapes de saisie (specs §12.5).
  howManyTimes: string;
  whatRemains: string;
  // « reste » dans la formule affichée (« = 6, reste ? »).
  remainderWord: string;
  // Seconde chance après une erreur de signe (specs §11.6) : « 9 × 3 = 27,
  // mais ici c'est 9 ÷ 3 ».
  signSlipTitle: string;
  signSlip: (dividend: number, divisor: number) => string;
  useMic: string;
  // Arrêter la séance en cours (specs §3.2) : le ×, puis sa confirmation.
  quitLabel: string;
  quitTitle: string;
  quitBody: string;
  quitContinue: string;
  quitStop: string;
}

const sessionFr: SessionStrings = {
  new: 'Nouveau\u00a0!',
  next: 'Suivant →',
  gotIt: "J'ai compris\u00a0!",
  isShort: "c'est",
  sameThing: ", c'est pareil\u00a0!",
  alsoEquals: "C'est aussi",
  littleTrick: "Une petite astuce pour s'en souvenir\u00a0!",
  shareInto: (dividend, divisor) =>
    `On partage ${dividend} en ${divisor} lots égaux — combien dans chaque\u00a0?`,
  remIntro: (dividend, divisor) =>
    `Dans ${dividend}, combien de fois ${divisor} ? Les points qui ne remplissent pas une rangée, c'est le reste.`,
  extIntro: (factor, tens) =>
    `${factor} rangées de ${tens} barres de dix\u00a0: ça fait ${factor * tens} dizaines.`,
  howManyTimes: 'Combien de fois ?',
  whatRemains: 'Il reste combien ?',
  remainderWord: 'reste',
  signSlipTitle: 'Attention au signe\u00a0!',
  signSlip: (dividend, divisor) =>
    `${dividend} × ${divisor} = ${dividend * divisor}, mais ici c'est une division\u00a0: ${dividend} ÷ ${divisor}.`,
  useMic: 'Utiliser le micro',
  quitLabel: 'Arrêter la séance',
  quitTitle: 'Arrêter la séance\u00a0?',
  quitBody: 'Tes réponses sont gardées. Une séance arrêtée ne compte pas dans ta série.',
  quitContinue: 'Continuer',
  quitStop: 'Arrêter',
};

const sessionEn: SessionStrings = {
  new: 'New!',
  next: 'Next →',
  gotIt: 'Got it!',
  isShort: 'is',
  sameThing: ', it’s the same!',
  alsoEquals: "It's also",
  littleTrick: 'A little trick to remember it!',
  shareInto: (dividend, divisor) =>
    `We share ${dividend} into ${divisor} equal groups — how many in each?`,
  remIntro: (dividend, divisor) =>
    `How many times does ${divisor} fit into ${dividend}? The dots that don't fill a row are the remainder.`,
  extIntro: (factor, tens) => `${factor} rows of ${tens} ten-rods: that makes ${factor * tens} tens.`,
  howManyTimes: 'How many times?',
  whatRemains: "What's left over?",
  remainderWord: 'r',
  signSlipTitle: 'Watch the sign!',
  signSlip: (dividend, divisor) =>
    `${dividend} × ${divisor} = ${dividend * divisor}, but this one is a division: ${dividend} ÷ ${divisor}.`,
  useMic: 'Use the mic',
  quitLabel: 'Stop the session',
  quitTitle: 'Stop the session?',
  quitBody: "Your answers are saved. A stopped session doesn't count toward your streak.",
  quitContinue: 'Keep going',
  quitStop: 'Stop',
};

export const sessionStrings = { fr: sessionFr, en: sessionEn };

export function useSessionStrings(): SessionStrings {
  return useStrings(sessionStrings);
}

// === FeedbackOverlay ===

interface FeedbackOverlayStrings {
  correctMessages: string[];
  incorrectMessages: string[];
  // « Tu as répondu <valeur> » (le nombre est rendu à part, en gras).
  youAnswered: string;
  gotIt: string;
  // Eyebrow de la grille (multiplication) : « <a> rangées de <b> ».
  rowsOf: (a: number, b: number) => string;
  // Niveau 3 : « 6, reste 3 » — réponse composée affichée (bonne ou saisie).
  remAnswer: (quotient: number, remainder: number) => string;
  // Eyebrow de la grille (niveau 3) : « 7 × 6 + 3 » (ou « 7 × 6 » si reste 0).
  remEyebrow: (divisor: number, quotient: number, remainder: number) => string;
  // Niveau 3, bon quotient mais mauvais reste : seul l'écart est ré-expliqué,
  // « 7 × 6 = 42 : il manque 3 pour arriver à 45 ».
  remGap: (divisor: number, quotient: number, remainder: number) => string;
  // Niveau 4, eyebrow des barres de dix : « 7 × 8 dizaines = 56 dizaines ».
  extEyebrow: (factor: number, tens: number) => string;
}

const feedbackFr: FeedbackOverlayStrings = {
  correctMessages: [
    'Super !',
    'Bravo !',
    'Génial !',
    'Bien joué !',
    'Excellent !',
    'Parfait !',
    'Trop fort !',
  ],
  incorrectMessages: ['Presque !', 'Pas tout à fait…'],
  youAnswered: 'Tu as répondu',
  gotIt: "J'ai compris",
  rowsOf: (a, b) => `${a} rangée${a > 1 ? 's' : ''} de ${b}`,
  remAnswer: (quotient, remainder) =>
    remainder === 0 ? `${quotient}, reste 0` : `${quotient}, reste ${remainder}`,
  remEyebrow: (divisor, quotient, remainder) =>
    remainder === 0 ? `${divisor} × ${quotient}` : `${divisor} × ${quotient} + ${remainder}`,
  remGap: (divisor, quotient, remainder) => {
    const product = divisor * quotient;
    return remainder === 0
      ? `${divisor} × ${quotient} = ${product} : ça tombe juste, il ne reste rien.`
      : `${divisor} × ${quotient} = ${product} : il manque ${remainder} pour arriver à ${product + remainder}.`;
  },
  extEyebrow: (factor, tens) => `${factor} × ${tens} dizaines = ${factor * tens} dizaines`,
};

const feedbackEn: FeedbackOverlayStrings = {
  correctMessages: [
    'Great!',
    'Well done!',
    'Awesome!',
    'Nice!',
    'Excellent!',
    'Perfect!',
    'Super strong!',
  ],
  incorrectMessages: ['Almost!', 'Not quite…'],
  youAnswered: 'You answered',
  gotIt: 'Got it',
  rowsOf: (a, b) => `${a} row${a > 1 ? 's' : ''} of ${b}`,
  remAnswer: (quotient, remainder) => `${quotient} r ${remainder}`,
  remEyebrow: (divisor, quotient, remainder) =>
    remainder === 0 ? `${divisor} × ${quotient}` : `${divisor} × ${quotient} + ${remainder}`,
  remGap: (divisor, quotient, remainder) => {
    const product = divisor * quotient;
    return remainder === 0
      ? `${divisor} × ${quotient} = ${product}: it goes in exactly, nothing is left.`
      : `${divisor} × ${quotient} = ${product}: ${remainder} more to get to ${product + remainder}.`;
  },
  extEyebrow: (factor, tens) => `${factor} × ${tens} tens = ${factor * tens} tens`,
};

export const feedbackOverlayStrings = { fr: feedbackFr, en: feedbackEn };

export function useFeedbackOverlayStrings(): FeedbackOverlayStrings {
  return useStrings(feedbackOverlayStrings);
}

// === NumPad ===

interface NumPadStrings {
  backspace: string;
  submit: string;
}

const numPadFr: NumPadStrings = {
  backspace: 'Effacer',
  submit: 'Valider',
};

const numPadEn: NumPadStrings = {
  backspace: 'Delete',
  submit: 'Submit',
};

export const numPadStrings = { fr: numPadFr, en: numPadEn };

export function useNumPadStrings(): NumPadStrings {
  return useStrings(numPadStrings);
}
