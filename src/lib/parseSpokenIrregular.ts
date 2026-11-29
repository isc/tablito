import {
  allIrrForms,
  canonicalizeIrrWord,
  irrExpectedForms,
  irrSlotCount,
  irrVerbForms,
  type IrrVerbDef,
} from './irregularVerbs';
import { editDistance, judgeIrrAnswer } from './irregularComposer';

// === Réponse dite à voix haute, verbes irréguliers (specs §16.6) ===
//
// L'enfant DIT les formes, sans épeler : en anglais, « went » et « gone » ne
// se confondent avec aucune autre forme du même verbe, contrairement aux
// terminaisons muettes de la conjugaison. L'habitude de la classe est de
// réciter les trois formes (« go, went, gone ») ; dire seulement « went,
// gone » est aussi accepté.

/** Mots de remplissage ignorés : « to go… », « went and gone », « um… ». */
const FILLERS = new Set(['to', 'and', 'then', 'um', 'uh', 'er', 'erm', 'hmm', 'the']);

// --- Appariement au son -------------------------------------------------------
//
// La reconnaissance vocale cherche des PHRASES plausibles : « go, went, gone »
// n'en est pas une, et elle le réécrit volontiers en « go when gone », « stand
// Stuart stood » ou « write road written ». La table d'homophones ne couvre que
// les cas connus d'avance. On ne cherche donc pas à reconnaître le mot entendu
// parmi toutes les formes de l'inventaire, mais à VÉRIFIER la réponse attendue :
// un mot qui n'est pas une forme et qui en a à peu près le son compte pour elle.
// Une réponse n'est fausse que sur une preuve d'erreur : une forme du verbe
// interrogé (« began, began »), une sur-régularisation (« goed »), ou la forme
// d'un autre verbe qui ne sonne pas comme la bonne (« thought » pour « bring »).
// Ces trois-là, dites telles quelles, ne sont jamais déplacées.

/**
 * Clé de prononciation approchée d'un mot anglais : graphies muettes ou
 * équivalentes ramenées à une seule (gh, kn, wr, ph, c dur, e final muet,
 * consonnes doublées), voyelles gardées — elles seules séparent sing, sang et
 * sung. Sonores et sourdes sont confondues après la première lettre : un enfant
 * français dévoise la consonne finale, et l'anglais américain fait de « tt » et
 * « dd » le même battement — « wrote » et « rode », « written » et « ridden »
 * s'entendent pareil. La consonne initiale, elle, s'entend bien (« got » n'est
 * pas « caught »).
 */
function soundKey(word: string): string {
  let w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (w === '') return '';
  w = w
    .replace(/^kn/, 'n')
    .replace(/^wr/, 'r')
    .replace(/^wh/, 'w')
    .replace(/(augh|ough)t/g, 'ot')
    .replace(/gh/g, '')
    .replace(/ph/g, 'f')
    .replace(/ck/g, 'k')
    .replace(/c(?=[eiy])/g, 's')
    .replace(/c/g, 'k')
    .replace(/q/g, 'k')
    .replace(/x/g, 'ks')
    .replace(/z/g, 's')
    .replace(/y$/, 'i')
    .replace(/ea/g, 'e')
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u');
  // E final muet (« gone », « made ») : la voyelle d'avant porte le son.
  if (w.length > 3 && /[^aeiou]e$/.test(w)) w = w.slice(0, -1);
  w = w[0] + w.slice(1).replace(/d/g, 't').replace(/b/g, 'p').replace(/g/g, 'k').replace(/v/g, 'f');
  return w.replace(/(.)\1+/g, '$1');
}

/** Les consonnes seules : ce que la reconnaissance garde d'un mot mal entendu. */
function skeleton(key: string): string {
  return key.replace(/[aeiou]/g, '');
}

/**
 * Les consonnes écrites d'un mot, sans les doubles ni le rapprochement des
 * sonores et des sourdes de soundKey : ce qui reste quand seules les voyelles
 * changent (« ran » et « run », mais pas « send » et « sent »).
 */
function consonants(word: string): string {
  return word.replace(/[aeiouy]/g, '').replace(/(.)\1+/g, '$1');
}

