// Le chemin du SW est substitué par scripts/build.mjs.
//
// Stratégie de mise à jour :
//
//  1. `updateViaCache: 'none'` : le browser bypasse son cache HTTP pour
//     fetcher /sw.js. Sans ça, Cache-Control peut bloquer la détection
//     d'un nouveau SW pendant des heures.
//
//  2. Le SW fait `skipWaiting()` côté SW (cf. sw.js), donc dès qu'un
//     nouveau SW finit son install il prend le contrôle. La protection
//     "ne pas reloader pendant une séance" est ici, dans `applyUpdate` :
//     si `busy=true` au moment où le nouveau SW prend le contrôle, on
//     retient le reload (pendingReload) et on le déclenche quand busy
//     repasse à false (= retour sur home).
//
//     Deux signaux déclenchent `applyUpdate`, par robustesse cross-browser :
//       a. `controllerchange` — Chrome/Firefox : fiable dès que le nouveau
//          SW prend le contrôle (skipWaiting + clients.claim).
//       b. le worker entrant qui passe à `activated` (`updatefound` +
//          `statechange`) — filet de secours Safari/WebKit, qui ne déclenche
//          PAS toujours `controllerchange` après skipWaiting() sur une page
//          déjà ouverte. Sans ce filet, l'utilisateur reste coincé sur
//          l'ancien shell (servi cache-first) jusqu'à fermer tous ses onglets.
//     `triggerReload` est idempotent (flag `refreshing`) → les deux signaux
//     ne provoquent jamais de double reload.
//
//  3. `reg.update()` sur `visibilitychange` : sans ça, une session
//     longue (onglet/PWA gardé ouvert plusieurs heures) ne récupère
//     jamais les nouveaux déploiements — `register()` ne tourne qu'au
//     boot. Avec, dès que l'utilisateur revient sur l'app, on poll
//     `/sw.js` (cooldown 1 min pour éviter le spam sur les bascules
//     rapides).

// Raisons de retenir le reload (cf. setBusy) : occupé tant qu'il en reste une.
const busyReasons = new Set()
let pendingReload = false
let refreshing = false
let currentRegistration = null
let lastUpdateCheck = 0
const UPDATE_CHECK_COOLDOWN_MS = 60_000

function triggerReload() {
  if (refreshing) return
  refreshing = true
  window.location.reload()
}

// Applique une mise à jour SW déjà active : reload, sauf si une séance est en
// cours (busy) — dans ce cas on diffère jusqu'au retour sur home (setBusy).
function applyUpdate() {
  if (busyReasons.size > 0) {
    pendingReload = true
    return
  }
  triggerReload()
}

function checkForUpdate() {
  if (!currentRegistration) return
  const now = Date.now()
  if (now - lastUpdateCheck < UPDATE_CHECK_COOLDOWN_MS) return
  lastUpdateCheck = now
  currentRegistration.update().catch((e) => {
    console.warn('[pwa] SW update check failed', e)
  })
}

export function registerSW() {
  if (!('serviceWorker' in navigator)) return () => {}

  // Reload n'a de sens que sur un UPDATE d'un SW existant. Sur la
  // première install, controllerchange ET le passage à `activated` sont
  // aussi déclenchés par clients.claim() qui passe la page de "non
  // contrôlée" à "contrôlée" — pas un update à appliquer, et reload en
  // pleine 1re visite casse les scripts Playwright (cf. user-guide qui
  // screenshote l'app). On capture donc une seule fois, au boot, si la page
  // était déjà contrôlée : seul ce cas autorise un reload automatique.
  const isUpdate = !!navigator.serviceWorker.controller

  if (isUpdate) {
    navigator.serviceWorker.addEventListener('controllerchange', applyUpdate)
  }

  // Filet de secours Safari : on reload aussi quand le worker entrant passe
  // à `activated`, sans attendre `controllerchange` (peu fiable sur WebKit).
  const watchActivation = (reg) => {
    if (!isUpdate) return
    reg.addEventListener('updatefound', () => {
      const incoming = reg.installing
      if (!incoming) return
      incoming.addEventListener('statechange', () => {
        if (incoming.state === 'activated') applyUpdate()
      })
    })
  }

  const startRegistration = () => {
    navigator.serviceWorker
      .register("/previews/claude-maths-niveau-4-tables-etendues-83b0cf/sw.js", { updateViaCache: 'none' })
      .then((reg) => {
        currentRegistration = reg
        watchActivation(reg)
      })
      .catch((e) => {
        console.warn('[pwa] SW registration failed', e)
      })
  }

  // `load` a presque toujours déjà fire quand on arrive ici (main.tsx est
  // chargé via dynamic import depuis index.html, qui ne bloque pas `load`).
  // Attacher un listener à un évènement passé ne déclencherait jamais le
  // register → aucune mise à jour ne se propagerait.
  if (document.readyState === 'complete') {
    startRegistration()
  } else {
    window.addEventListener('load', startRegistration, { once: true })
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checkForUpdate()
  })

  return () => {}
}

// Appelé par App.tsx quand l'écran courant change (raison 'screen'), et par
// les fenêtres qui tiennent une saisie (raison 'feedback'). Tant qu'une raison
// reste posée, on n'applique pas une mise à jour qui forcerait un reload (=
// perte de l'état mémoire). Quand la dernière tombe (retour vers home/landing),
// si un nouveau SW a pris le contrôle entre-temps, on déclenche le reload.
export function setBusy(v, reason) {
  if (v) busyReasons.add(reason)
  else busyReasons.delete(reason)
  if (busyReasons.size === 0 && pendingReload) triggerReload()
}
