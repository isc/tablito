// Service Worker minimal.
//
// Stratégie :
//  - install : precache du shell (HTML, JS, CSS, vendor, icônes — pas
//    les médias lourds qui sont chargés à la demande), relu frais hors de
//    tout cache (cf. precache), puis skipWaiting()
//    pour activer immédiatement. La protection "ne pas reloader pendant
//    une séance" est gérée page-side (pwa-register.js diffère le reload
//    tant que `busy=true`).
//  - activate : suppression des caches périmés + clients.claim(), pour
//    que les pages déjà ouvertes reçoivent un `controllerchange` (qui
//    déclenche le reload côté page).
//  - navigation : cache-first sur le shell `index.html` (cold launch
//    instantané, plus aucune attente réseau pour ouvrir l'app). Le
//    fallback réseau couvre uniquement le cas pathologique où le shell
//    n'est pas dans le cache (1re install pas terminée).
//  - autre GET : cache-first puis lazy-cache si succès réseau.
//
// Les caches sont séparés par cycle de vie. Le shell est versionné par build
// (son contenu doit changer à chaque déploiement) ; les médias lazy (MP3,
// images mystère, splash…) ont leur propre cache versionné par leur CONTENU,
// calculé au build. Avant, tout partageait le cache versionné par build : le
// `activate` d'une nouvelle version jetait aussi les ~13 Mo d'images mystère et
// les ~55 Mo de MP3 déjà téléchargés, qui repartaient sur le réseau au premier
// usage — d'autant plus visible que GitHub Pages sert ces fichiers en
// `max-age=600`, donc sans filet côté cache HTTP.
//
// Historique : avant, le SW attendait un message SKIP_WAITING du page-side
// pour skipWaiting. Ça dépendait d'un `pwa-register.js` qui s'exécutait
// correctement. Si pour une raison X le page-side ne pouvait pas envoyer
// le message (bug, ancienne version cachée), les SWs s'accumulaient en
// `waiting` indéfiniment et aucune mise à jour ne se propageait. Le fait
// que la décision soit prise SW-side la rend robuste à n'importe quel
// état dégradé du code page.
//
// Les marqueurs de version, de base path et de liste d'assets sont
// substitués par scripts/build.mjs.

