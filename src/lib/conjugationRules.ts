import type { ConjPerson } from '../types';

// === Les règles de la conjugaison (spec Verbito §3.2, §15.3) ===
//
// Exactement le statut de ×1 et ×10 dans Tablito : les régularités massives
// sont ENSEIGNÉES comme des règles, avec leur écran d'introduction, et ne sont
// jamais mémorisées fait par fait. Ce sont les anchor facts de la conjugaison :
// tout le reste s'y raccroche.
//
// Données seules, sans aucun import runtime : scripts/generate-tts.mjs charge ce
// module avec `importTs` (transformation fichier à fichier) pour générer le MP3
// de chaque règle depuis `speech`, jamais depuis une copie. La sélection de la
// règle d'une question vit à côté, dans conjugationStrategies.ts.
//
// Textes en français uniquement : la matière conjugaison est fr-only (masquée
// quand la langue d'interface est l'anglais), donc pas de table { fr, en } —
// contrairement aux stratégies mathématiques de i18n/strategies.ts.
//
// Mini-balisage de tous les textes de forme (`badge`, et les `form`,
// `forms`, `example` des blocs), rendu par `renderConjHintLine`
// (components/conjHintLine.tsx) dans les couleurs de la forme segmentée :
//   `*ons*`  terminaison (grenat)        `_chant_`  radical (bleu)
//   `^ais^`  terminaison illuminée, la pastille de la forme segmentée
//   `~ons~`  lettres qu'on enlève, barrées

/** Une ligne du tableau des marques : un pronom, sa marque, un exemple. */
export interface ConjMarkRow {
  /** La personne de la ligne : la séance illumine celle de la question. */
  person: ConjPerson;
  pronoun: string;
  mark: string;
  example: string;
}

/** Un bloc visuel de la règle (cf. `blocks` et `more` de `ConjStrategy`). */
export type ConjRuleBlock =
  /** Le tableau pronom → marque → exemple. */
  | { kind: 'marks'; rows: readonly ConjMarkRow[] }
  /** La recette, en étapes numérotées. */
  | { kind: 'steps'; steps: readonly { label: string; form: string }[] }
  /** Le temps conjugué en entier, dans l'ordre je, tu, il, nous, vous, ils. */
  | { kind: 'table'; label: string; forms: readonly string[] }
  /** Des formes posées côte à côte (les exceptions). */
  | { kind: 'chips'; label: string; forms: readonly string[] }
  /** Un cas à part, en une ligne. */
  | { kind: 'note'; label: string; form: string }
  /** Une forme en grand, et ce qu'il faut y voir. */
  | { kind: 'spotlight'; form: string; caption: string }
  /** Des colonnes de formes, chacune sous son titre. */
  | { kind: 'columns'; columns: readonly { label: string; forms: readonly string[] }[] };

export interface ConjStrategy {
  /** Identifiant stable : le MP3 de la règle est `conj-rule-<id>`. */
  id: string;
  title: string;
  /**
   * Vignette de la règle sur l'écran « Mes règles », l'équivalent du « ×10 »
   * des règles de maths : la marque qui la résume.
   */
  badge: string;
  /**
   * Le cœur de la règle en images, montré partout : l'astuce de la séance
   * (introduction d'un fait, correction) n'a que lui — une seule idée à la
   * fois, jamais un mur de règle.
   */
  blocks: readonly ConjRuleBlock[];
  /** Les blocs que l'écran « Mes règles » ajoute sous le cœur. */
  more?: readonly ConjRuleBlock[];
  /** Mot de la fin sous les blocs, sur l'écran « Mes règles ». */
  tip?: string;
  /**
   * Le texte du MP3 `conj-rule-<id>` (bouton « Écouter »). Écrit pour l'oreille :
   * les terminaisons y sont ÉPELÉES (« o, n, s ») — muettes pour la plupart,
   * elles ne s'entendent pas dans la forme lue.
   */
  speech: string;
}

/**
 * Les marques de personne, quasi invariantes à travers les temps (§3.2).
 *
 * Aucun exemple pris dans la famille sont / ont / vont / font : cette astuce
 * s'affiche en feedback d'un fait en boîte ≤ 2, donc au moment précis où ces
 * quatre monosyllabes ne sont pas encore consolidés — et le §3.4 réserve leur
 * air de famille à l'APRÈS-maîtrise (« donné trop tôt, il fabrique la confusion
 * qu'il prétend expliquer »).
 */
