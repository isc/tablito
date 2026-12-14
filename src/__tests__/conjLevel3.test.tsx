import { cleanup, render } from '@testing-library/preact';
import { afterEach, describe, expect, it } from 'vitest';

import ProgressScreen from '../screens/ProgressScreen';
import { LangProvider } from '../i18n/LangProvider';
import { addBadges, checkBadges, visibleBadgeDefinitions } from '../lib/badges';
import {
  CONJ_E_ER_BADGE_ID,
  CONJ_GROUP2_BADGE_ID,
  CONJ_MAINTENANCE_CAP,
  CONJ_PASSE_BADGE_ID,
  CONJ_TENSE_BADGE_ID,
  composeConjSession,
  conjOpenLevel,
  conjVerbBadgeId,
  hasNewConjLevel,
  isConjAccepted,
  isConjLevel3Unlocked,
  judgeConjAnswer,
  withUnlockedConjFacts,
} from '../lib/conjugationComposer';
import {
  CONJ_LEVEL2_VERBS,
  allConjCarrierSentences,
  conjFactDef,
  conjFactDefs,
  conjFactDefsOfLevel,
  conjFactsOfLevel,
  conjFactsOfVerb,
  conjGrid,
  createConjFact,
  createInitialConjFacts,
  requireConjFactDef,
  resolveConjQuestion,
} from '../lib/conjugationFacts';
import {
  CONJ_INTERFERENCE_GROUPS,
  canConjBeAdjacent,
  canConjCoexist,
  conjKeysInterfere,
  ezRole,
  isConjContrastPair,
} from '../lib/conjugationInterference';
import { getConjStrategy, metConjRules } from '../lib/conjugationStrategies';
import {
  E_OU_ER_RULE,
  LETTRE_MUETTE_RULE,
  PARTICIPES_U_RULE,
  PASSE_COMPOSE_RULE,
} from '../lib/conjugationRules';
import { homeIdea } from '../lib/homeIdea';
import { createNewProfile, normalizeProfile } from '../lib/storage';
import { mergeProfiles } from '../lib/syncMerge';
import type { Badge, BoxLevel, ConjFact, UserProfile } from '../types';

// Le niveau 3 de la conjugaison (specs §15.3, §15.7, §15.8) : le passé composé,
// auxiliaire affiché, participe à taper.

const TODAY = '2026-12-13';
const LEVEL3_KEYS = new Set(conjFactDefsOfLevel(3).map((d) => d.key));
const badge = (id: string): Badge => ({ id, earnedDate: '2026-11-01' }) as Badge;
const TENSE_BADGES = Object.values(CONJ_TENSE_BADGE_ID).map(badge);
const LEVEL2_BADGES = [CONJ_GROUP2_BADGE_ID, ...CONJ_LEVEL2_VERBS.map(conjVerbBadgeId)].map(badge);
const OPEN_BADGES = [...TENSE_BADGES, ...LEVEL2_BADGES];

/** Les niveaux 1 et 2 entièrement maîtrisés, rien de dû : la situation à l'ouverture. */
function masteredBefore(state: Partial<ConjFact> = {}): ConjFact[] {
  return [...conjFactDefsOfLevel(1), ...conjFactDefsOfLevel(2)].map((def) => ({
    ...createConjFact(def),
    introduced: true,
    box: 5 as BoxLevel,
    lastSeen: '2026-11-20',
    nextDue: '2099-12-31',
    ...state,
  }));
}

function profileWith(conjFacts: ConjFact[], badges: Badge[] = OPEN_BADGES): UserProfile {
  const profile: UserProfile = { ...createNewProfile('Test'), hasSeenConjIntro: true, badges, conjFacts };
  return { ...profile, conjFacts: withUnlockedConjFacts(profile) };
}

function unlockedProfile(state: Partial<ConjFact> = {}): UserProfile {
  return profileWith(masteredBefore(state));
}