const VERSION = "20261225091417"
const CACHE = 'tablito-' + VERSION
const BASE = "/previews/chasse-bugs-2026-12-25/"
const ASSETS = [
  "/previews/chasse-bugs-2026-12-25/favicon.svg",
  "/previews/chasse-bugs-2026-12-25/fonts/fonts.css",
  "/previews/chasse-bugs-2026-12-25/fonts/fraunces-italic-eQ7ZXk8g.woff2",
  "/previews/chasse-bugs-2026-12-25/fonts/fraunces-normal-TeP2Xz5c.woff2",
  "/previews/chasse-bugs-2026-12-25/fonts/jetbrains-mono-normal-k6OThhvA.woff2",
  "/previews/chasse-bugs-2026-12-25/fonts/nunito-normal-aBTMnFcQ.woff2",
  "/previews/chasse-bugs-2026-12-25/icons/apple-touch-icon.png",
  "/previews/chasse-bugs-2026-12-25/icons/icon-192.png",
  "/previews/chasse-bugs-2026-12-25/icons/icon-512.png",
  "/previews/chasse-bugs-2026-12-25/icons/icon.svg",
  "/previews/chasse-bugs-2026-12-25/index.html",
  "/previews/chasse-bugs-2026-12-25/manifest.en.webmanifest",
  "/previews/chasse-bugs-2026-12-25/manifest.webmanifest",
  "/previews/chasse-bugs-2026-12-25/pwa-register.js",
  "/previews/chasse-bugs-2026-12-25/src/App.js",
  "/previews/chasse-bugs-2026-12-25/src/components/ActivityStrip.js",
  "/previews/chasse-bugs-2026-12-25/src/components/BackChevron.js",
  "/previews/chasse-bugs-2026-12-25/src/components/Badge.js",
  "/previews/chasse-bugs-2026-12-25/src/components/BadgeDetailModal.js",
  "/previews/chasse-bugs-2026-12-25/src/components/ConjFeedbackOverlay.js",
  "/previews/chasse-bugs-2026-12-25/src/components/ConjForm.js",
  "/previews/chasse-bugs-2026-12-25/src/components/ConjMysteryImage.js",
  "/previews/chasse-bugs-2026-12-25/src/components/ConjProgressGrid.js",
  "/previews/chasse-bugs-2026-12-25/src/components/ConjQuestionPrompt.js",
  "/previews/chasse-bugs-2026-12-25/src/components/ConjRuleListenButton.js",
  "/previews/chasse-bugs-2026-12-25/src/components/ConjRuleVisual.js",
  "/previews/chasse-bugs-2026-12-25/src/components/ConjVoiceInput.js",
  "/previews/chasse-bugs-2026-12-25/src/components/DivisionMysteryImage.js",
  "/previews/chasse-bugs-2026-12-25/src/components/DivisionProgressGrid.js",
  "/previews/chasse-bugs-2026-12-25/src/components/DivisionStrategyHint.js",
  "/previews/chasse-bugs-2026-12-25/src/components/DotGrid.js",
  "/previews/chasse-bugs-2026-12-25/src/components/ErrorBoundary.js",
  "/previews/chasse-bugs-2026-12-25/src/components/EvolutionChart.js",
  "/previews/chasse-bugs-2026-12-25/src/components/ExtendedMysteryImage.js",
  "/previews/chasse-bugs-2026-12-25/src/components/ExtendedProgressGrid.js",
  "/previews/chasse-bugs-2026-12-25/src/components/ExtendedStrategyHint.js",
  "/previews/chasse-bugs-2026-12-25/src/components/Feather.js",
  "/previews/chasse-bugs-2026-12-25/src/components/FeedbackModal.js",
  "/previews/chasse-bugs-2026-12-25/src/components/FeedbackOverlay.js",
  "/previews/chasse-bugs-2026-12-25/src/components/FeedbackStar.js",
  "/previews/chasse-bugs-2026-12-25/src/components/FlameIcon.js",
  "/previews/chasse-bugs-2026-12-25/src/components/IrrAnswerInput.js",
  "/previews/chasse-bugs-2026-12-25/src/components/IrrClassVerbs.js",
  "/previews/chasse-bugs-2026-12-25/src/components/IrrFeedbackOverlay.js",
  "/previews/chasse-bugs-2026-12-25/src/components/IrrForms.js",
  "/previews/chasse-bugs-2026-12-25/src/components/IrrIntro.js",
  "/previews/chasse-bugs-2026-12-25/src/components/IrrMysteryImage.js",
  "/previews/chasse-bugs-2026-12-25/src/components/IrrProgressGrid.js",
  "/previews/chasse-bugs-2026-12-25/src/components/IrrVoiceInput.js",
  "/previews/chasse-bugs-2026-12-25/src/components/LanguageToggle.js",
  "/previews/chasse-bugs-2026-12-25/src/components/LeitnerGrid.js",
  "/previews/chasse-bugs-2026-12-25/src/components/LetterKeyboard.js",
  "/previews/chasse-bugs-2026-12-25/src/components/ListenButton.js",
  "/previews/chasse-bugs-2026-12-25/src/components/Mascot.js",
  "/previews/chasse-bugs-2026-12-25/src/components/Modal.js",
  "/previews/chasse-bugs-2026-12-25/src/components/MysteryGrid.js",
  "/previews/chasse-bugs-2026-12-25/src/components/MysteryImage.js",
  "/previews/chasse-bugs-2026-12-25/src/components/NumPad.js",
  "/previews/chasse-bugs-2026-12-25/src/components/ParentBoxChart.js",
  "/previews/chasse-bugs-2026-12-25/src/components/ParentChildPicker.js",
  "/previews/chasse-bugs-2026-12-25/src/components/ParentFeedbackButton.js",
  "/previews/chasse-bugs-2026-12-25/src/components/ParentGate.js",
  "/previews/chasse-bugs-2026-12-25/src/components/ParentHardFacts.js",
  "/previews/chasse-bugs-2026-12-25/src/components/ParentHelpPage.js",
  "/previews/chasse-bugs-2026-12-25/src/components/ParentHomeIdea.js",
  "/previews/chasse-bugs-2026-12-25/src/components/ParentJourney.js",
  "/previews/chasse-bugs-2026-12-25/src/components/ParentMastery.js",
  "/previews/chasse-bugs-2026-12-25/src/components/ParentOverview.js",
  "/previews/chasse-bugs-2026-12-25/src/components/ParentProfilesPage.js",
  "/previews/chasse-bugs-2026-12-25/src/components/ParentQrPanel.js",
  "/previews/chasse-bugs-2026-12-25/src/components/ParentSegmented.js",
  "/previews/chasse-bugs-2026-12-25/src/components/ParentSettingIcons.js",
  "/previews/chasse-bugs-2026-12-25/src/components/ParentSettingRow.js",
  "/previews/chasse-bugs-2026-12-25/src/components/ParentSettingsList.js",
  "/previews/chasse-bugs-2026-12-25/src/components/ParentSubjectDetail.js",
  "/previews/chasse-bugs-2026-12-25/src/components/ParentWatchPage.js",
  "/previews/chasse-bugs-2026-12-25/src/components/ParentWatchPairing.js",
  "/previews/chasse-bugs-2026-12-25/src/components/ParentWeekCard.js",
  "/previews/chasse-bugs-2026-12-25/src/components/ProfileAvatar.js",
  "/previews/chasse-bugs-2026-12-25/src/components/ProgressGrid.js",
  "/previews/chasse-bugs-2026-12-25/src/components/PushPrefRow.js",
  "/previews/chasse-bugs-2026-12-25/src/components/QrCanvas.js",
  "/previews/chasse-bugs-2026-12-25/src/components/RemainderMysteryImage.js",
  "/previews/chasse-bugs-2026-12-25/src/components/RemainderProgressGrid.js",
  "/previews/chasse-bugs-2026-12-25/src/components/RemainderStrategyHint.js",
  "/previews/chasse-bugs-2026-12-25/src/components/StrategyHint.js",
  "/previews/chasse-bugs-2026-12-25/src/components/StrategyHintShell.js",
  "/previews/chasse-bugs-2026-12-25/src/components/StreakDetailModal.js",
  "/previews/chasse-bugs-2026-12-25/src/components/TensGrid.js",
  "/previews/chasse-bugs-2026-12-25/src/components/VoiceInput.js",
  "/previews/chasse-bugs-2026-12-25/src/components/conjHintLine.js",
  "/previews/chasse-bugs-2026-12-25/src/hooks/useBackGesture.js",
  "/previews/chasse-bugs-2026-12-25/src/hooks/useConfetti.js",
  "/previews/chasse-bugs-2026-12-25/src/hooks/useCopyFeedback.js",
  "/previews/chasse-bugs-2026-12-25/src/hooks/useInputMode.js",
  "/previews/chasse-bugs-2026-12-25/src/hooks/useLatestRef.js",
  "/previews/chasse-bugs-2026-12-25/src/hooks/usePushPref.js",
  "/previews/chasse-bugs-2026-12-25/src/hooks/useQrScan.js",
  "/previews/chasse-bugs-2026-12-25/src/hooks/useSound.js",
  "/previews/chasse-bugs-2026-12-25/src/hooks/useSpeechRecognition.js",
  "/previews/chasse-bugs-2026-12-25/src/hooks/useTTS.js",
  "/previews/chasse-bugs-2026-12-25/src/hooks/useWakeLock.js",
  "/previews/chasse-bugs-2026-12-25/src/i18n/LangProvider.js",
  "/previews/chasse-bugs-2026-12-25/src/i18n/app.js",
  "/previews/chasse-bugs-2026-12-25/src/i18n/badges.js",
  "/previews/chasse-bugs-2026-12-25/src/i18n/changelog.js",
  "/previews/chasse-bugs-2026-12-25/src/i18n/conjugation.js",
  "/previews/chasse-bugs-2026-12-25/src/i18n/home.js",
  "/previews/chasse-bugs-2026-12-25/src/i18n/homeIdea.js",
  "/previews/chasse-bugs-2026-12-25/src/i18n/irregular.js",
  "/previews/chasse-bugs-2026-12-25/src/i18n/journey.js",
  "/previews/chasse-bugs-2026-12-25/src/i18n/lang.js",
  "/previews/chasse-bugs-2026-12-25/src/i18n/language.js",
  "/previews/chasse-bugs-2026-12-25/src/i18n/onboarding.js",
  "/previews/chasse-bugs-2026-12-25/src/i18n/parent.js",
  "/previews/chasse-bugs-2026-12-25/src/i18n/parentGate.js",
  "/previews/chasse-bugs-2026-12-25/src/i18n/privacy.js",
  "/previews/chasse-bugs-2026-12-25/src/i18n/progress.js",
  "/previews/chasse-bugs-2026-12-25/src/i18n/recap.js",
  "/previews/chasse-bugs-2026-12-25/src/i18n/session.js",
  "/previews/chasse-bugs-2026-12-25/src/i18n/strategies.js",
  "/previews/chasse-bugs-2026-12-25/src/i18n/tense.js",
  "/previews/chasse-bugs-2026-12-25/src/i18n/voice.js",
  "/previews/chasse-bugs-2026-12-25/src/i18n/week.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/activity.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/audioContext.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/badges.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/changelog.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/codec.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/conjugationComposer.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/conjugationFacts.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/conjugationInterference.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/conjugationPlacement.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/conjugationRules.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/conjugationStrategies.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/dailyComposer.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/debugTools.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/divisionComposer.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/divisionFacts.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/divisionStrategies.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/extendedComposer.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/extendedFacts.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/extendedStrategies.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/facts.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/feedback.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/hardestFacts.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/homeIdea.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/install.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/irregularComposer.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/irregularPlacement.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/irregularVerbs.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/journey.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/leitner.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/letterKeys.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/letterNames.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/micPreflight.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/parseEnglishNumber.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/parseFrenchNumber.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/parseSpelledLetters.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/parseSpokenIrregular.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/parseSpokenLargeNumber.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/parseSpokenNumber.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/parseSpokenRemainder.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/phoneticDict.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/placement.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/push.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/questionClock.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/remainderComposer.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/remainderFacts.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/remainderStrategies.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/sessionComposer.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/sessionItemView.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/sessionTiming.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/similarity.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/spokenNumber.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/storage.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/strategies.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/streak.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/subjectSuggestion.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/supabase.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/sync.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/syncMerge.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/transfer.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/utils.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/version.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/voiceDebug.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/watch.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/watchStore.js",
  "/previews/chasse-bugs-2026-12-25/src/lib/weekSummary.js",
  "/previews/chasse-bugs-2026-12-25/src/main.js",
  "/previews/chasse-bugs-2026-12-25/src/screens/BadgesScreen.js",
  "/previews/chasse-bugs-2026-12-25/src/screens/ChangelogScreen.js",
  "/previews/chasse-bugs-2026-12-25/src/screens/ConjPlacementScreen.js",
  "/previews/chasse-bugs-2026-12-25/src/screens/HomeScreen.js",
  "/previews/chasse-bugs-2026-12-25/src/screens/IrrPlacementScreen.js",
  "/previews/chasse-bugs-2026-12-25/src/screens/ParentDashboard.js",
  "/previews/chasse-bugs-2026-12-25/src/screens/PrivacyScreen.js",
  "/previews/chasse-bugs-2026-12-25/src/screens/ProfileSelectScreen.js",
  "/previews/chasse-bugs-2026-12-25/src/screens/ProgressScreen.js",
  "/previews/chasse-bugs-2026-12-25/src/screens/RecapScreen.js",
  "/previews/chasse-bugs-2026-12-25/src/screens/RulesIntroScreen.js",
  "/previews/chasse-bugs-2026-12-25/src/screens/RulesScreen.js",
  "/previews/chasse-bugs-2026-12-25/src/screens/SessionScreen.js",
  "/previews/chasse-bugs-2026-12-25/src/screens/WelcomeScreen.js",
  "/previews/chasse-bugs-2026-12-25/src/types.js",
  "/previews/chasse-bugs-2026-12-25/styles.css",
  "/previews/chasse-bugs-2026-12-25/vendor/preact/compat-client.mjs",
  "/previews/chasse-bugs-2026-12-25/vendor/preact/compat.module.js",
  "/previews/chasse-bugs-2026-12-25/vendor/preact/hooks.module.js",
  "/previews/chasse-bugs-2026-12-25/vendor/preact/jsx-runtime.module.js",
  "/previews/chasse-bugs-2026-12-25/vendor/preact/preact.module.js"
]

