import { STORY_SLIDES } from '../../data/recapCopy';
import { PROVIDER_THEMES } from '../../data/providerThemes';
import { formatCompactNumber, formatTaskDuration } from '../../parsers/mergeRecap';
import type { CardFocusId, RecapDataset } from '../../types/recap';
import { ProviderPillBar } from '../chrome/ProviderPillBar';
import { StatIcons } from '../mascots/StatIcons';

export interface SuperpowersSlideProps {
  dataset: RecapDataset;
  activeFocus: CardFocusId;
  onSelectFocus: (focus: CardFocusId) => void;
}

export function SuperpowersSlide({
  dataset,
  activeFocus,
  onSelectFocus,
}: Readonly<SuperpowersSlideProps>) {
  const slide = STORY_SLIDES[3];
  const scoped = activeFocus === 'all' ? null : dataset.providers[activeFocus];
  const scopeLabel = PROVIDER_THEMES[activeFocus].label;

  const quirks = scoped ? scoped.quirks : dataset.quirks;
  const cachedTokens = scoped ? scoped.cachedTokens : dataset.totalCachedTokens;
  const processedTokens = scoped ? scoped.tokens : dataset.totalTokens;
  const longestTaskMinutes = scoped ? scoped.longestTaskMinutes : dataset.longestTaskMinutes;
  const cacheHitPct =
    cachedTokens > 0 && processedTokens > 0
      ? Math.min(99, Math.round((cachedTokens / Math.max(1, processedTokens)) * 100))
      : 0;

  const cards = [
    {
      id: 'cache',
      icon: 'bolt' as const,
      value: formatCompactNumber(cachedTokens),
      title: 'Cached Context Reused',
      copy:
        cachedTokens > 0
          ? `${cacheHitPct}% cache-read efficiency out of ${formatCompactNumber(processedTokens)} processed tokens.`
          : `${formatCompactNumber(processedTokens)} processed tokens logged directly.`,
    },
    {
      id: 'marathon',
      icon: 'clock' as const,
      value:
        longestTaskMinutes >= 60
          ? formatTaskDuration(longestTaskMinutes)
          : `${quirks.longestMarathonPrompts.toLocaleString('en-US')} turns`,
      title: longestTaskMinutes >= 60 ? 'Longest Autonomous Task' : quirks.longestMarathonTitle,
      copy:
        longestTaskMinutes >= 60
          ? `${quirks.longestMarathonPrompts.toLocaleString('en-US')} prompts in your deepest single-day thread in ${scopeLabel}.`
          : `Deepest single-thread prompt marathon recorded in ${scopeLabel}.`,
    },
    {
      id: 'debug',
      icon: 'flame' as const,
      value: quirks.bugFixSessions.toLocaleString('en-US'),
      title: 'Debug & Root-Cause Signals',
      copy: 'User turns targeting bug fixes, tracebacks, failing builds, or regressions.',
    },
    {
      id: 'ship',
      icon: 'crown' as const,
      value: quirks.shipMoments.toLocaleString('en-US'),
      title: 'Build & Release Pushes',
      copy: `Commits, builds, deploys, and ${quirks.politeCount.toLocaleString('en-US')} courteous prompt check-ins.`,
    },
  ];

  return (
    <section className="chapter-section" aria-label={slide.shortTitle}>
      <div className="chapter-header-bar">
        <div className="ledger-header">
          <h1 className="slide-heading">{slide.title}</h1>
          <p className="slide-subtitle">
            {scopeLabel} patterns across {dataset.windowLabel}.
          </p>
        </div>
        <ProviderPillBar activeFocus={activeFocus} onSelectFocus={onSelectFocus} />
      </div>

      <div className="superpowers-board">
        {cards.map((item) => (
          <article key={item.id} className="superpower-cell">
            <StatIcons kind={item.icon} size={36} />
            <div>
              <p className="superpower-stat tabular-nums">{item.value}</p>
              <h2 className="superpower-name">{item.title}</h2>
              <p className="superpower-copy">{item.copy}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
