/**
 * Generates pre-recorded TTS audio files via the Mistral Voxtral TTS API.
 *
 * Usage:
 *   MISTRAL_API_KEY=... node scripts/generate-tts.mjs            # toutes les langues
 *   MISTRAL_API_KEY=... TTS_LANGS=en node scripts/generate-tts.mjs  # une seule
 *
 * Output (un sous-dossier par langue) :
 *   public/audio/tts/fr/*.mp3     (français)
 *   public/audio/tts/en/*.mp3     (anglais)
 *
 * Skips files that already exist (delete a file to regenerate it).
 *
 * Les énoncés de conjugaison sont retouchés (un bip couvre la forme, cf.
 * scripts/tts-takes.mjs) : il faut alors ffmpeg dans le PATH, et un Python qui
 * a Vosk (`pip install vosk` ; `VOSK_PYTHON` pour en désigner un autre que
 * python3).
 *
 * Voix : la voix française par défaut est figée ci-dessous. La voix anglaise
 * est surchargeable par la variable d'env MISTRAL_VOICE_ID_EN (sinon on réutilise
 * la voix par défaut, qui sait lire l'anglais — accent près).
 *
 * Les clés ne sont PAS forcément les mêmes d'une langue à l'autre : la
 * conjugaison (specs §15) est une matière francophone, masquée quand la langue
 * d'interface est l'anglais. Ses clés `conj-*` n'existent donc qu'en français
 * (cf. buildEntriesFr) — générer 151 phrases françaises avec une voix anglaise
 * produirait des MP3 que rien ne joue jamais.
 *
 * `buildEntriesFr`/`buildEntriesEn` sont exportées et main() n'est lancé qu'en
 * CLI : scripts/generate-tts.test.mjs vérifie la couverture des clés sans clé
 * d'API ni appel réseau.
 */

import { writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { importTs } from './import-ts.mjs';
import { mp3DurationSeconds } from './mp3-duration.mjs';
import { confusedForms, hideWord } from './tts-takes.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const TTS_ROOT = join(__dirname, '..', 'public', 'audio', 'tts');

const MISTRAL_API = 'https://api.mistral.ai/v1';
const MODEL = 'voxtral-mini-tts-2603';
// Transcription des récitations, pour les vérifier (cf. reviewTake).
const TRANSCRIPTION_MODEL = 'voxtral-mini-latest';
// Marie - Curious (fr_fr, female)
const VOICE_ID_FR = 'e0580ce5-e63c-4cbe-88c8-a983b80c5f1f';
// Voix anglaise (en, female), surchargeable par MISTRAL_VOICE_ID_EN.
const VOICE_ID_EN = process.env.MISTRAL_VOICE_ID_EN || '5de47977-6e47-4266-a938-3bc1d76b4676';

const API_KEY = process.env.MISTRAL_API_KEY;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Retries sur erreurs transitoires : l'API renvoie facilement 429 (rate limit)
// en rafale, et le délai fixe entre appels ne suffit pas toujours. Backoff
// exponentiel (1s, 2s, 4s, 8s) sur 429 et 5xx ; les autres 4xx sont définitives
// (texte/voix invalide) et échouent tout de suite.
const MAX_ATTEMPTS = 5;

// Une prise peut être mauvaise sans que l'API ne signale rien (cf. reviewTake) :
// on en refait une, jusqu'à MAX_TAKES ; à défaut, on garde la moins mauvaise.
const MAX_TAKES = 4;

async function generateEntry(entry, voiceId, lang, outputPath) {
  let best = null;
  for (let take = 1; take <= MAX_TAKES; take++) {
    const audio = await generateAudio(entry.text, voiceId);
    if (!audio) return false;
    const result = await reviewTake(entry, audio, lang);
    if (result.audio && !result.problem) {
      best = result;
      break;
    }
    // Faute de bonne prise, la plus courte : l'excès de durée est une hésitation.
    const seconds = entry.maxSeconds && result.audio ? mp3DurationSeconds(result.audio) : 0;
    if (result.audio && (!best || seconds < best.seconds)) best = { ...result, seconds };
    process.stdout.write(`(${result.problem}, nouvelle prise) `);
    await sleep(300);
  }
  if (!best) return false;
  if (best.problem) console.log(`\n::warning::${entry.key} gardé malgré : ${best.problem}`);
  await writeFile(outputPath, best.audio);
  return true;
}

// Ce qui peut faire rejeter une prise. Rend { audio, problem } : `audio` est ce
// qu'on écrirait (null si la prise est inutilisable), `problem` null si la prise
// est bonne.
async function reviewTake(entry, audio, lang) {
  // Une synthèse d'un mot seul ajoute parfois une hésitation (« be… hum ») :
  // le fichier est alors nettement plus long que le mot.
  const seconds = entry.maxSeconds ? mp3DurationSeconds(audio) : 0;
  if (seconds > entry.maxSeconds) {
    return { audio, problem: `${seconds.toFixed(2)} s > ${entry.maxSeconds} s` };
  }
  // Une récitation (« know, knew, known ») où deux formes sonnent pareil. Sans
  // transcription, on ne peut rien en dire : la prise passe.
  if (entry.forms) {
    const heard = await transcribe(audio, lang);
    return { audio, problem: heard && confusedForms(entry.forms, heard.text) };
  }
  if (entry.hide !== undefined) {
    const result = hideWord(audio, entry.text, entry.hide);
    if (result.span) process.stdout.write(`(bip ${result.span.start.toFixed(2)}–${result.span.end.toFixed(2)} s) `);
    return result;
  }
  return { audio, problem: null };
}

async function generateAudio(text, voiceId) {
  const data = await callMistral(
    'audio/speech',
    JSON.stringify({ model: MODEL, input: text, voice_id: voiceId, response_format: 'mp3' }),
  );
  if (!data) return null;
  if (!data.audio_data) {
    console.error('No audio_data in response');
    return null;
  }
  return Buffer.from(data.audio_data, 'base64');
}

// Transcription d'une prise, dans la langue imposée. Rend { text }, ou null.
async function transcribe(audio, language) {
  const form = new FormData();
  form.append('model', TRANSCRIPTION_MODEL);
  form.append('file', new Blob([audio], { type: 'audio/mpeg' }), 'take.mp3');
  form.append('language', language);
  return callMistral('audio/transcriptions', form);
}

// `body` : une chaîne JSON, ou un FormData (multipart, en-tête posé par fetch).
async function callMistral(path, body) {
  const headers = { Authorization: `Bearer ${API_KEY}` };
  if (typeof body === 'string') headers['Content-Type'] = 'application/json';
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    let response;
    try {
      response = await fetch(`${MISTRAL_API}/${path}`, { method: 'POST', headers, body });
    } catch (err) {
      // Erreur réseau : transitoire, on retente.
      if (attempt < MAX_ATTEMPTS) {
        await sleep(1000 * 2 ** (attempt - 1));
        continue;
      }
      console.error(`Network error: ${err}`);
      return null;
    }

    if (response.ok) return response.json();

    const transient = response.status === 429 || response.status >= 500;
    if (transient && attempt < MAX_ATTEMPTS) {
      await sleep(1000 * 2 ** (attempt - 1));
      continue;
    }

    const text = await response.text();
    console.error(`API error (${path}): ${response.status} - ${text}`);
    return null;
  }
  return null;
}

