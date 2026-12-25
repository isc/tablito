import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { FactKind } from '../types';

// Une pastille sans couleur est blanche sur blanc, une courbe se confond avec
// l'encre. Record complet : un type de question ajouté doit venir ici.
const KINDS = Object.keys({ mult: 1, div: 1, rem: 1, ext: 1, conj: 1, irr: 1 } satisfies Record<FactKind, 1>);

describe('chaque type de question a sa couleur', () => {
  it.each([
    ['src/screens/ParentDashboard.css', 'parent-hard-fact-kind--'],
    ['src/components/ParentJourney.css', 'parent-journey-series--'],
  ])('%s', (file, prefix) => {
    const css = readFileSync(file, 'utf8');
    expect(KINDS.filter((kind) => !css.includes(`.${prefix}${kind} {`))).toEqual([]);
  });
});
