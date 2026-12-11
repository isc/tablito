import { cleanup, fireEvent, render, waitFor } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import SessionScreen from '../screens/SessionScreen';
import { text, typeAnswer } from './helpers/dom';
import { remItem } from './helpers/mathItems';

// Niveau 3, étape 2 (specs §12.5) : la relance parlée « Et il reste
// combien ? » n'est dite qu'une fois par séance ; l'intitulé du champ, lui,
// reste affiché à chaque question.

const spoken: string[] = [];
vi.mock('../hooks/useTTS', () => ({
  useTTS: () => ({
    speak: (key: string) => spoken.push(key),
    stop: () => {},
    preload: () => {},
    isSpeaking: false,
  }),
}));

afterEach(() => {
  cleanup();
  spoken.length = 0;
});

describe('Niveau 3 — relance « Et il reste combien ? »', () => {
  it('dite à la première question de la séance, plus aux suivantes', async () => {
    // 13 ÷ 2 = 6 reste 1, puis 23 ÷ 4 = 5 reste 3.
    render(
      <SessionScreen
        questions={[remItem(2, 6, 1), remItem(4, 5, 3)]}
        onComplete={() => {}}
        onQuit={() => {}}
        onAnswer={() => {}}
        onConjAnswer={() => {}}
      />,
    );
    const prompts = () => spoken.filter((k) => k === 'rem-rest').length;

    typeAnswer(6);
    await waitFor(() => expect(text()).toContain('Il reste combien'));
    expect(prompts()).toBe(1);

    typeAnswer(1);
    await waitFor(() => expect(document.querySelector('.feedback-overlay.correct')).not.toBeNull());
    fireEvent.click(document.querySelector('.feedback-overlay')!);
    await waitFor(() => expect(text()).toContain('Combien de fois'));

    typeAnswer(5);
    await waitFor(() => expect(text()).toContain('Il reste combien'));
    expect(prompts()).toBe(1);
  });
});