export const PERSON_MARKS: ConjStrategy = {
  id: 'marks',
  title: 'Chaque personne a sa marque',
  badge: '*ons*',
  blocks: [
    {
      kind: 'marks',
      rows: [
        // Un exemple par temps, présent, imparfait, futur : c'est ce que dit
        // le `tip` sous le tableau, la marque ne bouge presque pas.
        { person: 'tu', pronoun: 'tu', mark: 's', example: 'tu chante*s*' },
        { person: 'nous', pronoun: 'nous', mark: 'ons', example: 'nous éti*ons*' },
        { person: 'vous', pronoun: 'vous', mark: 'ez', example: 'vous verr*ez*' },
        { person: 'ils', pronoun: 'ils, elles', mark: 'nt', example: 'ils jouaie*nt*' },
      ],
    },
    // Les rebelles restent dans l'astuce de la séance : elle s'affiche aussi
    // pour les formes irrégulières du présent, où le tableau seul contredirait
    // la réponse (vous *êtes*, pas vous *-ez*).
    {
      kind: 'chips',
      label: 'Les 4 rebelles',
      forms: ['vous *êtes*', 'vous *faites*', 'vous *dites*', 'nous *sommes*'],
    },
  ],
  tip: 'Au présent, à l’imparfait, au futur : la marque ne bouge presque pas.',
  speech:
    'Chaque personne a sa marque. ' +
    'Avec tu, ça finit presque toujours par la lettre s : tu chantes. ' +
    'Avec nous, ça finit par o, n, s : nous chantons. ' +
    'Avec vous, ça finit par e, z : vous chantez. ' +
    'Avec ils et elles, ça finit par n, t : ils chantent. ' +
    'Attention, quatre formes n’obéissent pas : vous êtes, vous faites, vous dites, et nous sommes.',
};

/** L'imparfait se FABRIQUE — 6 terminaisons pour toute la langue (§3.2). */
export const IMPARFAIT_RULE: ConjStrategy = {
  id: 'imparfait',
  title: 'L’imparfait se fabrique avec « nous »',
  badge: '*ais*',
  blocks: [
    {
      kind: 'steps',
      steps: [
        { label: 'Dis-le avec nous', form: 'nous _chant_*ons*' },
        { label: 'Enlève -ons', form: '_chant_~ons~' },
        // La personne change ici, et l'étiquette le dit : passer de « nous » à
        // « je » sans prévenir laissait croire à une étape manquée.
        { label: 'Choisis la personne, ajoute sa terminaison', form: 'je _chant_^ais^' },
      ],
    },
  ],
  more: [
    {
      kind: 'table',
      label: 'Les 6 terminaisons',
      forms: [
        'je _chant_*ais*',
        'tu _chant_*ais*',
        'il _chant_*ait*',
        'nous _chant_*ions*',
        'vous _chant_*iez*',
        'ils _chant_*aient*',
      ],
    },
    { kind: 'note', label: 'Sauf être', form: 'j’_ét_*ais*, nous _ét_*ions*' },
  ],
  tip: 'Ça marche pour tous les verbes !',
  speech:
    'L’imparfait se fabrique avec nous. ' +
    'Un : dis le verbe avec nous, au présent : nous chantons. ' +
    'Deux : enlève o, n, s. Il reste chant. ' +
    'Trois : choisis la personne, et ajoute sa terminaison. ' +
    'Je chantais, avec a, i, s. Nous chantions, avec i, o, n, s. Ils chantaient, avec a, i, e, n, t. ' +
    'Ça marche pour tous les verbes, sauf être : j’étais.',
};

