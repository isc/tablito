import type { Lang } from '../i18n/lang';
import { parseSpokenAnswer } from './parseSpokenNumber';
import { normalizeSpokenText } from './spokenNumber';

// Réponse parlée du niveau 4 (specs §12bis.5) : un nombre de dizaines entières
// jusqu'à 810. Le parseur des niveaux 1 à 3 s'arrête à 100, et le garde ainsi
// (au-delà, tout ce qu'il lirait serait un écho ou une phrase fusionnée). Ici
// on ajoute les centaines, dites en mots (« cinq cent soixante », « five
// hundred and sixty ») ou transcrites en chiffres (« 560 »), et on lui rend
// la main pour tout le reste.

interface LargeGrammar {
  hundred: RegExp;
  // Seul devant « cent » : « cent vingt » ; « a hundred and twenty ».
  bareHundred: RegExp;
  // Ce qui suit le dernier marqueur d'égalité est la réponse.
  equality: RegExp;
  // Un opérateur sans égalité : l'écho de la question, pas une réponse.
  operator: RegExp;
  filler: RegExp;
}

const GRAMMAR: Record<Lang, LargeGrammar> = {
  fr: {
    hundred: /^cents?$/,
    bareHundred: /^$/,
    equality: /(?:^|\s)(?:egale?s?|egalent|font|fait|donne|vaut|c est)(?=\s|$)/g,
    operator: /(?:^|\s)(?:fois|x|divise|divises|sur)(?=\s|$)/,
    filler: /^(?:et|euh)$/,
  },
  en: {
    hundred: /^hundreds?$/,
    bareHundred: /^(?:a|one)$/,
    equality: /(?:^|\s)(?:equals?|is|makes?)(?=\s|$)/g,
    operator: /(?:^|\s)(?:times|x|divided|over)(?=\s|$)/,
    filler: /^(?:and|um|uh)$/,
  },
};

export function parseSpokenLargeNumber(input: string, lang: Lang): number | null {
  const g = GRAMMAR[lang];
  let s = normalizeSpokenText(input);
  let lastEnd = -1;
  for (const m of s.matchAll(g.equality)) lastEnd = (m.index ?? 0) + m[0].length;
  if (lastEnd >= 0) s = s.slice(lastEnd).trim();
  else if (g.operator.test(s)) return null;

  const tokens = s.split(' ').filter((t) => t && !g.filler.test(t));
  if (tokens.length === 0) return null;

  // « 560 », seul ou en fin de phrase (« euh 560 »).
  const last = tokens[tokens.length - 1];
  if (/^\d{3}$/.test(last)) return parseInt(last, 10);

  const at = tokens.findLastIndex((t) => g.hundred.test(t));
  if (at >= 0) {
    const head = tokens[at - 1];
    let hundreds: number | null = 1;
    if (head !== undefined && !g.bareHundred.test(head)) hundreds = parseSpokenAnswer(head, lang);
    const tail = tokens.slice(at + 1).join(' ');
    const rest = tail ? parseSpokenAnswer(tail, lang) : 0;
    if (hundreds === null || hundreds < 1 || hundreds > 9) return null;
    if (rest === null || rest > 99) return null;
    return hundreds * 100 + rest;
  }

  return parseSpokenAnswer(input, lang);
}
