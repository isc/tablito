// Page « Son parcours » de l'espace parent (specs §5.2) : ce que l'enfant a
// gagné depuis ses débuts, mois par mois. Une section par matière, et dans
// chacune deux courbes, jamais sur un même axe : la part de bonnes réponses,
// puis le temps d'une bonne réponse. La page de matière lit les 20 dernières
// séances ; celle-ci lit tout le parcours (cf. lib/journey), qui ne s'efface
// pas avec l'historique plafonné.
//
// Comme l'accueil, rendue à l'identique sur un profil local ou suivi à distance.

import { Fragment, useMemo, useState } from 'react';
import type { FactKind, UserProfile } from '../types';
import { isConjVisible, isIrrVisible } from '../lib/badges';
import type { Subject } from '../lib/hardestFacts';
import { isReconstructed, journeyMonths, type JourneyMonth } from '../lib/journey';
import { useLang } from '../i18n/lang';
import { useJourneyStrings } from '../i18n/journey';
import { kindNames, subjectTitles, useParentDashboardStrings } from '../i18n/parent';

const SECTIONS: ReadonlyArray<{ subject: Subject; kinds: readonly FactKind[] }> = [
  { subject: 'math', kinds: ['mult', 'div', 'rem', 'ext'] },
  { subject: 'conj', kinds: ['conj'] },
  { subject: 'irr', kinds: ['irr'] },
];

/** Un type de question d'une section : ses mois, en liste et par mois. */
interface Track {
  kind: FactKind;
  name: string;
  points: JourneyMonth[];
  byMonth: Map<string, JourneyMonth>;
}

type Metric = (p: JourneyMonth) => number | null;
const percent: Metric = (p) => Math.round(p.accuracy * 100);
const seconds: Metric = (p) => (p.medianMs > 0 ? p.medianMs / 1000 : null);

/** Les mois de `first` à `last` compris (« AAAA-MM »), trous compris. */
function monthsBetween(first: string, last: string): string[] {
  const out: string[] = [];
  let [y, m] = first.split('-').map(Number);
  for (;;) {
    const month = `${y}-${String(m).padStart(2, '0')}`;
    out.push(month);
    if (month >= last) return out;
    if (++m > 12) [y, m] = [y + 1, 1];
  }
}

interface ChartProps {
  /** Au moins deux mois. */
  months: string[];
  tracks: Track[];
  metric: Metric;
  yMin: number;
  yMax: number;
  format: (value: number) => string;
  label: string;
  selected: number;
  onSelect: (index: number) => void;
}

const W = 340;
const H = 150;
const PAD = { top: 10, right: 52, bottom: 22, left: 38 };

function JourneyChart({ months, tracks, metric, yMin, yMax, format, label, selected, onSelect }: ChartProps) {
  const j = useJourneyStrings();
  const chartW = W - PAD.left - PAD.right;
  const chartH = H - PAD.top - PAD.bottom;
  const step = chartW / (months.length - 1);
  const x = (i: number) => PAD.left + i * step;
  const y = (v: number) => PAD.top + chartH - ((v - yMin) / (yMax - yMin)) * chartH;
  const series = tracks.map((track) => ({
    kind: track.kind,
    values: months.map((month) => {
      const p = track.byMonth.get(month);
      return p ? metric(p) : null;
    }),
  }));
  // Une étiquette de mois sur deux, ou moins, au-delà de 6 mois ; l'année
  // seulement si le parcours en change.
  const every = Math.ceil(months.length / 6);
  const manyYears = months[0].slice(0, 4) !== months[months.length - 1].slice(0, 4);
  // Au bout de chaque courbe, sa dernière valeur, décalée pour ne pas
  // chevaucher la voisine.
  const ends = series
    .flatMap(({ kind, values }) => {
      const value = values.findLast((v) => v !== null);
      return value == null ? [] : [{ kind, value, y: y(value) }];
    })
    .sort((a, b) => a.y - b.y);
  for (let k = 1; k < ends.length; k++) ends[k].y = Math.max(ends[k].y, ends[k - 1].y + 13);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="parent-journey-chart" role="img" aria-label={label}>
      {[yMin, (yMin + yMax) / 2, yMax].map((tick) => (
        <Fragment key={tick}>
          <line x1={PAD.left} x2={W - PAD.right} y1={y(tick)} y2={y(tick)} stroke="var(--line)" strokeWidth="1" />
          <text x={PAD.left - 6} y={y(tick)} textAnchor="end" dominantBaseline="middle" className="parent-journey-tick">
            {format(tick)}
          </text>
        </Fragment>
      ))}
      {months.map(
        (month, i) =>
          (i % every === 0 || i === months.length - 1) && (
            <text key={month} x={x(i)} y={H - 6} textAnchor="middle" className="parent-journey-tick">
              {j.formatAxisMonth(month, manyYears && (i === 0 || month.endsWith('-01')))}
            </text>
          ),
      )}
      <line x1={x(selected)} x2={x(selected)} y1={PAD.top} y2={PAD.top + chartH} className="parent-journey-cursor" />
      {series.map(({ kind, values }) => (
        <g key={kind} className={`parent-journey-series--${kind}`}>
          {/* Une courbe coupée par les mois sans point. */}
          <path
            d={values.map((v, i) => (v === null ? '' : `${values[i - 1] == null ? 'M' : 'L'}${x(i)},${y(v)}`)).join('')}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {values.map(
            (v, i) =>
              v !== null && (
                <circle key={i} cx={x(i)} cy={y(v)} r={i === selected ? 4.5 : 3.5} fill="currentColor" stroke="var(--paper)" strokeWidth="2" />
              ),
          )}
        </g>
      ))}
      {ends.map((e) => (
        <text key={e.kind} x={W - PAD.right + 8} y={e.y} dominantBaseline="middle" className="parent-journey-end">
          {format(e.value)}
        </text>
      ))}
      {/* Un mois se lit au toucher (ou au survol) : sa colonne entière est la cible. */}
      {months.map((month, i) => (
        <rect
          key={month}
          x={x(i) - step / 2}
          y={0}
          width={step}
          height={H}
          fill="transparent"
          onClick={() => onSelect(i)}
          onPointerEnter={(ev) => ev.pointerType === 'mouse' && onSelect(i)}
        />
      ))}
    </svg>
  );
}

