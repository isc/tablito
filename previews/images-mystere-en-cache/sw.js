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
// `activate` d'une nouvelle version jetait aussi les images mystère et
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

const VERSION = "20261225214230"
const BASE = "/previews/images-mystere-en-cache/"
// Une preview de PR partage l'origine de la prod, donc son CacheStorage. Ses
// caches portent son chemin et chacun ne purge que son préfixe : sans ça, ouvrir
// une preview sur un appareil effaçait les caches de la prod. Le préfixe de la
// prod couvre celui des previews, ce qui débarrasse l'appareil des supprimées.
const PREFIX = 'tablito-' + (BASE === '/' ? '' : BASE)
const CACHE = PREFIX + VERSION
const ASSETS = [
  "/previews/images-mystere-en-cache/favicon.svg",
  "/previews/images-mystere-en-cache/fonts/fonts.css",
  "/previews/images-mystere-en-cache/fonts/fraunces-italic-eQ7ZXk8g.woff2",
  "/previews/images-mystere-en-cache/fonts/fraunces-normal-TeP2Xz5c.woff2",
  "/previews/images-mystere-en-cache/fonts/jetbrains-mono-normal-k6OThhvA.woff2",
  "/previews/images-mystere-en-cache/fonts/nunito-normal-aBTMnFcQ.woff2",
  "/previews/images-mystere-en-cache/icons/apple-touch-icon.png",
  "/previews/images-mystere-en-cache/icons/icon-192.png",
  "/previews/images-mystere-en-cache/icons/icon-512.png",
  "/previews/images-mystere-en-cache/icons/icon.svg",
  "/previews/images-mystere-en-cache/index.html",
  "/previews/images-mystere-en-cache/manifest.en.webmanifest",
  "/previews/images-mystere-en-cache/manifest.webmanifest",
  "/previews/images-mystere-en-cache/pwa-register.js",
  "/previews/images-mystere-en-cache/src/App.js",
  "/previews/images-mystere-en-cache/src/components/ActivityStrip.js",
  "/previews/images-mystere-en-cache/src/components/BackChevron.js",
  "/previews/images-mystere-en-cache/src/components/Badge.js",
  "/previews/images-mystere-en-cache/src/components/BadgeDetailModal.js",
  "/previews/images-mystere-en-cache/src/components/ConjFeedbackOverlay.js",
  "/previews/images-mystere-en-cache/src/components/ConjForm.js",
  "/previews/images-mystere-en-cache/src/components/ConjMysteryImage.js",
  "/previews/images-mystere-en-cache/src/components/ConjProgressGrid.js",
  "/previews/images-mystere-en-cache/src/components/ConjQuestionPrompt.js",
  "/previews/images-mystere-en-cache/src/components/ConjRuleListenButton.js",
  "/previews/images-mystere-en-cache/src/components/ConjRuleVisual.js",
  "/previews/images-mystere-en-cache/src/components/ConjVoiceInput.js",
  "/previews/images-mystere-en-cache/src/components/DivisionMysteryImage.js",
  "/previews/images-mystere-en-cache/src/components/DivisionProgressGrid.js",
  "/previews/images-mystere-en-cache/src/components/DivisionStrategyHint.js",
  "/previews/images-mystere-en-cache/src/components/DotGrid.js",
  "/previews/images-mystere-en-cache/src/components/ErrorBoundary.js",
  "/previews/images-mystere-en-cache/src/components/EvolutionChart.js",
  "/previews/images-mystere-en-cache/src/components/ExtendedMysteryImage.js",
  "/previews/images-mystere-en-cache/src/components/ExtendedProgressGrid.js",
  "/previews/images-mystere-en-cache/src/components/ExtendedStrategyHint.js",
  "/previews/images-mystere-en-cache/src/components/Feather.js",
  "/previews/images-mystere-en-cache/src/components/FeedbackModal.js",
  "/previews/images-mystere-en-cache/src/components/FeedbackOverlay.js",
  "/previews/images-mystere-en-cache/src/components/FeedbackStar.js",
  "/previews/images-mystere-en-cache/src/components/FlameIcon.js",
  "/previews/images-mystere-en-cache/src/components/IrrAnswerInput.js",
  "/previews/images-mystere-en-cache/src/components/IrrClassVerbs.js",
  "/previews/images-mystere-en-cache/src/components/IrrFeedbackOverlay.js",
  "/previews/images-mystere-en-cache/src/components/IrrForms.js",
  "/previews/images-mystere-en-cache/src/components/IrrIntro.js",
  "/previews/images-mystere-en-cache/src/components/IrrMysteryImage.js",
  "/previews/images-mystere-en-cache/src/components/IrrProgressGrid.js",
  "/previews/images-mystere-en-cache/src/components/IrrVoiceInput.js",
  "/previews/images-mystere-en-cache/src/components/LanguageToggle.js",
  "/previews/images-mystere-en-cache/src/components/LeitnerGrid.js",
  "/previews/images-mystere-en-cache/src/components/LetterKeyboard.js",
  "/previews/images-mystere-en-cache/src/components/ListenButton.js",
  "/previews/images-mystere-en-cache/src/components/Mascot.js",
  "/previews/images-mystere-en-cache/src/components/Modal.js",
  "/previews/images-mystere-en-cache/src/components/MysteryGrid.js",
  "/previews/images-mystere-en-cache/src/components/MysteryImage.js",
  "/previews/images-mystere-en-cache/src/components/NumPad.js",
  "/previews/images-mystere-en-cache/src/components/ParentBoxChart.js",
  "/previews/images-mystere-en-cache/src/components/ParentChildPicker.js",
  "/previews/images-mystere-en-cache/src/components/ParentFeedbackButton.js",
  "/previews/images-mystere-en-cache/src/components/ParentGate.js",
  "/previews/images-mystere-en-cache/src/components/ParentHardFacts.js",
  "/previews/images-mystere-en-cache/src/components/ParentHelpPage.js",
  "/previews/images-mystere-en-cache/src/components/ParentHomeIdea.js",
  "/previews/images-mystere-en-cache/src/components/ParentJourney.js",
  "/previews/images-mystere-en-cache/src/components/ParentMastery.js",
  "/previews/images-mystere-en-cache/src/components/ParentOverview.js",
  "/previews/images-mystere-en-cache/src/components/ParentProfilesPage.js",
  "/previews/images-mystere-en-cache/src/components/ParentQrPanel.js",
  "/previews/images-mystere-en-cache/src/components/ParentSegmented.js",
  "/previews/images-mystere-en-cache/src/components/ParentSettingIcons.js",
  "/previews/images-mystere-en-cache/src/components/ParentSettingRow.js",
  "/previews/images-mystere-en-cache/src/components/ParentSettingsList.js",
  "/previews/images-mystere-en-cache/src/components/ParentSubjectDetail.js",
  "/previews/images-mystere-en-cache/src/components/ParentWatchPage.js",
  "/previews/images-mystere-en-cache/src/components/ParentWatchPairing.js",
  "/previews/images-mystere-en-cache/src/components/ParentWeekCard.js",
  "/previews/images-mystere-en-cache/src/components/ProfileAvatar.js",
  "/previews/images-mystere-en-cache/src/components/ProgressGrid.js",
  "/previews/images-mystere-en-cache/src/components/PushPrefRow.js",
  "/previews/images-mystere-en-cache/src/components/QrCanvas.js",
  "/previews/images-mystere-en-cache/src/components/RemainderMysteryImage.js",
  "/previews/images-mystere-en-cache/src/components/RemainderProgressGrid.js",
  "/previews/images-mystere-en-cache/src/components/RemainderStrategyHint.js",
  "/previews/images-mystere-en-cache/src/components/StrategyHint.js",
  "/previews/images-mystere-en-cache/src/components/StrategyHintShell.js",
  "/previews/images-mystere-en-cache/src/components/StreakDetailModal.js",
  "/previews/images-mystere-en-cache/src/components/TensGrid.js",
  "/previews/images-mystere-en-cache/src/components/VoiceInput.js",
  "/previews/images-mystere-en-cache/src/components/conjHintLine.js",
  "/previews/images-mystere-en-cache/src/hooks/useBackGesture.js",
  "/previews/images-mystere-en-cache/src/hooks/useConfetti.js",
  "/previews/images-mystere-en-cache/src/hooks/useCopyFeedback.js",
  "/previews/images-mystere-en-cache/src/hooks/useInputMode.js",
  "/previews/images-mystere-en-cache/src/hooks/useLatestRef.js",
  "/previews/images-mystere-en-cache/src/hooks/usePushPref.js",
  "/previews/images-mystere-en-cache/src/hooks/useQrScan.js",
  "/previews/images-mystere-en-cache/src/hooks/useSound.js",
  "/previews/images-mystere-en-cache/src/hooks/useSpeechRecognition.js",
  "/previews/images-mystere-en-cache/src/hooks/useTTS.js",
  "/previews/images-mystere-en-cache/src/hooks/useWakeLock.js",
  "/previews/images-mystere-en-cache/src/i18n/LangProvider.js",
  "/previews/images-mystere-en-cache/src/i18n/app.js",
  "/previews/images-mystere-en-cache/src/i18n/badges.js",
  "/previews/images-mystere-en-cache/src/i18n/changelog.js",
  "/previews/images-mystere-en-cache/src/i18n/conjugation.js",
  "/previews/images-mystere-en-cache/src/i18n/home.js",
  "/previews/images-mystere-en-cache/src/i18n/homeIdea.js",
  "/previews/images-mystere-en-cache/src/i18n/irregular.js",
  "/previews/images-mystere-en-cache/src/i18n/journey.js",
  "/previews/images-mystere-en-cache/src/i18n/lang.js",
  "/previews/images-mystere-en-cache/src/i18n/language.js",
  "/previews/images-mystere-en-cache/src/i18n/onboarding.js",
  "/previews/images-mystere-en-cache/src/i18n/parent.js",
  "/previews/images-mystere-en-cache/src/i18n/parentGate.js",
  "/previews/images-mystere-en-cache/src/i18n/privacy.js",
  "/previews/images-mystere-en-cache/src/i18n/progress.js",
  "/previews/images-mystere-en-cache/src/i18n/recap.js",
  "/previews/images-mystere-en-cache/src/i18n/session.js",
  "/previews/images-mystere-en-cache/src/i18n/strategies.js",
  "/previews/images-mystere-en-cache/src/i18n/tense.js",
  "/previews/images-mystere-en-cache/src/i18n/voice.js",
  "/previews/images-mystere-en-cache/src/i18n/week.js",
  "/previews/images-mystere-en-cache/src/lib/activity.js",
  "/previews/images-mystere-en-cache/src/lib/audioContext.js",
  "/previews/images-mystere-en-cache/src/lib/badges.js",
  "/previews/images-mystere-en-cache/src/lib/changelog.js",
  "/previews/images-mystere-en-cache/src/lib/codec.js",
  "/previews/images-mystere-en-cache/src/lib/conjugationComposer.js",
  "/previews/images-mystere-en-cache/src/lib/conjugationFacts.js",
  "/previews/images-mystere-en-cache/src/lib/conjugationInterference.js",
  "/previews/images-mystere-en-cache/src/lib/conjugationPlacement.js",
  "/previews/images-mystere-en-cache/src/lib/conjugationRules.js",
  "/previews/images-mystere-en-cache/src/lib/conjugationStrategies.js",
  "/previews/images-mystere-en-cache/src/lib/dailyComposer.js",
  "/previews/images-mystere-en-cache/src/lib/debugTools.js",
  "/previews/images-mystere-en-cache/src/lib/divisionComposer.js",
  "/previews/images-mystere-en-cache/src/lib/divisionFacts.js",
  "/previews/images-mystere-en-cache/src/lib/divisionStrategies.js",
  "/previews/images-mystere-en-cache/src/lib/extendedComposer.js",
  "/previews/images-mystere-en-cache/src/lib/extendedFacts.js",
  "/previews/images-mystere-en-cache/src/lib/extendedStrategies.js",
  "/previews/images-mystere-en-cache/src/lib/facts.js",
  "/previews/images-mystere-en-cache/src/lib/feedback.js",
  "/previews/images-mystere-en-cache/src/lib/hardestFacts.js",
  "/previews/images-mystere-en-cache/src/lib/homeIdea.js",
  "/previews/images-mystere-en-cache/src/lib/install.js",
  "/previews/images-mystere-en-cache/src/lib/irregularComposer.js",
  "/previews/images-mystere-en-cache/src/lib/irregularPlacement.js",
  "/previews/images-mystere-en-cache/src/lib/irregularVerbs.js",
  "/previews/images-mystere-en-cache/src/lib/journey.js",
  "/previews/images-mystere-en-cache/src/lib/leitner.js",
  "/previews/images-mystere-en-cache/src/lib/letterKeys.js",
  "/previews/images-mystere-en-cache/src/lib/letterNames.js",
  "/previews/images-mystere-en-cache/src/lib/micPreflight.js",
  "/previews/images-mystere-en-cache/src/lib/mysteryImages.js",
  "/previews/images-mystere-en-cache/src/lib/parseEnglishNumber.js",
  "/previews/images-mystere-en-cache/src/lib/parseFrenchNumber.js",
  "/previews/images-mystere-en-cache/src/lib/parseSpelledLetters.js",
  "/previews/images-mystere-en-cache/src/lib/parseSpokenIrregular.js",
  "/previews/images-mystere-en-cache/src/lib/parseSpokenLargeNumber.js",
  "/previews/images-mystere-en-cache/src/lib/parseSpokenNumber.js",
  "/previews/images-mystere-en-cache/src/lib/parseSpokenRemainder.js",
  "/previews/images-mystere-en-cache/src/lib/phoneticDict.js",
  "/previews/images-mystere-en-cache/src/lib/placement.js",
  "/previews/images-mystere-en-cache/src/lib/push.js",
  "/previews/images-mystere-en-cache/src/lib/questionClock.js",
  "/previews/images-mystere-en-cache/src/lib/remainderComposer.js",
  "/previews/images-mystere-en-cache/src/lib/remainderFacts.js",
  "/previews/images-mystere-en-cache/src/lib/remainderStrategies.js",
  "/previews/images-mystere-en-cache/src/lib/sessionComposer.js",
  "/previews/images-mystere-en-cache/src/lib/sessionItemView.js",
  "/previews/images-mystere-en-cache/src/lib/sessionTiming.js",
  "/previews/images-mystere-en-cache/src/lib/similarity.js",
  "/previews/images-mystere-en-cache/src/lib/spokenNumber.js",
  "/previews/images-mystere-en-cache/src/lib/storage.js",
  "/previews/images-mystere-en-cache/src/lib/strategies.js",
  "/previews/images-mystere-en-cache/src/lib/streak.js",
  "/previews/images-mystere-en-cache/src/lib/subjectSuggestion.js",
  "/previews/images-mystere-en-cache/src/lib/supabase.js",
  "/previews/images-mystere-en-cache/src/lib/sync.js",
  "/previews/images-mystere-en-cache/src/lib/syncMerge.js",
  "/previews/images-mystere-en-cache/src/lib/transfer.js",
  "/previews/images-mystere-en-cache/src/lib/utils.js",
  "/previews/images-mystere-en-cache/src/lib/version.js",
  "/previews/images-mystere-en-cache/src/lib/voiceDebug.js",
  "/previews/images-mystere-en-cache/src/lib/watch.js",
  "/previews/images-mystere-en-cache/src/lib/watchStore.js",
  "/previews/images-mystere-en-cache/src/lib/weekSummary.js",
  "/previews/images-mystere-en-cache/src/main.js",
  "/previews/images-mystere-en-cache/src/screens/BadgesScreen.js",
  "/previews/images-mystere-en-cache/src/screens/ChangelogScreen.js",
  "/previews/images-mystere-en-cache/src/screens/ConjPlacementScreen.js",
  "/previews/images-mystere-en-cache/src/screens/HomeScreen.js",
  "/previews/images-mystere-en-cache/src/screens/IrrPlacementScreen.js",
  "/previews/images-mystere-en-cache/src/screens/ParentDashboard.js",
  "/previews/images-mystere-en-cache/src/screens/PrivacyScreen.js",
  "/previews/images-mystere-en-cache/src/screens/ProfileSelectScreen.js",
  "/previews/images-mystere-en-cache/src/screens/ProgressScreen.js",
  "/previews/images-mystere-en-cache/src/screens/RecapScreen.js",
  "/previews/images-mystere-en-cache/src/screens/RulesIntroScreen.js",
  "/previews/images-mystere-en-cache/src/screens/RulesScreen.js",
  "/previews/images-mystere-en-cache/src/screens/SessionScreen.js",
  "/previews/images-mystere-en-cache/src/screens/WelcomeScreen.js",
  "/previews/images-mystere-en-cache/src/types.js",
  "/previews/images-mystere-en-cache/styles.css",
  "/previews/images-mystere-en-cache/vendor/preact/compat-client.mjs",
  "/previews/images-mystere-en-cache/vendor/preact/compat.module.js",
  "/previews/images-mystere-en-cache/vendor/preact/hooks.module.js",
  "/previews/images-mystere-en-cache/vendor/preact/jsx-runtime.module.js",
  "/previews/images-mystere-en-cache/vendor/preact/preact.module.js"
]

