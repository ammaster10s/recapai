import { useEffect, useState, type CSSProperties, type RefObject } from 'react';
import { ArrowRight, Database } from 'lucide-react';
import { APP_COPY, MONTH_LABELS, STORY_SLIDES } from '../../data/recapCopy';
import { PROVIDER_ONLY_ORDER, PROVIDER_THEMES } from '../../data/providerThemes';
import {
  formatCompactNumber,
  formatHourLabel,
  formatPreciseCompactNumber,
  formatTaskDuration,
} from '../../parsers/mergeRecap';
import type { CardFocusId, ProviderId, RecapDataset, RecapTimeScope } from '../../types/recap';
import { ObservatoryRecapCard } from '../cards/ObservatoryRecapCard';
import { ProviderPillBar } from '../chrome/ProviderPillBar';
import { ProviderGlyph } from '../mascots/ProviderGlyph';

export interface OverviewSlideProps {
  dataset: RecapDataset;
  activeFocus: CardFocusId;
  timeScope: RecapTimeScope;
  hasCloudSync: boolean;
  includeCloudSync: boolean;
  headlineText: string;
  hideTokens: boolean;
  staticMotion: boolean;
  cardRef: RefObject<HTMLDivElement | null>;
  onSelectFocus: (focus: CardFocusId) => void;
  onChangeTimeScope: (scope: RecapTimeScope) => void;
  onToggleCloudSync: (enabled: boolean) => void;
  onOpenDrawer: () => void;
  onNextSlide: () => void;
}

function formatSharePercent(part: number, whole: number): string {
  if (part <= 0 || whole <= 0) return '0%';
  const pct = (part / whole) * 100;
  if (pct < 0.1) return '<0.1%';
  return `${pct.toFixed(1).replace(/\.0$/, '')}%`;
}

function formatShortDate(tsMs: number | undefined): string {
  if (!tsMs || !Number.isFinite(tsMs) || tsMs <= 0) return '';
  const dt = new Date(tsMs);
  if (Number.isNaN(dt.getTime())) return '';
  return `${MONTH_LABELS[dt.getMonth()]} ${dt.getDate()}`;
}

interface ModelRowItem {
  modelName: string;
  tokens: number;
  lastSeen: number;
  providerId: ProviderId;
}