function Swatch({ kind }: { kind: FactKind }) {
  return <span className={`parent-journey-swatch parent-journey-series--${kind}`} aria-hidden="true" />;
}

// Les deux courbes d'une section et le mois choisi, qu'elles partagent. À part
// pour qu'un toucher ne re-rende pas les lignes et le tableau de la section.
function JourneyCharts({ months, tracks }: { months: string[]; tracks: Track[] }) {
  const t = useParentDashboardStrings();
  const j = useJourneyStrings();
  const [selected, setSelected] = useState(months.length - 1);
  const values = (metric: Metric) =>
    tracks.flatMap((track) => track.points.map(metric)).filter((v): v is number => v !== null);
  // Réussite : de 100 % jusque sous le plus bas mois, jamais plus serré que
  // 80-100, pour qu'un écart de 3 points ne paraisse pas un gouffre.
  const accMin = Math.max(0, Math.min(80, Math.floor((Math.min(...values(percent)) - 5) / 10) * 10));
  // Temps : depuis zéro, et au moins 4 s d'amplitude, comme la page de matière.
  const timeMax = Math.max(4, Math.ceil(Math.max(...values(seconds))));
  const period = j.formatPeriod(months[0], months[months.length - 1]);

  const chart = (label: string, metric: Metric, yMin: number, yMax: number, format: (v: number) => string) => {
    const shown = tracks.flatMap((track) => {
      const p = track.byMonth.get(months[selected]);
      const v = p && metric(p);
      return v == null ? [] : [(tracks.length > 1 ? `${track.name} ` : '') + format(v)];
    });
    return (
      <div className="parent-journey-metric">
        <h3 className="parent-card-title">{label}</h3>
        <JourneyChart
          months={months}
          tracks={tracks}
          metric={metric}
          yMin={yMin}
          yMax={yMax}
          format={format}
          label={`${label}, ${period}`}
          selected={selected}
          onSelect={setSelected}
        />
        <p className="parent-card-caption">{j.monthValues(j.formatMonth(months[selected]), shown.join(' · ') || '–')}</p>
      </div>
    );
  };

  return (
    <>
      {tracks.length > 1 && (
        <ul className="parent-journey-legend">
          {tracks.map(({ kind, name }) => (
            <li key={kind}>
              <Swatch kind={kind} />
              {name}
            </li>
          ))}
        </ul>
      )}
      {chart(j.accuracyChart, percent, accMin, 100, t.formatPercent)}
      {chart(j.timeChart, seconds, 0, timeMax, t.formatSeconds)}
    </>
  );
}

