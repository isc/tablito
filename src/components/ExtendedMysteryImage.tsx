import { useMemo } from 'react';
import type { ExtendedFact, MysteryTheme } from '../types';
import MysteryGrid, { type MysteryCell } from './MysteryGrid';
import { getExtendedFactKey } from '../lib/extendedFacts';
import { useFactCellStrings } from '../i18n/progress';

interface ExtendedMysteryImageProps {
  facts: ExtendedFact[];
  theme: MysteryTheme;
}

// Image mystère du niveau 4 : la case (row, col) porte « row × col dizaines »
// (7 × 80 en (7, 8)), sans canonicalisation, comme la division (specs §12bis.8).
export default function ExtendedMysteryImage({ facts, theme }: ExtendedMysteryImageProps) {
  const t = useFactCellStrings();
  const factMap = useMemo(
    () => new Map(facts.map((f) => [getExtendedFactKey(f.factor, f.tens), f])),
    [facts],
  );

  const cellFor = (row: number, col: number): MysteryCell => {
    const fact = factMap.get(getExtendedFactKey(row, col));
    const label = t.extLabel(row, col);
    return {
      level: fact?.introduced ? fact.box : 0,
      introduced: fact?.introduced ?? false,
      ariaLabel: label,
      detailHeading: fact ? label : '',
      gridA: row,
      gridB: col,
      box: fact?.box ?? 1,
    };
  };

  return <MysteryGrid theme={theme} cellFor={cellFor} />;
}
