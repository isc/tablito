import { act, cleanup, fireEvent, render } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '../App';
import { addProfile, createNewProfile, getActiveProfileId, listProfiles, loadProfile } from '../lib/storage';
import { createTransfer } from '../lib/transfer';
import { startWatch, addWatched, fetchWatched, packSnapshot, type WatchPairing } from '../lib/watch';
import { listWatched, loadWatchCredentials } from '../lib/watchStore';
import { childChip, childChips, sessionsShown } from './helpers/dom';
import { mockSupabaseServer, mockWatchServer, stubSupabaseEnv } from './helpers/watchServer';
// Préchauffe les chunks lazy (espace parent, et sa page Nouveautés) pour que
// leur React.lazy() se résolve en synchrone dans les tests qui les ouvrent.
import ParentDashboard from '../screens/ParentDashboard';
import { LangProvider } from '../i18n/LangProvider';
import '../screens/ChangelogScreen';
// Idem pour la synchro, chargée au clic sur « Faire jouer … ici aussi ».
import '../lib/sync';

// Le pwa-register, espionné : il dit si une mise à jour de l'app peut recharger
// la page (cf. setBusy).
const sw = vi.hoisted(() => ({ setBusy: vi.fn() }));
vi.mock('virtual:pwa-register', () => ({ registerSW: () => () => {}, setBusy: sw.setBusy }));
// Dernier état « occupé » signalé pour une raison donnée.
function swBusy(reason = 'screen'): boolean | undefined {
  return sw.setBusy.mock.calls.filter(([, r]) => r === reason).at(-1)?.[0];
}

// ---------------------------------------------------------------------------
// Suivi à distance, vu de l'app entière : l'appareil du parent affiche la
// progression d'un enfant qui pratique ailleurs. Le cas nerveux est l'appareil
// SANS profil local — un parent qui découvre Tablito en scannant le QR de son
// enfant ne doit jamais tomber sur l'onboarding enfant (prénom, test de
// placement), qui n'a aucun sens pour lui.
// ---------------------------------------------------------------------------

// Un enfant qui pratique déjà, sur son appareil.
function practisingChild(name: string, totalSessions: number) {
  const profile = createNewProfile(name);
  profile.hasSeenRulesIntro = true;
  profile.totalSessions = totalSessions;
  return profile;
}

// Joue le côté enfant : un profil pratiquant, partagé, et le lien à scanner.
async function shareChildProgress(name: string, totalSessions = 9) {
  const profile = practisingChild(name, totalSessions);
  const id = addProfile(profile);
  const link = (await startWatch(id, profile))!;
  return { link, id, profile };
}

// Monte l'app et laisse le React.lazy() de ParentDashboard se résoudre : il se
// règle en microtâche, donc le tout premier rendu d'un fichier de test a besoin
// d'un tick de plus que les suivants (où le module est déjà résolu).
async function renderApp(
  props: { watchPairing?: WatchPairing | 'error' | null; recapRequested?: boolean } = {},
) {
  await act(async () => {
    render(<App {...props} />);
  });
  await flush();
}

// Boucle de flush, dans l'esprit de openParentDashboard (multiProfile.test.tsx),
// mais sur des MACROtâches : deux chaînes asynchrones s'enchaînent ici, l'import
// dynamique de ParentDashboard (lazy + Suspense) puis la relecture du suivi, et
// le Response.json() d'undici ne se règle pas en microtâche — un flush de
// Promise.resolve() laisserait la vue bloquée sur « Récupération… ».
async function flush(rounds = 20) {
  for (let i = 0; i < rounds; i++) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
}

function findButton(label: RegExp): HTMLButtonElement | null {
  return (
    (Array.from(document.querySelectorAll('button')).find((b) =>
      label.test((b.textContent ?? '').trim()),
    ) as HTMLButtonElement | null) ?? null
  );
}


beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('multiplix-lang', 'fr');
  stubSupabaseEnv();
  window.location.hash = '';
});

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