function setLevel3(profile: UserProfile, update: (f: ConjFact) => ConjFact): UserProfile {
  return { ...profile, conjFacts: profile.conjFacts!.map((f) => (LEVEL3_KEYS.has(f.key) ? update(f) : f)) };
}

const learnt = (box: BoxLevel) => ({ introduced: true, box, lastSeen: '2026-12-01', nextDue: '2099-12-31' });

function view(key: string, carrier = 0) {
  return resolveConjQuestion(requireConjFactDef(key), carrier);
}

const introsOf = (profile: UserProfile) =>
  composeConjSession(profile, TODAY).filter((q) => q.isIntroduction).map((q) => q.fact.key);

describe('inventaire du niveau 3', () => {
  const defs = conjFactDefsOfLevel(3);

  it('compte 20 faits : 4 règles et 16 participes', () => {
    expect(defs).toHaveLength(20);
    expect(defs.filter((d) => d.kind === 'ending').map((d) => [d.key, d.ending])).toEqual([
      ['pc-g1', 'é'],
      ['pc-g2', 'i'],
      ['pc-inf', 'er'],
      ['pc-dre', 'u'],
    ]);
    expect(defs.filter((d) => d.kind === 'irregular').map((d) => d.form)).toEqual([
      'été', 'eu', 'fait', 'dit', 'pris', 'venu', 'vu', 'pu', 'voulu',
      'mis', 'écrit', 'lu', 'su', 'bu', 'ouvert', 'parti',
    ]);
  });

  it('n’a qu’un fait qui n’est pas un participe : l’infinitif en -er', () => {
    expect(defs.filter((d) => d.tense !== 'passe').map((d) => d.key)).toEqual(['pc-inf']);
  });

  it('n’entre pas dans les faits d’un enfant qui commence la matière', () => {
    expect(createInitialConjFacts().some((f) => LEVEL3_KEYS.has(f.key))).toBe(false);
  });

  it('affiche un auxiliaire du présent devant chaque participe', () => {
    const avoir = { je: 'ai', tu: 'as', il: 'a', nous: 'avons', vous: 'avez', ils: 'ont' };
    for (const def of defs.filter((d) => d.tense === 'passe')) {
      for (const carrier of def.carriers) {
        expect([avoir[carrier.person], 'est'], def.key).toContain(carrier.aux);
      }
    }
  });

  it('ne pose jamais la question de l’accord : avec être, le sujet est « il »', () => {
    const withEtre = defs.flatMap((d) => d.carriers).filter((c) => c.aux === 'est');
    expect(new Set(withEtre.map((c) => c.verb))).toEqual(new Set(['aller', 'venir', 'partir']));
    expect(withEtre.every((c) => c.person === 'il')).toBe(true);
  });

  it('tient dans une grille de 5 × 5, avec 5 cases bonus au bout', () => {
    const grid = conjGrid(3);
    expect(grid.size).toBe(5);
    expect(grid.viewAt(3, 4)?.def.key).toBe('pc-partir');
    expect(grid.viewAt(4, 0)).toBeUndefined();
  });

  it('a un MP3 d’énoncé par porteuse, le participe sous le bip', () => {
    const entries = allConjCarrierSentences().filter((e) => e.key.startsWith('conj-pc-'));
    expect(entries.filter((e) => e.hide !== undefined)).toHaveLength(defs.flatMap((d) => d.carriers).length);
    const prompt = entries.find((e) => e.key === 'conj-pc-faire-0')!;
    expect(prompt.text).toBe('Faire. Hier, j’ai fait un gâteau.');
    expect(prompt.text.split(/\s+/)[prompt.hide!]).toBe('fait');
  });
});

