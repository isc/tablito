// @vitest-environment node
//
// Environnement node obligatoire : le script appelle esbuild, dont l'API Node
// refuse de démarrer sous jsdom (son `TextEncoder` produit des Uint8Array d'un
// autre realm, et esbuild vérifie cet invariant au chargement).
//
// Couverture des clés TTS de la conjugaison.
//
// La matière est muette si un `conj-<clé>-<rang>.mp3` manque : `useTTS` avale le
// 404 sans bruit (fetch → `res.ok` faux → pas de son), donc rien ne signale
// l'oubli — ni au build, ni à l'exécution, ni au test d'intégration. C'est
// exactement ce qui est arrivé à la matière avant ce fichier.
//
// Le script lit la source de vérité (src/lib/conjugationFacts.ts) via esbuild
// plutôt que de recopier les 151 phrases. Ces tests verrouillent ce que ce choix
// laisse encore casser : que le chargement fonctionne toujours (une future
// dépendance runtime dans conjugationFacts.ts casserait la transformation
// fichier-à-fichier), que les clés générées soient bien celles que l'UI
// demande, et que rien de tout cela ne fuite dans la version anglaise.

import { describe, it, expect } from 'vitest';
import { buildEntriesFr, buildEntriesEn } from './generate-tts.mjs';
import { conjFactDefs, resolveConjQuestion } from '../src/lib/conjugationFacts.ts';
import { conjStrings } from '../src/i18n/conjugation.ts';
import { CONJ_RULES, conjRuleTtsKey } from '../src/lib/conjugationRules.ts';
import { irrPromptTtsKey, irrRecitationTtsKey, irrVerbDefs } from '../src/lib/irregularVerbs.ts';

const DEFS = conjFactDefs();

const fr = await buildEntriesFr();
const en = await buildEntriesEn();
const frByKey = new Map(fr.map((e) => [e.key, e.text]));

// Ce que l'UI demandera réellement : la clé de CHAQUE couple (fait, porteuse),
// dérivée comme SessionScreen et ConjPlacementScreen la dérivent.
const asked = DEFS.flatMap((def) =>
  def.carriers.map((_, i) => resolveConjQuestion(def, i)),
);

// Clés `conj-*` DÉRIVÉES de l'inventaire (une par porteuse, plus la phrase
// complète de la porteuse 0), reconnaissables à leur rang de porteuse final.
// Les relances statiques du mode vocal (`conj-voice-*`) n'en font pas partie et
// sont vérifiées à part.
const conjCarrierKeys = fr.filter((e) => /^conj-.+-\d+(-p)?$/.test(e.key));

describe('entrées TTS de la conjugaison', () => {
  it('charge les phrases depuis conjugationFacts.ts', () => {
    // Garde-fou du mécanisme lui-même : si l'import esbuild échouait, `asked`
    // serait plein et la liste française vide de `conj-*`.
    expect(asked.length).toBeGreaterThan(100);
    // Un énoncé par porteuse, plus une phrase complète par fait (l'intro).
    expect(conjCarrierKeys.length).toBe(asked.length + DEFS.length);
  });

  it('couvre l’énoncé de toutes les porteuses, et la phrase complète de l’intro', () => {
    const missing = asked
      .flatMap((v) => [v.promptTtsKey, v.sentenceTtsKey])
      .filter((k) => k !== null && !frByKey.has(k));
    expect(missing).toEqual([]);
    // La phrase complète n'existe que pour la porteuse 0 : c'est la seule
    // qu'une introduction utilise (cf. composeConjSession).
    expect(asked.filter((v) => v.sentenceTtsKey).length).toBe(DEFS.length);
  });

  it('fait dire au MP3 exactement ce que l’écran demande', () => {
    // Un MP3 qui diverge de l'écran est pire que pas de MP3 du tout — et
    // l'énoncé de la question ne doit JAMAIS faire entendre la forme
    // conjuguée, sinon il dicte la réponse au moment où on la demande.
    const diverging = asked
      .filter((v) => frByKey.get(v.promptTtsKey) !== v.prompt)
      .map((v) => v.promptTtsKey);
    expect(diverging).toEqual([]);

    const divergingIntro = asked
      .filter((v) => v.sentenceTtsKey && frByKey.get(v.sentenceTtsKey) !== v.sentence)
      .map((v) => v.sentenceTtsKey);
    expect(divergingIntro).toEqual([]);

    // L'énoncé nomme l'infinitif, et la forme conjuguée n'y est dite que là
    // où le bip la couvre (élision comprise : « j’aimais ») : une seconde
    // occurrence resterait audible.
    const frHide = new Map(fr.map((e) => [e.key, e.hide]));
    const leaking = asked
      .filter((v) => {
        const words = v.prompt.split(/\s+/);
        const hide = frHide.get(v.promptTtsKey);
        return (
          !v.prompt.toLowerCase().startsWith(`${v.verb}. `) ||
          words[hide] !== v.label.split(/\s+/).at(-1) ||
          words.filter((w) => w.split(/[^\p{L}]+/u).includes(v.form)).length !== 1
        );
      })
      .map((v) => v.promptTtsKey);
    expect(leaking).toEqual([]);
  });

  it('parle les deux relances du mode vocal épelé, dans les mots de l’écran', () => {
    // Muettes, elles laisseraient un enfant qui épelle sans savoir qu'on ne
    // l'a pas entendu — en vocal, il n'a pas forcément les yeux sur l'écran.
    // Et un MP3 qui diverge du texte affiché est pire que pas de MP3 : les
    // deux textes viennent donc du module de strings, ce test le vérifie.
    expect(frByKey.get('conj-voice-spell')).toBe(conjStrings.voiceSpellNow);
    expect(frByKey.get('conj-voice-again')).toContain(conjStrings.voiceNotHeard);
  });

  it('lit chaque règle de conjugaison, avec le texte `speech` de la règle', () => {
    // Le bouton « Écouter » de l'écran « Mes règles » et de l'astuce de la
    // séance : sans MP3, un tap muet, sans le moindre message d'erreur.
    const missing = CONJ_RULES.filter((rule) => frByKey.get(conjRuleTtsKey(rule)) !== rule.speech);
    expect(missing.map((rule) => rule.id)).toEqual([]);
  });

  it("n'oublie aucun fait de l'inventaire", () => {
    const covered = new Set(conjCarrierKeys.map((e) => e.key.replace(/-\d+(-p)?$/, '')));
    const uncovered = DEFS.map((d) => `conj-${d.key}`).filter((k) => !covered.has(k));
    expect(uncovered).toEqual([]);
  });

  it('ne génère rien en anglais — la matière y est masquée', () => {
    expect(en.filter((e) => e.key.startsWith('conj-'))).toEqual([]);
  });
});