// { groupe: [préfixes d'URL] } et { groupe: hash du contenu } — cf. LAZY_GROUPS
// dans scripts/build.mjs, qui est la source unique de la liste.
const LAZY_GROUPS = {"audio":["/previews/chasse-bugs-2026-12-25/audio/"],"media":["/previews/chasse-bugs-2026-12-25/mystery/"],"splash":["/previews/chasse-bugs-2026-12-25/splash/"],"landing":["/previews/chasse-bugs-2026-12-25/video/","/previews/chasse-bugs-2026-12-25/img/hero-poster"],"qrscan":["/previews/chasse-bugs-2026-12-25/vendor/qr-scanner/"],"phonetic":["/previews/chasse-bugs-2026-12-25/phonetic/"],"qrgen":["/previews/chasse-bugs-2026-12-25/vendor/lean-qr/"]}
const LAZY_VERSIONS = {"audio":"4fce07c478fd","media":"451f226cdafa","splash":"7cd2da5fda63","landing":"ece39f6d51b0","qrscan":"1ddb9a3148cc","phonetic":"56f7baa305f7","qrgen":"6c1f3275c362"}

// cf. STANDALONE_DOCS dans scripts/cache-config.mjs (source unique).
const STANDALONE_DOCS = ["/guide/","/specs/","/previews/"]

