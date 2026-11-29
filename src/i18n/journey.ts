import { localeFor, useStrings, type Lang } from './lang';
import { localDate } from '../lib/utils';

// Strings de la page « Son parcours » de l'espace parent (ParentJourney) et de
// la carte qui l'ouvre. Noms de matière et formats de nombre : cf. i18n/parent.

// Formateurs construits une fois par langue : `toLocaleDateString` avec des
// options en construit un à chaque appel, et la page en formate des dizaines.
function formats(lang: Lang) {
  const day = new Intl.DateTimeFormat(localeFor(lang), { day: 'numeric', month: 'long', year: 'numeric' });
  const month = new Intl.DateTimeFormat(localeFor(lang), { month: 'long', year: 'numeric' });
  const axis = new Intl.DateTimeFormat(localeFor(lang), { month: 'short' });
  const axisYear = new Intl.DateTimeFormat(localeFor(lang), { month: 'short', year: '2-digit' });
  return {
    formatDay: (iso: string) => day.format(localDate(iso)),
    formatMonth: (m: string) => month.format(localDate(m)),
    // « avril – novembre 2026 », « novembre 2025 – mars 2026 », « novembre 2026 ».
    formatPeriod: (first: string, last: string) => month.formatRange(localDate(first), localDate(last)),
    // Sous l'axe : le mois court, avec l'année quand le parcours en change.
    formatAxisMonth: (m: string, withYear: boolean) => (withYear ? axisYear : axis).format(localDate(m)),
    from: (first: string, last: string) => `${first} → ${last}`,
  };
}

const fr = {
  ...formats('fr'),
  title: 'Son parcours',
  linkSub: (since: string) => `Depuis le ${since}, mois par mois`,
  intro: (name: string, since: string, sessions: number) =>
    `${name} a commencé le ${since}. ${sessions} séance${sessions > 1 ? 's' : ''} depuis.`,
  accuracyChart: 'Bonnes réponses',
  timeChart: "Temps d'une bonne réponse",
  accuracy: (value: string) => `${value} de bonnes réponses`,
  time: (value: string) => `${value} par bonne réponse`,
  monthValues: (month: string, values: string) => `${month}\u00a0: ${values}`,
  method:
    "Un point par mois, dès dix réponses. Le temps est la médiane\u00a0: une pause au milieu d'une question ne fait pas un mois lent.",
  reconstructed: (until: string | undefined) =>
    `${until ? `Avant le ${until}, les` : 'Les'} mois sont reconstitués à partir des dernières réponses que Tablito gardait pour chaque fait\u00a0: les débuts y paraissent un peu meilleurs qu'ils n'étaient.`,
  tooEarly: 'Pas encore assez de réponses pour un premier mois\u00a0: le parcours apparaît après quelques séances.',
  showNumbers: 'Voir les chiffres',
  month: 'Mois',
};

type Strings = typeof fr;

const en: Strings = {
  ...formats('en'),
  title: 'Progress over time',
  linkSub: (since: string) => `Since ${since}, month by month`,
  intro: (name: string, since: string, sessions: number) =>
    `${name} started on ${since}. ${sessions} session${sessions > 1 ? 's' : ''} since.`,
  accuracyChart: 'Correct answers',
  timeChart: 'Time per correct answer',
  accuracy: (value: string) => `${value} correct`,
  time: (value: string) => `${value} per correct answer`,
  monthValues: (month: string, values: string) => `${month}: ${values}`,
  method:
    'One point per month, from ten answers. The time is the median: a pause in the middle of a question does not make a slow month.',
  reconstructed: (until: string | undefined) =>
    `${until ? `Before ${until}, months` : 'Months'} are rebuilt from the last answers Tablito kept for each fact: the early months look a little better than they were.`,
  tooEarly: 'Not enough answers for a first month yet: the progress shows after a few sessions.',
  showNumbers: 'Show the numbers',
  month: 'Month',
};

export const journeyStrings = { fr, en };

export function useJourneyStrings(): Strings {
  return useStrings(journeyStrings);
}