describe('question du niveau 3', () => {
  it('affiche l’auxiliaire et le radical, fait taper la fin du participe régulier', () => {
    const v = view('pc-g1');
    expect(v.subject).toBe('j’ai ');
    expect(v.displayedStem).toBe('chant');
    expect(v.expected).toBe('é');
    expect(v.sentence).toBe('Hier, j’ai chanté une chanson.');
    expect(v.label).toBe('j’ai chanté');
    expect(view('pc-g1', 2).sentence).toBe('Hier, il est allé à la piscine.');
    expect(view('pc-g2').sentence).toBe('Hier, j’ai fini mes devoirs.');
    expect(view('pc-dre').label).toBe('j’ai attendu');
    expect(view('pc-dre', 2).displayedStem).toBe('répond');
  });

  it('fait taper en entier un participe stocké', () => {
    const v = view('pc-faire');
    expect(v.displayedStem).toBe('');
    expect(v.expected).toBe('fait');
    expect(v.segment).toEqual(['fai', 't']);
    expect(view('pc-venir').label).toBe('il est venu');
    expect(view('pc-avoir').sentence).toBe('Hier, j’ai eu peur.');
  });

  it('pose l’infinitif après un autre verbe', () => {
    const v = view('pc-inf');
    expect(v.sentence).toBe('Demain, il va chanter à la fête.');
    expect(v.displayedStem).toBe('chant');
    expect(v.expected).toBe('er');
  });

  it('couvre le participe d’un bip, jamais l’auxiliaire', () => {
    for (const def of conjFactDefsOfLevel(3)) {
      def.carriers.forEach((carrier, i) => {
        const v = resolveConjQuestion(def, i);
        const words = v.prompt.split(/\s+/);
        expect(words[v.promptHiddenWord]).toBe(v.form);
        expect(words[v.promptHiddenWord - 1]).toMatch(new RegExp(`${carrier.aux}$`));
      });
    }
  });

  it('juge é contre er, sans faire descendre l’autre fait', () => {
    expect(judgeConjAnswer(view('pc-g1'), 'é').verdict).toBe('correct');
    expect(judgeConjAnswer(view('pc-g1'), 'chanté').verdict).toBe('correct');
    expect(judgeConjAnswer(view('pc-g1'), 'er')).toEqual({ verdict: 'ending', blamedKeys: ['pc-g1'] });
    expect(judgeConjAnswer(view('pc-g1'), 'e').verdict).toBe('ending');
    expect(judgeConjAnswer(view('pc-inf'), 'é')).toEqual({ verdict: 'ending', blamedKeys: ['pc-inf'] });
    expect(judgeConjAnswer(view('pc-g2'), 'is').verdict).toBe('ending');
  });

  it('juge la lettre muette et le -u d’un participe stocké', () => {
    const refused = (key: string, typed: string) => !isConjAccepted(judgeConjAnswer(view(key), typed).verdict);
    expect(judgeConjAnswer(view('pc-faire'), 'fait').verdict).toBe('correct');
    expect(judgeConjAnswer(view('pc-faire'), 'fais')).toEqual({ verdict: 'ending', blamedKeys: ['pc-faire'] });
    expect(refused('pc-prendre', 'prit')).toBe(true);
    expect(refused('pc-prendre', 'pri')).toBe(true);
    expect(refused('pc-voir', 'vue')).toBe(true);
    expect(refused('pc-avoir', 'u')).toBe(true);
    expect(refused('pc-partir', 'partit')).toBe(true);
    expect(refused('pc-etre', 'était')).toBe(true);
    // L'orthographe lexicale n'est pas comptée : accepté, jamais promu.
    expect(judgeConjAnswer(view('pc-etre'), 'ete').verdict).toBe('almost');
  });
});