// Reproduit l'appareil du parent : l'enfant a partagé depuis le sien, le
// parent a scanné, et il ne reste QUE l'entrée de suivi en local.
async function seedWatcherOnly(name = 'Zoé', totalSessions = 9) {
  const { link } = await shareChildProgress(name, totalSessions);
  localStorage.clear();
  localStorage.setItem('multiplix-lang', 'fr');
  const paired = await addWatched(link);
  return { link, paired: paired! };
}

describe('appareil qui ne fait que suivre (aucun profil local)', () => {
  it('boote sur l’espace parent au lieu de l’onboarding enfant', async () => {
    mockWatchServer({ otherCalls: 'ignore' });
    await seedWatcherOnly();
    expect(listProfiles()).toHaveLength(0);

    await renderApp();

    // Espace parent, pas le Welcome : aucun champ de prénom ni test de placement.
    expect(document.querySelector('.parent-dashboard')).not.toBeNull();
    expect(document.querySelector('.welcome-screen')).toBeNull();
    expect(sessionsShown()).toBe('9');
    // Rien où revenir : pas de chevron de retour.
    expect(document.querySelector('.parent-back-btn')).toBeNull();
  });

  it('le geste retour ramène d’une page de matière à l’accueil, sans fermer l’app', async () => {
    mockWatchServer({ otherCalls: 'ignore' });
    await seedWatcherOnly();

    await renderApp();
    await act(async () => {
      fireEvent.click(document.querySelector<HTMLButtonElement>('.parent-subject-card--math')!);
    });

    // L'accueil n'a pas de retour sur cet appareil, la page de matière si :
    // sans entrée d'historique, le geste y fermerait l'app.
    expect(document.querySelector('.parent-dashboard--subject')).not.toBeNull();
    expect(document.querySelector('.parent-back-btn')).not.toBeNull();
    expect(window.history.state?.tablitoBack).toBe(true);

    await act(async () => window.history.back());
    await flush();
    expect(document.querySelector('.parent-dashboard--subject')).toBeNull();
    expect(sessionsShown()).toBe('9');
    expect(document.querySelector('.parent-back-btn')).toBeNull();
  });

  it('masque les sections propres à un profil local', async () => {
    mockWatchServer({ otherCalls: 'ignore' });
    await seedWatcherOnly();

    await renderApp();

    // Profils, sauvegarde et suppression parleraient d'une progression qui
    // n'est pas sur cet appareil : pas de ligne pour eux dans les réglages.
    expect(findButton(/^Profils et sauvegarde/)).toBeNull();
    // En revanche, la porte de sortie vers un profil local est offerte.
    expect(findButton(/Créer un profil sur cet appareil/)).not.toBeNull();
  });

  it('laisse ressortir de l’onboarding après « Créer un profil sur cet appareil »', async () => {
    mockWatchServer({ otherCalls: 'ignore' });
    await seedWatcherOnly();

    await renderApp();
    await act(async () => {
      fireEvent.click(findButton(/Créer un profil sur cet appareil/)!);
    });

    // L'onboarding enfant s'ouvre — mais il DOIT être annulable : sans profil
    // local, l'ancien garde (`profileCount > 0`) n'affichait aucun bouton
    // Annuler et le parent restait piégé là, sans retour vers son espace.
    const cancel = findButton(/^Annuler$/);
    expect(cancel).not.toBeNull();
    await act(async () => {
      fireEvent.click(cancel!);
    });
    await flush();
    expect(document.querySelector('.parent-dashboard')).not.toBeNull();
  });

  it('affiche directement l’enfant appairé au boot depuis un #watch=', async () => {
    mockWatchServer({ otherCalls: 'ignore' });
    const { paired } = await seedWatcherOnly('Nino', 21);

    await renderApp({ watchPairing: paired });

    expect(document.querySelector('.parent-title')?.textContent).toContain('Nino');
    expect(sessionsShown()).toBe('21');
  });

  // Un seul QR côté enfant : c'est l'appareil qui scanne qui dit ce qu'il en
  // fait (specs §14.4).
  it('demande, juste après l’appairage, de suivre ou de faire jouer ici', async () => {
    mockWatchServer({ otherCalls: 'ignore' });
    const { paired } = await seedWatcherOnly('Nino', 21);
    const confirm = vi.spyOn(window, 'confirm');

    await renderApp({ watchPairing: paired });
    expect(document.body.textContent).toContain('Que faire de Nino sur cet appareil');
    await act(async () => {
      fireEvent.click(findButton(/^Seulement suivre sa progression$/)!);
    });
    expect(document.body.textContent).not.toContain('Que faire de Nino');
    expect(listWatched()).toHaveLength(1);

    // Le choix reste possible ensuite, avec une confirmation.
    cleanup();
    await renderApp({ watchPairing: paired });
    await act(async () => {
      fireEvent.click(findButton(/^Faire jouer Nino ici aussi$/)!);
    });
    await flush();
    // Le choix fait juste après l'appairage vaut confirmation.
    expect(confirm).not.toHaveBeenCalled();
    expect(listProfiles().map((p) => p.name)).toEqual(['Nino']);
    expect(document.querySelector('.home-parent-btn')).not.toBeNull();
  });

  it('reste sur l’espace parent si l’appairage a échoué, pour pouvoir réessayer', async () => {
    mockWatchServer({ otherCalls: 'ignore' });
    await seedWatcherOnly();

    await renderApp({ watchPairing: 'error' });

    expect(document.querySelector('.parent-dashboard')).not.toBeNull();
    // Le chemin pour réessayer : la page du suivi à distance, et son scanner.
    await act(async () => {
      fireEvent.click(findButton(/^Suivi à distance/)!);
    });
    expect(findButton(/^Scanner un QR code$/)).not.toBeNull();
  });
  it('n’affiche pas un écran blanc quand un QR périmé est scanné sur un appareil vierge', async () => {
    mockWatchServer({ otherCalls: 'ignore' });
    // Appareil totalement vierge : ni profil local, ni suivi déjà connu. C'est le
    // cas d'un parent sans Tablito qui scanne un QR expiré ou révoqué.
    expect(listProfiles()).toHaveLength(0);
    expect(listWatched()).toHaveLength(0);

    await renderApp({ watchPairing: 'error' });

    // Quelque chose DOIT s'afficher, avec un chemin de récupération : le
    // bouton mène au scanner de la page du suivi à distance.
    expect(document.querySelector('.parent-dashboard')).not.toBeNull();
    await act(async () => {
      fireEvent.click(findButton(/^Suivre un enfant à distance$/)!);
    });
    expect(findButton(/^Scanner un QR code$/)).not.toBeNull();
  });

  // Son seul écran est l'accueil de l'espace parent : s'il retenait le reload
  // comme sur un appareil d'enfant, ce téléphone ne se mettrait à jour qu'à un
  // redémarrage complet de l'app.
  it('laisse une mise à jour recharger l’accueil, pas une page ni un avis en cours', async () => {
    mockWatchServer({ otherCalls: 'ignore' });
    await seedWatcherOnly();
    sw.setBusy.mockClear();

    await renderApp();
    expect(swBusy()).toBe(false);

    await act(async () => {
      fireEvent.click(findButton(/^Envoyer un avis$/)!);
    });
    expect(swBusy('feedback')).toBe(true);
    await act(async () => {
      fireEvent.click(findButton(/^Annuler$/)!);
    });
    expect(swBusy('feedback')).toBe(false);

    await act(async () => {
      fireEvent.click(document.querySelector<HTMLButtonElement>('.parent-subject-card--math')!);
    });
    expect(swBusy()).toBe(true);
  });

  // Vécu en octobre 2026 : pour changer de téléphone, une utilisatrice a
  // scanné le QR du suivi au lieu de celui du transfert. Le nouveau téléphone
  // suivait l'enfant, sans rien pour reprendre ses séances. Désormais l'enfant
  // y joue, synchronisé avec son autre appareil (specs §14.4).
  it('fait jouer ici l’enfant suivi, synchronisé, et cesse de le suivre', async () => {
    const rows = mockWatchServer({ otherCalls: 'ignore' });
    const { paired } = await seedWatcherOnly('Zoé', 9);
    vi.spyOn(window, 'confirm').mockReturnValue(true);

    await renderApp();
    await act(async () => {
      fireEvent.click(findButton(/^Faire jouer Zoé ici aussi$/)!);
    });
    await flush();

    expect(listProfiles().map((p) => p.name)).toEqual(['Zoé']);
    expect(loadProfile()?.totalSessions).toBe(9);
    expect(listWatched()).toHaveLength(0);
    // Synchronisé : mêmes identifiants que le suivi, et l'appareil s'est inscrit
    // parmi ceux de l'enfant par un premier dépôt.
    expect(loadWatchCredentials(getActiveProfileId()!)?.code).toBe(paired.entry.code);
    const deposited = await fetchWatched(paired.entry);
    expect(typeof deposited === 'object' && Object.keys(deposited.profile.players ?? {})).toHaveLength(1);
    expect(rows.size).toBe(1);
    // L'accueil de l'enfant, prêt pour une séance, et la même confirmation
    // qu'après un transfert.
    expect(document.querySelector('.parent-dashboard')).toBeNull();
    expect(document.querySelector('.home-parent-btn')).not.toBeNull();
    expect(document.querySelector('.app-boot-banner--success')).not.toBeNull();
  });

  it('n’installe rien si le parent annule la confirmation', async () => {
    mockWatchServer({ otherCalls: 'ignore' });
    await seedWatcherOnly('Zoé', 9);
    vi.spyOn(window, 'confirm').mockReturnValue(false);

    await renderApp();
    await act(async () => {
      fireEvent.click(findButton(/^Faire jouer Zoé ici aussi$/)!);
    });

    expect(listProfiles()).toHaveLength(0);
    expect(listWatched()).toHaveLength(1);
    expect(document.querySelector('.parent-dashboard')).not.toBeNull();
  });

  it('le scanner du suivi importe un QR de transfert au lieu de l’ignorer', async () => {
    mockSupabaseServer({ otherCalls: 'ignore' });
    const link = (await createTransfer(practisingChild('Lina', 7)))!;
    await seedWatcherOnly('Lina', 7);

    await renderApp();
    await pasteInWatchScanner(link);

    expect(listProfiles().map((p) => p.name)).toEqual(['Lina']);
    expect(loadProfile()?.totalSessions).toBe(7);
    expect(document.querySelector('.home-parent-btn')).not.toBeNull();
    expect(document.querySelector('.app-boot-banner--success')).not.toBeNull();
  });

  it('dit pourquoi un QR de transfert déjà servi n’a rien installé', async () => {
    const { transfers } = mockSupabaseServer({ otherCalls: 'ignore' });
    const link = (await createTransfer(practisingChild('Lina', 7)))!;
    await seedWatcherOnly('Lina', 7);
    transfers.clear(); // consommé ailleurs, ou expiré

    await renderApp();
    await pasteInWatchScanner(link);

    expect(listProfiles()).toHaveLength(0);
    expect(document.querySelector('.parent-transfer-status--error')?.textContent).toMatch(
      /Le transfert n'a pas abouti/,
    );
  });
});

