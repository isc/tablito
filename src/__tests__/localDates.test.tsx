import { cleanup, render } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import Badge from '../components/Badge';
import BadgeDetailModal from '../components/BadgeDetailModal';
import ParentSubjectDetail from '../components/ParentSubjectDetail';
import { createNewProfile } from '../lib/storage';
import { makeSession } from './helpers/sessions';

// Les dates du profil sont des jours nus (« 2026-09-14 »). `new Date(…)` les lit
// à minuit UTC : à l'ouest de Greenwich, l'écran affichait la veille.
describe('dates affichées à l’ouest de Greenwich', () => {
  beforeEach(() => {
    vi.stubEnv('TZ', 'America/New_York');
    localStorage.setItem('multiplix-lang', 'fr');
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
  });

  const badge = { id: 'first-session', name: 'Premier pas', description: '', icon: '🌱', color: 'green', conditionText: '' };

  it('badge gagné', () => {
    expect(new Date('2026-09-14').getDate()).toBe(13); // le fuseau est bien pris
    render(<Badge badge={badge} earned earnedDate="2026-09-14" />);
    expect(document.querySelector('.badge-date')!.textContent).toContain('14');
    cleanup();
    render(<BadgeDetailModal badge={badge} earned earnedDate="2026-09-14" profile={createNewProfile('Zoé')} onClose={() => {}} />);
    expect(document.querySelector('.badge-detail-earned')!.textContent).toContain('14');
  });

  it('séances de l’espace parent', () => {
    const profile = createNewProfile('Zoé');
    profile.sessionHistory = [makeSession('2026-09-14', {}), makeSession('2026-09-16', {})];
    render(<ParentSubjectDetail profile={profile} subject="math" />);
    const rows = Array.from(document.querySelectorAll('.parent-session-date'), (el) => el.textContent);
    expect(rows[0]).toContain('16');
    expect(rows[1]).toContain('14');
    expect(document.querySelector('.parent-evolution')!.textContent).toContain('14');
  });
});