describe('interférences du niveau 3', () => {
  it('ne cite que des faits de l’inventaire', () => {
    expect(CONJ_INTERFERENCE_GROUPS.flat().filter((key) => !conjFactDef(key))).toEqual([]);
  });

  it('sépare le participe de ce qui s’entend pareil', () => {
    expect(conjKeysInterfere('pc-g1', 'pc-inf')).toBe(true);
    expect(conjKeysInterfere('pc-g2', 'pres-g2-je')).toBe(true);
    expect(conjKeysInterfere('pc-g2', 'pres-g2-il')).toBe(true);
    expect(conjKeysInterfere('pc-faire', 'pres-faire-jetu')).toBe(true);
    expect(conjKeysInterfere('pc-dire', 'pres-dire-jetu')).toBe(true);
    expect(conjKeysInterfere('pc-etre', 'imp-etre')).toBe(true);
    // dit appartient à deux groupes.
    expect(conjKeysInterfere('pc-dire', 'pc-prendre')).toBe(true);
    expect(conjKeysInterfere('pc-mettre', 'pc-ecrire')).toBe(true);
    expect(conjKeysInterfere('pc-voir', 'pc-pouvoir')).toBe(false);
    expect(conjKeysInterfere('pc-faire', 'pc-dire')).toBe(false);
    // Le groupe du niveau 2 tient toujours.
    expect(conjKeysInterfere('pres-g2-tu', 'pres-g2-il')).toBe(true);
    expect(conjKeysInterfere('pres-g2-je', 'pres-g2-tu')).toBe(false);
  });

  it('ne range pas « vous avez fait » parmi les exceptions à vous → -ez', () => {
    expect(requireConjFactDef('pc-faire').persons).toContain('vous');
    expect(ezRole(requireConjFactDef('pc-faire'))).toBe('none');
    expect(conjKeysInterfere('pc-faire', 'pres-etre-vous')).toBe(false);
  });

  it('fait de é / er une paire de contraste : séparés, puis voisins une fois consolidés', () => {
    const fact = (key: string, box: BoxLevel) => ({ key, box });
    expect(isConjContrastPair({ key: 'pc-inf' }, { key: 'pc-g1' })).toBe(true);
    expect(canConjCoexist(fact('pc-g1', 2), fact('pc-inf', 4))).toBe(false);
    expect(canConjBeAdjacent(fact('pc-g1', 3), fact('pc-inf', 3))).toBe(true);
    // Une paire qui n'est pas de contraste ne devient jamais voisine.
    expect(canConjBeAdjacent(fact('pc-dire', 5), fact('pc-prendre', 5))).toBe(false);
  });
});

