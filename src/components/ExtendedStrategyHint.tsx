import type { ExtendedStrategy } from '../lib/extendedStrategies';
import StrategyHintShell from './StrategyHintShell';
import { useStrategyHintStrings } from '../i18n/strategies';

interface ExtendedStrategyHintProps {
  strategy: ExtendedStrategy;
  variant?: 'feedback' | 'intro';
}

// Variante niveau 4 : « pense en dizaines » (specs §12bis.4). L'élément central
// est le fait de table compté en dizaines.
export default function ExtendedStrategyHint({ strategy, variant = 'feedback' }: ExtendedStrategyHintProps) {
  const t = useStrategyHintStrings();
  return (
    <StrategyHintShell
      variant={variant}
      title={strategy.title}
      lines={[
        strategy.intro,
        <span className="strategy-hint-pivot">{strategy.pivot}</span>,
        strategy.conclusion,
      ]}
      eyebrow={t.eyebrowDiv}
    />
  );
}
