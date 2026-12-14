import type { BoxLevel } from '../types';
import { conjFactDef, isConjSimpleTense, type ConjFactDef } from './conjugationFacts';

// === Interférences de la conjugaison (spec Verbito §3.4) ===
//
// Transposition directe du principe Tablito (Dotan & Zviran-Ginat 2022, cf.
// lib/similarity.ts) : deux faits trop proches ne cohabitent jamais dans une
// même série tant qu'ils ne sont pas consolidés, et leurs INTRODUCTIONS sont
// espacées d'au moins 48 h. La différence avec la multiplication, c'est que la
// similarité n'est pas calculable (pas d'opérandes partagés) : elle est
// énumérée, parce que les confusions de la conjugaison sont connues et peu
// nombreuses.

/** Boîte à partir de laquelle un fait est considéré consolidé (§3.4). */
export const CONJ_CONSOLIDATED_BOX: BoxLevel = 3;

/** Espacement minimal entre deux introductions de faits en interférence. */
export const CONJ_INTRO_SPACING_DAYS = 2;

/**
 * Groupes de confusion énumérés (§3.4). Tous les membres d'un groupe sont en
 * interférence deux à deux.
 *
 * - les quatre monosyllabes en -ont : sont / ont / vont / font. Leur air de
 *   famille (ils → -nt) est présenté comme une régularité APRÈS maîtrise
 *   individuelle, jamais avant ;
 * - tu es / il est ;
 * - niveau 2 : peux / peut / veux / veut, quatre monosyllabes en -eu dont deux
 *   homophones par verbe ; peuvent / veulent ; prends / prend et finis / finit,
 *   homophones comme tu es / il est ; les radicaux du futur à double consonne ou
 *   en -dr : pourr- / voudr- / verr- / viendr- ;
 * - niveau 3 : fini / finis / finit ; fait / fais et dit / dis, le participe
 *   contre le présent qui s'entend pareil ; dit / écrit / pris / mis, quatre
 *   participes en [i] dont la lettre muette est un t ou un s ; été / ét-, le
 *   participe contre le radical de l'imparfait. Un fait peut appartenir à
 *   plusieurs groupes (dit) ;
 * - le groupe vous → -ez est traité à part (cf. `ezRole`) : il oppose trois
 *   formes à une RÈGLE, pas trois clés à trois clés.
 */
export const CONJ_INTERFERENCE_GROUPS: readonly (readonly string[])[] = [
  ['pres-etre-ils', 'pres-avoir-ils', 'pres-aller-ils', 'pres-faire-ils'],
  ['pres-etre-tu', 'pres-etre-il'],
  ['pres-pouvoir-jetu', 'pres-pouvoir-il', 'pres-vouloir-jetu', 'pres-vouloir-il'],
  ['pres-pouvoir-ils', 'pres-vouloir-ils'],
  ['pres-prendre-jetu', 'pres-prendre-il'],
  ['pres-g2-tu', 'pres-g2-il'],
  ['fut-pouvoir', 'fut-vouloir', 'fut-voir', 'fut-venir'],
  ['pc-g2', 'pres-g2-je'],
  ['pc-g2', 'pres-g2-tu'],
  ['pc-g2', 'pres-g2-il'],
  ['pc-faire', 'pres-faire-jetu'],
  ['pc-dire', 'pres-dire-jetu'],
  ['pc-dire', 'pc-ecrire', 'pc-prendre', 'pc-mettre'],
  ['pc-etre', 'imp-etre'],
];

/**
 * Les paires de contraste (§3.4) : futur -ai / imparfait -ais à la 1re personne,
 * l'interférence inter-temps majeure, et au niveau 3 le participe en -é contre
 * l'infinitif en -er. Traitées à part car leur statut s'INVERSE avec la
 * consolidation : proscrites en phase d'apprentissage, puis délibérément
 * entrelacées une fois les deux faits en boîte ≥ 3 — c'est l'entrelacement qui
 * construit la discrimination (Rohrer & Taylor 2007).
 */
export const CONJ_E_ER_PAIR: readonly [string, string] = ['pc-g1', 'pc-inf'];

export const CONJ_CONTRAST_PAIRS: readonly (readonly [string, string])[] = [['fut-je', 'imp-je'], CONJ_E_ER_PAIR];