describe('ouverture du niveau 3', () => {
  it('demande tous les badges du niveau 2', () => {
    expect(isConjLevel3Unlocked(OPEN_BADGES)).toBe(true);
    expect(conjOpenLevel(OPEN_BADGES)).toBe(3);
    for (const missing of LEVEL2_BADGES) {
      const badges = OPEN_BADGES.filter((b) => b !== missing);
      expect(isConjLevel3Unlocked(badges), missing.id).toBe(false);
      expect(conjOpenLevel(badges)).toBe(2);
    }
    expect(isConjLevel3Unlocked(LEVEL2_BADGES)).toBe(false);
    expect(conjOpenLevel([])).toBe(1);
  });

  it('ajoute les 20 faits à l’ouverture, une seule fois, sans toucher au reste', () => {
    const before = { badges: OPEN_BADGES, conjFacts: masteredBefore() };
    const after = withUnlockedConjFacts(before)!;
    expect(after).toHaveLength(106);
    expect(after.slice(0, 86)).toEqual(before.conjFacts);
    expect(conjFactsOfLevel(after, 3).every((f) => !f.introduced && f.box === 1)).toBe(true);
    expect(withUnlockedConjFacts({ badges: OPEN_BADGES, conjFacts: after })).toBe(after);
  });

  it('ne l’ouvre pas avec le seul niveau 2', () => {
    const conjFacts = masteredBefore();
    expect(withUnlockedConjFacts({ badges: TENSE_BADGES, conjFacts })).toBe(conjFacts);
  });

  it('ouvre le niveau au chargement d’un profil qui a fini le niveau 2', () => {
    // Aucun badge enregistré : tous sont rétro-attribués, et ouvrent les niveaux.
    const profile = normalizeProfile({ ...profileWith(masteredBefore(), []), badges: [] });
    expect(isConjLevel3Unlocked(profile.badges)).toBe(true);
    expect(conjFactsOfLevel(profile.conjFacts!, 3)).toHaveLength(20);
  });

  it('l’ouvre quand le dernier badge du niveau 2 tombe', () => {
    const profile = profileWith(masteredBefore(), OPEN_BADGES.slice(0, -1));
    expect(conjFactsOfLevel(profile.conjFacts!, 3)).toHaveLength(0);
    addBadges(profile, checkBadges(profile));
    expect(conjFactsOfLevel(profile.conjFacts!, 3)).toHaveLength(20);
  });

  it('garde les faits appris sur un autre appareil, et son image déjà déposée', () => {
    const local = profileWith(masteredBefore(), TENSE_BADGES);
    const remote = setLevel3(unlockedProfile(), (f) => (f.key === 'pc-g1' ? { ...f, ...learnt(3) } : f));
    local.conj3MysteryTheme = 'ocean';
    remote.conj3MysteryTheme = 'space';
    const merged = normalizeProfile(mergeProfiles(local, remote, null));
    expect(conjFactsOfLevel(merged.conjFacts!, 3)).toHaveLength(20);
    expect(merged.conjFacts!.find((f) => f.key === 'pc-g1')?.box).toBe(3);
    expect(merged.conj3MysteryTheme).toBe('space');
  });

  it('allume la pastille tant qu’aucun fait du niveau n’a été introduit', () => {
    const profile = unlockedProfile();
    expect(hasNewConjLevel(profile)).toBe(true);
    expect(hasNewConjLevel(setLevel3(profile, (f) => (f.key === 'pc-g1' ? { ...f, ...learnt(1) } : f)))).toBe(false);
  });

  it('tire une image distincte des autres', () => {
    const profile = createNewProfile('Test');
    const others = [profile.conjMysteryTheme, profile.conj2MysteryTheme, profile.irrMysteryTheme, profile.mysteryTheme];
    expect(others).not.toContain(profile.conj3MysteryTheme);
    const older = normalizeProfile({ ...profile, conj3MysteryTheme: undefined });
    expect(older.conj3MysteryTheme).toBeDefined();
    expect(others).not.toContain(older.conj3MysteryTheme);
  });
});

describe('séance avec le niveau 3 ouvert', () => {
  it('introduit d’abord les deux règles, é puis i', () => {
    expect(introsOf(unlockedProfile())).toEqual(['pc-g1', 'pc-g2']);
  });

  it('suit l’ordre de l’inventaire, et tient l’infinitif à 48 h du participe en é', () => {
    const after = (keys: string[], state: Partial<ConjFact>) =>
      setLevel3(unlockedProfile(), (f) => (keys.includes(f.key) ? { ...f, ...learnt(4), ...state } : f));
    const firstFour = ['pc-g1', 'pc-g2', 'pc-etre', 'pc-avoir'];
    expect(introsOf(after(['pc-g1', 'pc-g2'], { introducedAt: '2026-12-01' }))).toEqual(['pc-etre', 'pc-avoir']);
    expect(introsOf(after(firstFour, { introducedAt: '2026-12-01' }))).toEqual(['pc-inf', 'pc-faire']);
    // é introduit la veille : l'infinitif attend, le suivant passe devant.
    expect(introsOf(after(firstFour, { introducedAt: '2026-12-12' }))).toEqual(['pc-faire', 'pc-dire']);
  });

  it('n’introduit pas ensemble deux participes à lettre muette en [i]', () => {
    const upTo = conjFactDefsOfLevel(3).map((d) => d.key).slice(0, 6);
    const profile = setLevel3(unlockedProfile(), (f) =>
      upTo.includes(f.key) ? { ...f, ...learnt(4), introducedAt: '2026-12-01' } : f,
    );
    // dit, puis venu : pris attend 48 h.
    expect(introsOf(profile)).toEqual(['pc-dire', 'pc-venir']);
  });

  it('plafonne l’entretien des niveaux 1 et 2', () => {
    const profile = setLevel3(unlockedProfile({ nextDue: '2026-12-01' }), (f) => ({
      ...f,
      ...learnt(2),
      nextDue: '2026-12-01',
    }));
    const questions = composeConjSession(profile, TODAY).filter((q) => !q.isBonusReview);
    const older = questions.filter((q) => !LEVEL3_KEYS.has(q.fact.key));
    expect(older.length).toBeLessThanOrEqual(CONJ_MAINTENANCE_CAP);
    expect(questions.length - older.length).toBeGreaterThan(older.length);
  });

  it('mesure la pile fragile sur le seul niveau 3', () => {
    let i = 0;
    const profile = setLevel3(unlockedProfile(), (f) => (i++ < 6 ? { ...f, ...learnt(1) } : f));
    expect(introsOf(profile)).toEqual([]);
  });

  it('pose é et er l’un après l’autre une fois les deux consolidés', () => {
    const profile = setLevel3(unlockedProfile(), (f) => ({
      ...f,
      ...learnt(4),
      ...(f.key === 'pc-g1' ? { nextDue: '2026-12-10' } : {}),
    }));
    const keys = composeConjSession(profile, TODAY).map((q) => q.fact.key);
    expect(keys.indexOf('pc-inf')).toBe(keys.indexOf('pc-g1') + 1);
  });

  it('ne les pose jamais ensemble tant que l’un des deux est fragile', () => {
    const profile = setLevel3(unlockedProfile(), (f) => ({
      ...f,
      ...learnt(f.key === 'pc-inf' ? 2 : 4),
      nextDue: '2026-12-10',
    }));
    const keys = composeConjSession(profile, TODAY).map((q) => q.fact.key);
    expect(keys.includes('pc-g1') && keys.includes('pc-inf')).toBe(false);
  });
});

