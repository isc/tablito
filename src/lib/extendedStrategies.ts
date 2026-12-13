import type { ExtendedFact, ExtendedForm } from '../types';
import { extendedProduct } from '../types';
import { getExtendedStrategyText } from '../i18n/strategies';

export interface ExtendedStrategy {
  title: string;
  // « 80, c'est 8 dizaines. » (ou « 560, c'est 56 dizaines. » en division).
  intro: string;
  // Pivot : le fait de table, compté en dizaines — « 7 × 8 dizaines = 56
  // dizaines » ou « 56 dizaines ÷ 7 = 8 dizaines » (specs §12bis.4).
  pivot: string;
  // « 56 dizaines, c'est 560. Donc 7 × 80 = 560. »
  conclusion: string;
}

/**
 * Stratégie « pense en dizaines » (specs §12bis.4) : une seule, toujours
 * applicable, enseignée explicitement. Elle se calcule sur la question, la
 * forme (× ou ÷) décidant du sens dans lequel on traverse le fait de table.
 */
export function getExtendedStrategy(question: {
  fact: Pick<ExtendedFact, 'factor' | 'tens'>;
  form: ExtendedForm;
}): ExtendedStrategy {
  const { factor, tens } = question.fact;
  const text = getExtendedStrategyText();
  const args = [factor, tens, extendedProduct(question.fact)] as const;
  const lines = question.form === 'mult' ? text.mult : text.div;
  return {
    title: text.title,
    intro: lines.intro(...args),
    pivot: lines.pivot(...args),
    conclusion: lines.conclusion(...args),
  };
}
