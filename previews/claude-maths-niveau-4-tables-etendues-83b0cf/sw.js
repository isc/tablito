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

const VERSION = "20261213212021"
const CACHE = 'tablito-' + VERSION
const BASE = "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/"
const ASSETS = [
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/favicon.svg",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/fonts/fonts.css",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/fonts/fraunces-italic-eQ7ZXk8g.woff2",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/fonts/fraunces-normal-TeP2Xz5c.woff2",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/fonts/jetbrains-mono-normal-k6OThhvA.woff2",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/fonts/nunito-normal-aBTMnFcQ.woff2",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/icons/apple-touch-icon.png",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/icons/icon-192.png",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/icons/icon-512.png",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/icons/icon.svg",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/index.html",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/manifest.en.webmanifest",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/manifest.webmanifest",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/pwa-register.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/App.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/ActivityStrip.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/BackChevron.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/Badge.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/BadgeDetailModal.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/ConjFeedbackOverlay.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/ConjForm.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/ConjMysteryImage.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/ConjProgressGrid.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/ConjQuestionPrompt.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/ConjRuleListenButton.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/ConjRuleVisual.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/ConjVoiceInput.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/DivisionMysteryImage.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/DivisionProgressGrid.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/DivisionStrategyHint.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/DotGrid.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/ErrorBoundary.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/EvolutionChart.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/ExtendedMysteryImage.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/ExtendedProgressGrid.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/ExtendedStrategyHint.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/Feather.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/FeedbackModal.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/FeedbackOverlay.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/FeedbackStar.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/FlameIcon.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/IrrAnswerInput.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/IrrClassVerbs.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/IrrFeedbackOverlay.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/IrrForms.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/IrrIntro.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/IrrMysteryImage.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/IrrProgressGrid.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/IrrVoiceInput.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/LanguageToggle.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/LeitnerGrid.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/LetterKeyboard.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/ListenButton.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/Mascot.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/Modal.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/MysteryGrid.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/MysteryImage.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/NumPad.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/ParentBoxChart.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/ParentChildPicker.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/ParentFeedbackButton.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/ParentGate.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/ParentHardFacts.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/ParentHelpPage.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/ParentHomeIdea.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/ParentJourney.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/ParentMastery.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/ParentOverview.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/ParentProfilesPage.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/ParentQrPanel.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/ParentSegmented.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/ParentSettingIcons.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/ParentSettingRow.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/ParentSettingsList.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/ParentSubjectDetail.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/ParentWatchPage.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/ParentWatchPairing.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/ParentWeekCard.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/ProfileAvatar.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/ProgressGrid.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/PushPrefRow.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/QrCanvas.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/RemainderMysteryImage.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/RemainderProgressGrid.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/RemainderStrategyHint.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/StrategyHint.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/StrategyHintShell.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/StreakDetailModal.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/TensGrid.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/VoiceInput.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/components/conjHintLine.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/hooks/useBackGesture.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/hooks/useConfetti.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/hooks/useCopyFeedback.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/hooks/useInputMode.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/hooks/useLatestRef.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/hooks/usePushPref.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/hooks/useQrScan.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/hooks/useSound.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/hooks/useSpeechRecognition.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/hooks/useTTS.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/hooks/useWakeLock.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/i18n/LangProvider.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/i18n/app.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/i18n/badges.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/i18n/changelog.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/i18n/conjugation.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/i18n/home.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/i18n/homeIdea.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/i18n/irregular.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/i18n/journey.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/i18n/lang.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/i18n/language.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/i18n/onboarding.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/i18n/parent.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/i18n/parentGate.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/i18n/privacy.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/i18n/progress.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/i18n/recap.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/i18n/session.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/i18n/strategies.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/i18n/tense.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/i18n/voice.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/i18n/week.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/activity.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/audioContext.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/badges.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/changelog.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/codec.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/conjugationComposer.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/conjugationFacts.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/conjugationInterference.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/conjugationPlacement.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/conjugationRules.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/conjugationStrategies.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/dailyComposer.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/debugTools.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/divisionComposer.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/divisionFacts.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/divisionStrategies.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/extendedComposer.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/extendedFacts.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/extendedStrategies.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/facts.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/feedback.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/hardestFacts.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/homeIdea.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/install.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/irregularComposer.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/irregularPlacement.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/irregularVerbs.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/journey.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/leitner.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/letterKeys.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/letterNames.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/micPreflight.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/parseEnglishNumber.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/parseFrenchNumber.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/parseSpelledLetters.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/parseSpokenIrregular.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/parseSpokenLargeNumber.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/parseSpokenNumber.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/parseSpokenRemainder.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/phoneticDict.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/placement.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/push.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/questionClock.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/remainderComposer.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/remainderFacts.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/remainderStrategies.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/sessionComposer.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/sessionItemView.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/sessionTiming.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/similarity.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/spokenNumber.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/storage.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/strategies.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/streak.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/subjectSuggestion.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/supabase.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/sync.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/syncMerge.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/transfer.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/utils.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/version.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/voiceDebug.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/watch.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/watchStore.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/lib/weekSummary.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/main.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/screens/BadgesScreen.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/screens/ChangelogScreen.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/screens/ConjPlacementScreen.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/screens/HomeScreen.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/screens/IrrPlacementScreen.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/screens/ParentDashboard.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/screens/PrivacyScreen.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/screens/ProfileSelectScreen.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/screens/ProgressScreen.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/screens/RecapScreen.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/screens/RulesIntroScreen.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/screens/RulesScreen.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/screens/SessionScreen.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/screens/WelcomeScreen.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/src/types.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/styles.css",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/vendor/preact/compat-client.mjs",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/vendor/preact/compat.module.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/vendor/preact/hooks.module.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/vendor/preact/jsx-runtime.module.js",
  "/previews/claude-maths-niveau-4-tables-etendues-83b0cf/vendor/preact/preact.module.js"
]

// { groupe: [préfixes d'URL] } et { groupe: hash du contenu } — cf. LAZY_GROUPS
// dans scripts/build.mjs, qui est la source unique de la liste.
const LAZY_GROUPS = {"audio":["/previews/claude-maths-niveau-4-tables-etendues-83b0cf/audio/"],"media":["/previews/claude-maths-niveau-4-tables-etendues-83b0cf/mystery/"],"splash":["/previews/claude-maths-niveau-4-tables-etendues-83b0cf/splash/"],"landing":["/previews/claude-maths-niveau-4-tables-etendues-83b0cf/video/","/previews/claude-maths-niveau-4-tables-etendues-83b0cf/img/hero-poster"],"qrscan":["/previews/claude-maths-niveau-4-tables-etendues-83b0cf/vendor/qr-scanner/"],"phonetic":["/previews/claude-maths-niveau-4-tables-etendues-83b0cf/phonetic/"],"qrgen":["/previews/claude-maths-niveau-4-tables-etendues-83b0cf/vendor/lean-qr/"]}
const LAZY_VERSIONS = {"audio":"ece33e546b94","media":"451f226cdafa","splash":"7cd2da5fda63","landing":"ece39f6d51b0","qrscan":"1ddb9a3148cc","phonetic":"d1617f475a5e","qrgen":"6c1f3275c362"}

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