/** Écart toléré entre deux clés : une lettre, deux à partir de quatre. */
function tolerance(key: string): number {
  return key.length <= 3 ? 1 : 2;
}

/**
 * Le mot entendu a-t-il les consonnes de la forme attendue ? Toutes, ou toutes
 * à une près quand il y en a au moins trois (« Stuart » pour « stood »).
 */
function soundsLike(key: string, expectedKey: string): boolean {
  const [a, b] = [skeleton(key), skeleton(expectedKey)];
  return editDistance(a, b) <= (Math.max(a.length, b.length) >= 3 ? 1 : 0);
}

let inventory: Set<string> | null = null;
const isIrrForm = (word: string) => (inventory ??= allIrrForms()).has(word);

/**
 * Les formes du verbe et ses sur-régularisations (« goed », « runned »,
 * « flied ») : dites, ce sont des réponses de l'enfant, jamais des inventions.
 * Avec leur clé de prononciation, calculées une fois par verbe : l'appariement
 * tourne à chaque résultat intermédiaire.
 */
const ownCache = new WeakMap<IrrVerbDef, { form: string; key: string }[]>();
function ownWords(def: IrrVerbDef): { form: string; key: string }[] {
  let own = ownCache.get(def);
  if (!own) {
    const k = def.key;
    const words = [...irrVerbForms(def), `${k}ed`, `${k}d`, `${k}${k.at(-1)}ed`, k.replace(/y$/, 'ied')];
    own = [...new Set(words)].map((form) => ({ form, key: soundKey(form) }));
    ownCache.set(def, own);
  }
  return own;
}
const isOwnWord = (word: string, def: IrrVerbDef) => ownWords(def).some((o) => o.form === word);

/**
 * Le mot entendu, ou la forme qu'il était censé être.
 *
 * - Une forme du verbe interrogé, ou sa sur-régularisation, reste telle quelle.
 * - La forme d'un autre verbe reste telle quelle, sauf si elle sonne
 *   exactement comme une forme attendue (« ridden » pour « written »).
 * - Tout autre mot est une invention de la reconnaissance : il devient la
 *   forme du verbe la plus proche — une forme attendue dès qu'il en a les
 *   consonnes, les autres à une ou deux lettres de clé près. À écart égal, une
 *   forme attendue l'emporte (c'est elle que l'enfant cherchait à dire, plutôt
 *   que son infinitif), puis une forme pas encore dite — « sing sang song » :
 *   « song » est aussi près de sang que de sung, mais sang vient d'être dit.
 *   Loin de toutes, il reste tel quel : jamais la forme d'un autre verbe, qui
 *   en ferait une erreur (« fly through flow » donnait « throw » pour fly,
 *   journal vocal du 26/11/2026). Cf. irrVoiceVerdict.
 */
function snapToForm(word: string, def: IrrVerbDef, said: readonly string[]): string {
  if (isOwnWord(word, def)) return word;
  const expected = irrExpectedForms(def);
  const key = soundKey(word);
  if (isIrrForm(word)) return expected.find((form) => soundKey(form) === key) ?? word;

  let best: { form: string; rank: number[] } | null = null;
  for (const { form, key: formKey } of ownWords(def)) {
    const distance = editDistance(key, formKey);
    const isExpected = expected.includes(form);
    if (distance > tolerance(key) && !(isExpected && soundsLike(key, formKey))) continue;
    const rank = [distance, isExpected ? 0 : 1, said.includes(form) ? 1 : 0];
    const i = best ? rank.findIndex((x, j) => x !== best!.rank[j]) : 0;
    if (!best || (i >= 0 && rank[i] < best.rank[i])) best = { form, rank };
  }
  return best?.form ?? word;
}

/**
 * Deux formes soudées en un mot : « where warworn » pour « wear, wore, worn »
 * (journal vocal du 26/11/2026), la reconnaissance n'ayant pas entendu la
 * pause. Un mot qui n'est aucune forme et se coupe en deux formes du verbe,
 * homophones compris (« war » pour « wore »), compte pour les deux.
 */