function JourneySection({ title, tracks }: { title: string; tracks: Track[] }) {
  const t = useParentDashboardStrings();
  const j = useJourneyStrings();
  const all = tracks.flatMap((track) => track.points.map((p) => p.month)).sort();
  const months = monthsBetween(all[0], all[all.length - 1]);
  const pct = (p: JourneyMonth) => t.formatPercent(percent(p)!);
  const sec = (p: JourneyMonth) => {
    const s = seconds(p);
    return s === null ? null : t.formatSeconds(s);
  };

  return (
    <div className="parent-section">
      <h2 className="parent-overline">{title}</h2>
      <div className="parent-card">
        <ul className="parent-journey-deltas">
          {tracks.map(({ kind, name, points }) => {
            const first = points[0];
            const last = points[points.length - 1];
            // Au début → maintenant ; une seule valeur tant qu'il n'y a qu'un mois.
            const span = (a: string, b: string) => (first === last ? b : j.from(a, b));
            const lastTime = sec(last);
            return (
              <li key={kind} className="parent-journey-delta">
                <span className="parent-journey-delta-head">
                  {tracks.length > 1 && <Swatch kind={kind} />}
                  <span className="parent-journey-delta-name">{name}</span>
                  <span className="parent-journey-delta-period">{j.formatPeriod(first.month, last.month)}</span>
                </span>
                <span className="parent-journey-delta-line">{j.accuracy(span(pct(first), pct(last)))}</span>
                {lastTime && (
                  <span className="parent-journey-delta-line">{j.time(span(sec(first) ?? lastTime, lastTime))}</span>
                )}
              </li>
            );
          })}
        </ul>

        {months.length > 1 && <JourneyCharts months={months} tracks={tracks} />}

        <details className="parent-journey-numbers">
          <summary>{j.showNumbers}</summary>
          <table>
            <thead>
              <tr>
                <th scope="col">{j.month}</th>
                {tracks.map(({ kind, name }) => (
                  <th key={kind} scope="col">
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {months.map((month) => (
                <tr key={month}>
                  <th scope="row">{j.formatMonth(month)}</th>
                  {tracks.map(({ kind, byMonth }) => {
                    const p = byMonth.get(month);
                    const time = p && sec(p);
                    return <td key={kind}>{p ? `${pct(p)}${time ? ` · ${time}` : ''}` : '–'}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </div>
    </div>
  );
}

interface ParentJourneyProps {
  profile: UserProfile;
  name: string;
}

export default function ParentJourney({ profile, name }: ParentJourneyProps) {
  const { lang } = useLang();
  const t = useParentDashboardStrings();
  const j = useJourneyStrings();
  // Tout profil qui arrive ici est normalisé, donc tient son parcours
  // (cf. normalizeProfile, unpackProfile).
  const journey = profile.journey;
  const conjVisible = isConjVisible(profile, lang);
  const irrVisible = isIrrVisible(profile, lang);

  const sections = useMemo(() => {
    const byKind = journeyMonths(journey ?? []);
    const names = kindNames(t);
    const visible: Record<Subject, boolean> = { math: true, conj: conjVisible, irr: irrVisible };
    return SECTIONS.filter((s) => visible[s.subject])
      .map(({ subject, kinds }) => ({
        subject,
        tracks: kinds.flatMap((kind): Track[] => {
          const points = byKind[kind];
          return points ? [{ kind, name: names[kind], points, byMonth: new Map(points.map((p) => [p.month, p])) }] : [];
        }),
      }))
      .filter((s) => s.tracks.length > 0);
  }, [journey, t, conjVisible, irrVisible]);

  // Mois reconstitués : jusqu'à la première séance tenue au fil de l'eau.
  const reconstructed = journey?.some(isReconstructed) ?? false;
  const until = reconstructed ? journey?.find((e) => !isReconstructed(e))?.date : undefined;
  const titles = subjectTitles(t);

  return (
    <div className="parent-journey">
      <div className="parent-section">
        <p className="parent-page-intro">{j.intro(name, j.formatDay(profile.startDate), profile.totalSessions)}</p>
      </div>
      {sections.length === 0 ? (
        <div className="parent-section">
          <div className="parent-card parent-empty">
            <p className="parent-empty-text">{j.tooEarly}</p>
          </div>
        </div>
      ) : (
        <>
          {sections.map(({ subject, tracks }) => (
            <JourneySection key={subject} title={titles[subject]} tracks={tracks} />
          ))}
          <div className="parent-section">
            <p className="parent-section-subtitle parent-note">
              {j.method}
              {reconstructed && ` ${j.reconstructed(until && j.formatDay(until))}`}
            </p>
          </div>
        </>
      )}
    </div>
  );
}
