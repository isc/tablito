// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { parseSpokenLargeNumber } from '../lib/parseSpokenLargeNumber';

describe('parseSpokenLargeNumber — français', () => {
  const fr = (s: string) => parseSpokenLargeNumber(s, 'fr');

  it('lit les centaines transcrites en chiffres', () => {
    expect(fr('560')).toBe(560);
    expect(fr('euh 560')).toBe(560);
    expect(fr('810')).toBe(810);
  });

  it('lit les centaines dites en mots', () => {
    expect(fr('cinq cent soixante')).toBe(560);
    expect(fr('cent vingt')).toBe(120);
    expect(fr('deux cents')).toBe(200);
    expect(fr('deux cent quatre-vingts')).toBe(280);
    expect(fr('quatre cent quatre-vingt-dix')).toBe(490);
    expect(fr('huit cent dix')).toBe(810);
    expect(fr('5 cent 60')).toBe(560);
  });

  it('garde les nombres jusqu’à 100 du parseur commun', () => {
    expect(fr('quatre-vingts')).toBe(80);
    expect(fr('40')).toBe(40);
    expect(fr('soixante-dix')).toBe(70);
  });

  it('prend ce qui suit le marqueur d’égalité', () => {
    expect(fr('7 fois 80 égale 560')).toBe(560);
    expect(fr('ça fait cinq cent soixante')).toBe(560);
    expect(fr('560 divisé par 7 égale 80')).toBe(80);
  });

  it('ignore l’écho de la question', () => {
    expect(fr('7 fois 80')).toBeNull();
    expect(fr('560 divisé par 7')).toBeNull();
    expect(fr('cinq cent soixante divisé par sept')).toBeNull();
  });

  it('refuse ce qui n’est pas un nombre', () => {
    expect(fr('')).toBeNull();
    expect(fr('je sais pas')).toBeNull();
    expect(fr('cent cent')).toBeNull();
  });
});

describe('parseSpokenLargeNumber — anglais', () => {
  const en = (s: string) => parseSpokenLargeNumber(s, 'en');

  it('lit les centaines, en chiffres ou en mots', () => {
    expect(en('560')).toBe(560);
    expect(en('five hundred sixty')).toBe(560);
    expect(en('five hundred and sixty')).toBe(560);
    expect(en('a hundred and twenty')).toBe(120);
    expect(en('one hundred twenty')).toBe(120);
    expect(en('two hundred')).toBe(200);
    expect(en('eight hundred ten')).toBe(810);
  });

  it('garde les dizaines, suit l’égalité, ignore l’écho', () => {
    expect(en('eighty')).toBe(80);
    expect(en('7 times 80 is 560')).toBe(560);
    expect(en('7 times 80')).toBeNull();
    expect(en('560 divided by 7')).toBeNull();
  });
});
