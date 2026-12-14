import { useState, type ReactNode } from 'react';
import type { FactKind, UserProfile } from '../types';
import MysteryImage from '../components/MysteryImage';
import DivisionMysteryImage from '../components/DivisionMysteryImage';
import RemainderMysteryImage from '../components/RemainderMysteryImage';
import ExtendedMysteryImage from '../components/ExtendedMysteryImage';
import ConjMysteryImage from '../components/ConjMysteryImage';
import IrrMysteryImage from '../components/IrrMysteryImage';
import BackChevron from '../components/BackChevron';
import {
  isConjVisible,
  isDivisionUnlocked,
  isExtendedUnlocked,
  isIrrVisible,
  isRemainderUnlocked,
} from '../lib/badges';
import { isConjLevel2Unlocked, isConjLevel3Unlocked } from '../lib/conjugationComposer';
import { conjFactsOfLevel } from '../lib/conjugationFacts';
import { useLang } from '../i18n/lang';
import { useProgressScreenStrings } from '../i18n/progress';

// La conjugaison est une MATIÈRE, pas un niveau : son onglet ne s'ouvre pas par
// la progression des maths mais par le simple fait d'avoir ouvert la matière —
// et jamais en anglais (matière fr-only, cf. isConjVisible). Ses niveaux 2 et 3
// ont chacun leur image, donc leur onglet : `conj2` et `conj3`, qui ne sont pas
// des types de question.
type ProgressView = FactKind | 'conj2' | 'conj3';

// Tout ce qui change d'un onglet à l'autre, en un seul endroit.
interface ProgressViewDescriptor {
  facts: { introduced: boolean; box: number }[];
  discovered: string;
  mastered: string;
  legend: string;
  image: ReactNode;
}

interface ProgressScreenProps {
  profile: UserProfile;
  onBack: () => void;
  // Onglet ouvert par défaut : l'image du niveau actif (depuis le récap d'une
  // séance, on ouvre directement sur l'image correspondante).
  initialView?: ProgressView;
}