const LAZY_CACHES = {}
for (const group of Object.keys(LAZY_GROUPS)) {
  LAZY_CACHES[group] = 'tablito-' + group + '-' + LAZY_VERSIONS[group]
}
const KEEP = [CACHE].concat(Object.values(LAZY_CACHES))

// Cache d'écriture d'une réponse lazy-cachée. Tout ce qui n'est pas un média
// (pages du guide, specs…) retombe sur le cache shell, donc suit le cycle de vie
// des déploiements comme avant.
function cacheNameFor(pathname) {
  for (const group of Object.keys(LAZY_GROUPS)) {
    if (LAZY_GROUPS[group].some((p) => pathname.startsWith(p))) return LAZY_CACHES[group]
  }
  return CACHE
}

// Précache tolérant aux échecs. `cache.addAll()` est ATOMIQUE : un seul asset
// qui échoue à se télécharger (fréquent sur WiFi faible — l'environnement où le
// cache offline est justement le plus utile) rejette TOUT le précache, l'install
// échoue, et l'appareil reste sans cache pour cette version. On cache donc asset
// par asset : ce qui passe est gardé, le reste sera lazy-caché à la 1re requête
// réseau réussie (cf. fetch handler). L'install réussit toujours.
//
// Chaque fichier est relu FRAIS : la version dans l'URL (et `no-store`)
// court-circuite le cache HTTP du navigateur et le CDN de GitHub Pages, qui
// servent tout en max-age=600. Sans ça, un appareil mis à jour dans les minutes
// qui suivaient un déploiement rangeait les ANCIENNES copies sous le nom du
// nouveau cache, et restait figé sur la version d'avant jusqu'au déploiement
// suivant : son SW étant à jour, plus rien ne revérifiait ces fichiers (vécu le
// 03/10/2026). La réponse est recopiée pour être rangée et servie sous son URL
// propre, sans la version.
function precache() {
  return caches.open(CACHE).then((c) =>
    Promise.allSettled(ASSETS.map((a) =>
      fetch(a + '?v=' + VERSION, { cache: 'no-store' }).then((res) => {
        if (!res.ok) throw new Error(a + ' : ' + res.status)
        return c.put(a, new Response(res.body, res))
      })
    ))
  )
}

