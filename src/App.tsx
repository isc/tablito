import { useState, useEffect, useLayoutEffect, useCallback, useReducer, useRef, useMemo, lazy, Suspense } from 'react';
import { setBusy as setSwBusy } from 'virtual:pwa-register';
import type {
  UserProfile,
  AnySessionItem,
  ConjFact,
  ConjSessionItem,
  ConjWrittenAnswer,
  ExtendedFact,
  FactKind,
  IrrFact,
  IrrSessionItem,
  SessionItem,
  SessionResult,
  SessionQuestionLog,
  Badge,
  BoxLevel,
} from './types';
import { isWordItem } from './types';
import { composeSession } from './lib/sessionComposer';
import { composeDailySession } from './lib/dailyComposer';
import {
  composeConjSession,
  hasNewConjLevel,
  isConjAccepted,
  type ConjJudgement,
} from './lib/conjugationComposer';
import { createInitialConjFacts } from './lib/conjugationFacts';
import { seedConjFromPlacement, type ConjPlacementResult } from './lib/conjugationPlacement';
import { metConjRules } from './lib/conjugationStrategies';
import {
  composeIrrSession,
  isIrrAccepted,
  metIrrFamilies,
  type IrrVerdict,
} from './lib/irregularComposer';
import { createInitialIrrFacts } from './lib/irregularVerbs';
import { seedIrrFromPlacement, type IrrPlacementResult } from './lib/irregularPlacement';
import { factsOf, markIntroduced, processAnswer } from './lib/leitner';
import {
  addBadges,
  checkBadges,
  getCompletedTables,
  getCompletedDivisionTables,
  getCompletedRemainderTables,
  getCompletedExtendedTables,
  isExtendedUnlocked,
  type MathLevel,
  isRule11Unlocked,
  isDivisionUnlocked,
  isRemainderUnlocked,
  isConjAvailable,
  isConjVisible,
  isIrrAvailable,
  isIrrVisible,
  activeLevel,
} from './lib/badges';
import {
  loadProfile,
  loadProfileById,
  saveProfile,
  addProfile,
  deleteActiveProfile,
  setActiveProfile,
  listProfiles,
  getActiveProfileId,
  createNewProfile,
  exportProfile,
  generateProfileId,
  importProfile,
  SESSION_HISTORY_CAP,
} from './lib/storage';
import { getFactKey } from './lib/facts';
import { LAST_SESSION_DATE_FIELD, subjectOf } from './lib/hardestFacts';
import { journeyEntryOf, unionJourney } from './lib/journey';
import { getDivisionFactKey } from './lib/divisionFacts';
import { getRemainderFactKey } from './lib/remainderFacts';
import { getExtendedFactKey } from './lib/extendedFacts';
import { seedFromPlacement } from './lib/placement';
import type { PlacementResult } from './lib/placement';
import { todayISO } from './lib/utils';
import { applySettlement, applyStreakUpdate, settleStreak } from './lib/streak';
import { isStandalone, clearInstallSkipped } from './lib/install';
import { preflightMicPermission } from './lib/micPreflight';
import { syncLastSession } from './lib/push';
import { listWatched, loadWatchCredentials, playsElsewhere } from './lib/watchStore';
import type { SyncOutcome } from './lib/sync';
import type { WatchPairing } from './lib/watch';
import type { ParentPage } from './screens/ParentDashboard';
import { isIrrVoiceMode, isVoiceMode } from './hooks/useInputMode';
import { useBackGesture } from './hooks/useBackGesture';
import { useLatestRef } from './hooks/useLatestRef';
import { useLang } from './i18n/lang';
import { useAppStrings } from './i18n/app';
// Eager : parcours principal (onboarding + boucle quotidienne). Ces
// écrans sont hit par tout utilisateur, souvent plusieurs fois par jour
// (Session/Recap surtout) — pas de gain à les lazy-loader, et ça
// garderait les tests synchrones du parcours utilisateur.
//
// Note : pas d'écran "landing" dans App. La landing est servie en HTML
// statique directement écrit dans index.html (#static-landing) ; ses
// boutons sont wired par l'inline script à la fin de body. Quand App
// monte, on est déjà passé la landing (skip flag, profil, ou standalone).
import WelcomeScreen from './screens/WelcomeScreen';
import ProfileSelectScreen from './screens/ProfileSelectScreen';
import RulesIntroScreen from './screens/RulesIntroScreen';
import HomeScreen from './screens/HomeScreen';
import SessionScreen, { type MathAnswer } from './screens/SessionScreen';
import RecapScreen from './screens/RecapScreen';
// ProgressScreen est eager : c'est l'image mystère, la récompense tapée à la
// fin de CHAQUE séance (depuis le Recap), donc de facto dans la boucle
// quotidienne. La garder lazy faisait dépendre cette récompense d'un fetch de
// chunk au moment le plus fragile (fin de séance, enfant souvent sur un WiFi
// faible) → "Failed to fetch dynamically imported module" → écran de crash.
// En eager elle est dans le graphe initial, chargée au démarrage avec le shell.
import ProgressScreen from './screens/ProgressScreen';
// Lazy : écrans secondaires (consultation, parent, infos) — ouverts
// occasionnellement, leur coût parse/CPU au cold launch est gaspillé
// pour la majorité des sessions. Précachés par le SW → cache hit
// instantané quand l'utilisateur clique.
// ConjPlacementScreen est lazy : c'est un écran ONE-SHOT (le tout premier
// contact avec la matière conjugaison), hors boucle quotidienne, et fr-only —
// exactement le profil des écrans secondaires. Il tire tout le clavier de
// lettres et l'inventaire des sondes, qu'un utilisateur anglophone ne verra
// jamais.
const ConjPlacementScreen = lazy(() => import('./screens/ConjPlacementScreen'));
// Même profil pour le placement des verbes irréguliers (specs §16.8).
const IrrPlacementScreen = lazy(() => import('./screens/IrrPlacementScreen'));
const BadgesScreen     = lazy(() => import('./screens/BadgesScreen'));
const RulesScreen      = lazy(() => import('./screens/RulesScreen'));
const ParentDashboard  = lazy(() => import('./screens/ParentDashboard'));

type Screen =
  | 'welcome'
  | 'profiles'
  | 'rulesIntro'
  | 'home'
  | 'conjPlacement'
  | 'irrPlacement'
  | 'session'
  | 'recap'
  | 'progress'
  | 'badges'
  | 'rules'
  | 'parent';

// Écran d'arrivée d'un profil donné (post-sélection ou post-import).
function profileHome(profile: UserProfile): Screen {
  return profile.hasSeenRulesIntro ? 'home' : 'rulesIntro';
}

function initialScreen(profile: UserProfile | null, profileCount: number): Screen {
  // Dès 2 profils sur l'appareil, le boot passe par « Qui joue ? » : on ne
  // devine jamais quel enfant tient la tablette. Mono-profil : parcours
  // inchangé, zéro friction ajoutée.
  if (profileCount > 1) return 'profiles';
  if (!profile) {
    // Aucun profil local mais au moins un enfant suivi à distance : l'appareil
    // est celui d'un parent (il a peut-être découvert Tablito en scannant le QR
    // de son enfant). Lui proposer l'onboarding enfant — prénom, test de
    // placement — serait un contresens : on ouvre son espace parent.
    return listWatched().length > 0 ? 'parent' : 'welcome';
  }
  return profileHome(profile);
}

// Écrans sans état mémoire précieux : un reload SW ou un retour forcé au
// choix du joueur n'y fait rien perdre. Partout ailleurs (séance, récap,
// navigation parent…), interrompre casserait le travail en cours.
function isDisposableScreen(screen: Screen): boolean {
  return screen === 'home' || screen === 'welcome' || screen === 'profiles';
}

// Écrans où la progression peut changer sous les yeux de l'enfant — ce
// qu'apporte la synchro d'un autre appareil (specs §14.4). Pas en pleine
// séance ni dans un placement, ni sur le récap, qui affiche la série de la
// séance qui vient de finir.
function acceptsRemoteProgress(screen: Screen): boolean {
  return (
    screen === 'home' ||
    screen === 'profiles' ||
    screen === 'parent' ||
    screen === 'progress' ||
    screen === 'badges' ||
    screen === 'rules'
  );
}

// Écran affiché, et page ouverte par-dessus l'accueil de l'espace parent (null
// ailleurs, et sur cet accueil). Un seul état, pour qu'une seule table de
// retour les couvre tous les deux.
interface Nav {
  screen: Screen;
  parentPage: ParentPage | null;
}

// `setScreen(écran)` change d'écran et referme toute page de l'espace parent :
// on y entre toujours par son accueil. Une cible complète ({ screen,
// parentPage }) ouvre une page précise — c'est aussi ce que rend backTarget.
type NavAction = Screen | ((prev: Screen) => Screen) | Nav;