export default function ProgressScreen({ profile, onBack, initialView = 'mult' }: ProgressScreenProps) {
  const t = useProgressScreenStrings();
  const { lang } = useLang();
  const divUnlocked = isDivisionUnlocked(profile);
  const remUnlocked = isRemainderUnlocked(profile);
  const extUnlocked = isExtendedUnlocked(profile);
  const conjVisible = isConjVisible(profile, lang);
  const irrVisible = isIrrVisible(profile, lang);
  const conj2Visible = conjVisible && isConjLevel2Unlocked(profile.badges);
  const conj3Visible = conjVisible && isConjLevel3Unlocked(profile.badges);
  const [view, setView] = useState<ProgressView>(() => {
    if (initialView === 'ext' && !extUnlocked) return 'mult';
    if (initialView === 'rem' && !remUnlocked) return 'mult';
    if (initialView === 'div' && !divUnlocked) return 'mult';
    if (initialView === 'conj' && !conjVisible) return 'mult';
    // Le niveau en cours, comme l'onglet du niveau de maths actif.
    if (initialView === 'conj' && conj3Visible) return 'conj3';
    if (initialView === 'conj' && conj2Visible) return 'conj2';
    if (initialView === 'irr' && !irrVisible) return 'mult';
    return initialView;
  });

  const divFacts = profile.divisionFacts ?? [];
  const remFacts = profile.remainderFacts ?? [];
  const conjFacts = profile.conjFacts ?? [];
  const irrFacts = profile.irrFacts ?? [];

  // UN descripteur par onglet plutôt que quatre chaînes de ternaires
  // parallèles (faits, deux libellés de compteur, image, légende) : ajouter un
  // niveau ou une matière se fait alors en un seul endroit, et il n'y a plus de
  // façon d'en oublier une.
  const views: Record<ProgressView, () => ProgressViewDescriptor> = {
    mult: () => ({
      facts: profile.facts,
      discovered: t.discoveredMult,
      mastered: t.masteredMult,
      legend: t.legendMult,
      image: <MysteryImage facts={profile.facts} theme={profile.mysteryTheme} />,
    }),
    div: () => ({
      facts: divFacts,
      discovered: t.discoveredDiv,
      mastered: t.masteredDiv,
      legend: t.legendDiv,
      image: (
        <DivisionMysteryImage
          facts={divFacts}
          theme={profile.divisionMysteryTheme ?? profile.mysteryTheme}
        />
      ),
    }),
    rem: () => ({
      facts: remFacts,
      discovered: t.discoveredDiv,
      mastered: t.masteredDiv,
      legend: t.legendRem,
      image: (
        <RemainderMysteryImage
          facts={remFacts}
          theme={profile.remainderMysteryTheme ?? profile.mysteryTheme}
        />
      ),
    }),
    ext: () => ({
      facts: profile.extendedFacts ?? [],
      discovered: t.discoveredMult,
      mastered: t.masteredMult,
      legend: t.legendExt,
      image: (
        <ExtendedMysteryImage
          facts={profile.extendedFacts ?? []}
          theme={profile.extendedMysteryTheme ?? profile.mysteryTheme}
        />
      ),
    }),
    conj: () => ({
      facts: conjFactsOfLevel(conjFacts, 1),
      discovered: t.discoveredConj,
      mastered: t.masteredConj,
      legend: t.legendConj,
      image: (
        <ConjMysteryImage
          facts={conjFacts}
          theme={profile.conjMysteryTheme ?? profile.mysteryTheme}
        />
      ),
    }),
    conj2: () => ({
      facts: conjFactsOfLevel(conjFacts, 2),
      discovered: t.discoveredConj,
      mastered: t.masteredConj,
      legend: t.legendConj2,
      image: (
        <ConjMysteryImage
          level={2}
          facts={conjFacts}
          theme={profile.conj2MysteryTheme ?? profile.mysteryTheme}
        />
      ),
    }),
    conj3: () => ({
      facts: conjFactsOfLevel(conjFacts, 3),
      discovered: t.discoveredConj,
      mastered: t.masteredConj,
      legend: t.legendConj3,
      image: (
        <ConjMysteryImage
          level={3}
          facts={conjFacts}
          theme={profile.conj3MysteryTheme ?? profile.mysteryTheme}
        />
      ),
    }),
    irr: () => ({
      facts: irrFacts,
      discovered: t.discoveredIrr,
      mastered: t.masteredIrr,
      legend: t.legendIrr,
      image: (
        <IrrMysteryImage
          facts={irrFacts}
          theme={profile.irrMysteryTheme ?? profile.mysteryTheme}
        />
      ),
    }),
  };

  // L'onglet actif ne peut pas désigner un inventaire fermé : le state part
  // déjà d'un onglet autorisé, et un déblocage ne se perd jamais en cours de
  // route — mais la garde reste la seule source de la retombée sur 'mult'.
  const active =
    (view === 'conj' && !conjVisible) ||
    (view === 'conj2' && !conj2Visible) ||
    (view === 'conj3' && !conj3Visible) ||
    (view === 'irr' && !irrVisible) ||
    (view === 'div' && !divUnlocked) ||
    (view === 'rem' && !remUnlocked) ||
    (view === 'ext' && !extUnlocked)
      ? views.mult()
      : views[view]();

  const introduced = active.facts.filter((f) => f.introduced).length;
  const mastered = active.facts.filter((f) => f.box >= 4).length;
  const total = active.facts.length;

  // Onglets : les niveaux de maths débloqués, puis la matière conjugaison —
  // en dernier, séparée, parce que ce n'en est pas un de plus.
  const tabs: Array<{ key: ProgressView; label: string }> = [
    ...(divUnlocked
      ? [
          { key: 'mult' as const, label: t.multiplications },
          { key: 'div' as const, label: t.divisions },
          ...(remUnlocked ? [{ key: 'rem' as const, label: t.remainders }] : []),
          ...(extUnlocked ? [{ key: 'ext' as const, label: t.extended }] : []),
        ]
      : conjVisible || irrVisible
        ? [{ key: 'mult' as const, label: t.multiplications }]
        : []),
    ...(conjVisible ? [{ key: 'conj' as const, label: t.conjugations }] : []),
    ...(conj2Visible ? [{ key: 'conj2' as const, label: t.conjugations2 }] : []),
    ...(conj3Visible ? [{ key: 'conj3' as const, label: t.conjugations3 }] : []),
    ...(irrVisible ? [{ key: 'irr' as const, label: t.irregularVerbs }] : []),
  ];

  return (
    <div className="progress-screen">
      <div className="progress-header">
        <button className="progress-back-btn" onClick={onBack} aria-label={t.back}>
          <BackChevron />
        </button>
        {/* « Mes images » dès qu'il y en a plusieurs à voir — niveau 2 ou
            matière conjugaison. */}
        <div className="progress-title">{tabs.length > 1 ? t.myPictures : t.myMysteryPicture}</div>
      </div>

      {tabs.length > 1 && (
        <div className="progress-tabs" role="tablist">
          {tabs.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              className={`progress-tab ${view === key ? 'active' : ''}`}
              onClick={() => setView(key)}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      <div className="progress-stats-summary">
        <div className="progress-stat">
          <div className="progress-stat-value">{introduced}</div>
          <div className="progress-stat-label">{active.discovered}</div>
        </div>
        <div className="progress-stat">
          <div className="progress-stat-value">{mastered}</div>
          <div className="progress-stat-label">{active.mastered}</div>
        </div>
        <div className="progress-stat">
          <div className="progress-stat-value">{total}</div>
          <div className="progress-stat-label">{t.total}</div>
        </div>
      </div>

      {active.image}

      <div className="progress-legend">{active.legend}</div>
    </div>
  );
}
