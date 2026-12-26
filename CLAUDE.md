# Tablito

App d'apprentissage des tables de multiplication (PWA, sans backend).

## Stack

- Approche **nobuild** : ESM natif côté navigateur via import maps.
  Pas de bundler. Voir `BASE=/ npm run build`.
- **Landing statique** : `index.html` contient directement le markup
  HTML de la page d'accueil + un inline script qui boot l'app Preact
  via `import('/src/main.tsx')` au clic ou si l'utilisateur est déjà
  passé la landing (PWA installée, profil en localStorage, ou skip
  flag). Aucun module JS de l'app chargé tant que l'utilisateur n'a
  pas interagi — un visiteur qui repart paie 0 KB de JS app.
- **Preact 10** vendoré dans `vendor/preact/` (fichiers ESM publiés tels
  quels sur npm, copiés par `npm run vendor`). Le code applicatif
  importe `react`/`react-dom` — l'import map (prod + dev + vitest)
  redirige vers `preact/compat`.
- **TypeScript** vérifié par `tsc -b` (noEmit). esbuild fait la
  transformation .tsx → .js (à la volée en dev, en pré-build pour
  prod). Aucune autre étape de transpilation.
- **Lazy-loading** : les écrans secondaires (Badges, Rules,
  ParentDashboard, Privacy, Changelog) sont chargés via `lazy()` +
  `Suspense`. Les écrans du parcours principal (Welcome, RulesIntro,
  Home, Session, Recap, Progress) restent eager pour préserver la
  fluidité de la boucle quotidienne et la synchronicité des tests
  d'intégration. Progress est eager car c'est l'image mystère, la
  récompense tapée à la fin de chaque séance (depuis le Recap) : la
  laisser lazy faisait dépendre cette récompense d'un fetch de chunk
  au moment le plus fragile (fin de séance, WiFi souvent faible).