function navReducer(prev: Nav, action: NavAction): Nav {
  if (typeof action === 'object') return action;
  const screen = typeof action === 'function' ? action(prev.screen) : action;
  // Une mise à jour fonctionnelle qui rend l'écran courant ne change rien ; un
  // écran nommé, lui, referme la page ouverte même s'il est déjà affiché.
  if (screen === prev.screen && (typeof action === 'function' || prev.parentPage === null)) return prev;
  return { screen, parentPage: null };
}

// Pages de l'espace parent qui ramènent à une autre page plutôt qu'à son
// accueil : les pages d'information s'ouvrent depuis « Aide et infos ».
const PARENT_PAGE_BACK: Partial<Record<ParentPage, ParentPage>> = {
  privacy: 'help',
  changelog: 'help',
};

// Où mènent le bouton retour de l'UI et le geste « retour » du système
// (Android) — une seule table pour que les deux ne divergent jamais. null = on laisse faire le navigateur (sortie de
// l'app) — écrans racine, et récap où un retour involontaire ferait perdre du
// travail. La séance gère elle-même le geste : il ouvre sa confirmation d'arrêt.
function backTarget({ screen, parentPage }: Nav, hasProfile: boolean): Nav | null {
  // Une page de l'espace parent ramène à son accueil (ou à la page qui l'a
  // ouverte), y compris sur un appareil qui ne fait que suivre, où cet accueil
  // n'a lui-même aucun retour.
  if (parentPage) return { screen: 'parent', parentPage: PARENT_PAGE_BACK[parentPage] ?? null };
  const to = (target: Screen): Nav => ({ screen: target, parentPage: null });
  switch (screen) {
    case 'progress':
    case 'badges':
    case 'rules':
      return to('home');
    case 'parent':
      return hasProfile ? to('home') : null;
    default:
      return null;
  }
}

// Retour au premier plan après une longue absence : sur une tablette
// familiale, l'enfant qui reprend l'app n'est souvent pas celui qui l'a
// laissée — et la PWA reste en mémoire des heures, donc le « Qui joue ? » du
// boot ne couvre pas ce cas. Au-delà de ce délai passé en arrière-plan, on
// repropose le choix du joueur. Sous le seuil (notification, aller-retour
// rapide), on ne touche à rien.
const RESHOW_PICKER_AFTER_HIDDEN_MS = 15 * 60 * 1000;

interface AppProps {
  // Issue d'un #transfer= présent au boot : 'imported' confirme que la
  // progression est bien arrivée (sans ça, l'utilisateur qui atterrit sur
  // l'accueil doute que le scan ait marché), 'error' signale l'échec (code
  // expiré, déjà consommé, hors-ligne…). Annoncé une fois, quel que soit
  // l'écran d'arrivée.
  transferResult?: 'imported' | 'error' | null;
  // Issu d'un #watch= présent au boot : le parent vient de scanner le QR de
  // l'appareil de son enfant. Déjà déchiffré par main.tsx, transmis tel quel à
  // l'espace parent pour un affichage immédiat.
  watchPairing?: WatchPairing | 'error' | null;
  // Vrai si le boot venait d'un clic sur la notification de recap hebdomadaire
  // (fragment RECAP_HASH, consommé par main.tsx comme les autres fragments).
  recapRequested?: boolean;
}

// Couple de nombres qui identifie le fait dans le log (cf. SessionQuestionLog).
function mathLogOperands(item: SessionItem): Pick<SessionQuestionLog, 'a' | 'b' | 'form'> {
  if (item.kind === 'mult') return { a: item.fact.a, b: item.fact.b };
  if (item.kind === 'ext') return { a: item.fact.factor, b: item.fact.tens, form: item.form };
  return { a: item.fact.divisor, b: item.fact.quotient };
}