function unweld(w: string, def: IrrVerbDef): string[] {
  const forms = irrVerbForms(def);
  if (forms.includes(w) || isIrrForm(w)) return [w];
  for (let i = 2; i <= w.length - 2; i++) {
    const first = canonicalizeIrrWord(w.slice(0, i), def);
    if (!forms.includes(first)) continue;
    const second = canonicalizeIrrWord(w.slice(i), def);
    if (forms.includes(second)) return [first, second];
  }
  return [w];
}

/**
 * Participe en u (begun, sung, swum, rung, drunk) : la reconnaissance ne
 * l'écrit pas, elle écrit l'infinitif ou le prétérit (journaux vocaux des 20 et
 * 21/10/2026 : « begin began begin » ou « begin began began », à chaque fois).
 * Juste derrière le prétérit, dans le même énoncé, l'infinitif compte pour le
 * participe : réciter « began, begin » n'est pas une erreur qu'on fait, alors
 * que « began, began » en est une (cf. irrVoiceVerdict).
 */
function participleHeardAsBase(word: string, previous: string | undefined, def: IrrVerbDef): boolean {
  return def.family === 'iau' && word === def.key && previous === def.preterite[0];
}

/**
 * Les mots d'une transcription, ramenés aux formes du verbe quand ce sont des
 * homophones connus (« eight » → « ate » pour « eat ») ou qu'ils en sonnent
 * tout près (« when » → « went »), sans les mots de remplissage. `said` : les
 * formes déjà entendues sur la question (une réponse dite en deux fois).
 */
export function irrSpokenWords(transcript: string, def: IrrVerbDef, said: readonly string[] = []): string[] {
  const out: string[] = [];
  const words = transcript.split(/[\s,.;!?-]+/).flatMap((raw) => unweld(canonicalizeIrrWord(raw, def), def));
  for (const w of words) {
    if (w === '' || FILLERS.has(w)) continue;
    out.push(participleHeardAsBase(w, out.at(-1), def) ? def.participle[0] : snapToForm(w, def, [...said, ...out]));
  }
  return out;
}

/**
 * Les mots commencent-ils par l'infinitif récité ? Toujours quand il y a un mot
 * de trop pour les cases : c'est l'infinitif, même mal entendu (« girl went
 * gone » pour go). Sinon, quand c'est bien lui et qu'il n'est pas lui-même une
 * forme attendue — « put put » est la réponse complète, pas un infinitif suivi
 * d'une moitié de réponse.
 */
function recitesBase(words: readonly string[], def: IrrVerbDef): boolean {
  if (words.length > irrSlotCount(def)) return true;
  return words[0] === def.key && !irrExpectedForms(def).includes(def.key);
}

/**
 * Les mots entendus sur la question après un nouvel énoncé. Un énoncé qui
 * récite l'infinitif est une nouvelle récitation : il remplace les bribes
 * d'avant (« begin again »… « begin, began, begun ») au lieu de s'y ajouter.
 * Les autres complètent une réponse dite en plusieurs fois (« went »…
 * « gone »). Renvoie `said` lui-même quand l'énoncé n'apporte aucun mot.
 */
export function irrAccumulate(said: string[], transcript: string, def: IrrVerbDef): string[] {
  const words = irrSpokenWords(transcript, def, said);
  if (words.length === 0) return said;
  return recitesBase(words, def) ? words : [...said, ...words];
}

/**
 * Les formes entendues jusqu'ici, infinitif retiré — ce que l'écran affiche
 * dans les cases pendant que l'enfant parle. Peut être incomplet.
 */
export function irrHeardForms(words: string[], def: IrrVerbDef): string[] {
  return (recitesBase(words, def) ? words.slice(1) : words).slice(0, irrSlotCount(def));
}

/**
 * La réponse complète, ou null tant qu'il manque une forme : une réponse dite
 * en deux fois (« went »… « gone ») attend sa seconde moitié au lieu d'être
 * jugée fausse sur la première.
 */
export function irrSpokenAnswer(words: string[], def: IrrVerbDef): string[] | null {
  const heard = irrHeardForms(words, def);
  return heard.length === irrSlotCount(def) ? heard : null;
}