// Le scanner de « Suivre un enfant à distance », par son repli sans caméra.
async function pasteInWatchScanner(link: string) {
  await act(async () => {
    fireEvent.click(findButton(/^Suivi à distance/)!);
  });
  await act(async () => {
    fireEvent.click(findButton(/^Coller un lien$/)!);
  });
  fireEvent.change(document.querySelector('.parent-import-textarea')!, { target: { value: link } });
  await act(async () => {
    fireEvent.click(findButton(/^Suivre$/)!);
  });
  await flush();
}

// Crée un profil via le vrai parcours Welcome (prénom + « Passer le test »),
// puis ferme l'intro des règles. Même helper que multiProfile.test.tsx.
function completeWelcome(name: string): void {
  fireEvent.click(findButton(/^Suivant/)!);
  const nameInput = document.querySelector<HTMLInputElement>('input.welcome-input')!;
  fireEvent.change(nameInput, { target: { value: name } });
  fireEvent.click(findButton(/^C'est moi/)!);
  fireEvent.click(findButton(/Passer le test/)!);
  fireEvent.click(findButton(/C'est parti/)!);
  fireEvent.click(findButton(/Suivant/)!);
  fireEvent.click(findButton(/J'ai compris/)!);
}

describe('lien profond #recap (clic sur la notification hebdomadaire)', () => {
  it('ouvre l’espace parent même quand un profil local existe', async () => {
    mockWatchServer({ otherCalls: 'ignore' });
    const { link } = await shareChildProgress('Zoé', 12);
    localStorage.clear();
    localStorage.setItem('multiplix-lang', 'fr');
    await addWatched(link);
    const mine = createNewProfile('Papa');
    mine.hasSeenRulesIntro = true;
    addProfile(mine);

    // Boot ordinaire : l'accueil de l'enfant local.
    await renderApp();
    expect(document.querySelector('.parent-dashboard')).toBeNull();
    cleanup();

    // Clic sur la notification : on atterrit dans l'espace parent, sinon elle
    // déposerait le parent sur un écran qui n'a rien à voir avec le recap.
    // (La consommation du fragment #recap elle-même vit dans main.tsx boot(),
    // avec celle des autres fragments.)
    await renderApp({ recapRequested: true });
    expect(document.querySelector('.parent-dashboard')).not.toBeNull();

    // …et sur l'enfant SUIVI, pas sur le profil local : la notification parle de
    // la progression de l'enfant, l'ouvrir sur « Papa » obligerait à taper
    // l'onglet à chaque fois.
    expect(document.querySelector('.parent-title')?.textContent).toContain('Zoé');
    expect(childChips().find((c) => c.active)?.name).toBe('Zoé');
  });
});

describe('appareil mixte : un profil local ET un enfant suivi', () => {
  // Le cas d'usage d'origine : le parent pratique lui-même sur son téléphone et
  // suit son enfant, qui pratique sur un autre appareil.
  async function seedMixed() {
    const { link } = await shareChildProgress('Zoé', 30);
    localStorage.clear();
    localStorage.setItem('multiplix-lang', 'fr');
    await addWatched(link);
    const mine = createNewProfile('Papa');
    mine.hasSeenRulesIntro = true;
    mine.totalSessions = 4;
    addProfile(mine);
  }

  // Espace parent ouvert sur l'enfant suivi, avec le profil local disponible en
  // 2e onglet. L'appairage au boot évite de rejouer le ParentGate (déjà couvert
  // par multiProfile.test.tsx). Le snapshot distant est construit ici, une fois :
  // trois rédactions du « Zoé, 30 séances » dériveraient en silence.
  async function renderMixed() {
    await seedMixed();
    const entry = listWatched()[0];
    const child = { ...createNewProfile('Zoé'), totalSessions: 30 };
    await renderApp({
      watchPairing: { entry, snapshot: { profile: child, updatedAt: new Date().toISOString() } },
    });
    return { entry, child };
  }

  async function selectChild(name: string) {
    await act(async () => {
      fireEvent.click(childChip(name));
    });
  }

  it('un suiveur peut se créer un profil après coup, et les deux coexistent', async () => {
    mockWatchServer({ otherCalls: 'ignore' });
    // Départ : appareil de parent, aucun profil local, un enfant suivi.
    const { link } = await shareChildProgress('Zoé', 30);
    localStorage.clear();
    localStorage.setItem('multiplix-lang', 'fr');
    await addWatched(link);

    await renderApp();
    // Il est bien sur l'espace parent, et la porte de sortie est offerte.
    await act(async () => {
      fireEvent.click(findButton(/Créer un profil sur cet appareil/)!);
    });

    // Parcours d'onboarding complet, pour lui cette fois. Hors act() : fireEvent
    // enveloppe déjà chaque événement, et tout batcher empêcherait les étapes de
    // Welcome de se rendre entre les clics.
    completeWelcome('Papa');
    await flush();

    // Le profil local existe SANS avoir chassé le suivi de Zoé.
    expect(listProfiles().map((p) => p.name)).toEqual(['Papa']);
    expect(listWatched().map((w) => w.name)).toEqual(['Zoé']);
    // Et il atterrit sur SON accueil, pas sur l'espace parent.
    expect(document.querySelector('.home-greeting')?.textContent).toContain('Papa');
  });

  it('propose les deux sources et bascule de l’une à l’autre', async () => {
    mockWatchServer({ otherCalls: 'ignore' });
    await seedMixed();

    await renderApp();
    // Boot normal : l'accueil de l'enfant local, pas l'espace parent.
    expect(document.querySelector('.parent-dashboard')).toBeNull();

    // Le suivi ne pollue PAS les profils locaux (« Qui joue ? » reste mono).
    expect(listProfiles()).toHaveLength(1);
    expect(listWatched()).toHaveLength(1);
  });

  it('sélecteur de source : profil local par défaut, puis l’enfant distant', async () => {
    mockWatchServer({ otherCalls: 'ignore' });
    await renderMixed();

    // Un seul sélecteur pour les deux : le profil de l'appareil, puis l'enfant
    // suivi, marqué « à distance ».
    expect(childChips()).toEqual([
      { name: 'Papa', remote: false, active: false },
      { name: 'Zoé', remote: true, active: true },
    ]);

    // On arrive sur l'enfant scanné…
    expect(sessionsShown()).toBe('30');
    // Les réglages tiennent à l'appareil, pas au profil affiché : les profils
    // de cet appareil restent à portée, même sur l'enfant suivi.
    expect(findButton(/^Profils et sauvegarde/)).not.toBeNull();

    // …et la bascule vers le profil local montre bien SES stats.
    await selectChild('Papa');
    expect(sessionsShown()).toBe('4');
  });

  // « J'ai coché joindre l'historique détaillé du profil mais je ne sais pas si
  // ça va envoyer uniquement le mien ou aussi celui de Zoé que je suis à
  // distance » (avis du 15/09/2026). C'était le sien — donc un avis qui parlait
  // de l'enfant partait sans l'historique qui aurait permis de le reproduire.
  // L'avis suit désormais l'onglet ouvert.
  it('l’avis joint le profil AFFICHÉ, enfant suivi à distance compris', async () => {
    mockWatchServer({ otherCalls: 'ignore' });
    await renderMixed();

    // « Envoyer un avis » est dans l'en-tête de l'accueil.
    const openFeedback = async () => {
      await act(async () => {
        fireEvent.click(findButton(/^Envoyer un avis/)!);
      });
    };
    // Crochet stable plutôt que le texte du libellé : recopier la copy ici la
    // ferait dériver, et un `?? ''` rendrait l'assertion négative vacuante.
    const attachLabel = () => document.querySelector('.feedback-checkbox')?.textContent ?? null;

    // Ce qui part vraiment, pas seulement ce que le libellé annonce : le
    // snapshot est reconnaissable à son nombre de séances (Zoé 30, Papa 4).
    const sentSnapshot = async () => {
      const mock = (globalThis.fetch as unknown as { mock: { calls: unknown[][] } }).mock;
      const call = [...mock.calls].reverse().find((c) => String(c[0]).includes('/feedback'));
      expect(call, 'aucun POST de feedback intercepté').toBeDefined();
      return JSON.parse(String((call![1] as RequestInit).body)).context;
    };
    const sendFeedback = async () => {
      fireEvent.input(document.querySelector('textarea')!, { target: { value: 'coucou' } });
      fireEvent.click(document.querySelector('.feedback-checkbox input')!);
      await act(async () => {
        fireEvent.click(findButton(/^Envoyer$/)!);
      });
      return sentSnapshot();
    };

    // Onglet de l'enfant suivi : c'est SON historique qui part.
    await openFeedback();
    expect(attachLabel()).toContain('Zoé');
    expect(attachLabel()).not.toContain('Papa');
    const remote = await sendFeedback();
    expect(remote.profile_snapshot.totalSessions).toBe(30);
    // Le user-agent décrit l'appareil du parent, l'historique celui de l'enfant :
    // sans ce champ, l'avis se relirait sur le mauvais appareil.
    expect(remote.profile_source).toBe('watched');
    expect(remote.profile_fetched_at).toBeTruthy();
    await act(async () => {
      // Après l'envoi, la modale passe sur l'écran de remerciement.
      fireEvent.click(document.querySelector<HTMLButtonElement>('.modal-close-btn')!);
    });

    // Bascule sur le profil local : l'avis suit.
    await selectChild('Papa');
    await openFeedback();
    expect(attachLabel()).toContain('Papa');
    expect(attachLabel()).not.toContain('Zoé');
    const local = await sendFeedback();
    expect(local.profile_snapshot.totalSessions).toBe(4);
    expect(local.profile_source).toBe('local');
    expect(local.profile_fetched_at).toBeUndefined();
  });

  // Quitter l'espace parent par le geste retour, fenêtre d'avis ouverte : elle
  // doit partir avec lui, pas resurgir au retour dans l'espace parent.
  it('la fenêtre d’avis se referme avec l’accueil, même quitté par le geste retour', async () => {
    mockWatchServer({ otherCalls: 'ignore' });
    await renderMixed();
    await act(async () => {
      fireEvent.click(findButton(/^Envoyer un avis/)!);
    });
    expect(document.querySelector('.modal-overlay')).not.toBeNull();

    await act(async () => window.history.back());
    await flush();
    expect(document.querySelector('.parent-dashboard')).toBeNull();
    expect(document.querySelector('.modal-overlay')).toBeNull();
  });

  // Les pages d'information ne démontent plus l'espace parent : la source
  // affichée (ici le profil local, qui n'est pas celle du démarrage) survit à
  // l'aller-retour.
  it('revenir des Nouveautés garde la source affichée', async () => {
    mockWatchServer({ otherCalls: 'ignore' });
    await renderMixed();
    await selectChild('Papa');

    await act(async () => {
      fireEvent.click(findButton(/^Aide et infos/)!);
    });
    await act(async () => {
      fireEvent.click(findButton(/^Nouveautés$/)!);
    });
    await flush();
    expect(document.querySelector('.changelog-screen')).not.toBeNull();

    await act(async () => {
      fireEvent.click(document.querySelector<HTMLButtonElement>('.changelog-back-btn')!);
    });
    await act(async () => {
      fireEvent.click(document.querySelector<HTMLButtonElement>('.parent-back-btn')!);
    });
    expect(childChips().find((c) => c.active)?.name).toBe('Papa');
    expect(sessionsShown()).toBe('4');
  });

  // L'espace parent reste monté quand son dernier profil local disparaît : il
  // doit alors basculer sur l'enfant suivi, pas afficher un espace vide.
  it('supprimer le dernier profil local montre l’enfant suivi', async () => {
    mockWatchServer({ otherCalls: 'ignore' });
    await renderMixed();
    await selectChild('Papa');

    await act(async () => {
      fireEvent.click(findButton(/^Profils et sauvegarde/)!);
    });
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await act(async () => {
      fireEvent.click(findButton(/^Supprimer le profil de Papa$/)!);
    });
    await flush();

    expect(listProfiles()).toHaveLength(0);
    // Retour à l'accueil de l'espace parent, sans page de réglage orpheline.
    expect(document.querySelector('.parent-dashboard--settings')).toBeNull();
    expect(document.querySelector('.parent-title')?.textContent).toBe('Zoé');
    expect(sessionsShown()).toBe('30');
  });
});

describe('ligne de fraîcheur de l’enfant suivi', () => {
  const HOUR = 3_600_000;

  // L'appareil du parent suit Zoé (9 séances). Le serveur est à portée :
  // l'appareil de Zoé y redépose (deposit), ou son dernier dépôt vieillit (age).
  async function seedFollowing() {
    const rows = mockWatchServer({ otherCalls: 'ignore' });
    const { entry } = (await seedWatcherOnly()).paired;
    const deposit = async (newSessions: number) => {
      const payload = await packSnapshot(practisingChild('Zoé', newSessions), entry.key);
      rows.set(entry.code, { payload, updated_at: new Date().toISOString() });
    };
    const age = (ms: number) => {
      rows.get(entry.code)!.updated_at = new Date(Date.now() - ms).toISOString();
    };
    return { deposit, age };
  }

  function line() {
    const el = document.querySelector('.parent-remote-status');
    return { text: el?.textContent ?? '', alert: el?.classList.contains('parent-remote-status--alert') ?? false };
  }

  async function clickRefresh() {
    await act(async () => {
      fireEvent.click(document.querySelector('.parent-remote-refresh')!);
    });
    await flush();
  }

  it('dit l’âge des données, puis alerte passé 3 jours sans nouvelles', async () => {
    const { age } = await seedFollowing();
    age(HOUR);
    await renderApp();
    expect(line()).toEqual({ text: 'Mis à jour il y a 1 heure', alert: false });

    age(5 * 24 * HOUR);
    await clickRefresh();
    expect(line()).toEqual({ text: 'Aucune nouvelle de Zoé depuis 5 jours', alert: true });
  });

  it('actualise sans effacer la progression affichée', async () => {
    const { deposit } = await seedFollowing();
    await renderApp();
    expect(sessionsShown()).toBe('9');

    // Relecture retenue en vol : l'icône tourne, la progression reste.
    await deposit(10);
    const fetchMock = vi.mocked(fetch);
    const serve = fetchMock.getMockImplementation()!;
    let release!: () => void;
    fetchMock.mockImplementationOnce(
      (...args) => new Promise((resolve) => (release = () => resolve(serve(...args)))),
    );
    await clickRefresh();
    expect(document.querySelector('.parent-remote-refresh.is-spinning')).not.toBeNull();
    expect(sessionsShown()).toBe('9');

    release();
    await flush();
    expect(document.querySelector('.parent-remote-refresh.is-spinning')).toBeNull();
    expect(sessionsShown()).toBe('10');
  });

  it('une actualisation ratée garde la progression, et le dit', async () => {
    await seedFollowing();
    await renderApp();

    vi.mocked(fetch).mockImplementationOnce(async () => {
      throw new TypeError('Failed to fetch');
    });
    await clickRefresh();
    expect(sessionsShown()).toBe('9');
    expect(line()).toEqual({ text: expect.stringMatching(/^Impossible de récupérer/), alert: true });
  });

  it('relit la progression au retour de l’appli au premier plan', async () => {
    const { deposit } = await seedFollowing();
    await renderApp();

    // jsdom (pretendToBeVisual) se dit déjà visible : l'événement suffit.
    await deposit(10);
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await flush();
    expect(sessionsShown()).toBe('10');
    expect(line()).toEqual({ text: "Mis à jour à l'instant", alert: false });
  });
});

describe('changer d’enfant pendant la relecture', () => {
  it('revenir sur l’enfant suivi relance la relecture abandonnée', async () => {
    mockWatchServer({ otherCalls: 'ignore' });
    await seedWatcherOnly('Zoé', 9);
    const tom = createNewProfile('Tom');
    addProfile(tom);
    // La première relecture reste en vol (réseau lent) jusqu'à `release`.
    const server = globalThis.fetch;
    let release = () => {};
    vi.stubGlobal(
      'fetch',
      vi.fn(server).mockImplementationOnce(async (...args) => {
        await new Promise<void>((resolve) => (release = resolve));
        return server(...args);
      }),
    );
    const noop = () => {};
    render(
      <LangProvider>
        <ParentDashboard
          profile={tom}
          onExport={noop}
          onRestore={noop}
          onAddProfile={noop}
          onDeleteProfile={noop}
          page={null}
          onOpenPage={noop}
          onUpdateProfile={noop}
          onProfileInstalled={noop}
        />
      </LangProvider>,
    );
    await act(async () => void fireEvent.click(childChip('Zoé')));
    await act(async () => void fireEvent.click(childChip('Tom')));
    release();
    await flush();
    await act(async () => void fireEvent.click(childChip('Zoé')));
    await flush();
    expect(sessionsShown()).toBe('9');
  });
});
