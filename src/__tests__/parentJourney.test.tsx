import { cleanup, fireEvent, render } from '@testing-library/preact';
import { afterEach, describe, expect, it } from 'vitest';

import ParentJourney from '../components/ParentJourney';
import { createNewProfile } from '../lib/storage';
import type { JourneyEntry, UserProfile } from '../types';

// ---------------------------------------------------------------------------
// Page « Son parcours » (specs §5.2) : au début → maintenant, deux courbes par
// matière, un mois lu au toucher, et la mention des mois reconstitués.
// ---------------------------------------------------------------------------

afterEach(cleanup);

// `n` réponses dont `ok` justes, toutes en `ds` dixièmes de seconde.
const tally = (n: number, ok: number, ds: number): [number, number[]] => [n, Array<number>(ok).fill(ds)];

function profileWith(journey: JourneyEntry[]): UserProfile {
  const p = createNewProfile('Léa');
  p.startDate = '2026-04-26';
  p.totalSessions = 42;
  p.journey = journey;
  return p;
}

// Espaces insécables et fines (avant « % », autour du tiret d'une période)
// lus comme des espaces.
const text = (selector: string) =>
  Array.from(document.querySelectorAll(selector)).map((el) => el.textContent!.replace(/\s/g, ' '));

describe('ParentJourney', () => {
  it('dit d’où l’enfant est parti et où il en est, type de question par type de question', () => {
    render(
      <ParentJourney
        name="Léa"
        profile={profileWith([
          { id: 'month:2026-04', date: '2026-04-01', by: { mult: tally(20, 15, 90) } },
          { id: 's1', date: '2026-05-10', by: { mult: tally(10, 9, 60), div: tally(10, 8, 40) } },
          { id: 's2', date: '2026-06-10', by: { mult: tally(10, 10, 50) } },
        ])}
      />,
    );
    expect(text('.parent-page-intro')).toEqual(['Léa a commencé le 26 avril 2026. 42 séances depuis.']);
    expect(text('.parent-journey-delta')).toEqual([
      'Multiplicationsavril – juin 202675 % → 100 % de bonnes réponses9,0 s → 5,0 s par bonne réponse',
      'Divisionsmai 202680 % de bonnes réponses4,0 s par bonne réponse',
    ]);
    // Plusieurs types de question : une légende.
    expect(text('.parent-journey-legend li')).toEqual(['Multiplications', 'Divisions']);
    // Les mois d'avant la première séance tenue sont dits reconstitués.
    expect(text('.parent-note')[0]).toContain('Avant le 10 mai 2026, les mois sont reconstitués');
  });

  it('un mois touché donne ses valeurs sous chaque courbe', () => {
    render(
      <ParentJourney
        name="Léa"
        profile={profileWith([
          { id: 's1', date: '2026-09-10', by: { mult: tally(10, 6, 160) } },
          { id: 's2', date: '2026-10-10', by: { mult: tally(10, 9, 80) } },
        ])}
      />,
    );
    // Ouvert sur le dernier mois.
    expect(text('.parent-journey-metric .parent-card-caption')).toEqual(['octobre 2026 : 90 %', 'octobre 2026 : 8,0 s']);
    // Un seul type de question : ni légende, ni pastille.
    expect(document.querySelector('.parent-journey-legend')).toBeNull();
    expect(document.querySelector('.parent-journey-swatch')).toBeNull();
    fireEvent.click(document.querySelectorAll('.parent-journey-chart rect')[0]);
    expect(text('.parent-journey-metric .parent-card-caption')).toEqual(['septembre 2026 : 60 %', 'septembre 2026 : 16,0 s']);
    expect(text('.parent-note')[0]).not.toContain('reconstitués');
  });

  it('trop tôt : pas encore de mois de dix réponses', () => {
    render(<ParentJourney name="Léa" profile={profileWith([{ id: 's1', date: '2026-11-10', by: { mult: tally(5, 5, 30) } }])} />);
    expect(text('.parent-empty-text')[0]).toContain('Pas encore assez de réponses');
  });
});
