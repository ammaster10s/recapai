import { useState, type CSSProperties, type RefObject } from 'react';
import { APP_COPY } from '../../data/recapCopy';
import { PROVIDER_THEMES } from '../../data/providerThemes';
import { formatCompactNumber } from '../../parsers/mergeRecap';
import type { BentoStatItem, CardFocusId, RecapDataset } from '../../types/recap';
import { CrystalYearOrb } from '../mascots/CrystalYearOrb';
import { ProviderGlyph } from '../mascots/ProviderGlyph';
import { ProviderMascot } from '../mascots/ProviderMascot';
import { BentoStatTile } from './BentoStatTile';

export interface ObservatoryRecapCardProps {
  dataset: RecapDataset;
  focus: CardFocusId;
  headlineText: string;
  hideTokens: boolean;
  staticMotion: boolean;
  cardRef?: RefObject<HTMLDivElement | null>;
}

function formatTimeTile(minutes: number): { valueText: string; numericValue: number; label: string } {
  if (minutes >= 6000) {
    const hours = Math.round(minutes / 60);
    return {
      valueText: hours.toLocaleString('en-US'),
      numericValue: hours,
      label: 'hours active',
    };
  }
  return {
    valueText: minutes.toLocaleString('en-US'),
    numericValue: minutes,
    label: 'minutes spent',
  };
}

function buildBentoItems(
  dataset: RecapDataset,
  focus: CardFocusId,
  hideTokens: boolean
): BentoStatItem[] {
  if (focus === 'all') {
    const tokenMetric = hideTokens ? dataset.totalPrompts : dataset.totalTokens;
    const timeTile = formatTimeTile(dataset.totalMinutes);
    return [
      {
        id: 'sessions',
        icon: 'provider',
        valueText: dataset.totalSessions.toLocaleString('en-US'),
        numericValue: dataset.totalSessions,
        label: 'total sessions',
      },
      {
        id: 'streak',
        icon: 'flame',
        valueText: String(dataset.longestStreak),
        numericValue: dataset.longestStreak,
        label: 'longest streak',
      },
      {
        id: 'tokens',
        icon: hideTokens ? 'bubble' : 'bolt',
        valueText: formatCompactNumber(tokenMetric),
        numericValue: tokenMetric,
        suffix: tokenMetric >= 10_000 ? 'compact' : undefined,
        label: hideTokens ? 'prompts sent' : 'total tokens',
      },
      {
        id: 'minutes',
        icon: 'clock',
        valueText: timeTile.valueText,
        numericValue: timeTile.numericValue,
        label: timeTile.label,
      },
    ];
  }

  const p = dataset.providers[focus];
  const tokenMetric = hideTokens ? p.prompts : p.tokens;
  const timeTile = formatTimeTile(p.minutes);
  return [
    {
      id: 'sessions',
      icon: 'crown',
      valueText: p.sessions.toLocaleString('en-US'),
      numericValue: p.sessions,
      label: `${PROVIDER_THEMES[focus].shortLabel} sessions`,
    },
    {
      id: 'streak',
      icon: 'flame',
      valueText: String(p.longestStreak),
      numericValue: p.longestStreak,
      label: 'longest streak',
    },
    {
      id: 'tokens',
      icon: hideTokens ? 'bubble' : 'bolt',
      valueText: formatCompactNumber(tokenMetric),
      numericValue: tokenMetric,
      suffix: tokenMetric >= 10_000 ? 'compact' : undefined,
      label: hideTokens ? 'prompts sent' : 'total tokens',
    },
    {
      id: 'minutes',
      icon: 'clock',
      valueText: timeTile.valueText,
      numericValue: timeTile.numericValue,
      label: timeTile.label,
    },
  ];
}

export function ObservatoryRecapCard({
  dataset,
  focus,
  headlineText,
  hideTokens,
  staticMotion,
  cardRef,
}: Readonly<ObservatoryRecapCardProps>) {
  const [bounceKey, setBounceKey] = useState<number>(0);
  const theme = PROVIDER_THEMES[focus];
  const items = buildBentoItems(dataset, focus, hideTokens);
  const cleanHandle = dataset.handle.trim();

  const cardThemeVars = {
    '--theme-sky-top': theme.skyTop,
    '--theme-sky-mid': theme.skyMid,
    '--theme-sky-glow': theme.skyGlow,
    '--theme-ice-bottom': theme.iceBottom,
    '--theme-swirl-tint': theme.swirlTint,
    '--theme-tile-lip': theme.tileLip,
    '--theme-tile-border': theme.tileBorder,
    '--theme-headline-ink': theme.headlineInk,
    '--theme-body-ink': theme.bodyInk,
    '--theme-muted-ink': theme.mutedInk,
    '--theme-card-header-ink': theme.cardHeaderInk,
    '--theme-year-shadow': theme.yearShadow,
  } as CSSProperties;

  return (
    <div ref={cardRef} className="observatory-card-frame" style={cardThemeVars}>
      <div className="observatory-swirl-bg" aria-hidden="true">
        <svg width="100%" height="100%" viewBox="0 0 440 580" fill="none" preserveAspectRatio="none">
          <circle cx="220" cy="232" r="182" fill={theme.swirlTint} />
          <path
            d="M-30 168C105 96 308 86 465 156C495 246 390 326 220 294C65 266 -45 280 -30 168Z"
            fill={theme.swirlTint}
          />
        </svg>
      </div>

      {/* Card brand lockup + year tag */}
      <div className="card-header-row">
        <span className="card-brand-lockup">
          <ProviderGlyph focus={focus} size={18} monochrome />
          <span className="card-wordmark">{theme.wordmark}</span>
        </span>
        <span className="card-year-tag">{APP_COPY.yearBadge}</span>
      </div>

      {/* Authentic provider mascot(s) peering over 2026 crystal orb */}
      <div className="mascot-orb-stage">
        <button
          type="button"
          className="mascot-interactive-trigger"
          aria-label={`Interact with ${theme.mascotName}`}
          onClick={() => setBounceKey((k) => k + 1)}
        >
          <div className="mascot-layer">
            <ProviderMascot
              focus={focus}
              staticMotion={staticMotion}
              bounceKey={bounceKey}
            />
          </div>
          <div className="orb-layer">
            <CrystalYearOrb
              focus={focus}
              year={dataset.year}
              staticMotion={staticMotion}
              bounceKey={bounceKey}
            />
          </div>
        </button>
      </div>

      {/* Centered 2-line achievement headline */}
      <h2 className="card-headline">{headlineText}</h2>

      {/* 2x2 clean white stat tiles */}
      <div className="bento-stats-grid">
        {items.map((item) => (
          <BentoStatTile key={item.id} item={item} staticMotion={staticMotion} />
        ))}
      </div>

      {cleanHandle.length > 0 && (
        <div className="card-handle-footer">{cleanHandle}</div>
      )}
    </div>
  );
}
