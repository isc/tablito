import type { ExtendedFact, ExtendedForm } from '../types';
import { getRemainderFactKey } from './remainderFacts';

/**
 * Clé d'une case du niveau 4 (specs §12bis.2) : (7, 8) → "7x80".
 *
 * Aucune normalisation, comme la division : "7x80" (560 ÷ 7 = 80) et "8x70"
 * (560 ÷ 8 = 70) sont deux cases distinctes.
 */
export function getExtendedFactKey(factor: number, tens: number): string {
  return `${factor}x${tens}0`;
}

/**
 * Génère les 64 cases du niveau 4 : un chiffre (2-9) fois un nombre entier de
 * dizaines (20-90). Bijection avec la grille 8×8, comme les niveaux 2 et 3.
 */
export function createInitialExtendedFacts(): ExtendedFact[] {
  const facts: ExtendedFact[] = [];
  for (let factor = 2; factor <= 9; factor++) {
    for (let tens = 2; tens <= 9; tens++) {
      facts.push({ factor, tens, box: 1, lastSeen: '', nextDue: '', history: [], introduced: false });
    }
  }
  return facts;
}

/**
 * Clé de la zone PARENTE du niveau 3, la case de mêmes coordonnées (diviseur =
 * chiffre, quotient = dizaines), dont la solidité conditionne l'introduction
 * (specs §12bis.3).
 */
export function parentRemainderKey(fact: Pick<ExtendedFact, 'factor' | 'tens'>): string {
  return getRemainderFactKey(fact.factor, fact.tens);
}

/**
 * Tire la forme d'une révision : multiplication ou division, à parts égales
 * (specs §12bis.2). L'introduction, elle, est toujours la multiplication dans
 * l'ordre de la case (« 7 × 80 ») : son MP3 est pré-généré.
 */
export function drawExtendedForm(): { form: ExtendedForm; swapped: boolean } {
  return Math.random() < 0.5
    ? { form: 'div', swapped: false }
    : { form: 'mult', swapped: Math.random() < 0.5 };
}