/** Le futur se FABRIQUE — infinitif + terminaisons (§3.2). */
export const FUTUR_RULE: ConjStrategy = {
  id: 'futur',
  title: 'Le futur se fabrique avec l’infinitif',
  // Le r appartient au radical (l'infinitif gardé entier), seul « ai » est la
  // terminaison : la vignette dit la règle par ses deux couleurs.
  badge: '_r_*ai*',
  blocks: [
    {
      kind: 'steps',
      steps: [
        { label: 'Prends le verbe en entier', form: '_chanter_' },
        { label: 'Choisis la personne, ajoute sa terminaison', form: 'je _chanter_^ai^' },
      ],
    },
  ],
  more: [
    {
      kind: 'table',
      label: 'Les 6 terminaisons',
      forms: [
        'je _chanter_*ai*',
        'tu _chanter_*as*',
        'il _chanter_*a*',
        'nous _chanter_*ons*',
        'vous _chanter_*ez*',
        'ils _chanter_*ont*',
      ],
    },
    { kind: 'note', label: 'Verbes en -re', form: 'dir~e~ → je _dir_*ai*' },
    {
      kind: 'chips',
      label: '6 verbes changent de début',
      forms: [
        'être → je _ser_*ai*',
        'avoir → j’_aur_*ai*',
        'aller → j’_ir_*ai*',
        'faire → je _fer_*ai*',
        'venir → je _viendr_*ai*',
        'voir → je _verr_*ai*',
      ],
    },
  ],
  speech:
    'Le futur se fabrique avec l’infinitif. ' +
    'Un : prends le verbe en entier : chanter. ' +
    'Deux : choisis la personne, et ajoute sa terminaison. ' +
    'Je chanterai, avec a, i. Nous chanterons, avec o, n, s. Ils chanteront, avec o, n, t. ' +
    'Pour les verbes en r, e, comme dire, on enlève le e : je dirai. ' +
    'Et six verbes changent de début : je serai, j’aurai, j’irai, je ferai, je viendrai, je verrai.',
};

/** Les pièges de son : -geons, -çons (§3.2). */
export const SON_DOUX_RULE: ConjStrategy = {
  id: 'son-doux',
  title: 'Le piège du g et du c',
  // Le g, et le e qu'on lui ajoute — seul en couleur de marque, comme dans
  // les formes ci-dessous (mang*eons*).
  badge: 'g*e*',
  blocks: [
    { kind: 'spotlight', form: 'nous _mang_^e^*ons*', caption: 'Devant o, le g deviendrait dur : le e garde le son doux de manger.' },
    {
      kind: 'columns',
      columns: [
        { label: 'Avec un e', forms: ['je _mang_*eais*', 'ils _mang_*eaient*'] },
        { label: 'Devant i, pas de e', forms: ['nous _mang_*ions*'] },
      ],
    },
  ],
  more: [{ kind: 'spotlight', form: 'nous _lan_^ç^*ons*', caption: 'Avec un c : la cédille.' }],
  speech:
    'Le piège du g et du c. ' +
    'Pour garder le son doux de manger, on ajoute un e après le g : nous mangeons, je mangeais. ' +
    'Mais devant i, pas besoin du e : nous mangions. ' +
    'Avec un c, on met une cédille : nous lançons.',
};

/** Niveau 2 : le présent du 2e groupe, et ce qui change au pluriel (specs §15.3). */
export const FINIR_RULE: ConjStrategy = {
  id: 'finir',
  title: 'Les verbes comme finir',
  badge: '*iss*',
  blocks: [
    {
      kind: 'table',
      label: 'Au présent',
      forms: [
        'je _fin_*is*',
        'tu _fin_*is*',
        'il _fin_*it*',
        'nous _fin_*issons*',
        'vous _fin_*issez*',
        'ils _fin_*issent*',
      ],
    },
  ],
  more: [
    {
      kind: 'chips',
      label: 'Ils se conjuguent pareil',
      forms: ['choisir', 'grandir', 'remplir', 'réussir', 'obéir', 'rougir'],
    },
    { kind: 'note', label: 'À l’imparfait, avec nous', form: 'nous _finiss_*ons* → je _finiss_*ais*' },
    { kind: 'note', label: 'Au futur, avec l’infinitif', form: 'je _finir_*ai*' },
  ],
  tip: 'Au pluriel, on ajoute deux s : nous finissons.',
  speech:
    'Les verbes comme finir. ' +
    'Je finis et tu finis, avec i, s. Il finit, avec i, t. ' +
    'Au pluriel, on ajoute deux s : nous finissons, vous finissez, ils finissent. ' +
    'Choisir, grandir et réussir se conjuguent pareil.',
};

/** Niveau 2 : pouvoir et vouloir, qui vont de pair (specs §15.3). */
export const POUVOIR_VOULOIR_RULE: ConjStrategy = {
  id: 'pouvoir-vouloir',
  title: 'Pouvoir et vouloir',
  badge: '*x*',
  blocks: [
    {
      kind: 'columns',
      columns: [
        { label: 'Pouvoir', forms: ['je _peu_*x*', 'il _peu_*t*', 'nous _pouv_*ons*', 'ils _peuv_*ent*'] },
        { label: 'Vouloir', forms: ['je _veu_*x*', 'il _veu_*t*', 'nous _voul_*ons*', 'ils _veul_*ent*'] },
      ],
    },
    {
      kind: 'chips',
      label: 'Au futur, le début change aussi',
      forms: ['pouvoir → je _pourr_*ai*', 'vouloir → je _voudr_*ai*'],
    },
  ],
  tip: 'Je peux, tu peux, je veux, tu veux : un x à la place du s.',
  speech:
    'Pouvoir et vouloir. ' +
    'Avec je et tu, ça finit par un x : je peux, tu veux. ' +
    'Avec il et elle, ça finit par un t : il peut, elle veut. ' +
    'Avec nous et vous, on entend ou : nous pouvons, vous voulez. ' +
    'Avec ils et elles, on revient à e, u : ils peuvent, ils veulent. ' +
    'Au futur, le début change aussi : je pourrai, avec deux r, et je voudrai.',
};