// === Français ===
// KEEP IN SYNC avec src/lib/strategies.ts (pivots et StrategyKind).
function strategyTextFr(a, b) {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (lo === 2) return null;
  if (lo === hi && lo === 3) return null;
  const PIVOT_PRIORITY = [9, 5, 3, 4, 6, 7, 8];
  for (const pivot of PIVOT_PRIORITY) {
    if (lo === pivot || hi === pivot) {
      const n = pivot === lo ? hi : lo;
      const p = pivot * n;
      switch (pivot) {
        case 9:
          return `${n} fois 9, c'est ${n} fois 10 moins ${n}. ${n * 10} moins ${n}, égale ${p}.`;
        case 5: {
          const seq = Array.from({ length: n }, (_, i) => (i + 1) * 5).join(', ');
          return `${n} fois 5, c'est compter par 5. ${seq}. Égale ${p}.`;
        }
        case 3:
          return `${n} fois 3, c'est ${n} fois 2 plus ${n}. ${n * 2} plus ${n}, égale ${p}.`;
        case 4:
          return `${n} fois 4, c'est le double du double. ${n} fois 2 égale ${n * 2}, et ${n * 2} fois 2 égale ${p}.`;
        case 6:
          return `${n} fois 6, c'est ${n} fois 5 plus ${n}. ${n * 5} plus ${n}, égale ${p}.`;
        case 7:
          return `${n} fois 7, c'est ${n} fois 5 plus ${n} fois 2. ${n * 5} plus ${n * 2}, égale ${p}.`;
        case 8:
          return `${n} fois 8, c'est doubler trois fois. ${n} fois 2 égale ${n * 2}, fois 2 égale ${n * 4}, fois 2 égale ${p}.`;
      }
    }
  }
  return null;
}

// === Anglais === (miroir conceptuel de strategyTextFr)
function strategyTextEn(a, b) {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (lo === 2) return null;
  if (lo === hi && lo === 3) return null;
  const PIVOT_PRIORITY = [9, 5, 3, 4, 6, 7, 8];
  for (const pivot of PIVOT_PRIORITY) {
    if (lo === pivot || hi === pivot) {
      const n = pivot === lo ? hi : lo;
      const p = pivot * n;
      switch (pivot) {
        case 9:
          return `${n} times 9 is ${n} times 10 minus ${n}. ${n * 10} minus ${n} equals ${p}.`;
        case 5: {
          const seq = Array.from({ length: n }, (_, i) => (i + 1) * 5).join(', ');
          return `${n} times 5 is counting by 5. ${seq}. Equals ${p}.`;
        }
        case 3:
          return `${n} times 3 is ${n} times 2 plus ${n}. ${n * 2} plus ${n} equals ${p}.`;
        case 4:
          return `${n} times 4 is double the double. ${n} times 2 equals ${n * 2}, and ${n * 2} times 2 equals ${p}.`;
        case 6:
          return `${n} times 6 is ${n} times 5 plus ${n}. ${n * 5} plus ${n} equals ${p}.`;
        case 7:
          return `${n} times 7 is ${n} times 5 plus ${n} times 2. ${n * 5} plus ${n * 2} equals ${p}.`;
        case 8:
          return `${n} times 8 is doubling three times. ${n} times 2 equals ${n * 2}, times 2 equals ${n * 4}, times 2 equals ${p}.`;
      }
    }
  }
  return null;
}

// === Conjugaison (specs §15) ===
//
// Les énoncés de maths se CALCULENT (« 7 fois 8 »), donc ce script les
// reconstruit. Les phrases porteuses de la conjugaison, elles, sont des données
// rédigées à la main dans src/lib/conjugationFacts.ts (2 à 3 par fait, 151 en
// tout) : les recopier ici garantirait la divergence silencieuse — un MP3 qui
// dit autre chose que ce que l'écran affiche, et personne pour s'en apercevoir.
//
// On lit donc la source de vérité, via `importTs` (scripts/import-ts.mjs, qui
// porte le détail du mécanisme et sa contrainte : le module chargé ne doit avoir
// que des imports `type`). scripts/generate-tts.test.mjs échouerait si cette
// hypothèse cessait d'être vraie, avant que le workflow ne casse.
async function loadConjEntries() {
  const { allConjCarrierSentences } = await importTs('src/lib/conjugationFacts.ts');
  return allConjCarrierSentences();
}

