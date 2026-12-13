interface TensGridProps {
  /** Nombre de rangées (le chiffre). */
  rows: number;
  /** Barres de dix par rangée (les dizaines). */
  tens: number;
  animated?: boolean;
}

// Appui visuel du niveau 4 (specs §12bis.4) : la grille du fait de table, où
// chaque point est devenu une barre de dix. 7 × 80 se VOIT comme 7 rangées de
// 8 barres, soit 56 barres de dix : le matériel de numération de la classe.
export default function TensGrid({ rows, tens, animated = false }: TensGridProps) {
  return (
    <div className={`tens-grid${animated ? ' animated' : ''}`} aria-hidden="true">
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="tens-grid-row" style={{ animationDelay: `${r * 120}ms` }}>
          {Array.from({ length: tens }, (_, c) => (
            <span key={c} className="tens-grid-rod">10</span>
          ))}
        </div>
      ))}
    </div>
  );
}