- **CSS concaténé et minifié** : les fichiers `.css` sources sont
  minifiés un par un (esbuild) puis mergés en un seul `dist/styles.css`
  au build (1 requête HTTP au lieu d'une par fichier). En dev, le serveur
  sert chaque fichier individuellement, non minifié. L'ordre, par chemin
  (composants avant écrans), vient d'une seule fonction partagée par le
  dev et le build, `scripts/css-order.mjs` ; la cascade en dépend à
  spécificité égale. Le split source = convention d'auteur, le browser
  voit toujours 1 fichier.
- **Hauteur d'écran** : jamais `100vh`, `100dvh`, `svh` ni `lvh` pour la
  hauteur d'une page ou d'un conteneur plein écran, ni dans un calcul qui en
  dépend : dans la PWA installée sur Android, Chrome y compte la barre d'état
  (et `svh` y vaut `dvh`), la page dépassait de ~60 px et défilait. La hauteur
  vient des pourcentages (`html`, `body` à `100%`, `#root` en
  `min-height: 100%`, écrans en `flex: 1`, body défile pour un écran long ;
  une modale se borne à son fond `position: fixed; inset: 0`), cf. `#root`
  dans `src/index.css`.
- **Fontes self-hostées** dans `public/fonts/` (régénérées par
  `npm run vendor:fonts` depuis Google Fonts, subset latin).
  Précachées par le SW → 0 réseau dès la 2e visite, identité visuelle
  conservée offline.
- **Service Worker** maison (`scripts/sw.js`) : précache shell +
  lazy-cache média + **cache-first** sur les navigations (cold launch
  instantané). Le précache relit chaque fichier **hors cache** (`?v=<version>`
  + `no-store`) : via le cache HTTP ou le CDN (max-age=600), un appareil mis à
  jour juste après un déploiement figeait les anciennes copies. Un nouveau SW fait `skipWaiting()` + `clients.claim()`
  immédiatement (robuste même si le page-side est dégradé) ; c'est le
  **reload** qui est différé par `pwa-register.js`/`setBusy` tant que
  `App` n'est pas sur un écran "safe" (accueil, bienvenue, « Qui joue ? »,
  et l'accueil de l'espace parent d'un appareil qui ne fait que suivre) ou
  qu'une saisie le retient (avis en cours : `setBusy(true, 'feedback')`). Détection
  des updates : fetch de `/sw.js` au boot (`updateViaCache: 'none'`)
  + `reg.update()` à chaque retour en foreground (cooldown 1 min).
  Évite tout reload mid-séance. **Caches séparés par cycle de vie** :
  le shell est versionné par build (remplacé à chaque déploiement),
  les médias lazy ont un cache par groupe (`audio`, `media`) versionné
  par le **contenu** du groupe — sans quoi chaque mise en ligne jetait
  les images mystère et ~55 Mo de MP3 déjà téléchargés. Les images
  mystère (WebP, ~2 Mo en tout) sont toutes gardées sur l'appareil dès le
  lancement (`src/lib/mysteryImages.ts`). Une preview partage l'origine de la
  prod : elle ne purge que ses caches, et le SW de prod ne touche pas à ses
  fichiers. La
  liste des groupes vit dans `LAZY_GROUPS` (`scripts/cache-config.mjs`), source
  unique injectée dans le SW ; comportement verrouillé par
  `scripts/sw-cache.test.mjs`.
- **i18n (fr/en)** : langue d'interface **globale** (pas par profil),
  persistée dans `localStorage` sous `multiplix-lang`, défaut = langue du
  navigateur. Cœur dans `src/i18n/lang.ts` (`useLang`, `useStrings` pour React ;
  `getLang`/`pickStrings` pour le code hors-React comme `lib/badges`,
  `lib/strategies`, `lib/changelog`) ; le `LangProvider` est dans
  `src/i18n/LangProvider.tsx`. Chaque domaine a son
  module de strings (`src/i18n/*.ts`) exposant un hook `useXStrings()` basé sur
  une table `{ fr, en }` typée. La landing statique de `index.html` est
  bilingue via des `<span data-lang>` togglés par CSS sur `html[lang]` (langue
  fixée avant le 1er paint par l'inline script du `<head>`). Voix : MP3 par
  langue sous `public/audio/tts/<lang>/` (cf. `useTTS`), reconnaissance vocale
  et parsing des nombres parlés branchés sur la langue (`lib/parseSpokenNumber`).
  Les specs publiques et le guide utilisateur restent FR pour l'instant.
- localStorage pour la persistance (pas de backend).
- **Un enfant sur plusieurs appareils** (specs §14.4) : synchro par le canal
  chiffré du suivi à distance (`watches`, même code et même clé). `lib/sync`
  relit, fusionne et redépose sous condition (`publish_watch_if`) ;
  `lib/syncMerge` est la fusion, pure, par fait (union des tentatives, boîte la
  plus basse si les deux côtés ont répondu) et rejoue la série depuis la base.
  Un champ ajouté au profil doit y trouver sa règle de fusion, sinon il est
  recopié tel quel, côté local d'abord (`syncMerge.test.ts`).
- Déploiement : GitHub Pages via GitHub Actions (`BASE=/`), voir
  « Déploiement et previews » plus bas.
- Node minimum : 22.12+ (CI utilise Node 22).

## Structure

- `src/lib/` — logique métier (Leitner, sélection de questions, similarité, badges, stockage)
- `src/components/` — composants UI réutilisables
- `src/screens/` — écrans de l'app (pas de `LandingScreen` : la landing vit dans `index.html`)
- `src/hooks/` — hooks custom (son, timer, streak, confetti)
- `src/static-landing.css` — styles du markup statique de la landing dans `index.html`
- `scripts/` — tooling (dev server, build, preview, vendor, SW templates, vendor-fonts, perf-audit, perf-compare)
- `vendor/preact/` — Preact ESM vendoré (régénéré par `npm run vendor`)
- `public/fonts/` — fontes self-hostées (régénéré par `npm run vendor:fonts`)
- `public/phonetic/fr.txt` — dictionnaire de prononciation du mode vocal épelé (voir plus bas)
- `index.html` — entry avec import map ET la landing statique + bootstrap script inline
- `public/specs/index.html` — spécifications fonctionnelles complètes (déployées en `/specs/` via le `copyTree(PUBLIC, OUT)` du build, dans le thème du site). HTML écrit à la main : éditable directement, plus de `specs-multiplix.md`.
- `TODO.md` — évolutions techniques envisagées (pistes non tranchées)

## Commandes principales

- `npm run dev` — dev server (port 5174, transformation à la volée)
- `npm run build` — produit `dist/` statique (tsc -b + scripts/build.mjs)
- `npm run preview` — sert `dist/` en local (port 5175)
- `npm run vendor` — re-vendore Preact depuis `node_modules/`
- `npm run vendor:fonts` — re-télécharge les fontes Google (latin) dans `public/fonts/`
- `npm run perf:audit` — audit perf en place (Playwright + CDP : timing, Web Vitals, coverage JS/CSS)
- `npm run perf:compare <baseline-ref> [candidate-ref=HEAD]` — compare 2 git refs (Lighthouse + warm-SW)
- `npm test` — vitest (alias `react` → `preact/compat`)

## Déploiement et previews

Trois workflows écrivent sur la branche `gh-pages` : `deploy.yml` (racine, à
chaque push sur main), `preview.yml` (`previews/<slug>/` de chaque PR) et
`preview-cleanup.yml` (à chaque fermeture de PR, suppression de toute preview
sans PR ouverte, donc aussi celles qu'un nettoyage perdu a laissées). Chaque
push sur gh-pages déclenche `pages-build-deployment` (géré par GitHub), qui met
en ligne. Purger à la main : `gh workflow run preview-cleanup.yml`, qui passe
par la file décrite ci-dessous, jamais un push direct sur gh-pages.

**Tout workflow qui écrit sur gh-pages rejoint le groupe de concurrence
`gh-pages` avec `queue: max`** (donc `cancel-in-progress: false`). Sans la file,
GitHub ne garde qu'un run en attente par groupe et annule l'autre en silence :
au merge d'une PR, déploiement et nettoyage arrivent ensemble et l'un des deux
disparaissait. La file garde aussi les écritures une par une, ce qu'exige
peaceiris (il ne réessaie pas un push rejeté). GitHub ne garantit l'ordre de la
file qu'au mieux : le déploiement publie donc la tête de main du moment, jamais
le commit de son événement.

Un run `deploy.yml` vert veut dire « en ligne » : il attend que tablito.app
serve le commit publié dans `/.deploy-sha` (et redemande un build Pages une
fois sinon). À la main : `curl -s https://tablito.app/.deploy-sha`.

## Guide utilisateur

Un guide HTML avec captures d'écran est généré par `npm run user-guide` (script `scripts/generate-user-guide.mjs`). **Bilingue** : une passe par langue (captures pilotées avec l'app dans la langue + HTML localisé). Le FR est à `/guide/`, l'EN à `/guide/en/` ; restreindre avec `GUIDE_LANGS=en`. Les textes de section/légendes vivent dans `SECTIONS_FR`/`SECTIONS_EN` et le chrome de page dans `UI` (objet par langue) du script ; les sélecteurs Playwright qui dépendent de la langue passent par la table `TEXT`.

## Changelog in-app

`src/lib/changelog.ts` alimente la page « Nouveautés » de l'espace parent. Le seuil est élevé : une entrée doit valoir le coup pour le parent qui ouvre la page. On y met les **vraies nouveautés fonctionnelles** (nouvelle feature, changement de comportement notable, bug fixe que le parent avait remarqué). On n'y met PAS les fixes d'UX mineurs (polish, scroll, espacement, typo), les refactos, le CI, le lint, ni les changements purement techniques. Au moindre doute : ne pas ajouter.

## Mode vocal épelé (conjugaison)

En conjugaison, l'enfant peut répondre à l'oral en **épelant** (specs §15.10) :
mode optionnel, fr-only, activé par le même réglage que l'entrée vocale des
maths (`useInputMode`), clavier par défaut. L'appariement ne compare **jamais**
le transcript en orthographe : `src/lib/parseSpelledLetters.ts` projette les mots
transcrits en phonèmes et les compare aux prononciations des noms de lettres
(`src/lib/letterNames.ts`, table maison).

Le dictionnaire de prononciation servi (`public/phonetic/fr.txt`, ~4 Ko) est
**élagué** au vocabulaire fermé du mode par `scripts/generate-phonetic-dict.mjs`
depuis un fichier source de 6 Mo (open-dict-data/ipa-dict, `data/fr_FR.txt`, MIT)
qui n'est **pas dans le repo** :

```bash
PHONETIC_SRC=/chemin/vers/fr_FR.txt node scripts/generate-phonetic-dict.mjs
```

À régénérer quand l'inventaire de la conjugaison change (les formes verbales font
partie des cibles d'appariement) ou quand `letterNames.ts` gagne une lettre. Le
fichier vit dans son propre groupe de cache SW (`phonetic` dans `LAZY_GROUPS`) :
il n'est téléchargé que si le mode vocal est actif.

## Génération des MP3 TTS

Les voix sont pré-générées via `scripts/generate-tts.mjs` (Mistral Voxtral) et checked-in dans `public/audio/tts/`. Le script est idempotent : il ne régénère que les fichiers manquants.

**Multilingue** : un sous-dossier par langue — `public/audio/tts/fr/` et `public/audio/tts/en/` (mêmes clés, chemin `audio/tts/<lang>/<key>.mp3` résolu par `useTTS` selon la langue). `generate-tts.mjs` génère les deux langues par défaut ; restreindre avec `TTS_LANGS=en`. Chaque langue a sa voix Voxtral (constantes `VOICE_ID_FR`/`VOICE_ID_EN` dans le script) ; la voix anglaise est surchargeable par `MISTRAL_VOICE_ID_EN`.

**Quand ajouter un MP3** : ajouter une entrée dans `buildEntriesFr()` ET `buildEntriesEn()` de `scripts/generate-tts.mjs` avec la même `key`, puis générer.

**Clés lues dans une langue fixe** : les verbes irréguliers anglais (specs §16, clés `irr-<verbe>` et `irr-<verbe>-all`) sont de l'anglais quelle que soit la langue de l'interface. Ils ne sont générés que par `buildEntriesEn()` (depuis `src/lib/irregularVerbs.ts`, comme la conjugaison) et `useTTS` résout tout le préfixe `irr-` sous `audio/tts/en/`.

**Clés propres à une langue** : rien n'impose la parité des clés — `LANGS` donne à chaque langue son `build()`. La **conjugaison** en profite : la matière est fr-only (masquée en anglais), donc ses ~360 clés `conj-*` ne sont ajoutées qu'à `buildEntriesFr()`. Elles ne sont pas recopiées dans le script : `loadConjEntries()` transforme `src/lib/conjugationFacts.ts` avec esbuild et appelle `allConjCarrierSentences()` — les phrases porteuses sont des données rédigées à la main, et une copie divergerait en silence. Deux jeux de clés : `conj-<fait>-<rang>` est l'**énoncé** de la question (« Chanter. Demain, je [bip] à la fête. » — le verbe puis la phrase entière, jamais la forme, sinon le MP3 dicte la réponse), `conj-<fait>-0-p` la **phrase complète** lue à l'étape 1 de l'introduction (porteuse 0 seulement, la seule qu'une intro utilise). Les règles de la matière ont aussi leur MP3, `conj-rule-<id>` (bouton « Écouter » de l'écran Règles et de l'astuce de séance), lu depuis le champ `speech` de `src/lib/conjugationRules.ts` — module sans import runtime pour la même raison. `scripts/generate-tts.test.mjs` verrouille la couverture (un MP3 manquant ne produit qu'un 404 avalé par `useTTS`, donc une matière muette sans le moindre message d'erreur).

**Prises vérifiées** (`scripts/tts-takes.mjs`) : une entrée `hide` (énoncé de conjugaison) est synthétisée en entier, forme comprise, puis le mot n° `hide` est couvert d'un bip (pronom élidé, « j’aimais » : le bip ne commence qu'après le /ʒ/, repéré à l'acoustique), situé par un **alignement forcé** de l'audio sur son texte (Vosk, `scripts/align-words.py`, modèle `vosk-model-small-fr-0.22` téléchargé au premier appel dans `~/.cache/vosk`) ; une reconnaissance de l'audio couvert vérifie que la forme ne s'entend plus et que le pronom s'entend encore, le bip étant élargi au besoin. Les horodatages de la transcription Voxtral flottaient de 100 à 300 ms : inutilisables pour ça. Il faut **ffmpeg** et un Python qui a **Vosk** (`pip install vosk` ; `VOSK_PYTHON` pour en désigner un autre que `python3`) ; les workflows les installent quand un tel MP3 manque (action `.github/actions/beep-tools`, via `--needs-beep-tools`). Une entrée `forms` (récitation des verbes irréguliers) est transcrite par Voxtral (`voxtral-mini-latest`) et refaite tant que deux formes qui s'écrivent différemment s'entendent pareil. Au bout de 4 prises, la moins mauvaise est gardée avec un `::warning::` dans le log — jamais un énoncé où la forme s'entend.

**Comment générer** (la clé API n'est jamais en clair dans le repo) :

- **Par défaut, rien à faire : la preview d'une PR génère les MP3 manquants.** Le job `tts` de `preview.yml` lance le script (secret `MISTRAL_API_KEY`), donne les nouveaux fichiers au build de la preview — qui a donc déjà le son — et les commite sur la branche de la PR (commit `assets(tts): MP3 générés par la preview`), puis relance la CI sur ce commit. Ce push déclenche aussi une preview et une CI `pull_request` que GitHub laisse « en attente d'approbation » (`action_required`, acteur bot) : à ignorer, la CI relancée par `workflow_dispatch` couvre le commit et la preview précédente a déjà les MP3. Une seule génération par PR à la fois (un push plus récent annule la précédente), et un MP3 déjà sur la branche n'est jamais écrasé. La fusion emporte les MP3 avec le reste. Sur une PR qui n'ajoute pas de clé, le script ne fait rien. Une PR venue d'un fork n'a pas le secret : pas de génération, la preview reste muette sur les clés nouvelles. **Après un tel commit, `git pull` la branche avant de pousser à nouveau**, sinon le push est refusé.
- **Depuis une session avec la clé en env local** : `node scripts/generate-tts.mjs` puis `git add public/audio/tts && git commit && git push`.
- **Depuis CI / session remote sans la clé, hors PR** (rattrapage sur main) : déclencher le workflow dédié qui utilise le secret repo `MISTRAL_API_KEY` et commit les MP3s sur `main` :
  ```bash
  gh workflow run generate-tts.yml
  gh run watch  # suivre l'exécution
  git pull      # récupérer le commit assets(tts) créé par le workflow
  ```
  Le workflow est défini dans `.github/workflows/generate-tts.yml` et déclenchable manuellement (`workflow_dispatch`). Il déclenche lui-même `deploy.yml` quand il a commité des MP3 : un push fait avec le `GITHUB_TOKEN` ne déclenche pas les workflows `on: push`, donc sans ça les nouveaux MP3 restaient hors ligne (matière muette) jusqu'au prochain vrai push.