// Verbes irréguliers anglais (specs §16.5) : l'infinitif seul (la question) et
// la récitation complète (introduction, correction), en ANGLAIS — donc générés
// avec la voix anglaise, dans `en/`, et lus en anglais quelle que soit la
// langue de l'interface (cf. useTTS, préfixe `irr-`). Même raison que la
// conjugaison pour lire l'inventaire plutôt que de le recopier.
//
// Durées maximales relevées sur la première génération : un infinitif seul
// tient sous 1,2 s, une récitation sous 3 s ; au-delà, c'était une hésitation
// ajoutée par la synthèse (« be… hum »).
async function loadIrrEntries() {
  const { allIrrTtsEntries } = await importTs('src/lib/irregularVerbs.ts');
  return allIrrTtsEntries().map((entry) => ({
    ...entry,
    maxSeconds: entry.key.endsWith('-all') ? 3 : 1.2,
  }));
}

async function buildEntriesFr() {
  const entries = [];

  for (let a = 2; a <= 9; a++) {
    for (let b = 2; b <= 9; b++) {
      entries.push({ key: `q-${a}-${b}`, text: `${a} fois ${b}` });
    }
  }

  for (let a = 2; a <= 9; a++) {
    for (let b = a; b <= 9; b++) {
      const addition = Array.from({ length: a }, () => String(b)).join(' plus ');
      entries.push({
        key: `intro-${a}-${b}`,
        text: `Nouveau ! ${a} fois ${b}, c'est ${addition}, égale ${a * b}`,
      });
    }
  }

  for (let a = 2; a <= 9; a++) {
    for (let b = a + 1; b <= 9; b++) {
      entries.push({
        key: `comm-${a}-${b}`,
        text: `${b} fois ${a}, c'est pareil ! C'est aussi ${a * b}`,
      });
    }
  }

  for (let a = 2; a <= 9; a++) {
    for (let b = a; b <= 9; b++) {
      const text = strategyTextFr(a, b);
      if (text) entries.push({ key: `strategy-${a}-${b}`, text });
    }
  }

  for (let a = 2; a <= 9; a++) {
    for (let b = 2; b <= 9; b++) {
      const dividend = a * b;
      const divisor = a;
      const quotient = b;
      entries.push({ key: `qd-${dividend}-${divisor}`, text: `${dividend} divisé par ${divisor}` });
      entries.push({
        key: `introd-${dividend}-${divisor}`,
        text: `Nouveau ! ${dividend} divisé par ${divisor}. ${divisor} fois combien font ${dividend} ? ${divisor} fois ${quotient}, égale ${dividend}. Donc ${dividend} divisé par ${divisor}, égale ${quotient}.`,
      });
      entries.push({
        key: `strategyd-${dividend}-${divisor}`,
        text: `${divisor} fois combien font ${dividend} ? ${divisor} fois ${quotient}, égale ${dividend}. Donc ${dividend} divisé par ${divisor}, égale ${quotient}.`,
      });
    }
  }

  // Niveau 3 — division avec reste (specs §12). Les questions couvrent tous
  // les dividendes possibles (d×q + r, r ∈ 0..d-1) ; l'intro de chaque zone
  // utilise le reste CANONIQUE (max(1, ⌊d/2⌋), cf. lib/remainderFacts
  // introRemainder) pour que l'audio colle aux nombres affichés.
  for (let divisor = 2; divisor <= 9; divisor++) {
    for (let quotient = 2; quotient <= 9; quotient++) {
      for (let r = 0; r < divisor; r++) {
        const dividend = divisor * quotient + r;
        entries.push({
          key: `qr-${dividend}-${divisor}`,
          text: `${dividend} divisé par ${divisor}`,
        });
      }
      const introR = Math.max(1, Math.floor(divisor / 2));
      const introDividend = divisor * quotient + introR;
      entries.push({
        key: `intror-${divisor}-${quotient}`,
        text: `Nouveau ! ${introDividend} divisé par ${divisor}. ${divisor} fois combien font presque ${introDividend}, sans dépasser ? ${divisor} fois ${quotient}, égale ${divisor * quotient}, et il reste ${introR}. Donc ${introDividend} divisé par ${divisor}, égale ${quotient}, reste ${introR}.`,
      });
    }
  }
  entries.push({ key: 'rem-rest', text: 'Et il reste combien ?' });
  entries.push({
    key: 'rem-gap',
    text: 'Le nombre de fois était juste. Le reste, c\'est ce qui manque pour arriver au nombre de départ.',
  });
  entries.push({ key: 'div-sign-slip', text: 'Attention au signe ! Ici, c\'est une division. Essaie encore.' });
  entries.push({
    key: 'strategy-rem',
    text: 'Cherche le multiple juste en dessous, sans dépasser. Ce qui manque pour y arriver, c\'est le reste.',
  });

  // Niveau 4 — tables étendues aux dizaines (specs §12bis). Mêmes préfixes que
  // les niveaux 1 et 2 (`q-7-80`, `q-80-7`, `qd-560-7`), sans collision : leurs
  // opérandes s'arrêtent à 9 et leurs dividendes à 81.
  for (let factor = 2; factor <= 9; factor++) {
    for (let tens = 2; tens <= 9; tens++) {
      const big = tens * 10;
      const product = factor * big;
      entries.push({ key: `q-${factor}-${big}`, text: `${factor} fois ${big}` });
      entries.push({ key: `q-${big}-${factor}`, text: `${big} fois ${factor}` });
      entries.push({ key: `qd-${product}-${factor}`, text: `${product} divisé par ${factor}` });
      entries.push({
        key: `introx-${factor}-${big}`,
        text: `Nouveau ! ${factor} fois ${big}. ${big}, c'est ${tens} dizaines. ${factor} fois ${tens} dizaines, égale ${factor * tens} dizaines. ${factor * tens} dizaines, c'est ${product}. Donc ${factor} fois ${big}, égale ${product}.`,
      });
    }
  }
  entries.push({
    key: 'strategy-ext-mult',
    text: 'Pense en dizaines. Fais la multiplication que tu connais, puis compte le résultat en dizaines.',
  });
  entries.push({
    key: 'strategy-ext-div',
    text: 'Pense en dizaines. Compte le grand nombre en dizaines, fais la division que tu connais, et le résultat est en dizaines.',
  });

  entries.push({
    key: 'welcome-hello',
    text: "Bonjour ! Je suis Piou, ton petit copain d'apprentissage. On va apprendre les tables de multiplication ensemble !",
  });
  entries.push({ key: 'welcome-name', text: "Comment tu t'appelles ?" });
  entries.push({
    key: 'welcome-test',
    text: "Je vais te poser quelques questions pour voir ce que tu connais déjà. Pas de stress, il n'y a pas de piège !",
  });
  entries.push({
    key: 'placement-intro',
    text: "Réponds du mieux que tu peux. Et si tu ne sais pas, tape sur « Je ne sais pas ».",
  });
  entries.push({ key: 'recap-done', text: "Séance terminée ! Bravo, tu as bien travaillé !" });
  entries.push({
    key: 'rules-intro-welcome',
    text: "Avant de commencer, je vais te montrer deux règles toutes simples pour multiplier par 1 et par 10. Pas besoin de les apprendre par coeur : tu vas comprendre comment elles marchent !",
  });
  entries.push({
    key: 'rules-intro-x1',
    text: "Tout nombre multiplié par 1 reste le même. Par exemple, 4 fois 1 égale 4, et 8 fois 1 égale 8. Facile, non ?",
  });
  entries.push({
    key: 'rules-intro-x10',
    text: "Pour multiplier par 10, les chiffres glissent d'une place vers la gauche, et un zéro vient prendre la place des unités. Par exemple, 3 devient 30, 7 devient 70, 12 devient 120. Astuce : tous les résultats de la table de 10 se terminent par zéro !",
  });

  // Les phrases porteuses de la conjugaison, en DEUX jeux de clés :
  //   `conj-<clé du fait>-<rang>`   l'ÉNONCÉ (« Chanter. Demain, je [bip] à
  //                                 la fête. »), lu à la question et à la
  //                                 réécoute (§15.5) ;
  //   `conj-<clé du fait>-0-p`      la phrase COMPLÈTE, forme conjuguée
  //                                 incluse, lue à l'étape 1 de l'introduction
  //                                 (§15.6) — porteuse 0 seulement, la seule
  //                                 qu'une introduction utilise.
  // L'énoncé tait la forme : entendre « Bientôt, nous serons prêts » au moment
  // où l'on demande la forme dicterait la réponse. Il est synthétisé en entier
  // puis la forme est couverte d'un bip (entrées `hide`, cf. hideWord).
  entries.push(...(await loadConjEntries()));

  // Les deux seules relances PARLÉES du mode vocal épelé (§15.10). En vocal,
  // l'enfant a les yeux ailleurs que sur l'écran : une relance uniquement
  // affichée serait une relance muette. Elles ne dépendent d'aucun fait, d'où
  // ces clés statiques — les autres messages de i18n/conjugation.ts sont
  // affichés, jamais parlés.
  //
  // Le texte est LU dans le module de strings, pas recopié : c'est la même
  // exigence que pour les phrases porteuses ci-dessus. Une relance dont le MP3
  // dit autre chose que ce que l'écran affiche est pire que pas de MP3.
  const { conjStrings } = await importTs('src/i18n/conjugation.ts');
  entries.push({
    key: 'conj-voice-again',
    text: `${conjStrings.voiceNotHeard}. Tu peux répéter ?`,
  });
  entries.push({ key: 'conj-voice-spell', text: conjStrings.voiceSpellNow });

  // Les règles de la conjugaison, lues par le bouton « Écouter » (écran « Mes
  // règles », astuce de la séance) : `conj-rule-<id>`, texte `speech` de
  // src/lib/conjugationRules.ts, lu là aussi plutôt que recopié.
  const { CONJ_RULES, conjRuleTtsKey } = await importTs('src/lib/conjugationRules.ts');
  for (const rule of CONJ_RULES) entries.push({ key: conjRuleTtsKey(rule), text: rule.speech });

  return entries;
}

