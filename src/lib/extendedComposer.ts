import type { UserProfile, ExtendedFact, ExtendedSessionQuestion } from '../types';
import { extendedProduct } from '../types';
import { isDue, newFactBudget, vanDeWalleStage, prioritizeByBoxLevel } from './leitner';
import { getRemainderFactKey } from './remainderFacts';
import { parentRemainderKey, drawExtendedForm } from './extendedFacts';
import { MAX_QUESTIONS, MAX_NEW_FACTS } from './sessionComposer';

/**
 * Sélectionne la part « tables étendues » de la séance quotidienne, miroir de
 * selectRemainderQuestions pour le niveau 4 (specs §12bis) :
 *
 * - Introduction GATÉE sur la zone parente du niveau 3 en boîte 4+, le seuil
 *   même de l'ouverture du niveau (isExtendedUnlocked).
 * - Anti-interférence : jamais deux cases de même chiffre ni de même produit
 *   (7 × 80 et 8 × 70) introduites ensemble (§12bis.7).
 *
 * `maintenanceCount` (places déjà prises par l'entretien) compte dans le budget
 * de révisions, et la sélection revient dans l'ordre de PRIORITÉ, sans padding
 * (cf. composeDailySession).
 */
export function selectExtendedQuestions(
  profile: UserProfile,
  now: string,
  maintenanceCount: number,
): { intros: ExtendedSessionQuestion[]; due: ExtendedSessionQuestion[] } {
  const extendedFacts = profile.extendedFacts ?? [];
  const today = now.slice(0, 10);

  const parentReadyKeys = new Set(
    (profile.remainderFacts ?? [])
      .filter((f) => f.box >= 4)
      .map((f) => getRemainderFactKey(f.divisor, f.quotient)),
  );

  const newFacts: ExtendedFact[] = [];
  const introBudget = newFactBudget(extendedFacts, today, MAX_NEW_FACTS);
  if (introBudget > 0) {
    const eligible = extendedFacts
      .filter((f) => !f.introduced && parentReadyKeys.has(parentRemainderKey(f)))
      .sort(
        (a, b) =>
          vanDeWalleStage(a.factor, a.tens) - vanDeWalleStage(b.factor, b.tens) ||
          extendedProduct(a) - extendedProduct(b),
      );
    for (const fact of eligible) {
      if (newFacts.length >= introBudget) break;
      if (
        newFacts.some(
          (nf) => nf.factor === fact.factor || extendedProduct(nf) === extendedProduct(fact),
        )
      ) {
        continue;
      }
      newFacts.push(fact);
    }
  }

  const reviewBudget = Math.max(0, MAX_QUESTIONS - newFacts.length - maintenanceCount);
  const dueFacts = extendedFacts.filter((f) => f.introduced && isDue(f, today));
  const selected = prioritizeByBoxLevel(dueFacts).slice(0, reviewBudget);

  const flags = { isRetry: false, isBonusReview: false };
  return {
    // Intro : la multiplication dans l'ordre de la case, MP3 pré-généré.
    intros: newFacts.map((fact) => ({
      fact,
      form: 'mult' as const,
      swapped: false,
      isIntroduction: true,
      ...flags,
    })),
    due: selected.map((fact) => ({ fact, ...drawExtendedForm(), isIntroduction: false, ...flags })),
  };
}