self.addEventListener('install', (e) => {
  e.waitUntil(precache().then(() => self.skipWaiting()))
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => KEEP.indexOf(k) === -1).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return
  const url = new URL(e.request.url)
  if (url.origin !== self.location.origin) return

  // Navigation : cache-first sur le shell. Sert le `index.html` précaché
  // sans toucher au réseau → cold launch instantané. Les nouvelles versions
  // arrivent par le mécanisme SW (cf. pwa-register.js).
  // Exceptions (équivalent du navigateFallbackDenylist VitePWA) : le guide
  // et les specs vivent sous leur propre index.html, et les previews de PR
  // vivent dans le scope du SW de prod mais ne doivent pas être masquées
  // par le shell de prod. On laisse le browser gérer.
  if (e.request.mode === 'navigate') {
    if (STANDALONE_DOCS.some((d) => url.pathname.includes(d))) {
      return
    }
    e.respondWith(
      caches.match(BASE + 'index.html').then((cached) => cached || fetch(e.request))
    )
    return
  }

  // Autres GET : cache-first, lazy-cache au passage.
  e.respondWith(
    caches.match(e.request).then((cached) => cached || fetch(e.request).then((res) => {
      if (res.ok && res.type === 'basic') {
        const clone = res.clone()
        caches.open(cacheNameFor(url.pathname)).then((c) => c.put(e.request, clone))
      }
      return res
    }))
  )
})

