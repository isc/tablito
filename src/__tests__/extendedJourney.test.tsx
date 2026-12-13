import { cleanup, fireEvent, render, waitFor } from '@testing-library/preact';
import { afterEach, describe, expect, it } from 'vitest';

import App from '../App';
import '../screens/ProgressScreen';
import { createNewProfile, loadProfile, saveProfile } from '../lib/storage';
import { BADGE_IDS } from '../types';
import { typeAnswer } from './helpers/dom';

// Test d'intégration du niveau 4 (specs §12bis) : le vrai <App />, un profil qui a
// ses 8 badges « Division avec reste par N ».

function findByText(re: RegExp): HTMLButtonElement | null {
  return (
    (Array.from(document.querySelectorAll('button')).find((b) =>
      re.test((b.textContent ?? '').trim()),
    ) as HTMLButtonElement | undefined) ?? null
  );
}

function level4Profile() {
  const p = createNewProfile('Zoé');
  p.hasSeenRulesIntro = true;
  p.totalSessions = 200;
  const mastered = { box: 5 as const, introduced: true, lastSeen: '2026-07-01', nextDue: '2099-12-31' };
  p.facts = p.facts.map((f) => ({ ...f, ...mastered }));
  p.divisionFacts = p.divisionFacts!.map((f) => ({ ...f, ...mastered }));
  p.remainderFacts = p.remainderFacts!.map((f) => ({ ...f, ...mastered }));
  for (let n = 2; n <= 9; n++) {
    for (const prefix of [BADGE_IDS.TABLE_PREFIX, BADGE_IDS.DIV_TABLE_PREFIX, BADGE_IDS.REM_TABLE_PREFIX]) {
      p.badges.push({ id: `${prefix}${n}`, earnedDate: '2026-07-01', icon: '' });
    }
  }
  return p;
}

const start = () => {
  saveProfile(level4Profile());
  render(<App />);
  fireEvent.click(findByText(/C'est parti/)!);
};

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('Niveau 4 — tables étendues aux dizaines', () => {
  it('la 1ʳᵉ question est une introduction « pense en dizaines », barres de dix à l’appui', () => {
    start();
    // Première case : (2, 2), soit 2 × 20.
    expect(document.querySelector('.session-intro-formula')?.textContent).toBe('2×20');
    expect(document.body.textContent).toContain('Pense en dizaines');
    expect(document.body.textContent).toContain('2 × 2 dizaines = 4 dizaines');
    expect(document.querySelectorAll('.tens-grid-rod')).toHaveLength(4);
  });

  it('la réponse à deux chiffres se tape au pavé, et la case est introduite', async () => {
    start();
    fireEvent.click(findByText(/J'ai compris/)!);
    expect(document.querySelector('.session-question-text')?.textContent).toContain('2×20');

    typeAnswer(40);
    await waitFor(() => {
      expect(document.querySelector('.feedback-overlay.correct')).not.toBeNull();
    });
    const saved = loadProfile()!.extendedFacts!.find((f) => f.factor === 2 && f.tens === 2)!;
    expect(saved.introduced).toBe(true);
    expect(saved.history).toHaveLength(1);
  });

  it('le pavé accepte trois chiffres au niveau 4', () => {
    start();
    fireEvent.click(findByText(/J'ai compris/)!);
    for (const d of [1, 2, 3, 4]) {
      fireEvent.click(findByText(new RegExp(`^${d}$`))!);
    }
    expect(document.querySelector('.numpad-display')?.textContent).toContain('123');
    expect(document.querySelector('.numpad-display')?.textContent).not.toContain('1234');
  });

  it('erreur : l’astuce et les barres de dix reviennent, la case retombe en boîte 1', async () => {
    start();
    fireEvent.click(findByText(/J'ai compris/)!);
    typeAnswer(4); // le fait de table sans ses dizaines
    await waitFor(() => {
      expect(document.querySelector('.feedback-overlay.incorrect')).not.toBeNull();
    });
    expect(document.body.textContent).toContain('2 × 20 = 40');
    expect(document.body.textContent).toContain('Pense en dizaines');
    expect(document.querySelector('.feedback-overlay .tens-grid')).not.toBeNull();
    expect(loadProfile()!.extendedFacts!.find((f) => f.factor === 2 && f.tens === 2)!.box).toBe(1);
  });

  it('« Mes images » ouvre l’onglet « Grandes tables » par défaut', async () => {
    saveProfile(level4Profile());
    render(<App />);
    fireEvent.click(findByText(/Mes images/)!);
    await waitFor(() => {
      expect(document.querySelector('.progress-tab.active')?.textContent).toContain('Grandes tables');
    });
  });
});