async function buildEntriesEn() {
  const entries = [];

  for (let a = 2; a <= 9; a++) {
    for (let b = 2; b <= 9; b++) {
      entries.push({ key: `q-${a}-${b}`, text: `${a} times ${b}` });
    }
  }

  for (let a = 2; a <= 9; a++) {
    for (let b = a; b <= 9; b++) {
      const addition = Array.from({ length: a }, () => String(b)).join(' plus ');
      entries.push({
        key: `intro-${a}-${b}`,
        text: `New! ${a} times ${b} is ${addition}, equals ${a * b}`,
      });
    }
  }

  for (let a = 2; a <= 9; a++) {
    for (let b = a + 1; b <= 9; b++) {
      entries.push({
        key: `comm-${a}-${b}`,
        text: `${b} times ${a} is the same! It's also ${a * b}`,
      });
    }
  }

  for (let a = 2; a <= 9; a++) {
    for (let b = a; b <= 9; b++) {
      const text = strategyTextEn(a, b);
      if (text) entries.push({ key: `strategy-${a}-${b}`, text });
    }
  }

  for (let a = 2; a <= 9; a++) {
    for (let b = 2; b <= 9; b++) {
      const dividend = a * b;
      const divisor = a;
      const quotient = b;
      entries.push({ key: `qd-${dividend}-${divisor}`, text: `${dividend} divided by ${divisor}` });
      entries.push({
        key: `introd-${dividend}-${divisor}`,
        text: `New! ${dividend} divided by ${divisor}. ${divisor} times what makes ${dividend}? ${divisor} times ${quotient} equals ${dividend}. So ${dividend} divided by ${divisor} equals ${quotient}.`,
      });
      entries.push({
        key: `strategyd-${dividend}-${divisor}`,
        text: `${divisor} times what makes ${dividend}? ${divisor} times ${quotient} equals ${dividend}. So ${dividend} divided by ${divisor} equals ${quotient}.`,
      });
    }
  }

  // Level 3 — division with remainder (specs §12). Same coverage as French:
  // every possible dividend for questions, canonical remainder for zone intros.
  for (let divisor = 2; divisor <= 9; divisor++) {
    for (let quotient = 2; quotient <= 9; quotient++) {
      for (let r = 0; r < divisor; r++) {
        const dividend = divisor * quotient + r;
        entries.push({
          key: `qr-${dividend}-${divisor}`,
          text: `${dividend} divided by ${divisor}`,
        });
      }
      const introR = Math.max(1, Math.floor(divisor / 2));
      const introDividend = divisor * quotient + introR;
      entries.push({
        key: `intror-${divisor}-${quotient}`,
        text: `New! ${introDividend} divided by ${divisor}. ${divisor} times what makes almost ${introDividend}, without going over? ${divisor} times ${quotient} equals ${divisor * quotient}, and ${introR} is left over. So ${introDividend} divided by ${divisor} equals ${quotient}, remainder ${introR}.`,
      });
    }
  }
  entries.push({ key: 'rem-rest', text: "And what's left over?" });
  entries.push({
    key: 'rem-gap',
    text: "The number of times was right. The remainder is what's missing to get to the starting number.",
  });
  entries.push({ key: 'div-sign-slip', text: 'Watch the sign! This one is a division. Try again.' });
  entries.push({
    key: 'strategy-rem',
    text: "Find the multiple just below, without going over. What's missing to get there is the remainder.",
  });

  // Level 4 — tables extended to tens (specs §12bis). Same keys as French.
  for (let factor = 2; factor <= 9; factor++) {
    for (let tens = 2; tens <= 9; tens++) {
      const big = tens * 10;
      const product = factor * big;
      entries.push({ key: `q-${factor}-${big}`, text: `${factor} times ${big}` });
      entries.push({ key: `q-${big}-${factor}`, text: `${big} times ${factor}` });
      entries.push({ key: `qd-${product}-${factor}`, text: `${product} divided by ${factor}` });
      entries.push({
        key: `introx-${factor}-${big}`,
        text: `New! ${factor} times ${big}. ${big} is ${tens} tens. ${factor} times ${tens} tens equals ${factor * tens} tens. ${factor * tens} tens is ${product}. So ${factor} times ${big} equals ${product}.`,
      });
    }
  }
  entries.push({
    key: 'strategy-ext-mult',
    text: 'Think in tens. Do the multiplication you know, then count the result in tens.',
  });
  entries.push({
    key: 'strategy-ext-div',
    text: 'Think in tens. Count the big number in tens, do the division you know, and the result is in tens.',
  });

  entries.push({
    key: 'welcome-hello',
    text: "Hi! I'm Piou, your little learning buddy. We're going to learn the times tables together!",
  });
  entries.push({ key: 'welcome-name', text: "What's your name?" });
  entries.push({
    key: 'welcome-test',
    text: "I'll ask you a few questions to see what you already know. No stress, there are no tricks!",
  });
  entries.push({
    key: 'placement-intro',
    text: 'Answer as best you can. And if you don\'t know, tap "I don\'t know".',
  });
  entries.push({ key: 'recap-done', text: 'Session complete! Well done, great work!' });
  entries.push({
    key: 'rules-intro-welcome',
    text: "Before we start, I'll show you two really simple rules for multiplying by 1 and by 10. No need to memorize them: you'll understand how they work!",
  });
  entries.push({
    key: 'rules-intro-x1',
    text: 'Any number times 1 stays the same. For example, 4 times 1 equals 4, and 8 times 1 equals 8. Easy, right?',
  });
  entries.push({
    key: 'rules-intro-x10',
    text: 'To multiply by 10, the digits shift one place to the left, and a zero takes the units place. For example, 3 becomes 30, 7 becomes 70, 12 becomes 120. Tip: every answer in the 10 times table ends in zero!',
  });

  // Pas de `conj-*` ici : voir l'en-tête du fichier — la conjugaison n'existe
  // pas dans l'interface anglaise, donc ses MP3 non plus.

  // Les verbes irréguliers, eux, sont ici bien que la matière soit masquée en
  // anglais : c'est leur LANGUE, pas celle de l'interface, qui décide.
  entries.push(...(await loadIrrEntries()));

  return entries;
}