describe('entrées TTS du niveau 4', () => {
  it('couvre, en français et en anglais, toutes les clés que l’écran demande', () => {
    // Dérivées comme SessionScreen les dérive : énoncés des trois formes,
    // introduction de la case, astuce générique de chaque forme.
    const asked = ['strategy-ext-mult', 'strategy-ext-div'];
    for (let factor = 2; factor <= 9; factor++) {
      for (let tens = 2; tens <= 9; tens++) {
        const big = tens * 10;
        asked.push(`q-${factor}-${big}`, `q-${big}-${factor}`, `qd-${factor * big}-${factor}`);
        asked.push(`introx-${factor}-${big}`);
      }
    }
    for (const entries of [fr, en]) {
      const keys = new Set(entries.map((e) => e.key));
      expect(asked.filter((k) => !keys.has(k))).toEqual([]);
    }
    expect(frByKey.get('q-7-80')).toBe('7 fois 80');
    expect(frByKey.get('qd-560-7')).toBe('560 divisé par 7');
    expect(frByKey.get('introx-7-80')).toContain('7 fois 8 dizaines, égale 56 dizaines');
  });
});

describe('entrées TTS, toutes matières', () => {
  it('ne contient pas deux textes pour une même clé', () => {
    // Un doublon est silencieux : le script génère le premier, saute le second
    // (le fichier existe déjà), et la moitié de l'app entend le mauvais texte.
    for (const [lang, entries] of [['fr', fr], ['en', en]]) {
      const seen = new Map();
      const clashes = [];
      for (const { key, text } of entries) {
        if (seen.has(key) && seen.get(key) !== text) clashes.push(`${lang}:${key}`);
        seen.set(key, text);
      }
      expect(clashes).toEqual([]);
    }
  });

  it('ne produit ni texte vide ni clé impropre à un nom de fichier', () => {
    for (const entries of [fr, en]) {
      for (const { key, text } of entries) {
        expect(key).toMatch(/^[a-z0-9-]+$/);
        expect(text.trim().length).toBeGreaterThan(0);
      }
    }
  });
});

// Verbes irréguliers anglais (specs §16.5) : deux MP3 par verbe, en anglais,
// quelle que soit la langue de l'interface. Même risque de matière muette.
describe('entrées TTS des verbes irréguliers', () => {
  const enKeys = new Set(en.map((e) => e.key));

  it('couvre l’infinitif et la récitation de chacun des 64 verbes, en anglais', () => {
    const missing = irrVerbDefs()
      .flatMap((def) => [irrPromptTtsKey(def.key), irrRecitationTtsKey(def.key)])
      .filter((k) => !enKeys.has(k));
    expect(missing).toEqual([]);
  });

  it('ne les génère jamais avec la voix française', () => {
    expect(fr.filter((e) => e.key.startsWith('irr-'))).toEqual([]);
  });
});