// Push : rappel quotidien de séance ou recap hebdomadaire du suivi à distance
// (cf. scripts/send-reminders.mjs). Le payload est un JSON {title, body, url,
// tag}. Fallback défensif si le payload manque/est illisible.
self.addEventListener('push', (e) => {
  let data = {}
  try { data = e.data ? e.data.json() : {} } catch { data = {} }
  const title = data.title || 'Tablito'
  const body = data.body || "C'est l'heure de ta séance Tablito ! 🎯"
  const url = data.url || BASE
  // Un tag par type : au sein d'un type, une notif non lue est remplacée plutôt
  // qu'empilée — mais un recap ne doit pas effacer un rappel de séance, ni
  // l'inverse (ils ne s'adressent même pas à la même personne).
  const tag = data.tag || 'daily-reminder'
  e.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: BASE + 'icons/icon-192.png',
      badge: BASE + 'icons/icon-192.png',
      tag,
      data: { url },
    })
  )
})

// Clic sur la notif : focus une fenêtre de l'app déjà ouverte, sinon en ouvre une.
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const target = (e.notification.data && e.notification.data.url) || BASE
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const c of clients) {
        if (!('focus' in c)) continue
        // Une app déjà ouverte reprend là où elle en était : sans navigation, le
        // fragment de la notification serait ignoré et le parent retomberait sur
        // l'écran précédent au lieu du recap. On ne navigue QUE dans ce cas — le
        // rappel quotidien pointe sur la racine, et rediriger un enfant en pleine
        // séance lui ferait perdre sa séance.
        const needsNavigate = 'navigate' in c && target !== BASE && c.url !== target
        if (!needsNavigate) return c.focus()
        // navigate() REJETTE sur un client non contrôlé par ce SW — et matchAll
        // ci-dessus inclut volontairement les non contrôlés. Sans ce catch, le
        // rejet remonte au waitUntil et le clic ne fait plus rien du tout.
        return c
          .navigate(target)
          .then((n) => (n || c).focus())
          .catch(() => c.focus())
      }
      if (self.clients.openWindow) return self.clients.openWindow(target)
    })
  )
})