describe('règles du niveau 3', () => {
  const ruleOf = (key: string, carrier = 0) => getConjStrategy(view(key, carrier));

  it('montre la règle de la fin du mot, pas celle du verbe au présent', () => {
    expect(ruleOf('pc-g1')).toBe(PASSE_COMPOSE_RULE);
    expect(ruleOf('pc-g2')).toBe(PASSE_COMPOSE_RULE);
    expect(ruleOf('pc-etre')).toBe(PASSE_COMPOSE_RULE);
    expect(ruleOf('pc-partir')).toBe(PASSE_COMPOSE_RULE);
    expect(ruleOf('pc-inf')).toBe(E_OU_ER_RULE);
    for (const key of ['pc-dre', 'pc-avoir', 'pc-venir', 'pc-voir', 'pc-pouvoir', 'pc-vouloir', 'pc-lire', 'pc-savoir', 'pc-boire']) {
      expect(ruleOf(key), key).toBe(PARTICIPES_U_RULE);
    }
    for (const key of ['pc-faire', 'pc-dire', 'pc-prendre', 'pc-mettre', 'pc-ecrire', 'pc-ouvrir']) {
      expect(ruleOf(key), key).toBe(LETTRE_MUETTE_RULE);
    }
  });

  it('ne révèle une règle qu’une fois un fait qui l’appelle introduit', () => {
    const level3Rules = [PASSE_COMPOSE_RULE, E_OU_ER_RULE, PARTICIPES_U_RULE, LETTRE_MUETTE_RULE];
    const met = (keys: string[]) =>
      metConjRules(setLevel3(unlockedProfile(), (f) => (keys.includes(f.key) ? { ...f, ...learnt(1) } : f)).conjFacts!)
        .filter((rule) => level3Rules.includes(rule));
    expect(met([])).toEqual([]);
    expect(met(['pc-g1'])).toEqual([PASSE_COMPOSE_RULE]);
    expect(met(['pc-g1', 'pc-prendre', 'pc-inf'])).toEqual([PASSE_COMPOSE_RULE, E_OU_ER_RULE, LETTRE_MUETTE_RULE]);
  });

  it('donne au parent une idée pour un participe qui résiste', () => {
    const idea = (key: string) => homeIdea({ kind: 'conj', key } as Parameters<typeof homeIdea>[0]);
    expect(idea('pc-faire')).toEqual({ kind: 'conjIrregular', label: 'j’ai fait', sentence: 'Hier, j’ai fait un gâteau.' });
    expect(idea('pc-inf')).toMatchObject({ kind: 'strategy', title: E_OU_ER_RULE.title });
  });
});

