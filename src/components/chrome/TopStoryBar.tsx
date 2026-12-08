import { Database, Download } from 'lucide-react';
import { APP_COPY, STORY_SLIDES } from '../../data/recapCopy';
import type { RecapDataset } from '../../types/recap';

export interface TopStoryBarProps {
  slideIndex: number;
  dataset: RecapDataset;
  isExporting: boolean;
  justExported: boolean;
  onSelectSlide: (index: number) => void;
  onOpenDrawer: () => void;
  onExportCard: () => void;
}

export function TopStoryBar({
  slideIndex,
  dataset,
  isExporting,
  justExported,
  onSelectSlide,
  onOpenDrawer,
  onExportCard,
}: Readonly<TopStoryBarProps>) {
  const modeLabel = dataset.isDemo
    ? APP_COPY.demoIndicator
    : dataset.dataMode === 'hybrid'
      ? `HYBRID · ${dataset.totalSessions.toLocaleString('en-US')} SESSIONS`
      : dataset.dataMode === 'local'
        ? `LOCAL · ${dataset.totalSessions.toLocaleString('en-US')} SESSIONS`
        : `EXPORT · ${dataset.totalSessions.toLocaleString('en-US')} SESSIONS`;

  return (
    <header className="top-story-bar">
      <div className="top-bar-row">
        <div className="brand-cluster">
          <button
            type="button"
            className="brand-mark-btn"
            onClick={() => onSelectSlide(0)}
          >
            <span className="brand-title">{APP_COPY.appName}</span>
            <span className="brand-year-mono">/{dataset.windowLabel}</span>
          </button>

          <span
            className={`data-status-pill ${dataset.isDemo ? 'is-demo' : 'is-live'}`}
            title={dataset.sourcesSummary.join(', ')}
          >
            <span className="status-indicator-dot" aria-hidden="true" />
            <span>{modeLabel}</span>
          </span>
        </div>

        <nav className="chapter-pills-row" aria-label="Story chapters">
          {STORY_SLIDES.map((slide, idx) => (
            <button
              key={slide.id}
              type="button"
              className={`chapter-pill ${idx === slideIndex ? 'is-active' : ''}`}
              onClick={() => onSelectSlide(idx)}
            >
              {slide.shortTitle}
            </button>
          ))}
        </nav>

        <div className="top-actions-cluster">
          <button
            type="button"
            className="btn-tactile btn-secondary"
            onClick={onOpenDrawer}
          >
            <Database size={15} aria-hidden="true" />
            <span>{APP_COPY.loadDataBtn}</span>
          </button>

          <button
            type="button"
            className="btn-tactile btn-primary"
            onClick={onExportCard}
            disabled={isExporting}
          >
            <Download size={15} aria-hidden="true" />
            <span>
              {isExporting
                ? APP_COPY.exportingBtn
                : justExported
                  ? APP_COPY.exportedBtn
                  : APP_COPY.exportCardBtn}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