export { buildEntriesFr, buildEntriesEn };

const LANGS = {
  fr: { dir: join(TTS_ROOT, 'fr'), voice: VOICE_ID_FR, build: buildEntriesFr },
  en: { dir: join(TTS_ROOT, 'en'), voice: VOICE_ID_EN, build: buildEntriesEn },
};

// Le seul critère de génération : le MP3 manque (cf. en-tête).
const mp3Path = (lang, key) => join(LANGS[lang].dir, `${key}.mp3`);

async function generateLang(lang) {
  const { dir, voice, build } = LANGS[lang];
  await mkdir(dir, { recursive: true });

  const entries = await build();
  console.log(`\n[${lang}] Generating ${entries.length} audio files into ${dir}...\n`);

  let success = 0;
  let skipped = 0;
  let failed = 0;

  for (const entry of entries) {
    const { key, text } = entry;
    const filepath = mp3Path(lang, key);

    if (existsSync(filepath)) {
      skipped++;
      continue;
    }

    const preview = text.length > 60 ? text.slice(0, 57) + '...' : text;
    process.stdout.write(`[${lang}] ${key}: "${preview}"... `);

    const ok = await generateEntry(entry, voice, lang, filepath);
    if (ok) {
      console.log('ok');
      success++;
    } else {
      console.log('FAILED');
      failed++;
    }

    // Rate-limit API calls
    await sleep(300);
  }

  console.log(`\n[${lang}] Done! ${success} generated, ${skipped} skipped, ${failed} failed.`);
  return failed;
}

// Un énoncé à couvrir d'un bip manque-t-il ? Le bip passe par ffmpeg et Vosk,
// absents des runners GitHub : les workflows ne les installent que dans ce cas
// (`--needs-beep-tools`), l'installation coûtant une demi-minute.
async function needsBeepTools(langs) {
  for (const lang of langs) {
    const entries = await LANGS[lang].build();
    if (entries.some((e) => e.hide !== undefined && !existsSync(mp3Path(lang, e.key)))) return true;
  }
  return false;
}

async function main() {
  // TTS_LANGS=fr,en (défaut : toutes les langues supportées).
  const requested = (process.env.TTS_LANGS || 'fr,en')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s in LANGS);

  if (process.argv.includes('--needs-beep-tools')) {
    console.log((await needsBeepTools(requested)) ? 'yes' : 'no');
    return;
  }

  if (!API_KEY) {
    console.error('MISTRAL_API_KEY environment variable not set');
    process.exit(1);
  }

  let failed = 0;
  for (const lang of requested) {
    failed += await generateLang(lang);
  }

  if (failed > 0) process.exit(1);
}

// N'exécuter main() que si lancé en CLI (pas à l'import depuis les tests).
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