describe('badges du niveau 3', () => {
  const ids = (p: UserProfile) => checkBadges(p).map((b) => b.id);
  const master = (keys: (key: string) => boolean) =>
    setLevel3(unlockedProfile(), (f) => (keys(f.key) ? { ...f, ...learnt(4) } : f));

  it('les cache tant que le niveau n’est pas ouvert', () => {
    const before = visibleBadgeDefinitions(profileWith(masteredBefore(), TENSE_BADGES)).map((d) => d.id);
    expect(before).not.toContain(CONJ_PASSE_BADGE_ID);
    expect(before).not.toContain(CONJ_E_ER_BADGE_ID);
    const visible = visibleBadgeDefinitions(unlockedProfile());
    expect(visible.map((d) => d.id)).toEqual(expect.arrayContaining([CONJ_E_ER_BADGE_ID, CONJ_PASSE_BADGE_ID]));
    expect(visible.find((d) => d.id === CONJ_PASSE_BADGE_ID)?.name).toBe('Le passé composé, c’est fait !');
  });

  it('décerne « é ou er ? » sur la paire, le passé composé sur tout le niveau', () => {
    expect(ids(master((key) => key === 'pc-g1'))).not.toContain(CONJ_E_ER_BADGE_ID);
    const pair = ids(master((key) => key === 'pc-g1' || key === 'pc-inf'));
    expect(pair).toContain(CONJ_E_ER_BADGE_ID);
    expect(pair).not.toContain(CONJ_PASSE_BADGE_ID);
    expect(ids(master((key) => key !== 'pc-partir'))).not.toContain(CONJ_PASSE_BADGE_ID);
    expect(ids(master(() => true))).toContain(CONJ_PASSE_BADGE_ID);
  });

  it('laisse les badges de verbe à leurs formes des temps simples', () => {
    // Niveau 3 ouvert, aucun participe appris : « être » et « pouvoir » restent acquis.
    const profile = { ...unlockedProfile(), badges: [] as Badge[] };
    const earned = ids(profile);
    expect(earned).toContain(conjVerbBadgeId('être'));
    expect(earned).toContain(conjVerbBadgeId('pouvoir'));
    expect(earned).not.toContain(conjVerbBadgeId('mettre'));
    expect(conjFactsOfVerb(profile.conjFacts!, 'être').map((f) => f.key)).not.toContain('pc-etre');
  });
});

describe('image du niveau 3', () => {
  function renderProgress(profile: UserProfile) {
    return render(
      <LangProvider>
        <ProgressScreen profile={profile} onBack={() => {}} initialView="conj" />
      </LangProvider>,
    );
  }
  afterEach(cleanup);

  it('ouvre sur le niveau en cours, 20 faits sur 25 cases', () => {
    renderProgress(unlockedProfile());
    expect(document.querySelector('.progress-tab.active')?.textContent).toBe('Conjugaison 3');
    expect(document.querySelectorAll('.mystery-cell')).toHaveLength(25);
    expect(document.querySelector('.progress-stats-summary')?.textContent).toContain('20');
  });

  it('n’a pas d’onglet avant l’ouverture', () => {
    renderProgress(profileWith(masteredBefore(), TENSE_BADGES));
    const tabs = [...document.querySelectorAll('.progress-tab')].map((b) => b.textContent);
    expect(tabs).toContain('Conjugaison 2');
    expect(tabs).not.toContain('Conjugaison 3');
  });
});

describe('inventaire entier', () => {
  it('garde des clés uniques sur les trois niveaux', () => {
    const keys = conjFactDefs().map((d) => d.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
