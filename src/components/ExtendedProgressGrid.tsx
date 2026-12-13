import { useMemo } from 'react';
import type { ExtendedFact } from '../types';
import LeitnerGrid, { type LeitnerGridCell } from './LeitnerGrid';
import { getExtendedFactKey } from '../lib/extendedFacts';
import { useFactCellStrings } from '../i18n/progress';

interface ExtendedProgressGridProps {
  facts: ExtendedFact[];
}

// Grille Leitner du niveau 4 : la case (row, col) porte « row × col dizaines »,
// les colonnes étant titrées en dizaines (20 … 90).
export default function ExtendedProgressGrid({ facts }: ExtendedProgressGridProps) {
  const t = useFactCellStrings();
  const factMap = useMemo(
    () => new Map(facts.map((f) => [getExtendedFactKey(f.factor, f.tens), f])),
    [facts],
  );

  const cellFor = (row: number, col: number): LeitnerGridCell => {
    const fact = factMap.get(getExtendedFactKey(row, col));
    const label = t.extLabel(row, col);
    return {
      box: fact?.box ?? 1,
      introduced: fact?.introduced ?? false,
      ariaLabel: label,
      diagonal: false,
      modal: {
        title: fact ? label : '',
        correctCount: fact ? fact.history.filter((h) => h.correct).length : 0,
        totalAttempts: fact?.history.length ?? 0,
      },
    };
  };

  return <LeitnerGrid operator="×" columnScale={10} cellFor={cellFor} />;
}
