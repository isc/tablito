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

const VERSION = "20261225163541"
const CACHE = 'tablito-' + VERSION
const BASE = "/previews/jour-local/"
const ASSETS = [
  "/previews/jour-local/favicon.svg",
  "/previews/jour-local/fonts/fonts.css",
  "/previews/jour-local/fonts/fraunces-italic-eQ7ZXk8g.woff2",
  "/previews/jour-local/fonts/fraunces-normal-TeP2Xz5c.woff2",
  "/previews/jour-local/fonts/jetbrains-mono-normal-k6OThhvA.woff2",
  "/previews/jour-local/fonts/nunito-normal-aBTMnFcQ.woff2",
  "/previews/jour-local/icons/apple-touch-icon.png",
  "/previews/jour-local/icons/icon-192.png",
  "/previews/jour-local/icons/icon-512.png",
  "/previews/jour-local/icons/icon.svg",
  "/previews/jour-local/index.html",
  "/previews/jour-local/manifest.en.webmanifest",
  "/previews/jour-local/manifest.webmanifest",
  "/previews/jour-local/pwa-register.js",
  "/previews/jour-local/src/App.js",
  "/previews/jour-local/src/components/ActivityStrip.js",
  "/previews/jour-local/src/components/BackChevron.js",
  "/previews/jour-local/src/components/Badge.js",
  "/previews/jour-local/src/components/BadgeDetailModal.js",
  "/previews/jour-local/src/components/ConjFeedbackOverlay.js",
  "/previews/jour-local/src/components/ConjForm.js",
  "/previews/jour-local/src/components/ConjMysteryImage.js",
  "/previews/jour-local/src/components/ConjProgressGrid.js",
  "/previews/jour-local/src/components/ConjQuestionPrompt.js",
  "/previews/jour-local/src/components/ConjRuleListenButton.js",
  "/previews/jour-local/src/components/ConjRuleVisual.js",
  "/previews/jour-local/src/components/ConjVoiceInput.js",
  "/previews/jour-local/src/components/DivisionMysteryImage.js",
  "/previews/jour-local/src/components/DivisionProgressGrid.js",
  "/previews/jour-local/src/components/DivisionStrategyHint.js",
  "/previews/jour-local/src/components/DotGrid.js",
  "/previews/jour-local/src/components/ErrorBoundary.js",
  "/previews/jour-local/src/components/EvolutionChart.js",
  "/previews/jour-local/src/components/ExtendedMysteryImage.js",
  "/previews/jour-local/src/components/ExtendedProgressGrid.js",
  "/previews/jour-local/src/components/ExtendedStrategyHint.js",
  "/previews/jour-local/src/components/Feather.js",
  "/previews/jour-local/src/components/FeedbackModal.js",
  "/previews/jour-local/src/components/FeedbackOverlay.js",
  "/previews/jour-local/src/components/FeedbackStar.js",
  "/previews/jour-local/src/components/FlameIcon.js",
  "/previews/jour-local/src/components/IrrAnswerInput.js",
  "/previews/jour-local/src/components/IrrClassVerbs.js",
  "/previews/jour-local/src/components/IrrFeedbackOverlay.js",
  "/previews/jour-local/src/components/IrrForms.js",
  "/previews/jour-local/src/components/IrrIntro.js",
  "/previews/jour-local/src/components/IrrMysteryImage.js",
  "/previews/jour-local/src/components/IrrProgressGrid.js",
  "/previews/jour-local/src/components/IrrVoiceInput.js",
  "/previews/jour-local/src/components/LanguageToggle.js",
  "/previews/jour-local/src/components/LeitnerGrid.js",
  "/previews/jour-local/src/components/LetterKeyboard.js",
  "/previews/jour-local/src/components/ListenButton.js",
  "/previews/jour-local/src/components/Mascot.js",
  "/previews/jour-local/src/components/Modal.js",
  "/previews/jour-local/src/components/MysteryGrid.js",
  "/previews/jour-local/src/components/MysteryImage.js",
  "/previews/jour-local/src/components/NumPad.js",
  "/previews/jour-local/src/components/ParentBoxChart.js",
  "/previews/jour-local/src/components/ParentChildPicker.js",
  "/previews/jour-local/src/components/ParentFeedbackButton.js",
  "/previews/jour-local/src/components/ParentGate.js",
  "/previews/jour-local/src/components/ParentHardFacts.js",
  "/previews/jour-local/src/components/ParentHelpPage.js",
  "/previews/jour-local/src/components/ParentHomeIdea.js",
  "/previews/jour-local/src/components/ParentJourney.js",
  "/previews/jour-local/src/components/ParentMastery.js",
  "/previews/jour-local/src/components/ParentOverview.js",
  "/previews/jour-local/src/components/ParentProfilesPage.js",
  "/previews/jour-local/src/components/ParentQrPanel.js",
  "/previews/jour-local/src/components/ParentSegmented.js",
  "/previews/jour-local/src/components/ParentSettingIcons.js",
  "/previews/jour-local/src/components/ParentSettingRow.js",
  "/previews/jour-local/src/components/ParentSettingsList.js",
  "/previews/jour-local/src/components/ParentSubjectDetail.js",
  "/previews/jour-local/src/components/ParentWatchPage.js",
  "/previews/jour-local/src/components/ParentWatchPairing.js",
  "/previews/jour-local/src/components/ParentWeekCard.js",
  "/previews/jour-local/src/components/ProfileAvatar.js",
  "/previews/jour-local/src/components/ProgressGrid.js",
  "/previews/jour-local/src/components/PushPrefRow.js",
  "/previews/jour-local/src/components/QrCanvas.js",
  "/previews/jour-local/src/components/RemainderMysteryImage.js",
  "/previews/jour-local/src/components/RemainderProgressGrid.js",
  "/previews/jour-local/src/components/RemainderStrategyHint.js",
  "/previews/jour-local/src/components/StrategyHint.js",
  "/previews/jour-local/src/components/StrategyHintShell.js",
  "/previews/jour-local/src/components/StreakDetailModal.js",
  "/previews/jour-local/src/components/TensGrid.js",
  "/previews/jour-local/src/components/VoiceInput.js",
  "/previews/jour-local/src/components/conjHintLine.js",
  "/previews/jour-local/src/hooks/useBackGesture.js",
  "/previews/jour-local/src/hooks/useConfetti.js",
  "/previews/jour-local/src/hooks/useCopyFeedback.js",
  "/previews/jour-local/src/hooks/useInputMode.js",
  "/previews/jour-local/src/hooks/useLatestRef.js",
  "/previews/jour-local/src/hooks/usePushPref.js",
  "/previews/jour-local/src/hooks/useQrScan.js",
  "/previews/jour-local/src/hooks/useSound.js",
  "/previews/jour-local/src/hooks/useSpeechRecognition.js",
  "/previews/jour-local/src/hooks/useTTS.js",
  "/previews/jour-local/src/hooks/useWakeLock.js",
  "/previews/jour-local/src/i18n/LangProvider.js",
  "/previews/jour-local/src/i18n/app.js",
  "/previews/jour-local/src/i18n/badges.js",
  "/previews/jour-local/src/i18n/changelog.js",
  "/previews/jour-local/src/i18n/conjugation.js",
  "/previews/jour-local/src/i18n/home.js",
  "/previews/jour-local/src/i18n/homeIdea.js",
  "/previews/jour-local/src/i18n/irregular.js",
  "/previews/jour-local/src/i18n/journey.js",
  "/previews/jour-local/src/i18n/lang.js",
  "/previews/jour-local/src/i18n/language.js",
  "/previews/jour-local/src/i18n/onboarding.js",
  "/previews/jour-local/src/i18n/parent.js",
  "/previews/jour-local/src/i18n/parentGate.js",
  "/previews/jour-local/src/i18n/privacy.js",
  "/previews/jour-local/src/i18n/progress.js",
  "/previews/jour-local/src/i18n/recap.js",
  "/previews/jour-local/src/i18n/session.js",
  "/previews/jour-local/src/i18n/strategies.js",
  "/previews/jour-local/src/i18n/tense.js",
  "/previews/jour-local/src/i18n/voice.js",
  "/previews/jour-local/src/i18n/week.js",
  "/previews/jour-local/src/lib/activity.js",
  "/previews/jour-local/src/lib/audioContext.js",
  "/previews/jour-local/src/lib/badges.js",
  "/previews/jour-local/src/lib/changelog.js",
  "/previews/jour-local/src/lib/codec.js",
  "/previews/jour-local/src/lib/conjugationComposer.js",
  "/previews/jour-local/src/lib/conjugationFacts.js",
  "/previews/jour-local/src/lib/conjugationInterference.js",
  "/previews/jour-local/src/lib/conjugationPlacement.js",
  "/previews/jour-local/src/lib/conjugationRules.js",
  "/previews/jour-local/src/lib/conjugationStrategies.js",
  "/previews/jour-local/src/lib/dailyComposer.js",
  "/previews/jour-local/src/lib/debugTools.js",
  "/previews/jour-local/src/lib/divisionComposer.js",
  "/previews/jour-local/src/lib/divisionFacts.js",
  "/previews/jour-local/src/lib/divisionStrategies.js",
  "/previews/jour-local/src/lib/extendedComposer.js",
  "/previews/jour-local/src/lib/extendedFacts.js",
  "/previews/jour-local/src/lib/extendedStrategies.js",
  "/previews/jour-local/src/lib/facts.js",
  "/previews/jour-local/src/lib/feedback.js",
  "/previews/jour-local/src/lib/hardestFacts.js",
  "/previews/jour-local/src/lib/homeIdea.js",
  "/previews/jour-local/src/lib/install.js",
  "/previews/jour-local/src/lib/irregularComposer.js",
  "/previews/jour-local/src/lib/irregularPlacement.js",
  "/previews/jour-local/src/lib/irregularVerbs.js",
  "/previews/jour-local/src/lib/journey.js",
  "/previews/jour-local/src/lib/leitner.js",
  "/previews/jour-local/src/lib/letterKeys.js",
  "/previews/jour-local/src/lib/letterNames.js",
  "/previews/jour-local/src/lib/micPreflight.js",
  "/previews/jour-local/src/lib/parseEnglishNumber.js",
  "/previews/jour-local/src/lib/parseFrenchNumber.js",
  "/previews/jour-local/src/lib/parseSpelledLetters.js",
  "/previews/jour-local/src/lib/parseSpokenIrregular.js",
  "/previews/jour-local/src/lib/parseSpokenLargeNumber.js",
  "/previews/jour-local/src/lib/parseSpokenNumber.js",
  "/previews/jour-local/src/lib/parseSpokenRemainder.js",
  "/previews/jour-local/src/lib/phoneticDict.js",
  "/previews/jour-local/src/lib/placement.js",
  "/previews/jour-local/src/lib/push.js",
  "/previews/jour-local/src/lib/questionClock.js",
  "/previews/jour-local/src/lib/remainderComposer.js",
  "/previews/jour-local/src/lib/remainderFacts.js",
  "/previews/jour-local/src/lib/remainderStrategies.js",
  "/previews/jour-local/src/lib/sessionComposer.js",
  "/previews/jour-local/src/lib/sessionItemView.js",
  "/previews/jour-local/src/lib/sessionTiming.js",
  "/previews/jour-local/src/lib/similarity.js",
  "/previews/jour-local/src/lib/spokenNumber.js",
  "/previews/jour-local/src/lib/storage.js",
  "/previews/jour-local/src/lib/strategies.js",
  "/previews/jour-local/src/lib/streak.js",
  "/previews/jour-local/src/lib/subjectSuggestion.js",
  "/previews/jour-local/src/lib/supabase.js",
  "/previews/jour-local/src/lib/sync.js",
  "/previews/jour-local/src/lib/syncMerge.js",
  "/previews/jour-local/src/lib/transfer.js",
  "/previews/jour-local/src/lib/utils.js",
  "/previews/jour-local/src/lib/version.js",
  "/previews/jour-local/src/lib/voiceDebug.js",
  "/previews/jour-local/src/lib/watch.js",
  "/previews/jour-local/src/lib/watchStore.js",
  "/previews/jour-local/src/lib/weekSummary.js",
  "/previews/jour-local/src/main.js",
  "/previews/jour-local/src/screens/BadgesScreen.js",
  "/previews/jour-local/src/screens/ChangelogScreen.js",
  "/previews/jour-local/src/screens/ConjPlacementScreen.js",
  "/previews/jour-local/src/screens/HomeScreen.js",
  "/previews/jour-local/src/screens/IrrPlacementScreen.js",
  "/previews/jour-local/src/screens/ParentDashboard.js",
  "/previews/jour-local/src/screens/PrivacyScreen.js",
  "/previews/jour-local/src/screens/ProfileSelectScreen.js",
  "/previews/jour-local/src/screens/ProgressScreen.js",
  "/previews/jour-local/src/screens/RecapScreen.js",
  "/previews/jour-local/src/screens/RulesIntroScreen.js",
  "/previews/jour-local/src/screens/RulesScreen.js",
  "/previews/jour-local/src/screens/SessionScreen.js",
  "/previews/jour-local/src/screens/WelcomeScreen.js",
  "/previews/jour-local/src/types.js",
  "/previews/jour-local/styles.css",
  "/previews/jour-local/vendor/preact/compat-client.mjs",
  "/previews/jour-local/vendor/preact/compat.module.js",
  "/previews/jour-local/vendor/preact/hooks.module.js",
  "/previews/jour-local/vendor/preact/jsx-runtime.module.js",
  "/previews/jour-local/vendor/preact/preact.module.js"
]

// { groupe: [préfixes d'URL] } et { groupe: hash du contenu } — cf. LAZY_GROUPS
// dans scripts/build.mjs, qui est la source unique de la liste.
const LAZY_GROUPS = {"audio":["/previews/jour-local/audio/"],"media":["/previews/jour-local/mystery/"],"splash":["/previews/jour-local/splash/"],"landing":["/previews/jour-local/video/","/previews/jour-local/img/hero-poster"],"qrscan":["/previews/jour-local/vendor/qr-scanner/"],"phonetic":["/previews/jour-local/phonetic/"],"qrgen":["/previews/jour-local/vendor/lean-qr/"]}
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