export default function App({
  transferResult = null,
  watchPairing = null,
  recapRequested = false,
}: AppProps) {
  const appStrings = useAppStrings();
  const [transferNotice, setTransferNotice] = useState(transferResult);
  const [profile, setProfile] = useState<UserProfile | null>(() => loadProfile());
  // Un #watch= au boot signifie que le parent vient de scanner le QR de son
  // enfant : quoi qu'il y ait par ailleurs sur l'appareil, ce qu'il veut voir
  // est l'espace parent (même en cas d'échec — il peut y réessayer l'appairage).
  // Un réducteur plutôt qu'un useState : son dispatch est reconnu stable par le
  // lint des hooks, comme le setter qu'il remplace (cf. navReducer).
  const [nav, setScreen] = useReducer(navReducer, null, (): Nav => ({
    // Un #watch= au boot signifie un appairage ; #recap vient du clic sur la
    // notification hebdomadaire. Dans les deux cas c'est l'espace parent qu'on
    // veut, pas l'accueil de l'enfant.
    screen: watchPairing || recapRequested ? 'parent' : initialScreen(profile, listProfiles().length),
    parentPage: null,
  }));
  const { screen } = nav;
  // Une page de l'espace parent est un sous-état de l'écran 'parent' plutôt
  // qu'un écran à part : ParentDashboard reste monté, avec la source affichée
  // et l'instantané distant déjà relu.
  const openParentPage = useCallback(
    (parentPage: ParentPage | null) => setScreen({ screen: 'parent', parentPage }),
    [],
  );
  // Pilote l'affichage du bouton « changer de joueur » sur Home et le retour
  // du Welcome « ajout d'un enfant ». Lu à chaque render : l'index est
  // minuscule et ne change que via des flows qui re-rendent déjà App.
  const profileCount = listProfiles().length;
  // Liste unifiée de la séance en cours : 100% multiplication avant déblocage,
  // mixte (division + entretien des tables) après (specs §11.6), ou 100%
  // conjugaison — une séance ne mélange jamais deux MATIÈRES (spec Verbito §7.2).
  const [sessionItems, setSessionItems] = useState<AnySessionItem[]>([]);
  // Quelle « saveur » de récap afficher (multiplication, division, division
  // avec reste, conjugaison) — pilote le nom affiché, le jalon surveillé et
  // l'image cible.
  const [recapMode, setRecapMode] = useState<FactKind>('mult');
  // Onglet ouvert à l'arrivée sur l'écran progression (« Mes images ») : sur
  // l'image du niveau de la séance quand on y va depuis le récap.
  const [progressView, setProgressView] = useState<FactKind>('mult');
  const [sessionResult, setSessionResult] = useState<SessionResult | null>(null);
  const [newBadges, setNewBadges] = useState<Badge[]>([]);
  const [newlyCompletedTables, setNewlyCompletedTables] = useState<number[]>([]);
  // Vrai sur le récap de la séance où le 8e badge de table tombe : c'est le
  // moment du déblocage du niveau 2 (division), célébré une seule fois.
  const [divisionJustUnlocked, setDivisionJustUnlocked] = useState(false);
  // Idem pour le niveau 3 : 8e badge « Divisions par N » (specs §12.3).
  const [remainderJustUnlocked, setRemainderJustUnlocked] = useState(false);
  const [extendedJustUnlocked, setExtendedJustUnlocked] = useState(false);
  const [freezeJustUsed, setFreezeJustUsed] = useState(false);
  const [freezeJustEarned, setFreezeJustEarned] = useState(false);
  // Tracked in state so a date rollover (app left open past minuit) re-déclenche
  // les memos qui dépendent du jour courant (ex: disponibilité de la séance).
  const [today, setToday] = useState<string>(() => todayISO());

  // Track session stats for badge checking
  const sessionConsecutiveCorrect = useRef(0);
  const sessionMaxConsecutiveCorrect = useRef(0);
  const sessionQuestionLogs = useRef<SessionQuestionLog[]>([]);
  // A fact counts as "promoted" only if its final box ends strictly above the
  // one it started the session in (spec §3.5). This is what actually drives a
  // visible change on the mystery image (§5.1).
  const sessionInitialBoxes = useRef(new Map<string, BoxLevel>());
  const sessionPromoted = useRef(new Set<string>());

  // Snapshot of tables already mastered before the session starts
  const tablesCompletedBeforeSession = useRef<Set<number>>(new Set());
  const divisionTablesCompletedBeforeSession = useRef<Set<number>>(new Set());
  const remainderTablesCompletedBeforeSession = useRef<Set<number>>(new Set());
  const extendedTablesCompletedBeforeSession = useRef<Set<number>>(new Set());

  // Skip the initial save-to-localStorage on mount
  const isInitialLoad = useRef(true);

  // Save profile to localStorage whenever it changes (skip initial load)
  useEffect(() => {
    if (isInitialLoad.current) {
      isInitialLoad.current = false;
      return;
    }
    if (profile) {
      saveProfile(profile);
    }
  }, [profile]);

  // Règle les jours d'absence pour l'app laissée ouverte à travers minuit :
  // `today` se rafraîchit au retour au premier plan, et le gel du jour manqué
  // doit partir à ce moment-là. Tous les autres chemins sont déjà couverts en
  // amont par `normalizeProfile` (tout profil chargé sort réglé), donc la seule
  // dépendance est `today`. `settleStreak` est idempotent : pas de boucle.
  useEffect(() => {
    setProfile((prev) => {
      if (!prev) return prev;
      const settled = settleStreak(prev, today);
      return settled.changed ? applySettlement(prev, settled) : prev;
    });
  }, [today]);

  // Si on tourne en standalone (PWA installée), le flag "skip" du navigateur
  // n'a plus d'utilité. On nettoie pour qu'un éventuel retour navigateur
  // (uninstall) reparte sur la landing.
  useEffect(() => {
    if (isStandalone()) clearInstallSkipped();
  }, []);

  // /mystery/* est exclu du précache SW (cf. scripts/build.mjs : install
  // lourd). On warm-cache les 5 niveaux dès qu'on connaît le thème, sinon
  // une carte qui passe en boîte 5 hors-ligne déclenche son 1er fetch et
  // affiche un blanc. Différé après idle + SW ready, sans quoi les fetches
  // partent avant l'activation du SW et n'atterrissent que dans le HTTP
  // cache — perdues à la prochaine cold launch hors-ligne.
  const theme = profile?.mysteryTheme;
  useEffect(() => {
    if (!theme) return;
    const base = import.meta.env.BASE_URL;
    const warmup = () => {
      navigator.serviceWorker?.ready.finally(() => {
        for (let level = 1; level <= 5; level++) {
          fetch(`${base}mystery/${theme}/level-${level}.png`).catch(() => {});
        }
      });
    };
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(warmup, { timeout: 3000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(warmup, 1500);
    return () => window.clearTimeout(id);
  }, [theme]);

  // Reset le scroll à chaque changement d'écran. useLayoutEffect (synchrone,
  // pré-paint) plutôt que useEffect : avec useEffect, l'utilisateur voit
  // brièvement le nouvel écran avec l'ancien scroll, et si la nouvelle page
  // est plus courte que la précédente le navigateur clampe et on atterrit
  // tout en bas.
  //
  // On reset body ET documentElement : avec `html, body { height: 100% }` et
  // body en `overflow: auto`, c'est body qui scroll (pas window), donc
  // window.scrollTo n'a aucun effet — vérifié au Playwright. On garde aussi
  // documentElement par sécurité au cas où le contexte change.
  //
  // Même traitement à l'ouverture et à la fermeture d'une page de l'espace
  // parent, qui change tout le contenu sans changer d'écran : `nav` couvre les
  // deux.
  useLayoutEffect(() => {
    document.body.scrollTop = 0;
    document.documentElement.scrollTop = 0;
  }, [nav]);

  // Signale au pwa-register si on est dans un écran "safe" pour appliquer
  // une mise à jour SW (= reload) — cf. isDisposableScreen. `welcome` est
  // inclus car une install neuve (sans profil) y reste bloquée — sans ça, ces
  // utilisateurs ne recevraient JAMAIS de mise à jour (ex. l'écran d'import
  // lui-même). Même raison pour l'accueil de l'espace parent d'un appareil qui
  // ne fait que suivre : c'est son seul écran.
  const safeForReload =
    isDisposableScreen(screen) || (screen === 'parent' && !profile && !nav.parentPage);
  useEffect(() => {
    setSwBusy(!safeForReload, 'screen');
  }, [safeForReload]);

  // Rafraîchir `today` quand l'app revient au premier plan : sans ça, un user
  // qui laisse l'app ouverte la nuit voit toujours "c'est fait pour aujourd'hui"
  // le lendemain car le memo ne se recalcule pas.
  useEffect(() => {
    const refresh = () => setToday((prev) => {
      const next = todayISO();
      return next === prev ? prev : next;
    });
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, []);

  // === Synchro d'un enfant qui joue sur plusieurs appareils (specs §14.4) ===
  // Un profil partagé relit son dépôt au démarrage, au retour au premier plan
  // et au retour du réseau, et y dépose chaque séance (cf. lib/sync). Ce que la
  // fusion rapporte attend un écran où l'appliquer (cf. acceptsRemoteProgress).
  const profileRef = useLatestRef(profile);
  const incomingSync = useRef<{ id: string; outcome: Extract<SyncOutcome, { status: 'merged' }> } | null>(null);
  const [syncTick, setSyncTick] = useState(0);
  // Synchro en cours. Une demande pendant qu'elle tourne en relance une seule
  // à la fin, sur le profil d'alors : déverrouiller le téléphone émet à la fois
  // le retour au premier plan et celui du réseau.
  const syncRun = useRef<Promise<void> | null>(null);
  const syncAgain = useRef(false);
  const lastSyncAt = useRef(0);
  // Prénom de l'enfant dont le partage a été arrêté depuis un autre appareil.
  const [syncStopped, setSyncStopped] = useState<string | null>(null);
  const runSync = useCallback(
    (snapshot?: UserProfile) => {
      if (syncRun.current) {
        syncAgain.current = true;
        return;
      }
      const firstId = getActiveProfileId();
      if (!firstId || !loadWatchCredentials(firstId)) return;
      syncRun.current = (async () => {
        let local = snapshot ?? profileRef.current;
        do {
          syncAgain.current = false;
          lastSyncAt.current = Date.now();
          const id = getActiveProfileId();
          if (!id || !local) return;
          // Import dynamique : la synchro tire le chiffrement et la fusion,
          // hors du graphe eager du boot pour un chemin qui ne sert qu'aux
          // profils partagés.
          const { syncProfile } = await import('./lib/sync');
          const outcome: SyncOutcome = await syncProfile(id, local);
          // L'enfant actif a changé entre-temps : ce résultat n'est plus le sien.
          if (getActiveProfileId() === id) {
            if (outcome.status === 'merged') {
              incomingSync.current = { id, outcome };
              setSyncTick((n) => n + 1);
            } else if (outcome.status === 'revoked') {
              setSyncStopped(local.name);
            }
          }
          local = profileRef.current;
        } while (syncAgain.current);
      })()
        .catch(() => {})
        .finally(() => {
          syncRun.current = null;
        });
    },
    [profileRef],
  );

  const syncApplicable = acceptsRemoteProgress(screen);
  useEffect(() => {
    const incoming = incomingSync.current;
    if (!incoming || !syncApplicable) return;
    incomingSync.current = null;
    if (getActiveProfileId() !== incoming.id) return;
    const { apply, commit } = incoming.outcome;
    setProfile((prev) => (prev ? apply(prev) : prev));
    commit();
  }, [syncTick, syncApplicable]);

  // Au démarrage et à chaque changement d'enfant actif, puis au retour au
  // premier plan (pas plus d'une fois toutes les 30 s) ou du réseau.
  const activeProfileId = profile ? getActiveProfileId() : null;
  useEffect(() => {
    runSync();
  }, [activeProfileId, runSync]);
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastSyncAt.current > 30_000) runSync();
    };
    const onOnline = () => runSync();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onOnline);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onOnline);
    };
  }, [runSync]);

  // Avant une séance, la synchro en cours a deux secondes pour finir. Si elle a
  // rapporté du neuf (la séance du jour faite sur l'autre appareil, par
  // exemple), on ne lance rien : l'accueil se met à jour, et l'enfant repart de
  // là. Sans synchro en cours, la séance part sans attendre un seul tour de
  // boucle.
  const whenSynced = useCallback(
    (start: () => Promise<void>) => async () => {
      const pending = syncRun.current;
      if (pending) {
        const seen = profileRef.current;
        await Promise.race([pending, new Promise((resolve) => setTimeout(resolve, 2000))]);
        if (incomingSync.current || profileRef.current !== seen) return;
      }
      await start();
    },
    [profileRef],
  );

  // Repropose « Qui joue ? » au retour au premier plan après une longue
  // absence (cf. RESHOW_PICKER_AFTER_HIDDEN_MS), s'il y a plusieurs profils.
  // Uniquement depuis un écran sans état précieux (cf. isDisposableScreen) :
  // on n'interrompt jamais une séance, un récap ou une navigation parent. Un ajout d'enfant laissé en plan > 15 min, lui, est périmé —
  // retour au choix du joueur, comme le ferait une mise à jour SW.
  useEffect(() => {
    let hiddenAt = 0;
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now();
        return;
      }
      const longAbsence =
        hiddenAt > 0 && Date.now() - hiddenAt >= RESHOW_PICKER_AFTER_HIDDEN_MS;
      hiddenAt = 0;
      if (!longAbsence || listProfiles().length < 2) return;
      setScreen((prev) => (isDisposableScreen(prev) ? 'profiles' : prev));
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  // Geste retour Android : sans entrée d'historique, il ferme la PWA même
  // depuis l'espace parent (cf. useBackGesture).
  const back = backTarget(nav, profile !== null);
  const backRef = useRef(back);
  backRef.current = back;
  const goBack = useCallback(() => {
    if (backRef.current) setScreen(backRef.current);
  }, []);
  useBackGesture(back ? goBack : null);

  // Welcome: create new profile with optional placement test results.
  // addProfile persiste tout de suite sous un NOUVEL id (qui devient actif) :
  // sans ça, l'effet de sauvegarde écraserait le profil de l'enfant précédent
  // quand on ajoute un deuxième enfant.
  const handleWelcomeComplete = useCallback((name: string, placementResults: PlacementResult[]) => {
    const newProfile = createNewProfile(name);
    seedFromPlacement(newProfile.facts, placementResults, todayISO());
    addProfile(newProfile);
    setProfile(newProfile);
    setScreen('rulesIntro');
  }, []);

  // Sélection d'un joueur depuis l'écran « Qui joue ? ».
  const handleSelectProfile = useCallback((id: string) => {
    const selected = loadProfileById(id);
    if (!selected) return;
    setActiveProfile(id);
    setProfile(selected);
    setScreen(profileHome(selected));
  }, []);

  // « Ajouter un enfant » (depuis « Qui joue ? » ou l'espace parent) : on
  // rejoue l'onboarding Welcome complet, prénom + test de placement.
  const handleAddProfile = useCallback(() => setScreen('welcome'), []);

  // Annulation de l'ajout d'un enfant : même décision qu'au boot — choix du
  // joueur s'il y a plusieurs profils, sinon l'accueil de l'enfant actif.
  const handleWelcomeCancel = useCallback(() => {
    setScreen(initialScreen(profile, listProfiles().length));
  }, [profile]);

  const handleRulesIntroComplete = useCallback(() => {
    setProfile((prev) => (prev ? { ...prev, hasSeenRulesIntro: true } : prev));
    setScreen('home');
  }, []);

  // Règle bonus ×11 : on calcule l'état "débloqué" depuis le profil, et la
  // pastille "Nouveau" s'éteint dès la première visite de l'écran Règles
  // après le déblocage.
  const rule11Unlocked = useMemo(
    () => (profile ? isRule11Unlocked(profile) : false),
    [profile],
  );
  const hasNewRule = !!profile && rule11Unlocked && !profile.hasSeenRule11;

  const handleShowRules = useCallback(() => {
    setProfile((prev) => {
      if (!prev) return prev;
      if (!isRule11Unlocked(prev) || prev.hasSeenRule11) return prev;
      return { ...prev, hasSeenRule11: true };
    });
    setScreen('rules');
  }, []);

  // Séance du jour, un seul bouton (specs §11). Avant déblocage de la division :
  // 100% multiplication (parcours v1). Après : séance mixte composée par
  // composeDailySession — division + entretien des tables réellement dues
  // (§11.6), un seul écran de séance pour les deux.
  const divisionUnlocked = useMemo(
    () => (profile ? isDivisionUnlocked(profile) : false),
    [profile],
  );
  const remainderUnlocked = useMemo(
    () => (profile ? isRemainderUnlocked(profile) : false),
    [profile],
  );
  // Niveau de la séance du jour — composeDailySession branche lui-même sur le
  // niveau actif, on n'a besoin du mode que pour le récap et l'image cible.
  const sessionMode: MathLevel = profile ? activeLevel(profile) : 'mult';
  // Les séances du jour ne se composent que sur l'accueil, seul écran à les
  // lire (état des tuiles, séance que lance chacune) : en séance, où chaque
  // réponse change `profile`, ce serait du travail jeté.
  const onHome = screen === 'home';
  // « Fait aujourd'hui » se compte PAR MATIÈRE : faire ses maths ne ferme pas
  // la conjugaison du jour, et réciproquement (spec Verbito §7.2). C'est
  // `lastSessionDate` — inchangé, toutes matières confondues — qui reste
  // l'ancre de la flamme de série, partagée.
  const sessionDone = !!profile && profile.lastMathSessionDate === today;
  const pendingItems = useMemo<SessionItem[]>(() => {
    if (!onHome || !profile || sessionDone) return [];
    if (divisionUnlocked) return composeDailySession(profile, today);
    return composeSession(profile, today).map((q): SessionItem => ({ kind: 'mult', ...q }));
  }, [onHome, profile, sessionDone, divisionUnlocked, today]);
  const hasSessionAvailable = pendingItems.length > 0;

  // === Matière conjugaison (spec Verbito) ===
  // Disponibilité = langue d'interface française, point. Elle ne se débloque
  // pas par la progression : c'est une matière, pas un niveau.
  const { lang } = useLang();
  const conjAvailable = isConjAvailable(lang);
  const conjSessionDone = !!profile && profile.lastConjSessionDate === today;
  // Tant que le test de placement n'a pas été passé, la « séance du jour » de
  // la matière EST ce test (il enchaîne ensuite sur la première séance, §6.1).
  const conjNeedsPlacement = !!profile && conjAvailable && profile.hasDoneConjPlacement !== true;
  const conjPendingItems = useMemo<ConjSessionItem[]>(() => {
    if (!onHome || !profile || !conjAvailable || conjSessionDone || conjNeedsPlacement) return [];
    return composeConjSession(profile, today).map((q): ConjSessionItem => ({ kind: 'conj', ...q }));
  }, [onHome, profile, conjAvailable, conjSessionDone, conjNeedsPlacement, today]);
  const hasConjSessionAvailable =
    conjAvailable && !conjSessionDone && (conjNeedsPlacement || conjPendingItems.length > 0);
  // Matière ouverte au moins une fois : c'est ce qui allume ses onglets
  // transverses (images, badges, espace parent) et éteint la pastille de
  // découverte — révélation différée, pas de modale (§6.2).
  const conjVisible = !!profile && isConjVisible(profile, lang);

  // === Matière verbes irréguliers anglais (specs §16) ===
  // Même mécanique que la conjugaison, condition de langue inversée : toute
  // langue d'interface sauf l'anglais.
  const irrAvailable = isIrrAvailable(lang);
  const irrSessionDone = !!profile && profile.lastIrrSessionDate === today;
  const irrNeedsPlacement = !!profile && irrAvailable && profile.hasDoneIrrPlacement !== true;
  // Ne dépend que des verbes : une autre mise à jour du profil sur l'accueil
  // (série, badges) ne recompose pas la séance.
  const irrFacts = profile?.irrFacts;
  const irrClassVerbs = profile?.irrClassVerbs;
  const irrPendingItems = useMemo<IrrSessionItem[]>(() => {
    if (!onHome || !irrAvailable || irrSessionDone || irrNeedsPlacement) return [];
    return composeIrrSession({ irrFacts, irrClassVerbs }, today).map((q): IrrSessionItem => ({ kind: 'irr', ...q }));
  }, [onHome, irrFacts, irrClassVerbs, irrAvailable, irrSessionDone, irrNeedsPlacement, today]);
  const hasIrrSessionAvailable =
    irrAvailable && !irrSessionDone && (irrNeedsPlacement || irrPendingItems.length > 0);
  const irrVisible = !!profile && isIrrVisible(profile, lang);

  // Remet à zéro les compteurs de séance.
  const resetSessionTracking = useCallback(() => {
    sessionConsecutiveCorrect.current = 0;
    sessionMaxConsecutiveCorrect.current = 0;
    sessionQuestionLogs.current = [];
    sessionInitialBoxes.current = new Map();
    sessionPromoted.current = new Set();
  }, []);

  // Démarre la séance du jour (multiplication ou mixte selon le déblocage).
  const handleStart = useCallback(async () => {
    if (!profile || pendingItems.length === 0) return;

    // En mode vocal, on attend la réponse au prompt micro avant d'entrer en
    // séance — sinon la première question (et son timer) démarrerait pendant
    // que l'utilisateur décide.
    if (isVoiceMode()) {
      await preflightMicPermission();
    }

    resetSessionTracking();
    // Snapshot des tables maîtrisées (célébration de complétion) — ×, ÷, reste.
    tablesCompletedBeforeSession.current = getCompletedTables(profile.facts);
    divisionTablesCompletedBeforeSession.current = getCompletedDivisionTables(
      profile.divisionFacts ?? [],
    );
    remainderTablesCompletedBeforeSession.current = getCompletedRemainderTables(
      profile.remainderFacts ?? [],
    );
    extendedTablesCompletedBeforeSession.current = getCompletedExtendedTables(
      profile.extendedFacts ?? [],
    );
    setSessionItems(pendingItems);
    setScreen('session');
  }, [profile, pendingItems, resetSessionTracking]);

  /**
   * Entre en séance d'une matière à formes écrites (conjugaison, verbes). Les
   * deux portes d'entrée de chaque matière — le bouton d'accueil et la sortie
   * du test de placement — passent par ici : la permission micro se demande
   * AVANT d'afficher la première question, sinon son chrono de rappel
   * tournerait pendant que l'utilisateur répond au prompt natif du navigateur
   * (§15.10). Chaque matière a son réglage de saisie (§16.6), d'où `wantsMic`.
   */
  const enterWordSession = useCallback(
    async (items: ConjSessionItem[] | IrrSessionItem[], wantsMic: () => boolean) => {
      if (wantsMic()) {
        await preflightMicPermission();
      }
      resetSessionTracking();
      setSessionItems(items);
      setScreen('session');
    },
    [resetSessionTracking],
  );

  /** Série de bonnes réponses de la séance (badge « Machine »), toutes matières. */
  const recordStreak = useCallback((correct: boolean) => {
    if (correct) {
      sessionConsecutiveCorrect.current++;
      sessionMaxConsecutiveCorrect.current = Math.max(
        sessionMaxConsecutiveCorrect.current,
        sessionConsecutiveCorrect.current,
      );
    } else {
      sessionConsecutiveCorrect.current = 0;
    }
  }, []);

  /**
   * Séance de verbes irréguliers du jour (specs §16) : à la première entrée,
   * les 64 verbes sont ensemencés et le placement passe d'abord (§16.8).
   */
  const handleStartIrr = useCallback(async () => {
    if (!profile || !irrAvailable) return;
    setProfile((prev) => {
      if (!prev) return prev;
      const seed = prev.irrFacts ? null : createInitialIrrFacts();
      if (!seed && prev.hasSeenIrrIntro) return prev;
      return { ...prev, hasSeenIrrIntro: true, ...(seed ? { irrFacts: seed } : {}) };
    });
    if (irrNeedsPlacement) {
      setScreen('irrPlacement');
      return;
    }
    if (irrPendingItems.length === 0) return;
    await enterWordSession(irrPendingItems, isIrrVoiceMode);
  }, [profile, irrAvailable, irrNeedsPlacement, irrPendingItems, enterWordSession]);

  /** Fin du placement des verbes irréguliers : enchaîne sur la première séance. */
  const handleIrrPlacementComplete = useCallback(
    async (results: IrrPlacementResult[]) => {
      if (!profile) return;
      const now = todayISO();
      const irrFacts = (profile.irrFacts ?? createInitialIrrFacts()).map((f) => ({ ...f }));
      seedIrrFromPlacement(irrFacts, results, now);
      const updated: UserProfile = {
        ...profile,
        irrFacts,
        hasDoneIrrPlacement: true,
        hasSeenIrrIntro: true,
      };
      setProfile(updated);
      const items = composeIrrSession(updated, now).map((q): IrrSessionItem => ({ kind: 'irr', ...q }));
      if (items.length === 0) {
        setScreen('home');
        return;
      }
      await enterWordSession(items, isIrrVoiceMode);
    },
    [profile, enterWordSession],
  );

  /**
   * Séance de conjugaison du jour. Premier appui de la vie du profil : on part
   * sur le test de placement (spec §6.1), qui enchaîne lui-même sur la première
   * séance. Dans tous les cas, l'appui marque la matière comme ouverte — c'est
   * ce qui éteint la pastille de découverte et fait apparaître ses onglets
   * (badges, images, espace parent).
   */
  const handleStartConj = useCallback(async () => {
    if (!profile || !conjAvailable) return;
    // Ensemencement des 63 faits À LA PREMIÈRE ENTRÉE, pas à la création du
    // profil : `conjFacts` absent veut dire « matière jamais commencée », et
    // les porter dans chaque profil coûtait ~6 Ko sérialisés à chaque réponse
    // de maths (cf. lib/storage).
    setProfile((prev) => {
      if (!prev) return prev;
      const seed = prev.conjFacts ? null : createInitialConjFacts();
      if (!seed && prev.hasSeenConjIntro) return prev;
      return { ...prev, hasSeenConjIntro: true, ...(seed ? { conjFacts: seed } : {}) };
    });
    if (conjNeedsPlacement) {
      // Le placement se fait au clavier, quel que soit le réglage de saisie : ses
      // sondes sont le premier contact avec la matière, ce n'est pas le moment de
      // faire dépendre la réassurance d'une reconnaissance vocale (§15.7).
      setScreen('conjPlacement');
      return;
    }
    if (conjPendingItems.length === 0) return;
    await enterWordSession(conjPendingItems, isVoiceMode);
  }, [profile, conjAvailable, conjNeedsPlacement, conjPendingItems, enterWordSession]);

  /**
   * Fin du test de placement de la conjugaison. Le profil mis à jour est
   * calculé ICI plutôt que dans un updater `setProfile` : la première séance se
   * compose dans la foulée et doit voir les boîtes déjà ensemencées (même
   * geste qu'`handleWelcomeComplete` côté maths).
   */
  const handleConjPlacementComplete = useCallback(
    async (results: ConjPlacementResult[]) => {
      if (!profile) return;
      const now = todayISO();
      // Le placement est la porte d'entrée de la matière : c'est ici que les
      // 63 faits existent pour la première fois si `handleStartConj` ne les a
      // pas déjà ensemencés.
      const conjFacts = (profile.conjFacts ?? createInitialConjFacts()).map((f) => ({ ...f }));
      seedConjFromPlacement(conjFacts, results, now);
      const updated: UserProfile = {
        ...profile,
        conjFacts,
        hasDoneConjPlacement: true,
        hasSeenConjIntro: true,
      };
      setProfile(updated);

      const items = composeConjSession(updated, now).map(
        (q): ConjSessionItem => ({ kind: 'conj', ...q }),
      );
      if (items.length === 0) {
        setScreen('home');
        return;
      }
      // Le placement enchaîne DIRECTEMENT sur la première séance.
      await enterWordSession(items, isVoiceMode);
    },
    [profile, enterWordSession],
  );

  // Met à jour le suivi « fait promu » (boîte finale > boîte initiale dans la
  // séance), qui pilote le « ton image a changé » du récap (§3.5). Idempotent —
  // sûr sous la double-invocation strict-mode du reducer setProfile.
  const trackPromotion = useCallback(
    (key: string, currentBox: BoxLevel, newBox: BoxLevel) => {
      if (!sessionInitialBoxes.current.has(key)) {
        sessionInitialBoxes.current.set(key, currentBox);
      }
      const initialBox = sessionInitialBoxes.current.get(key)!;
      if (newBox > initialBox) {
        sessionPromoted.current.add(key);
      } else {
        sessionPromoted.current.delete(key);
      }
    },
    [],
  );

  // Réponse individuelle — un seul handler pour les deux types de question
  // (multiplication / division). Préambule commun (log + série de bonnes
  // réponses) ; la mise à jour Leitner branche sur le type (facts vs
  // divisionFacts) via le discriminant `kind`. Updater fonctionnel pour ne pas
  // lire un fait périmé lors des retries.
  const handleSessionItemAnswer = useCallback(
    ({ item, correct, timeMs, answered, inputMode, answeredRemainder, fast, afterSignSlip }: MathAnswer) => {
      // Rapidité décidée par l'écran (seuil du type de question, seconde chance
      // après erreur de signe) : on neutralise le seuil plutôt que de le
      // recalculer ici — même mécanique que la conjugaison.
      const fastMs = fast ? Number.POSITIVE_INFINITY : 0;

      sessionQuestionLogs.current.push({
        kind: item.kind,
        ...mathLogOperands(item),
        correct,
        responseTimeMs: timeMs,
        answeredWith: answered,
        ...(item.kind === 'rem' ? { remainder: item.remainder, answeredRemainder } : {}),
        isBonusReview: item.isBonusReview,
        inputMode,
        fast,
        ...(afterSignSlip ? { afterSignSlip } : {}),
      });

      recordStreak(correct);

      // Révision bonus : feedback et stats seulement, pas de changement Leitner.
      if (item.isBonusReview) return;

      const today = todayISO();

      setProfile((prev) => {
        if (!prev) return prev;

        if (item.kind === 'rem') {
          if (!prev.remainderFacts) return prev;
          const { divisor, quotient } = item.fact;
          const current =
            prev.remainderFacts.find((f) => f.divisor === divisor && f.quotient === quotient) ??
            item.fact;
          const updated = processAnswer(current, correct, timeMs, today, inputMode, fastMs, {
            answeredWith: answered,
          });
          markIntroduced(updated, today);
          trackPromotion(getRemainderFactKey(divisor, quotient), current.box, updated.box);
          return {
            ...prev,
            remainderFacts: prev.remainderFacts.map((f) =>
              f.divisor === divisor && f.quotient === quotient ? updated : f,
            ),
          };
        }

        if (item.kind === 'ext') {
          if (!prev.extendedFacts) return prev;
          const { factor, tens } = item.fact;
          const isSame = (f: ExtendedFact) => f.factor === factor && f.tens === tens;
          const current = prev.extendedFacts.find(isSame) ?? item.fact;
          const updated = processAnswer(current, correct, timeMs, today, inputMode, fastMs, {
            answeredWith: answered,
          });
          markIntroduced(updated, today);
          trackPromotion(getExtendedFactKey(factor, tens), current.box, updated.box);
          return {
            ...prev,
            extendedFacts: prev.extendedFacts.map((f) => (isSame(f) ? updated : f)),
          };
        }

        if (item.kind === 'div') {
          if (!prev.divisionFacts) return prev;
          const { dividend, divisor } = item.fact;
          const current =
            prev.divisionFacts.find((f) => f.dividend === dividend && f.divisor === divisor) ??
            item.fact;
          const updated = processAnswer(current, correct, timeMs, today, inputMode, fastMs, {
            answeredWith: answered,
          });
          // Pas de fenêtre 48h côté division (§11.6) : l'anti-interférence
          // passe par `questionConflict` (même dividende).
          markIntroduced(updated, today);
          trackPromotion(getDivisionFactKey(dividend, divisor), current.box, updated.box);
          return {
            ...prev,
            divisionFacts: prev.divisionFacts.map((f) =>
              f.dividend === dividend && f.divisor === divisor ? updated : f,
            ),
          };
        }

        const { a, b } = item.fact;
        const current = prev.facts.find((f) => f.a === a && f.b === b) ?? item.fact;
        const updated = processAnswer(current, correct, timeMs, today, inputMode, fastMs, {
          answeredWith: answered,
        });
        markIntroduced(updated, today); // date d'intro réelle (cf. §1.2)
        trackPromotion(getFactKey(a, b), current.box, updated.box);
        return {
          ...prev,
          facts: prev.facts.map((f) => (f.a === a && f.b === b ? updated : f)),
        };
      });
    },
    [trackPromotion, recordStreak],
  );

  /**
   * Réponse à une question de conjugaison (spec Verbito §4.5, §5.3). Canal
   * séparé d'`handleSessionItemAnswer` : la réponse est une chaîne, le verdict
   * n'est pas booléen, et surtout le fait à faire redescendre n'est PAS
   * toujours celui qui a été posé — « seron » pour « serons », c'est la
   * terminaison -ons qui a lâché, pas le radical ser-.
   */
  const handleConjAnswer = useCallback(
    (
      item: ConjSessionItem,
      judgement: ConjJudgement,
      fast: boolean,
      timeMs: number,
      inputMode: 'keypad' | 'voice',
      { answeredWith, expectedForm }: ConjWrittenAnswer,
    ) => {
      const accepted = isConjAccepted(judgement.verdict);

      sessionQuestionLogs.current.push({
        kind: 'conj',
        // Pas d'`a`/`b` : c'est `factKey` qui identifie le fait.
        factKey: item.fact.key,
        correct: accepted,
        responseTimeMs: timeMs,
        answeredWith,
        expectedForm,
        isBonusReview: item.isBonusReview,
        // Clavier, ou mode vocal épelé (§15.10) : c'est l'écran de séance qui
        // sait lequel a servi.
        inputMode,
        fast,
      });

      recordStreak(accepted);

      const today = todayISO();
      const posedKey = item.fact.key;
      // Le fait vient d'être PRÉSENTÉ : son compteur avance, révision bonus
      // comprise. C'est lui qui fait tourner les phrases porteuses (§10) — un
      // fait servi en bonus tous les jours resterait sinon sur la même phrase.
      const bumpSeen = (fact: ConjFact): ConjFact =>
        fact.key === posedKey
          ? { ...fact, seen: (fact.seen ?? fact.history.length) + 1 }
          : fact;

      // Révision bonus : feedback et stats seulement, pas de Leitner (comme en
      // maths).
      if (item.isBonusReview) {
        setProfile((prev) =>
          prev?.conjFacts ? { ...prev, conjFacts: prev.conjFacts.map(bumpSeen) } : prev,
        );
        return;
      }

      setProfile((prev) => {
        if (!prev?.conjFacts) return prev;

        // Qui monte, qui descend. Accepté ⇒ le fait posé (et lui seul) est
        // crédité. Refusé ⇒ seuls les faits BLÂMÉS redescendent : le fait posé
        // peut n'être pour rien dans l'erreur, il reste alors intact — ni
        // promu, ni puni (§4.5).
        const outcomes = new Map<string, boolean>();
        if (accepted) outcomes.set(posedKey, true);
        else for (const key of judgement.blamedKeys) outcomes.set(key, false);

        // `fast` est calculé par l'écran, qui seul connaît le verdict : un
        // « presque » est accepté, PAS promu (§5.3). Recalculer un seuil ici
        // ferait monter la boîte sur une coquille lexicale tapée vite, en
        // contradiction avec l'étoile sans rayons affichée au même moment — on
        // neutralise donc le seuil plutôt que de trafiquer `timeMs`, qui reste
        // vrai dans l'historique.
        const fastMs = fast ? Number.POSITIVE_INFINITY : 0;

        const conjFacts = prev.conjFacts.map((fact) => {
          const outcome = outcomes.get(fact.key);
          const isPosed = fact.key === posedKey;
          if (outcome === undefined) {
            // Fait posé non blâmé : rien ne bouge côté Leitner, mais une
            // première rencontre reste une introduction.
            return isPosed && !fact.introduced
              ? { ...bumpSeen(fact), introduced: true, introducedAt: today }
              : bumpSeen(fact);
          }
          const updated: ConjFact = processAnswer(
            bumpSeen(fact),
            outcome,
            timeMs,
            today,
            'keypad',
            fastMs,
            // Fait posé OU blâmé par ricochet : la réponse écrite et la forme
            // de la question posée, pour qu'on voie l'erreur récurrente (« -ai »
            // pour « -ais »…) et pas seulement qu'il y en a une.
            { answeredWith, expectedForm },
          );
          // `introduced` seulement pour le fait POSÉ : un fait blâmé par
          // ricochet (la terminaison derrière « seron ») n'a jamais été
          // présenté. Le marquer introduit le sortirait à jamais des candidats
          // à l'introduction (§5.2) et le montrerait découvert sur l'image
          // mystère sans qu'il ait été enseigné.
          // Date d'intro RÉELLE, qui pilote l'espacement 48 h des intros de
          // faits en interférence (§3.4).
          if (isPosed) markIntroduced(updated, today);
          if (isPosed) trackPromotion(fact.key, fact.box, updated.box);
          return updated;
        });

        return { ...prev, conjFacts };
      });
    },
    [trackPromotion, recordStreak],
  );

  /**
   * Réponse à une question de verbes irréguliers (specs §16.6). Un fait = un
   * verbe : seul le verbe posé bouge, jamais un autre par ricochet.
   */
  const handleIrrAnswer = useCallback(
    (
      item: IrrSessionItem,
      verdict: IrrVerdict,
      fast: boolean,
      timeMs: number,
      inputMode: 'keypad' | 'voice',
      { answeredWith, expectedForm }: ConjWrittenAnswer,
    ) => {
      const accepted = isIrrAccepted(verdict);
      sessionQuestionLogs.current.push({
        kind: 'irr',
        factKey: item.fact.key,
        correct: accepted,
        responseTimeMs: timeMs,
        answeredWith,
        expectedForm,
        isBonusReview: item.isBonusReview,
        inputMode,
        fast,
      });

      recordStreak(accepted);

      // Révision bonus : feedback et stats seulement, pas de Leitner.
      if (item.isBonusReview) return;

      const today = todayISO();
      const key = item.fact.key;
      // `fast` vient de l'écran, qui seul connaît le verdict : un « presque »
      // est accepté, pas promu (cf. handleConjAnswer).
      const fastMs = fast ? Number.POSITIVE_INFINITY : 0;
      setProfile((prev) => {
        if (!prev?.irrFacts) return prev;
        const irrFacts = prev.irrFacts.map((fact): IrrFact => {
          if (fact.key !== key) return fact;
          const updated: IrrFact = processAnswer(fact, accepted, timeMs, today, 'keypad', fastMs, {
            answeredWith,
            expectedForm,
          });
          // Date d'intro réelle : l'espacement 48 h des verbes en
          // interférence (§16.4).
          markIntroduced(updated, today);
          trackPromotion(`irr:${key}`, fact.box, updated.box);
          return updated;
        });
        return { ...prev, irrFacts };
      });
    },
    [trackPromotion, recordStreak],
  );

  // Fin de séance — un seul handler pour les deux modes. Le récap suit le type
  // de séance : 'div' quand la division est débloquée (séance mixte div +
  // entretien tables), 'mult' sinon. Les tables « nouvellement complétées » ne
  // concernent que le mode 'mult' (post-déblocage elles sont déjà toutes en
  // boîte 5 — getCompletedTables renverrait [] de toute façon).
  const handleSessionComplete = useCallback(
    (partial: Omit<SessionResult, 'factsPromoted'>) => {
      if (!profile) return;

      // Une séance appartient à UNE matière, qui gouverne le récap, la date de
      // séance marquée, et les jalons de niveau (qui n'existent qu'en maths).
      // Une séance ne mélange jamais deux matières (§7.2) : le `kind` de sa
      // première question suffit à dire laquelle.
      const first = sessionItems[0];
      const isOtherSubject = !!first && isWordItem(first);
      const mode: FactKind = first && isWordItem(first) ? first.kind : sessionMode;
      const result: SessionResult = {
        ...partial,
        id: generateProfileId(),
        kind: mode,
        factsPromoted: sessionPromoted.current.size,
        // Log par-question persisté pour diagnostic (cf. SessionResult.questions).
        // Désormais peuplé pour TOUTES les séances, division comprise.
        questions: sessionQuestionLogs.current,
      };

      const today = todayISO();
      const previousLastSessionDate = profile.lastSessionDate;

      const streakUpdate = applyStreakUpdate(profile, today);
      const longestStreak = Math.max(profile.longestStreak, streakUpdate.currentStreak);

      const sessionHistory = [...profile.sessionHistory, result].slice(-SESSION_HISTORY_CAP);
      // Le parcours, lui, garde la séance pour toujours (cf. lib/journey).
      const entry = journeyEntryOf(result);
      const journey = entry ? unionJourney(profile.journey ?? [], [entry]) : profile.journey;

      const updatedProfile: UserProfile = {
        ...profile,
        totalSessions: profile.totalSessions + 1,
        currentStreak: streakUpdate.currentStreak,
        longestStreak,
        freezeSettledDate: streakUpdate.freezeSettledDate,
        // Flamme de série PARTAGÉE : une séance de n'importe quelle matière
        // maintient `lastSessionDate` (spec Verbito §7.2). Les deux dates par
        // matière, elles, disent seulement quelle tuile de l'accueil est déjà
        // faite aujourd'hui.
        lastSessionDate: today,
        [LAST_SESSION_DATE_FIELD[subjectOf({ kind: mode })]]: today,
        streakFreezes: streakUpdate.streakFreezes,
        freezeProgress: streakUpdate.freezeProgress,
        sessionHistory,
        journey,
      };

      // Pass previousLastSessionDate so PERSEVERANCE badge can check the gap.
      // wasFast = l'étoile dorée enregistrée au moment de la réponse (seuil
      // propre au type de question, séance possiblement mixte). Badge Véloce =
      // 5 étoiles d'affilée.
      const sessionStats = {
        consecutiveCorrect: sessionMaxConsecutiveCorrect.current,
        wasFast: sessionQuestionLogs.current.map((q) => q.fast ?? false),
      };
      const earned = checkBadges(updatedProfile, sessionStats, previousLastSessionDate);
      const previousBadgeIds = new Set(profile.badges.map((b) => b.id));
      const brandNewBadges = earned.filter((b) => !previousBadgeIds.has(b.id));

      addBadges(updatedProfile, brandNewBadges);

      // Tables fraîchement complétées (tous faits en boîte 5) de l'opération de
      // la séance : tables × en mode mult, « divisions par N » en mode div,
      // zones par diviseur en mode rem, cases par chiffre en mode ext.
      // Pas de « table complétée » en conjugaison : l'unité de célébration y est
      // le badge de temps ou de verbe, pas une ligne de table.
      const fresh = (now: Set<number>, before: { current: Set<number> }) =>
        [...now].filter((t) => !before.current.has(t));
      const completedNow = isOtherSubject
        ? []
        : mode === 'ext'
          ? fresh(
              getCompletedExtendedTables(updatedProfile.extendedFacts ?? []),
              extendedTablesCompletedBeforeSession,
            )
          : mode === 'rem'
            ? fresh(
                getCompletedRemainderTables(updatedProfile.remainderFacts ?? []),
                remainderTablesCompletedBeforeSession,
              )
            : mode === 'div'
              ? fresh(
                  getCompletedDivisionTables(updatedProfile.divisionFacts ?? []),
                  divisionTablesCompletedBeforeSession,
                )
              : fresh(getCompletedTables(updatedProfile.facts), tablesCompletedBeforeSession);

      // Déblocages : la condition (les 8 badges du niveau précédent) vient de
      // basculer cette séance. Les memos `*Unlocked` reflètent l'état d'AVANT
      // la séance, donc mode est encore celui du niveau précédent ici — c'est
      // lui qui sert de témoin pour le niveau 4, qui n'a pas de memo.
      const divisionUnlockedNow =
        !isOtherSubject && !divisionUnlocked && isDivisionUnlocked(updatedProfile);
      const remainderUnlockedNow =
        !isOtherSubject && !remainderUnlocked && isRemainderUnlocked(updatedProfile);
      const extendedUnlockedNow =
        !isOtherSubject && mode !== 'ext' && isExtendedUnlocked(updatedProfile);

      setProfile(updatedProfile);
      setSessionResult(result);
      setNewBadges(brandNewBadges);
      setNewlyCompletedTables(completedNow);
      setDivisionJustUnlocked(divisionUnlockedNow);
      setRemainderJustUnlocked(remainderUnlockedNow);
      setExtendedJustUnlocked(extendedUnlockedNow);
      setFreezeJustUsed(streakUpdate.freezeJustUsed);
      setFreezeJustEarned(streakUpdate.freezeJustEarned);
      setRecapMode(mode);
      setScreen('recap');

      // Anti-nag du rappel push, des deux côtés : marque qu'une séance a eu lieu
      // aujourd'hui pour que le cron saute l'envoi du soir, ET referme le rappel
      // déjà affiché dans la barre de notifications, devenu caduc. Best-effort
      // (no-op si non abonné / push non configuré), jamais bloquant pour le recap.
      void syncLastSession();

      // Synchro (specs §14.4) : dépose la séance pour les autres appareils de
      // l'enfant et pour ceux qui le suivent, après l'avoir fusionnée avec ce
      // qu'ils ont déposé. No-op si le profil n'est pas partagé ; hors ligne,
      // la synchro suivante rattrape, donc jamais bloquant pour le récap.
      runSync(updatedProfile);
    },
    [profile, divisionUnlocked, remainderUnlocked, sessionMode, sessionItems, runSync],
  );

  // Séance arrêtée en route (specs §3.2) : les réponses sont déjà dans le
  // profil, et l'accueil recompose la séance du jour à partir de l'état à jour.
  // Les réponses déjà données partent aussi aux autres appareils.
  const handleSessionQuit = useCallback(() => {
    setScreen('home');
    runSync();
  }, [runSync]);

  const exitRecap = useCallback((next: Screen) => {
    setSessionResult(null);
    setNewBadges([]);
    setNewlyCompletedTables([]);
    setDivisionJustUnlocked(false);
    setRemainderJustUnlocked(false);
    setExtendedJustUnlocked(false);
    setFreezeJustUsed(false);
    setFreezeJustEarned(false);
    setRecapMode('mult');
    setScreen(next);
  }, []);

  const handleRecapFinish = useCallback(() => exitRecap('home'), [exitRecap]);

  // Faits du niveau de la séance qui vient de se terminer — alimente la jauge
  // de progression du récap (« Tu connais X / Y »).
  const recapFacts = profile ? factsOf(profile, recapMode) : [];

  const handleExport = useCallback(() => {
    if (!profile) return;
    const json = exportProfile(profile);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tablito-${profile.name}-${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [profile]);

  // Restauration d'une sauvegarde depuis l'espace parent : elle remplace le
  // profil actif. Sauvegardée tout de suite, et pas seulement par l'effet de
  // sauvegarde qui suit le rendu : l'index des profils doit porter le prénom
  // restauré dès ce rendu-là, que l'espace parent relit.
  // Réglage du profil actif depuis l'espace parent (« vus en classe ») : le
  // profil suit le chemin habituel, sauvegardé par l'effet de sauvegarde.
  const handleParentProfileUpdate = useCallback((update: (p: UserProfile) => UserProfile) => {
    setProfile((prev) => (prev ? update(prev) : prev));
  }, []);

  const handleRestore = useCallback((backup: UserProfile) => {
    saveProfile(backup);
    setProfile(backup);
  }, []);

  // Variante pour l'écran d'accueil (migration / nouvel appareil) : importe en
  // tant que NOUVEAU profil (jamais d'écrasement d'un autre enfant) ET navigue
  // vers l'écran adapté au profil restauré — sinon on resterait bloqué sur
  // Welcome (le profil ne pilote pas `screen` tout seul). L'import depuis
  // l'espace parent, lui, écrase le profil actif (restauration de sauvegarde)
  // et ne navigue pas (comportement inchangé).
  const handleWelcomeImport = useCallback((json: string): boolean => {
    const imported = importProfile(json);
    if (!imported) return false;
    addProfile(imported);
    setProfile(imported);
    setScreen(profileHome(imported));
    return true;
  }, []);

  // Progression installée sans recharger l'app — QR de transfert scanné depuis
  // le Welcome ou l'espace parent, enfant suivi installé ici : le profil est
  // déjà en stockage et actif, il reste à refléter l'état, naviguer, et
  // confirmer l'arrivée comme pour un lien de transfert ouvert au boot.
  const handleTransferImported = useCallback((imported: UserProfile) => {
    setProfile(imported);
    setScreen(profileHome(imported));
    setTransferNotice('imported');
    // Profil synchronisé (« Faire jouer ici aussi ») : premier dépôt tout de
    // suite, qui inscrit cet appareil parmi ceux de l'enfant.
    runSync(imported);
  }, [runSync]);

  const handleDeleteProfile = useCallback(() => {
    if (!profile) return;
    const deletedId = getActiveProfileId();
    // L'enfant joue aussi sur un autre appareil : on ne le retire que d'ici.
    const ok = window.confirm(
      deletedId && playsElsewhere(deletedId, profile)
        ? appStrings.confirmRemoveSyncedProfile(profile.name)
        : appStrings.confirmDeleteProfile(profile.name),
    );
    if (!ok) return;
    // Le profil part d'ici. S'il joue encore ailleurs, on s'en retire et le
    // dépôt reste ; sinon on le révoque AVANT de perdre l'id qui porte ses
    // identifiants, faute de quoi un instantané relisible survivrait à
    // l'enfant (purgé au mieux après 6 mois).
    if (deletedId) void import('./lib/sync').then((m) => m.leaveSync(deletedId, profile));
    deleteActiveProfile();
    // Même décision qu'au boot : plusieurs enfants → « Qui joue ? » ; un seul
    // → son accueil directement ; aucun → onboarding complet.
    const next = loadProfile();
    setProfile(next);
    setScreen(initialScreen(next, listProfiles().length));
  }, [profile, appStrings]);

  return (
    <div className="app">
      {transferNotice && (
        <div
          className={`app-boot-banner app-boot-banner--${transferNotice === 'error' ? 'error' : 'success'}`}
          role={transferNotice === 'error' ? 'alert' : 'status'}
        >
          <span>
            {transferNotice === 'error' ? appStrings.transferFailed : appStrings.transferImported}
          </span>
          <button
            className="app-boot-banner-close"
            onClick={() => setTransferNotice(null)}
            aria-label={appStrings.dismiss}
          >
            ✕
          </button>
        </div>
      )}
      {syncStopped && (
        <div className="app-boot-banner app-boot-banner--error" role="alert">
          <span>{appStrings.syncStopped(syncStopped)}</span>
          <button className="app-boot-banner-close" onClick={() => setSyncStopped(null)} aria-label={appStrings.dismiss}>
            ✕
          </button>
        </div>
      )}
      {/* Suspense pour les écrans lazy. Fallback à null : le SW précache
          tous les chunks donc l'attente est imperceptible (cache hit), et
          en 1re visite réseau, un écran vide bref vaut mieux qu'un spinner
          qui flashe. */}
      <Suspense fallback={null}>
      {screen === 'welcome' && (
        <WelcomeScreen
          onComplete={handleWelcomeComplete}
          onImport={handleWelcomeImport}
          onTransferImported={handleTransferImported}
          // Annulable uniquement en mode « ajout d'un enfant » (il existe
          // déjà au moins un profil) : au tout premier onboarding il n'y a
          // nulle part où revenir.
          // Annulable dès qu'il y a un écran d'arrivée ailleurs : un profil
          // local, OU un enfant suivi à distance (sinon le parent qui tape
          // « Créer un profil sur cet appareil » reste piégé dans l'onboarding).
          onCancel={profileCount > 0 || listWatched().length > 0 ? handleWelcomeCancel : undefined}
        />
      )}

      {screen === 'profiles' && (
        <ProfileSelectScreen
          profiles={listProfiles()}
          onSelect={handleSelectProfile}
          onAdd={handleAddProfile}
        />
      )}

      {screen === 'rulesIntro' && profile && (
        <RulesIntroScreen name={profile.name} onComplete={handleRulesIntroComplete} />
      )}

      {screen === 'home' && profile && (
        <HomeScreen
          profile={profile}
          hasSessionAvailable={hasSessionAvailable}
          hasNewRule={hasNewRule}
          divisionUnlocked={divisionUnlocked}
          conjAvailable={conjAvailable}
          hasConjSessionAvailable={hasConjSessionAvailable}
          conjVisible={conjVisible}
          conjHasNewLevel={!!profile && hasNewConjLevel(profile)}
          onStartConj={whenSynced(handleStartConj)}
          irrAvailable={irrAvailable}
          hasIrrSessionAvailable={hasIrrSessionAvailable}
          irrVisible={irrVisible}
          onStartIrr={whenSynced(handleStartIrr)}
          onStart={whenSynced(handleStart)}
          onShowProgress={() => {
            // Post-déblocage, les images des niveaux passés sont complètes :
            // on ouvre directement sur celle du niveau actif, à dévoiler.
            setProgressView(sessionMode);
            setScreen('progress');
          }}
          onShowBadges={() => setScreen('badges')}
          onShowRules={handleShowRules}
          onShowParent={() => setScreen('parent')}
          onSwitchProfile={profileCount > 1 ? () => setScreen('profiles') : undefined}
        />
      )}

      {screen === 'conjPlacement' && profile && (
        <ConjPlacementScreen onComplete={handleConjPlacementComplete} />
      )}

      {screen === 'irrPlacement' && profile && (
        <IrrPlacementScreen classVerbs={profile?.irrClassVerbs} onComplete={handleIrrPlacementComplete} />
      )}

      {screen === 'session' && profile && sessionItems.length > 0 && (
        <SessionScreen
          questions={sessionItems}
          onComplete={handleSessionComplete}
          onQuit={handleSessionQuit}
          onAnswer={handleSessionItemAnswer}
          onConjAnswer={handleConjAnswer}
          onIrrAnswer={handleIrrAnswer}
          irrFacts={profile.irrFacts}
        />
      )}

      {screen === 'recap' && profile && sessionResult && (
        <RecapScreen
          name={profile.name}
          result={sessionResult}
          newBadges={newBadges}
          newlyCompletedTables={newlyCompletedTables}
          divisionJustUnlocked={divisionJustUnlocked}
          remainderJustUnlocked={remainderJustUnlocked}
          extendedJustUnlocked={extendedJustUnlocked}
          currentStreak={profile.currentStreak}
          freezeJustUsed={freezeJustUsed}
          freezeJustEarned={freezeJustEarned}
          knownFactsCount={recapFacts.filter((f) => f.box >= 3).length}
          totalFacts={recapFacts.length}
          onFinish={handleRecapFinish}
          onShowProgress={() => { setProgressView(recapMode); exitRecap('progress'); }}
          mode={recapMode}
        />
      )}

      {screen === 'progress' && profile && (
        <ProgressScreen profile={profile} onBack={goBack} initialView={progressView} />
      )}

      {screen === 'badges' && profile && (
        <BadgesScreen
          profile={profile}
          onBack={goBack}
        />
      )}

      {screen === 'rules' && (
        <RulesScreen
          onBack={goBack}
          showRule11={rule11Unlocked}
          conjRules={conjVisible ? metConjRules(profile?.conjFacts ?? []) : undefined}
          irrFamilies={irrVisible ? metIrrFamilies(profile?.irrFacts ?? []) : undefined}
        />
      )}

      {/* `watchPairing` compte, y compris quand il vaut 'error' : un parent sans
          Tablito qui scanne un QR périmé n'a ni profil local ni suivi mémorisé,
          et sans ce terme il tomberait sur un écran blanc au lieu de l'espace
          parent, d'où il peut réessayer l'appairage. */}
      {screen === 'parent' && (profile || watchPairing || listWatched().length > 0) && (
        <ParentDashboard
          profile={profile}
          initialWatch={watchPairing && watchPairing !== 'error' ? watchPairing : null}
          openOnWatched={recapRequested}
          // Sans profil local, l'accueil de l'espace parent EST l'app : nulle
          // part où revenir (ses pages, elles, reviennent à cet accueil).
          onBack={back ? goBack : undefined}
          onExport={handleExport}
          onRestore={handleRestore}
          onAddProfile={handleAddProfile}
          onDeleteProfile={handleDeleteProfile}
          page={nav.parentPage}
          onOpenPage={openParentPage}
          onUpdateProfile={handleParentProfileUpdate}
          onProfileInstalled={handleTransferImported}
        />
      )}
      </Suspense>
    </div>
  );
}
