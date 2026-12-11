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

const VERSION = "20261211120818"
const CACHE = 'tablito-' + VERSION
const BASE = "/previews/claude-feedback-envoy-a971af/"
const ASSETS = [
  "/previews/claude-feedback-envoy-a971af/favicon.svg",
  "/previews/claude-feedback-envoy-a971af/fonts/fonts.css",
  "/previews/claude-feedback-envoy-a971af/fonts/fraunces-italic-eQ7ZXk8g.woff2",
  "/previews/claude-feedback-envoy-a971af/fonts/fraunces-normal-TeP2Xz5c.woff2",
  "/previews/claude-feedback-envoy-a971af/fonts/jetbrains-mono-normal-k6OThhvA.woff2",
  "/previews/claude-feedback-envoy-a971af/fonts/nunito-normal-aBTMnFcQ.woff2",
  "/previews/claude-feedback-envoy-a971af/icons/apple-touch-icon.png",
  "/previews/claude-feedback-envoy-a971af/icons/icon-192.png",
  "/previews/claude-feedback-envoy-a971af/icons/icon-512.png",
  "/previews/claude-feedback-envoy-a971af/icons/icon.svg",
  "/previews/claude-feedback-envoy-a971af/index.html",
  "/previews/claude-feedback-envoy-a971af/manifest.en.webmanifest",
  "/previews/claude-feedback-envoy-a971af/manifest.webmanifest",
  "/previews/claude-feedback-envoy-a971af/pwa-register.js",
  "/previews/claude-feedback-envoy-a971af/src/App.js",
  "/previews/claude-feedback-envoy-a971af/src/components/ActivityStrip.js",
  "/previews/claude-feedback-envoy-a971af/src/components/BackChevron.js",
  "/previews/claude-feedback-envoy-a971af/src/components/Badge.js",
  "/previews/claude-feedback-envoy-a971af/src/components/BadgeDetailModal.js",
  "/previews/claude-feedback-envoy-a971af/src/components/ConjFeedbackOverlay.js",
  "/previews/claude-feedback-envoy-a971af/src/components/ConjForm.js",
  "/previews/claude-feedback-envoy-a971af/src/components/ConjMysteryImage.js",
  "/previews/claude-feedback-envoy-a971af/src/components/ConjProgressGrid.js",
  "/previews/claude-feedback-envoy-a971af/src/components/ConjQuestionPrompt.js",
  "/previews/claude-feedback-envoy-a971af/src/components/ConjRuleListenButton.js",
  "/previews/claude-feedback-envoy-a971af/src/components/ConjRuleVisual.js",
  "/previews/claude-feedback-envoy-a971af/src/components/ConjVoiceInput.js",
  "/previews/claude-feedback-envoy-a971af/src/components/DivisionMysteryImage.js",
  "/previews/claude-feedback-envoy-a971af/src/components/DivisionProgressGrid.js",
  "/previews/claude-feedback-envoy-a971af/src/components/DivisionStrategyHint.js",
  "/previews/claude-feedback-envoy-a971af/src/components/DotGrid.js",
  "/previews/claude-feedback-envoy-a971af/src/components/ErrorBoundary.js",
  "/previews/claude-feedback-envoy-a971af/src/components/EvolutionChart.js",
  "/previews/claude-feedback-envoy-a971af/src/components/Feather.js",
  "/previews/claude-feedback-envoy-a971af/src/components/FeedbackModal.js",
  "/previews/claude-feedback-envoy-a971af/src/components/FeedbackOverlay.js",
  "/previews/claude-feedback-envoy-a971af/src/components/FeedbackStar.js",
  "/previews/claude-feedback-envoy-a971af/src/components/FlameIcon.js",
  "/previews/claude-feedback-envoy-a971af/src/components/IrrAnswerInput.js",
  "/previews/claude-feedback-envoy-a971af/src/components/IrrClassVerbs.js",
  "/previews/claude-feedback-envoy-a971af/src/components/IrrFeedbackOverlay.js",
  "/previews/claude-feedback-envoy-a971af/src/components/IrrForms.js",
  "/previews/claude-feedback-envoy-a971af/src/components/IrrIntro.js",
  "/previews/claude-feedback-envoy-a971af/src/components/IrrMysteryImage.js",
  "/previews/claude-feedback-envoy-a971af/src/components/IrrProgressGrid.js",
  "/previews/claude-feedback-envoy-a971af/src/components/IrrVoiceInput.js",
  "/previews/claude-feedback-envoy-a971af/src/components/LanguageToggle.js",
  "/previews/claude-feedback-envoy-a971af/src/components/LeitnerGrid.js",
  "/previews/claude-feedback-envoy-a971af/src/components/LetterKeyboard.js",
  "/previews/claude-feedback-envoy-a971af/src/components/ListenButton.js",
  "/previews/claude-feedback-envoy-a971af/src/components/Mascot.js",
  "/previews/claude-feedback-envoy-a971af/src/components/Modal.js",
  "/previews/claude-feedback-envoy-a971af/src/components/MysteryGrid.js",
  "/previews/claude-feedback-envoy-a971af/src/components/MysteryImage.js",
  "/previews/claude-feedback-envoy-a971af/src/components/NumPad.js",
  "/previews/claude-feedback-envoy-a971af/src/components/ParentBoxChart.js",
  "/previews/claude-feedback-envoy-a971af/src/components/ParentChildPicker.js",
  "/previews/claude-feedback-envoy-a971af/src/components/ParentFeedbackButton.js",
  "/previews/claude-feedback-envoy-a971af/src/components/ParentGate.js",
  "/previews/claude-feedback-envoy-a971af/src/components/ParentHardFacts.js",
  "/previews/claude-feedback-envoy-a971af/src/components/ParentHelpPage.js",
  "/previews/claude-feedback-envoy-a971af/src/components/ParentHomeIdea.js",
  "/previews/claude-feedback-envoy-a971af/src/components/ParentJourney.js",
  "/previews/claude-feedback-envoy-a971af/src/components/ParentMastery.js",
  "/previews/claude-feedback-envoy-a971af/src/components/ParentOverview.js",
  "/previews/claude-feedback-envoy-a971af/src/components/ParentProfilesPage.js",
  "/previews/claude-feedback-envoy-a971af/src/components/ParentQrPanel.js",
  "/previews/claude-feedback-envoy-a971af/src/components/ParentSegmented.js",
  "/previews/claude-feedback-envoy-a971af/src/components/ParentSettingIcons.js",
  "/previews/claude-feedback-envoy-a971af/src/components/ParentSettingRow.js",
  "/previews/claude-feedback-envoy-a971af/src/components/ParentSettingsList.js",
  "/previews/claude-feedback-envoy-a971af/src/components/ParentSubjectDetail.js",
  "/previews/claude-feedback-envoy-a971af/src/components/ParentWatchPage.js",
  "/previews/claude-feedback-envoy-a971af/src/components/ParentWatchPairing.js",
  "/previews/claude-feedback-envoy-a971af/src/components/ParentWeekCard.js",
  "/previews/claude-feedback-envoy-a971af/src/components/ProfileAvatar.js",
  "/previews/claude-feedback-envoy-a971af/src/components/ProgressGrid.js",
  "/previews/claude-feedback-envoy-a971af/src/components/PushPrefRow.js",
  "/previews/claude-feedback-envoy-a971af/src/components/QrCanvas.js",
  "/previews/claude-feedback-envoy-a971af/src/components/RemainderMysteryImage.js",
  "/previews/claude-feedback-envoy-a971af/src/components/RemainderProgressGrid.js",
  "/previews/claude-feedback-envoy-a971af/src/components/RemainderStrategyHint.js",
  "/previews/claude-feedback-envoy-a971af/src/components/StrategyHint.js",
  "/previews/claude-feedback-envoy-a971af/src/components/StrategyHintShell.js",
  "/previews/claude-feedback-envoy-a971af/src/components/StreakDetailModal.js",
  "/previews/claude-feedback-envoy-a971af/src/components/VoiceInput.js",
  "/previews/claude-feedback-envoy-a971af/src/components/conjHintLine.js",
  "/previews/claude-feedback-envoy-a971af/src/hooks/useBackGesture.js",
  "/previews/claude-feedback-envoy-a971af/src/hooks/useConfetti.js",
  "/previews/claude-feedback-envoy-a971af/src/hooks/useCopyFeedback.js",
  "/previews/claude-feedback-envoy-a971af/src/hooks/useInputMode.js",
  "/previews/claude-feedback-envoy-a971af/src/hooks/useLatestRef.js",
  "/previews/claude-feedback-envoy-a971af/src/hooks/usePushPref.js",
  "/previews/claude-feedback-envoy-a971af/src/hooks/useQrScan.js",
  "/previews/claude-feedback-envoy-a971af/src/hooks/useSound.js",
  "/previews/claude-feedback-envoy-a971af/src/hooks/useSpeechRecognition.js",
  "/previews/claude-feedback-envoy-a971af/src/hooks/useTTS.js",
  "/previews/claude-feedback-envoy-a971af/src/hooks/useWakeLock.js",
  "/previews/claude-feedback-envoy-a971af/src/i18n/LangProvider.js",
  "/previews/claude-feedback-envoy-a971af/src/i18n/app.js",
  "/previews/claude-feedback-envoy-a971af/src/i18n/badges.js",
  "/previews/claude-feedback-envoy-a971af/src/i18n/changelog.js",
  "/previews/claude-feedback-envoy-a971af/src/i18n/conjugation.js",
  "/previews/claude-feedback-envoy-a971af/src/i18n/home.js",
  "/previews/claude-feedback-envoy-a971af/src/i18n/homeIdea.js",
  "/previews/claude-feedback-envoy-a971af/src/i18n/irregular.js",
  "/previews/claude-feedback-envoy-a971af/src/i18n/journey.js",
  "/previews/claude-feedback-envoy-a971af/src/i18n/lang.js",
  "/previews/claude-feedback-envoy-a971af/src/i18n/language.js",
  "/previews/claude-feedback-envoy-a971af/src/i18n/onboarding.js",
  "/previews/claude-feedback-envoy-a971af/src/i18n/parent.js",
  "/previews/claude-feedback-envoy-a971af/src/i18n/parentGate.js",
  "/previews/claude-feedback-envoy-a971af/src/i18n/privacy.js",
  "/previews/claude-feedback-envoy-a971af/src/i18n/progress.js",
  "/previews/claude-feedback-envoy-a971af/src/i18n/recap.js",
  "/previews/claude-feedback-envoy-a971af/src/i18n/session.js",
  "/previews/claude-feedback-envoy-a971af/src/i18n/strategies.js",
  "/previews/claude-feedback-envoy-a971af/src/i18n/tense.js",
  "/previews/claude-feedback-envoy-a971af/src/i18n/voice.js",
  "/previews/claude-feedback-envoy-a971af/src/i18n/week.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/activity.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/audioContext.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/badges.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/changelog.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/codec.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/conjugationComposer.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/conjugationFacts.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/conjugationInterference.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/conjugationPlacement.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/conjugationRules.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/conjugationStrategies.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/dailyComposer.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/debugTools.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/divisionComposer.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/divisionFacts.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/divisionStrategies.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/facts.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/feedback.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/hardestFacts.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/homeIdea.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/install.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/irregularComposer.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/irregularPlacement.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/irregularVerbs.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/journey.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/leitner.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/letterKeys.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/letterNames.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/micPreflight.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/parseEnglishNumber.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/parseFrenchNumber.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/parseSpelledLetters.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/parseSpokenIrregular.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/parseSpokenNumber.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/parseSpokenRemainder.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/phoneticDict.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/placement.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/push.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/questionClock.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/remainderComposer.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/remainderFacts.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/remainderStrategies.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/sessionComposer.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/sessionItemView.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/sessionTiming.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/similarity.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/spokenNumber.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/storage.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/strategies.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/streak.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/subjectSuggestion.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/supabase.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/sync.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/syncMerge.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/transfer.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/utils.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/version.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/voiceDebug.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/watch.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/watchStore.js",
  "/previews/claude-feedback-envoy-a971af/src/lib/weekSummary.js",
  "/previews/claude-feedback-envoy-a971af/src/main.js",
  "/previews/claude-feedback-envoy-a971af/src/screens/BadgesScreen.js",
  "/previews/claude-feedback-envoy-a971af/src/screens/ChangelogScreen.js",
  "/previews/claude-feedback-envoy-a971af/src/screens/ConjPlacementScreen.js",
  "/previews/claude-feedback-envoy-a971af/src/screens/HomeScreen.js",
  "/previews/claude-feedback-envoy-a971af/src/screens/IrrPlacementScreen.js",
  "/previews/claude-feedback-envoy-a971af/src/screens/ParentDashboard.js",
  "/previews/claude-feedback-envoy-a971af/src/screens/PrivacyScreen.js",
  "/previews/claude-feedback-envoy-a971af/src/screens/ProfileSelectScreen.js",
  "/previews/claude-feedback-envoy-a971af/src/screens/ProgressScreen.js",
  "/previews/claude-feedback-envoy-a971af/src/screens/RecapScreen.js",
  "/previews/claude-feedback-envoy-a971af/src/screens/RulesIntroScreen.js",
  "/previews/claude-feedback-envoy-a971af/src/screens/RulesScreen.js",
  "/previews/claude-feedback-envoy-a971af/src/screens/SessionScreen.js",
  "/previews/claude-feedback-envoy-a971af/src/screens/WelcomeScreen.js",
  "/previews/claude-feedback-envoy-a971af/src/types.js",
  "/previews/claude-feedback-envoy-a971af/styles.css",
  "/previews/claude-feedback-envoy-a971af/vendor/preact/compat-client.mjs",
  "/previews/claude-feedback-envoy-a971af/vendor/preact/compat.module.js",
  "/previews/claude-feedback-envoy-a971af/vendor/preact/hooks.module.js",
  "/previews/claude-feedback-envoy-a971af/vendor/preact/jsx-runtime.module.js",
  "/previews/claude-feedback-envoy-a971af/vendor/preact/preact.module.js"
]

// { groupe: [préfixes d'URL] } et { groupe: hash du contenu } — cf. LAZY_GROUPS
// dans scripts/build.mjs, qui est la source unique de la liste.
const LAZY_GROUPS = {"audio":["/previews/claude-feedback-envoy-a971af/audio/"],"media":["/previews/claude-feedback-envoy-a971af/mystery/"],"splash":["/previews/claude-feedback-envoy-a971af/splash/"],"landing":["/previews/claude-feedback-envoy-a971af/video/","/previews/claude-feedback-envoy-a971af/img/hero-poster"],"qrscan":["/previews/claude-feedback-envoy-a971af/vendor/qr-scanner/"],"phonetic":["/previews/claude-feedback-envoy-a971af/phonetic/"],"qrgen":["/previews/claude-feedback-envoy-a971af/vendor/lean-qr/"]}
const LAZY_VERSIONS = {"audio":"31460c1dfa5d","media":"451f226cdafa","splash":"7cd2da5fda63","landing":"ece39f6d51b0","qrscan":"1ddb9a3148cc","phonetic":"d1617f475a5e","qrgen":"6c1f3275c362"}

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