/**
 * Rôle d'un fait vis-à-vis de la règle « vous → -ez » :
 * - 'regular'   : le fait porte bien la marque -ez (vous chantez, vous avez,
 *                 vous irez, vous finissez…) ;
 * - 'exception' : le fait est une des trois formes qui violent la règle
 *                 (vous êtes, vous faites, vous dites) ;
 * - 'none'      : le fait ne concerne pas la 2e personne du pluriel, ou porte
 *                 une autre marque (l'imparfait -iez, qui n'entre pas dans le
 *                 conflit : c'est une marque distincte).
 */
export function ezRole(def: ConjFactDef): 'regular' | 'exception' | 'none' {
  // Un participe ne porte pas de marque de personne (« vous avez fait »).
  if (!def.persons.includes('vous') || !isConjSimpleTense(def.tense)) return 'none';
  if (def.kind === 'ending') return def.ending === 'ez' || def.ending === 'issez' ? 'regular' : 'none';
  if (def.kind === 'stem') return 'regular'; // radical + terminaison régulière -ez
  const mark = def.segment?.[1] ?? '';
  if (mark === 'ez') return 'regular';
  return 'exception';
}

/** Pour chaque fait, ceux qui partagent un groupe avec lui. */
const CONFUSABLE_WITH = new Map<string, Set<string>>();
for (const group of CONJ_INTERFERENCE_GROUPS) {
  for (const key of group) {
    const others = CONFUSABLE_WITH.get(key) ?? new Set<string>();
    for (const other of group) if (other !== key) others.add(other);
    CONFUSABLE_WITH.set(key, others);
  }
}

/**
 * Les deux faits sont-ils en interférence ? Prédicat symétrique, faux sur un
 * fait avec lui-même (une question ne s'auto-interfère pas).
 */
export function conjFactsInterfere(a: ConjFactDef, b: ConjFactDef): boolean {
  if (a.key === b.key) return false;

  if (CONFUSABLE_WITH.get(a.key)?.has(b.key)) return true;

  const roleA = ezRole(a);
  const roleB = ezRole(b);
  // Une exception contre la règle, ou deux exceptions entre elles (faites /
  // dites sont confusibles l'une avec l'autre autant qu'avec -ez).
  if (roleA === 'exception' && roleB !== 'none') return true;
  if (roleB === 'exception' && roleA !== 'none') return true;

  return isConjContrastPair(a, b);
}

/** Variante par clés, pour les appelants qui n'ont que l'état Leitner. */
export function conjKeysInterfere(a: string, b: string): boolean {
  const defA = conjFactDef(a);
  const defB = conjFactDef(b);
  if (!defA || !defB) return false;
  return conjFactsInterfere(defA, defB);
}

/** Une paire de contraste (§3.4), dans un sens ou dans l'autre. */
export function isConjContrastPair(a: { key: string }, b: { key: string }): boolean {
  return CONJ_CONTRAST_PAIRS.some(([x, y]) => (a.key === x && b.key === y) || (a.key === y && b.key === x));
}

/**
 * Deux faits peuvent-ils cohabiter dans une même séance ?
 *
 * Non tant qu'ils sont en interférence ET qu'au moins l'un des deux n'est pas
 * consolidé (boîte < 3). Une fois les deux consolidés, la cohabitation devient
 * souhaitable : c'est la phase d'entrelacement délibéré.
 */
export function canConjCoexist(
  a: { key: string; box: BoxLevel },
  b: { key: string; box: BoxLevel },
): boolean {
  if (!conjKeysInterfere(a.key, b.key)) return true;
  return a.box >= CONJ_CONSOLIDATED_BOX && b.box >= CONJ_CONSOLIDATED_BOX;
}

/**
 * Deux faits peuvent-ils être posés l'un JUSTE APRÈS l'autre ?
 *
 * Plus strict que la cohabitation : même consolidés, deux faits confusibles
 * restent séparés dans la série — SAUF une paire de contraste (futur/imparfait,
 * é/er), dont l'adjacence est précisément l'objectif une fois les deux en boîte ≥ 3
 * (le composeur la rapproche alors délibérément, cf. placeContrastPair).
 */
export function canConjBeAdjacent(
  a: { key: string; box: BoxLevel },
  b: { key: string; box: BoxLevel },
): boolean {
  const defA = conjFactDef(a.key);
  const defB = conjFactDef(b.key);
  if (!defA || !defB) return true;
  if (!conjFactsInterfere(defA, defB)) return true;
  if (!isConjContrastPair(defA, defB)) return false;
  return a.box >= CONJ_CONSOLIDATED_BOX && b.box >= CONJ_CONSOLIDATED_BOX;
}
