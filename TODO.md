# TODO — Tablito

Suivi léger des évolutions techniques envisagées mais non encore tranchées.

## Algorithme d'introduction

- **Strictesse de `shouldIntroduceNew`** — la condition actuelle exige que **tous** les faits introduits soient en boîte ≥ 2 pour qu'un nouveau fait soit introduit. Avantage : pas de surcharge cognitive. Inconvénient : une erreur d'inattention sur un fait bien connu bloque les introductions tant qu'il n'est pas repromu. Priorité moyenne.
  - Pistes : n'exiger la boîte ≥ 2 que sur les faits introduits dans les N dernières séances, ou exiger 90 % plutôt que 100 %.
  - Pointeur : `src/lib/sessionComposer.ts` (fonction `shouldIntroduceNew`)

## Mode vocal

- **Seuils Leitner en mode vocal** — l'UI feedback passe à 2 s / 3 s en mode vocal (au lieu de 3 s / 5 s), mais la promotion Leitner reste sur 5 s. À réviser après observation sur voix d'enfant réelle. Priorité faible.
  - Pointeur : `src/screens/SessionScreen.tsx`

- **Épellation sur voix d'enfant réelle** — le mode vocal épelé de la conjugaison (specs §15.10) apparie en espace phonémique, donc toute transcription homophone est inoffensive par construction. Reste à observer ce que le recognizer produit vraiment sur des noms de lettres isolés dits par un enfant : les ratés (aucune lettre reconnue) sont sans conséquence Leitner mais coûtent une re-demande, et deux d'affilée renvoient au clavier. Si un nom de lettre revient systématiquement mal transcrit, l'ajouter à `names` dans `src/lib/letterNames.ts` suffit (`?voicedebug=1` affiche les transcripts). Priorité moyenne.
  - Pointeur : `src/lib/letterNames.ts`, `src/lib/parseSpelledLetters.ts`

- **Support offline strict du mode vocal** — `SpeechRecognition` (Chrome) nécessite une connexion. Si on veut un mode vocal hors-ligne, évaluer un moteur local (Whisper.cpp WASM, Vosk français compact). Attention au coût en taille de bundle. Priorité faible.

- **Mots isolés ratés sur Android** — le `SpeechRecognizer` Android (via Web Speech) ne détecte souvent pas un mot court isolé (« quatre ») : son VAD exige une parole soutenue, calibré Assistant/dictée. Mitigations en place : astuce « réponds par une phrase » (Android) + acceptation du nombre répété (« quatre quatre »). Pour la vraie parité iOS : re-tester `SpeechRecognition.available({processLocally: true})` à chaque version majeure de Chrome Android (« unavailable » en 2026 — quand Google embarquera les modèles on-device, le problème peut disparaître gratuitement) ; sinon moteur local WASM dédié aux ~100 mots-nombres (rejoint le point offline ci-dessus). Priorité moyenne.
  - Pointeur : `src/components/VoiceInput.tsx` (`pauseMicDuringTTS`), `src/lib/spokenNumber.ts` (heuristique répétition)

## Plateforme Android

- **Migration edge-to-edge (Chrome Android 135+)** — le contenu web peut s'étendre sous la barre de navigation gestuelle. Aujourd'hui on l'esquive, et la hauteur de la page vient des pourcentages (`html`, `body` à `100%`, `#root` en `min-height: 100%`), jamais des unités de viewport : dans la PWA installée, Chrome compte la barre d'état dans `100vh` et `100dvh` (`dvh=898` pour une fenêtre de 841 sur le Pixel en juillet 2026), et `svh` y vaut `dvh` faute de barre de navigateur, donc l'ancien `100svh` n'était pas une parade sûre. La migration propre : `viewport-fit=cover` dans le meta viewport + `env(safe-area-inset-bottom)` sur les éléments ancrés en bas (cartes de l'accueil, pavé numérique de séance…) pour occuper tout l'écran sans masquer de contenu. Priorité moyenne.
  - Pointeur : `index.html` (meta viewport), `src/index.css` (#root), `scripts/android-emu-check.mjs` (mesures sur le vrai Chrome Android)
