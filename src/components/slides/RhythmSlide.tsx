import { MONTH_LABELS, STORY_SLIDES } from '../../data/recapCopy';
import { PROVIDER_THEMES } from '../../data/providerThemes';
import { formatCompactNumber, formatHourLabel } from '../../parsers/mergeRecap';
import type { CardFocusId, RecapDataset } from '../../types/recap';
import { ProviderPillBar } from '../chrome/ProviderPillBar';

export interface RhythmSlideProps {
  dataset: RecapDataset;
  activeFocus: CardFocusId;
  onSelectFocus: (focus: CardFocusId) => void;
}

export function RhythmSlide({
  dataset,
  activeFocus,
  onSelectFocus,
}: Readonly<RhythmSlideProps>) {
  const slide = STORY_SLIDES[2];
  const scoped = activeFocus === 'all' ? null : dataset.providers[activeFocus];
  const scopeLabel = PROVIDER_THEMES[activeFocus].label;

  const monthlyTokens = scoped ? scoped.monthlyTokens : dataset.monthlyTokens;
  const hourlyPrompts = scoped ? scoped.hourlyPrompts : dataset.hourlyPrompts;
  const peakMonthIndex = scoped ? scoped.peakMonthIndex : dataset.peakMonthIndex;
  const peakHour = scoped ? scoped.peakHour : dataset.peakHour;
  const longestStreak = scoped ? scoped.longestStreak : dataset.longestStreak;
  const chronotypeTitle = scoped ? scoped.chronotypeTitle : dataset.chronotypeTitle;
  const chronotypeDesc = scoped ? scoped.chronotypeDescription : dataset.chronotypeDescription;

  const maxMonth = Math.max(1, ...monthlyTokens);
  const maxHour = Math.max(1, ...hourlyPrompts);

  return (
    <section className="chapter-section" aria-label={slide.shortTitle}>
      <div className="chapter-header-bar">
        <div className="ledger-header">
          <h1 className="slide-heading">{slide.title}</h1>
          <p className="slide-subtitle">
            {scopeLabel} cadence across {dataset.windowLabel}.
          </p>
        </div>
        <ProviderPillBar activeFocus={activeFocus} onSelectFocus={onSelectFocus} />
      </div>

      <div className="rhythm-grid">
        <div className="chart-panel">
          <div className="top-bar-row">
            <h2 className="chart-panel-title">Monthly processed tokens</h2>
            <span className="squad-share-mono tabular-nums">
              Peak: {MONTH_LABELS[peakMonthIndex]}
            </span>
          </div>
          <div className="monthly-bars">
            {monthlyTokens.map((tokens, idx) => {
              const heightPct = tokens > 0 ? Math.max(6, Math.round((tokens / maxMonth) * 100)) : 3;
              const isPeak = tokens > 0 && idx === peakMonthIndex;
              return (
                <div
                  key={MONTH_LABELS[idx]}
                  className="month-col"
                  title={`${MONTH_LABELS[idx]}: ${formatCompactNumber(tokens)} processed tokens`}
                >
                  <div
                    className={`month-bar ${isPeak ? 'is-peak' : ''}`}
                    style={{ height: `${heightPct}%` }}
                  />
                  <span className="month-label">{MONTH_LABELS[idx]}</span>
                </div>
              );
            })}
          </div>
          <p className="superpower-copy tabular-nums">
            Highest monthly output landed in <strong>{MONTH_LABELS[peakMonthIndex]}</strong> with{' '}
            <strong className="mono-meta">
              {formatCompactNumber(monthlyTokens[peakMonthIndex] ?? 0)}
            </strong>{' '}
            processed tokens.
          </p>
        </div>

        <div className="chart-panel">
          <div className="top-bar-row">
            <h2 className="chart-panel-title">{chronotypeTitle}</h2>
            <span className="squad-share-mono tabular-nums">{formatHourLabel(peakHour)}</span>
          </div>
          <p className="superpower-copy">{chronotypeDesc}</p>
          <div className="hourly-bars">
            {hourlyPrompts.map((count, hour) => {
              const heightPct = count > 0 ? Math.max(6, Math.round((count / maxHour) * 100)) : 3;
              const isPeak = count > 0 && hour === peakHour;
              return (
                <div
                  key={hour}
                  className={`hour-bar ${isPeak ? 'is-peak' : ''}`}
                  style={{ height: `${heightPct}%` }}
                  title={`${formatHourLabel(hour)}: ${count} prompts`}
                />
              );
            })}
          </div>
          <p className="superpower-copy tabular-nums">
            Peak hour: <strong className="mono-meta">{formatHourLabel(peakHour)}</strong> · Longest
            streak: <strong className="mono-meta">{longestStreak} days</strong>.
          </p>
        </div>
      </div>
    </section>
  );
}