/** Niveau 2 : prendre (specs §15.3). */
export const PRENDRE_RULE: ConjStrategy = {
  id: 'prendre',
  title: 'Le verbe prendre',
  badge: '*nn*',
  blocks: [
    {
      kind: 'table',
      label: 'Au présent',
      forms: [
        'je _prend_*s*',
        'tu _prend_*s*',
        'il _prend_',
        'nous _pren_*ons*',
        'vous _pren_*ez*',
        'ils _prenn_*ent*',
      ],
    },
  ],
  tip: 'Le d reste au singulier, il disparaît au pluriel, et ils prennent a deux n.',
  speech:
    'Le verbe prendre. ' +
    'Au singulier, le d reste, même s’il ne s’entend pas : je prends, tu prends, il prend. ' +
    'Au pluriel, il disparaît : nous prenons, vous prenez. ' +
    'Et ils prennent, avec deux n.',
};

/** Niveau 3 : le passé composé, deux mots, et les participes réguliers (specs §15.3). */
export const PASSE_COMPOSE_RULE: ConjStrategy = {
  id: 'passe-compose',
  title: 'Le passé composé : deux mots',
  badge: '*é*',
  blocks: [
    {
      kind: 'steps',
      steps: [
        { label: 'Conjugue avoir ou être au présent', form: 'j’_ai_' },
        { label: 'Ajoute le participe du verbe', form: 'j’ai _chant_^é^' },
      ],
    },
    {
      kind: 'columns',
      columns: [
        { label: 'Verbes en -er', forms: ['j’ai _chant_*é*', 'il est _all_*é*'] },
        { label: 'Verbes comme finir', forms: ['j’ai _fin_*i*', 'tu as _chois_*i*'] },
      ],
    },
  ],
  more: [
    { kind: 'note', label: 'Avec avoir, le participe ne change pas', form: 'j’ai _chant_*é*, nous avons _chant_*é*' },
    { kind: 'chips', label: 'Deux participes à part', forms: ['être → j’ai *été*', 'partir → il est _part_*i*'] },
  ],
  tip: 'C’est avoir ou être qui change avec la personne, pas le participe.',
  speech:
    'Le passé composé s’écrit en deux mots. ' +
    'Un : conjugue avoir ou être au présent : j’ai. ' +
    'Deux : ajoute le participe du verbe : j’ai chanté. ' +
    'Pour les verbes en e, r, le participe finit par e accent aigu : j’ai chanté, il est allé. ' +
    'Pour les verbes comme finir, il finit par la lettre i, toute seule : j’ai fini. ' +
    'Avec avoir, le participe ne change pas : j’ai chanté, nous avons chanté.',
};

/** Niveau 3 : le piège é / er, le participe contre l'infinitif (specs §15.3). */
export const E_OU_ER_RULE: ConjStrategy = {
  id: 'e-ou-er',
  title: 'é ou er ?',
  badge: '*er*',
  blocks: [
    {
      kind: 'columns',
      columns: [
        { label: 'Après avoir ou être', forms: ['il a _chant_^é^', 'il est _all_^é^'] },
        { label: 'Après un autre verbe', forms: ['il va _chant_^er^', 'il veut _jou_^er^'] },
      ],
    },
  ],
  more: [
    {
      kind: 'steps',
      steps: [
        { label: 'Tu hésites ? Remplace par prendre', form: 'il va _prendre_ → il va _chant_*er*' },
        { label: 'Si c’est pris qui va bien', form: 'il a _pris_ → il a _chant_*é*' },
      ],
    },
  ],
  tip: 'On entend la même chose : c’est le mot d’avant qui décide.',
  speech:
    'E accent aigu, ou e, r ? On entend la même chose, c’est le mot d’avant qui décide. ' +
    'Après avoir ou être, c’est le participe, avec e accent aigu : il a chanté. ' +
    'Après un autre verbe, comme aller, vouloir ou pouvoir, c’est l’infinitif, avec e, r : il va chanter. ' +
    'Si tu hésites, remplace par prendre. Il va prendre : donc il va chanter, avec e, r. ' +
    'Il a pris : donc il a chanté, avec e accent aigu.',
};