export function OverviewSlide({
  dataset,
  activeFocus,
  timeScope,
  hasCloudSync,
  includeCloudSync,
  headlineText,
  hideTokens,
  staticMotion,
  cardRef,
  onSelectFocus,
  onChangeTimeScope,
  onToggleCloudSync,
  onOpenDrawer,
  onNextSlide,
}: Readonly<OverviewSlideProps>) {
  const slide = STORY_SLIDES[0];
  const isAll = activeFocus === 'all';
  const activeTheme = PROVIDER_THEMES[activeFocus];
  const topTheme = PROVIDER_THEMES[dataset.topProvider];

  const [allViewTab, setAllViewTab] = useState<'providers' | 'models'>('providers');
  const [modelSort, setModelSort] = useState<'tokens' | 'recent'>('tokens');
  const [showAllModels, setShowAllModels] = useState<boolean>(false);

  useEffect(() => {
    setShowAllModels(false);
  }, [activeFocus, timeScope, allViewTab]);

  const scopedProvider = isAll ? null : dataset.providers[activeFocus];

  const processedTokens = scopedProvider ? scopedProvider.tokens : dataset.totalTokens;
  const cachedTokens = scopedProvider ? scopedProvider.cachedTokens : dataset.totalCachedTokens;
  const uncachedTokens = scopedProvider
    ? scopedProvider.uncachedTokens
    : dataset.totalUncachedTokens;
  const outputTokens = scopedProvider ? scopedProvider.outputTokens : dataset.totalOutputTokens;
  const sessionsCount = scopedProvider ? scopedProvider.sessions : dataset.totalSessions;
  const promptsCount = scopedProvider ? scopedProvider.prompts : dataset.totalPrompts;
  const activeDaysCount = scopedProvider
    ? scopedProvider.activeDays.length || (dataset.isDemo ? scopedProvider.longestStreak * 2 : 0)
    : dataset.activeDaysCount;
  const longestStreak = scopedProvider ? scopedProvider.longestStreak : dataset.longestStreak;
  const longestTaskMinutes = scopedProvider
    ? scopedProvider.longestTaskMinutes
    : dataset.longestTaskMinutes;
  const peakDayTokens = scopedProvider ? scopedProvider.peakDayTokens : dataset.peakDayTokens;
  const peakMonthIdx = scopedProvider ? scopedProvider.peakMonthIndex : dataset.peakMonthIndex;
  const peakHour = scopedProvider ? scopedProvider.peakHour : dataset.peakHour;
  const peakMonthLabel = MONTH_LABELS[peakMonthIdx] ?? 'Nov';

  const heading = isAll
    ? timeScope === '90d'
      ? 'Your AI Usage · Last 90 Days'
      : `Your ${dataset.windowLabel} AI Year in Review`
    : `${activeTheme.label} · ${dataset.windowLabel}`;

  const subtitle = dataset.isDemo
    ? APP_COPY.demoHint
    : isAll
      ? dataset.cloudSynced
        ? `Aggregated across ${dataset.totalSessions.toLocaleString('en-US')} local sessions + synced Codex Cloud account telemetry.`
        : `Aggregated locally across ${dataset.totalSessions.toLocaleString('en-US')} coding and research sessions.`
      : `${scopedProvider?.mascotName} (${activeTheme.mascotRole}) — ${scopedProvider?.quirkLabel}`;

  const sourceList = isAll
    ? dataset.sourcesSummary
    : scopedProvider && scopedProvider.sources.length > 0
      ? scopedProvider.sources
      : ['no local sessions detected'];

  const sortedProviders = [...PROVIDER_ONLY_ORDER].sort(
    (a, b) => dataset.providers[b].tokens - dataset.providers[a].tokens
  );
  const maxProviderTokens = Math.max(
    1,
    ...PROVIDER_ONLY_ORDER.map((pid) => dataset.providers[pid].tokens)
  );

  const allModelCount = Object.values(dataset.allModels).filter((v) => v > 0).length;
  const showModelsTable = !isAll || allViewTab === 'models';

  const rawModelItems: ModelRowItem[] = scopedProvider
    ? Object.entries(scopedProvider.models)
        .filter(([, tok]) => tok > 0)
        .map(([modelName, tok]) => ({
          modelName,
          tokens: tok,
          lastSeen: scopedProvider.modelLastSeen[modelName] ?? 0,
          providerId: scopedProvider.id,
        }))
    : showModelsTable
      ? Object.entries(dataset.allModels)
          .filter(([, tok]) => tok > 0)
          .map(([modelName, tok]) => ({
            modelName,
            tokens: tok,
            lastSeen: dataset.allModelLastSeen[modelName] ?? 0,
            providerId: dataset.allModelProviders[modelName] ?? dataset.topProvider,
          }))
      : [];

  const fullModelList = [...rawModelItems].sort((a, b) =>
    modelSort === 'recent'
      ? b.lastSeen - a.lastSeen || b.tokens - a.tokens
      : b.tokens - a.tokens || b.lastSeen - a.lastSeen
  );

  const visibleModels = showAllModels ? fullModelList : fullModelList.slice(0, 8);
  const maxModelTokens = Math.max(1, ...fullModelList.map((m) => m.tokens));
  const showRemoteHint =
    !dataset.isDemo && dataset.remoteHints.length > 0 && (isAll || activeFocus === 'openai');

  return (
    <section className="overview-layout" aria-label={slide.shortTitle}>
      <div className="overview-card-col">
        <ObservatoryRecapCard
          dataset={dataset}
          focus={activeFocus}
          headlineText={headlineText}
          hideTokens={hideTokens}
          staticMotion={staticMotion}
          cardRef={cardRef}
        />
        <ProviderPillBar activeFocus={activeFocus} onSelectFocus={onSelectFocus} />
      </div>

      <div className="overview-ledger-col">
        <div className="ledger-header">
          <div className="ledger-title-row">
            <h1 className="slide-heading">{heading}</h1>
            <div className="ledger-scope-controls">
              {!dataset.isDemo && hasCloudSync && (
                <div className="scope-pill-group" role="group" aria-label="Telemetry source scope">
                  <button
                    type="button"
                    aria-pressed={includeCloudSync}
                    className={`scope-pill-btn ${includeCloudSync ? 'is-active' : ''}`}
                    onClick={() => onToggleCloudSync(true)}
                  >
                    Cloud + Local
                  </button>
                  <button
                    type="button"
                    aria-pressed={!includeCloudSync}
                    className={`scope-pill-btn ${!includeCloudSync ? 'is-active' : ''}`}
                    onClick={() => onToggleCloudSync(false)}
                  >
                    Local Only
                  </button>
                </div>
              )}

              <div className="scope-pill-group" role="group" aria-label="Time window">
                <button
                  type="button"
                  aria-pressed={timeScope === '2026'}
                  className={`scope-pill-btn ${timeScope === '2026' ? 'is-active' : ''}`}
                  onClick={() => onChangeTimeScope('2026')}
                >
                  2026 Full Year
                </button>
                <button
                  type="button"
                  aria-pressed={timeScope === '90d'}
                  className={`scope-pill-btn ${timeScope === '90d' ? 'is-active' : ''}`}
                  onClick={() => onChangeTimeScope('90d')}
                >
                  Last 90 Days
                </button>
              </div>
            </div>
          </div>
          <p className="slide-subtitle">{subtitle}</p>
          <p className="source-path-line">sources: {sourceList.join(' · ')}</p>

          {showRemoteHint && (
            <div className="remote-hint-callout" role="note">
              <span className="remote-hint-text">{dataset.remoteHints[0]}</span>
              <button type="button" className="remote-hint-action" onClick={onOpenDrawer}>
                Import remote logs →
              </button>
            </div>
          )}
        </div>

        <div className="quick-summary-list">
          <div className="summary-callout-box">
            <span className="summary-callout-label">Processed tokens</span>
            <span className="summary-callout-val tabular-nums">
              {formatCompactNumber(processedTokens)}
            </span>
            <span className="summary-callout-sub tabular-nums">
              {cachedTokens > 0 || outputTokens > 0
                ? `${formatCompactNumber(cachedTokens)} cache · ${formatCompactNumber(uncachedTokens)} in · ${formatCompactNumber(outputTokens)} out`
                : 'direct input + output'}
            </span>
          </div>

          <div className="summary-callout-box">
            <span className="summary-callout-label">Sessions & prompts</span>
            <span className="summary-callout-val tabular-nums">
              {sessionsCount.toLocaleString('en-US')}
            </span>
            <span className="summary-callout-sub tabular-nums">
              {promptsCount.toLocaleString('en-US')} prompts logged
            </span>
          </div>

          <div className="summary-callout-box">
            <span className="summary-callout-label">Active across {dataset.windowLabel}</span>
            <span className="summary-callout-val tabular-nums">
              {activeDaysCount} days
            </span>
            <span className="summary-callout-sub tabular-nums">
              {longestStreak}d longest streak
              {longestTaskMinutes >= 30 ? ` · ${formatTaskDuration(longestTaskMinutes)} max task` : ''}
            </span>
          </div>

          <div className="summary-callout-box">
            <span className="summary-callout-label">Peak cadence</span>
            <span className="summary-callout-val tabular-nums">
              {peakMonthLabel} · {formatHourLabel(peakHour)}
            </span>
            <span className="summary-callout-sub tabular-nums">
              Peak day {formatCompactNumber(peakDayTokens)} ·{' '}
              {isAll ? topTheme.label : scopedProvider?.topModel}
            </span>
          </div>
        </div>

        <div className="breakdown-ledger">
          <div className="breakdown-header-bar">
            <h2 className="breakdown-heading">
              {!isAll
                ? `Top ${activeTheme.shortLabel} models (${fullModelList.length})`
                : allViewTab === 'providers'
                  ? 'Provider breakdown (click to inspect)'
                  : `All detected models (${fullModelList.length})`}
            </h2>

            <div className="breakdown-controls-row">
              {isAll && (
                <div className="scope-pill-group" role="group" aria-label="Overview breakdown view">
                  <button
                    type="button"
                    aria-pressed={allViewTab === 'providers'}
                    className={`scope-pill-btn ${allViewTab === 'providers' ? 'is-active' : ''}`}
                    onClick={() => setAllViewTab('providers')}
                  >
                    Providers (4)
                  </button>
                  <button
                    type="button"
                    aria-pressed={allViewTab === 'models'}
                    className={`scope-pill-btn ${allViewTab === 'models' ? 'is-active' : ''}`}
                    onClick={() => setAllViewTab('models')}
                  >
                    All Models ({allModelCount})
                  </button>
                </div>
              )}

              {showModelsTable && fullModelList.length > 0 && (
                <div className="scope-pill-group" role="group" aria-label="Sort models">
                  <button
                    type="button"
                    aria-pressed={modelSort === 'tokens'}
                    className={`scope-pill-btn ${modelSort === 'tokens' ? 'is-active' : ''}`}
                    onClick={() => setModelSort('tokens')}
                  >
                    Most Tokens
                  </button>
                  <button
                    type="button"
                    aria-pressed={modelSort === 'recent'}
                    className={`scope-pill-btn ${modelSort === 'recent' ? 'is-active' : ''}`}
                    onClick={() => setModelSort('recent')}
                  >
                    Newest Active
                  </button>
                </div>
              )}
            </div>
          </div>

          {!showModelsTable ? (
            <div className="breakdown-rows">
              {sortedProviders.map((pid) => {
                const pStats = dataset.providers[pid];
                const pTheme = PROVIDER_THEMES[pid];
                const pct = pStats.available
                  ? Math.max(3, Math.round((pStats.tokens / maxProviderTokens) * 100))
                  : 0;
                const barVars = { '--theme-accent': pTheme.accentSolid } as CSSProperties;
                return (
                  <button
                    key={pid}
                    type="button"
                    className="breakdown-row breakdown-row-btn"
                    style={barVars}
                    onClick={() => onSelectFocus(pid)}
                  >
                    <span className="breakdown-name-cell">
                      <ProviderGlyph focus={pid} size={15} />
                      <span className="breakdown-name">{pTheme.label}</span>
                    </span>
                    <span className="breakdown-bar-track" aria-hidden="true">
                      <span className="breakdown-bar-fill" style={{ width: `${pct}%` }} />
                    </span>
                    <span className="breakdown-stat tabular-nums">
                      {pStats.sessions.toLocaleString('en-US')} sess ·{' '}
                      {formatPreciseCompactNumber(pStats.tokens)}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <>
              <div className="breakdown-rows">
                {visibleModels.length > 0 ? (
                  visibleModels.map((item) => {
                    const pct = Math.max(4, Math.round((item.tokens / maxModelTokens) * 100));
                    const shareStr = formatSharePercent(item.tokens, processedTokens);
                    const lastDateStr = formatShortDate(item.lastSeen);
                    const rowVars = {
                      '--theme-accent': PROVIDER_THEMES[item.providerId].accentSolid,
                    } as CSSProperties;
                    return (
                      <div
                        key={`${item.providerId}:${item.modelName}`}
                        className="breakdown-row"
                        style={rowVars}
                      >
                        <span className="breakdown-name-cell">
                          {isAll && <ProviderGlyph focus={item.providerId} size={14} />}
                          <span className="breakdown-name">{item.modelName}</span>
                          {lastDateStr && (
                            <span className="model-last-seen-tag tabular-nums">{lastDateStr}</span>
                          )}
                        </span>
                        <span className="breakdown-bar-track" aria-hidden="true">
                          <span className="breakdown-bar-fill" style={{ width: `${pct}%` }} />
                        </span>
                        <span className="breakdown-stat tabular-nums">
                          {formatPreciseCompactNumber(item.tokens)} ({shareStr})
                        </span>
                      </div>
                    );
                  })
                ) : (
                  <div className="breakdown-row">
                    <span className="breakdown-name">No local model records yet</span>
                    <span />
                    <span className="breakdown-stat">0</span>
                  </div>
                )}
              </div>

              {fullModelList.length > 8 && (
                <div className="breakdown-expand-row">
                  <button
                    type="button"
                    className="scope-pill-btn breakdown-expand-btn"
                    onClick={() => setShowAllModels((v) => !v)}
                  >
                    {showAllModels
                      ? 'Show top 8 models'
                      : `Show all ${fullModelList.length} models`}
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        <div className="side-cta-row">
          <button type="button" className="btn-tactile btn-primary" onClick={onNextSlide}>
            <span>Inspect Mascot Roster</span>
            <ArrowRight size={15} aria-hidden="true" />
          </button>

          <button type="button" className="btn-tactile btn-secondary" onClick={onOpenDrawer}>
            <Database size={15} aria-hidden="true" />
            <span>Data Sources</span>
          </button>
        </div>
      </div>
    </section>
  );
}