/** La réponse dite est-elle juste ? */
export function irrVoiceCorrect(answer: string[] | null, def: IrrVerbDef): answer is string[] {
  return answer !== null && judgeIrrAnswer(def, answer, 'voice') === 'correct';
}

/**
 * La réponse à la fin d'un énoncé : complète, ou incomplète mais rendue juste
 * par sa dernière forme répétée — la reconnaissance avale les répétitions
 * (« tell, told, told » transcrit « tell told », « get, got, got » transcrit
 * « get god »). Il faut l'infinitif ET une forme : « put » seul, c'est l'enfant
 * qui lit la question. Jamais une réponse fausse : celle-là attend la suite.
 */
export function irrFinalAnswer(words: string[], def: IrrVerbDef): string[] | null {
  const heard = irrHeardForms(words, def);
  if (heard.length === irrSlotCount(def)) return heard;
  if (words.length < 2 || heard.length === 0) return null;
  const padded = [...heard];
  while (padded.length < irrSlotCount(def)) padded.push(heard[heard.length - 1]);
  return irrVoiceCorrect(padded, def) ? padded : null;
}

/**
 * Les cases de la réponse quand la voix ne peut pas la trancher, ou null. Elle
 * ne le peut pas quand chaque forme fausse a les consonnes de la bonne et n'en
 * diffère que par les voyelles : c'est ce que la reconnaissance confond
 * (« ran » transcrit « run », « wore » transcrit « were », « begun » transcrit
 * « began » ; journaux vocaux d'octobre et du 26/11/2026), et c'est aussi
 * l'erreur classique (« began, began ») — impossible de savoir laquelle des
 * deux on a entendue. Les formes justes restent dans leurs cases, les autres
 * sont vides.
 */
function undecidable(answer: readonly string[], def: IrrVerbDef): string[] | null {
  const n = def.preterite.length;
  const keep = answer.map((word, i) => {
    const right = i < n ? [def.preterite[i]] : def.participle;
    if (right.includes(word)) return word;
    return right.some((r) => consonants(r) === consonants(word)) ? '' : null;
  });
  return keep.every((k) => k !== null) ? (keep as string[]) : null;
}

/** Ce que la voix permet de dire, à la fin d'un énoncé. */
export type IrrVoiceVerdict =
  /** Juste, ou fausse sur preuve : à juger. */
  | { kind: 'answer'; answer: string[]; correct: boolean }
  /** Il manque une forme : on attend la suite. */
  | { kind: 'incomplete' }
  /** Un mot inventé par la reconnaissance : l'enfant redit. */
  | { kind: 'unheard' }
  /** Indécidable à la voix : la question passe au clavier, `keep` dans ses cases. */
  | { kind: 'keyboard'; keep: string[] };

/**
 * Le verdict de la voix sur les mots entendus. Une réponse n'est fausse que sur
 * preuve d'erreur (cf. snapToForm) : un mot qui n'est ni une forme ni une
 * sur-régularisation est une invention de la reconnaissance, qui ne prouve
 * rien, et une forme qui ne diffère de la bonne que par ses voyelles ne se
 * tranche qu'au clavier (cf. undecidable).
 */
export function irrVoiceVerdict(words: string[], def: IrrVerbDef): IrrVoiceVerdict {
  const answer = irrFinalAnswer(words, def);
  if (!answer) {
    // « swim swim », « drink drink » : l'infinitif seul, répété — la
    // reconnaissance y a ramené les deux formes, sans dire lesquelles.
    const repeated = words.length >= 2 && words.every((w) => w === def.key);
    const keep = repeated ? undecidable(Array<string>(irrSlotCount(def)).fill(def.key), def) : null;
    return keep ? { kind: 'keyboard', keep } : { kind: 'incomplete' };
  }
  // judgeIrrAnswer et non irrVoiceCorrect, dont le garde de type viderait `answer` ensuite.
  if (judgeIrrAnswer(def, answer, 'voice') === 'correct') return { kind: 'answer', answer, correct: true };
  if (answer.some((w) => !isOwnWord(w, def) && !isIrrForm(w))) return { kind: 'unheard' };
  const keep = undecidable(answer, def);
  return keep ? { kind: 'keyboard', keep } : { kind: 'answer', answer, correct: false };
}