// { groupe: [préfixes d'URL] } et { groupe: hash du contenu } — cf. LAZY_GROUPS
// dans scripts/cache-config.mjs, source unique de la liste.
const LAZY_GROUPS = {"audio":["/previews/images-mystere-en-cache/audio/"],"media":["/previews/images-mystere-en-cache/mystery/"],"splash":["/previews/images-mystere-en-cache/splash/"],"landing":["/previews/images-mystere-en-cache/video/","/previews/images-mystere-en-cache/img/hero-poster"],"qrscan":["/previews/images-mystere-en-cache/vendor/qr-scanner/"],"phonetic":["/previews/images-mystere-en-cache/phonetic/"],"qrgen":["/previews/images-mystere-en-cache/vendor/lean-qr/"]}
const LAZY_VERSIONS = {"audio":"4fce07c478fd","media":"970d20207cea","splash":"7cd2da5fda63","landing":"ece39f6d51b0","qrscan":"1ddb9a3148cc","phonetic":"56f7baa305f7","qrgen":"6c1f3275c362"}

// cf. STANDALONE_DOCS dans scripts/cache-config.mjs (source unique).
const STANDALONE_DOCS = ["/guide/","/specs/","/previews/"]

const LAZY_CACHES = {}
for (const group of Object.keys(LAZY_GROUPS)) {
  LAZY_CACHES[group] = PREFIX + group + '-' + LAZY_VERSIONS[group]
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
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && !KEEP.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return
  const url = new URL(e.request.url)
  if (url.origin !== self.location.origin) return
  // Les previews vivent dans le scope de la prod, qui contrôle donc leur 1re
  // visite. Les ranger ici les figerait : `caches.match` cherche dans tous les
  // caches, et cette copie passerait avant celles de leur propre SW.
  if (url.pathname.startsWith(BASE + 'previews/')) return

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

  // Autres GET : cache-first, lazy-cache au passage. `waitUntil` tient le SW en
  // vie jusqu'à la fin de l'écriture : la réponse est rendue dès les en-têtes, et
  // le navigateur a le droit d'arrêter le SW ensuite, écriture en cours ou non.
  e.respondWith(
    caches.match(e.request).then((cached) => cached || fetch(e.request).then((res) => {
      if (res.ok && res.type === 'basic') {
        const clone = res.clone()
        e.waitUntil(caches.open(cacheNameFor(url.pathname)).then((c) => c.put(e.request, clone)))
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