/** Niveau 3 : les participes qui finissent par u (specs §15.3). */
export const PARTICIPES_U_RULE: ConjStrategy = {
  id: 'participes-u',
  title: 'Les participes en u',
  badge: '*u*',
  blocks: [
    {
      kind: 'columns',
      columns: [
        // Formes courtes : « attendre → attendu » débordait de sa colonne.
        { label: 'Verbes en -dre', forms: ['j’ai _attend_*u*', 'j’ai _perd_*u*', 'j’ai _répond_*u*'] },
        { label: 'À retenir', forms: ['j’ai _v_*u*', 'j’ai _p_*u*', 'j’ai _voul_*u*', 'il est _ven_*u*'] },
      ],
    },
  ],
  more: [
    { kind: 'chips', label: 'Et aussi', forms: ['j’ai _l_*u*', 'j’ai _s_*u*', 'j’ai _b_*u*'] },
    { kind: 'spotlight', form: 'j’ai _e_^u^', caption: 'Avoir : on dit « u », mais ça s’écrit avec un e devant.' },
    { kind: 'note', label: 'Sauf prendre', form: 'j’ai _pri_*s*' },
  ],
  tip: 'Un u tout seul à la fin : pas de e, pas de s, pas de t.',
  speech:
    'Beaucoup de participes finissent par la lettre u, toute seule. ' +
    'Les verbes en d, r, e, comme attendre : j’ai attendu, j’ai perdu, j’ai répondu. ' +
    'Et aussi : j’ai vu, j’ai pu, j’ai voulu, il est venu, j’ai lu, j’ai su, j’ai bu. ' +
    'Attention à avoir : on dit j’ai eu, mais ça s’écrit e, u. ' +
    'Et prendre ne suit pas : j’ai pris, avec un s.',
};

/** Niveau 3 : les participes à lettre finale muette (specs §15.3). */
export const LETTRE_MUETTE_RULE: ConjStrategy = {
  id: 'lettre-muette',
  title: 'La lettre muette du participe',
  badge: '*t*',
  blocks: [
    {
      kind: 'steps',
      steps: [
        { label: 'Dis-le au féminin', form: 'une photo _pri_^s^e' },
        { label: 'La lettre que tu entends s’écrit aussi au masculin', form: 'j’ai _pri_^s^' },
      ],
    },
    {
      kind: 'columns',
      columns: [
        { label: 'Avec un t', forms: ['j’ai _fai_*t*', 'j’ai _di_*t*', 'j’ai _écri_*t*', 'j’ai _ouver_*t*'] },
        { label: 'Avec un s', forms: ['j’ai _pri_*s*', 'j’ai _mi_*s*'] },
      ],
    },
  ],
  tip: 'Faite, dite, écrite, ouverte, prise, mise : au féminin, la lettre s’entend.',
  speech:
    'Certains participes finissent par une lettre qu’on n’entend pas. ' +
    'Pour la trouver, dis le mot au féminin. Une photo prise : on entend le s, donc j’ai pris, avec un s. ' +
    'Une chose faite : on entend le t, donc j’ai fait, avec un t. ' +
    'Avec un t : fait, dit, écrit, ouvert. ' +
    'Avec un s : pris, mis.',
};

/**
 * Les règles de la matière, dans l'ordre de l'écran « Mes règles » — celui de
 * la spec (§15.3) : les marques de personne, ancre de tout le reste, puis la
 * fabrication des temps dans l'ordre du programme, le piège de son, règle
 * annexe, et enfin celles des niveaux 2 et 3.
 */
export const CONJ_RULES: readonly ConjStrategy[] = [
  PERSON_MARKS,
  IMPARFAIT_RULE,
  FUTUR_RULE,
  SON_DOUX_RULE,
  FINIR_RULE,
  POUVOIR_VOULOIR_RULE,
  PRENDRE_RULE,
  PASSE_COMPOSE_RULE,
  E_OU_ER_RULE,
  PARTICIPES_U_RULE,
  LETTRE_MUETTE_RULE,
];

/** La clé du MP3 qui lit la règle (bouton « Écouter »). */
export function conjRuleTtsKey(rule: Pick<ConjStrategy, 'id'>): string {
  return `conj-rule-${rule.id}`;
}
