import { useState, type CSSProperties } from 'react';
import { PROVIDER_ONLY_ORDER, PROVIDER_THEMES } from '../../data/providerThemes';
import { STORY_SLIDES } from '../../data/recapCopy';
import { formatCompactNumber } from '../../parsers/mergeRecap';
import type { CardFocusId, ProviderId, RecapDataset } from '../../types/recap';
import { ProviderGlyph } from '../mascots/ProviderGlyph';
import { ProviderMascot } from '../mascots/ProviderMascot';

export interface SquadSlideProps {
  dataset: RecapDataset;
  staticMotion: boolean;
  onInspectProviderCard: (focus: CardFocusId) => void;
}

function formatShareLabel(tokens: number, totalTokens: number, available: boolean): string {
  if (!available || tokens <= 0 || totalTokens <= 0) return '0%';
  const pct = (tokens / totalTokens) * 100;
  if (pct < 0.1) return '<0.1%';
  if (pct < 1) return `${pct.toFixed(1)}%`;
  return `${Math.round(pct)}%`;
}

export function SquadSlide({
  dataset,
  staticMotion,
  onInspectProviderCard,
}: Readonly<SquadSlideProps>) {
  const slide = STORY_SLIDES[1];
  const [selectedId, setSelectedId] = useState<ProviderId>(dataset.topProvider);
  const totalTokens = Math.max(1, dataset.totalTokens);
  const selectedProvider = dataset.providers[selectedId];
  const selectedTheme = PROVIDER_THEMES[selectedId];

  return (
    <section className="chapter-section" aria-label={slide.shortTitle}>
      <div className="ledger-header">
        <h1 className="slide-heading">{slide.title}</h1>
        <p className="slide-subtitle">{slide.subtitle}</p>
      </div>

      <div className="squad-grid">
        {PROVIDER_ONLY_ORDER.map((id) => {
          const stats = dataset.providers[id];
          const theme = PROVIDER_THEMES[id];
          const rawPct = stats.available ? (stats.tokens / totalTokens) * 100 : 0;
          const barWidth = stats.available ? Math.max(3, Math.min(100, Math.round(rawPct))) : 0;
          const shareText = formatShareLabel(stats.tokens, totalTokens, stats.available);
          const cardStyle = {
            '--squad-top': theme.skyTop,
            '--squad-bottom': theme.skyGlow,
            '--squad-accent': theme.accentSolid,
          } as CSSProperties;

          return (
            <button
              key={id}
              type="button"
              style={cardStyle}
              className={`squad-card ${selectedId === id ? 'is-selected' : ''}`}
              onClick={() => setSelectedId(id)}
            >
              <div className="squad-mascot-stage">
                <ProviderMascot focus={id} staticMotion={staticMotion} compact />
              </div>

              <div>
                <div className="squad-title-row">
                  <h2 className="squad-name">{theme.mascotName}</h2>
                  <span className="squad-share-mono tabular-nums">{shareText}</span>
                </div>
                <span className="squad-role">
                  {theme.label} · {stats.sessions.toLocaleString('en-US')} sessions
                </span>
              </div>

              <div className="squad-bar-track" aria-hidden="true">
                <div className="squad-bar-fill" style={{ width: `${barWidth}%` }} />
              </div>

              <div className="footer-hint-text tabular-nums">
                {formatCompactNumber(stats.tokens)} tokens
                {stats.cachedTokens > 0 ? ` · ${formatCompactNumber(stats.cachedTokens)} cached` : ''}
              </div>
            </button>
          );
        })}
      </div>

      <div className="squad-spotlight">
        <div>
          <h2 className="squad-name" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <ProviderGlyph focus={selectedId} size={17} />
            <span>
              {selectedTheme.mascotName} — {selectedTheme.mascotRole}
            </span>
          </h2>
          <p className="superpower-copy" style={{ marginTop: '4px' }}>
            Top model: <strong className="mono-meta">{selectedProvider.topModel}</strong> ·{' '}
            {selectedProvider.quirkLabel}
          </p>
        </div>
        <button
          type="button"
          className="btn-tactile btn-primary"
          onClick={() => onInspectProviderCard(selectedId)}
        >
          <span>Customize {selectedTheme.shortLabel} Card</span>
        </button>
      </div>
    </section>
  );
}
