import type { RefObject } from 'react';
import { Download } from 'lucide-react';
import { APP_COPY, STORY_SLIDES } from '../../data/recapCopy';
import type { CardFocusId, RecapDataset } from '../../types/recap';
import { ObservatoryRecapCard } from '../cards/ObservatoryRecapCard';
import { ProviderPillBar } from '../chrome/ProviderPillBar';

export interface ShareStudioSlideProps {
  dataset: RecapDataset;
  activeFocus: CardFocusId;
  headlineText: string;
  hideTokens: boolean;
  handleText: string;
  staticMotion: boolean;
  cardRef: RefObject<HTMLDivElement | null>;
  isExporting: boolean;
  justExported: boolean;
  exportError: string | null;
  onSelectFocus: (focus: CardFocusId) => void;
  onChangeHeadline: (value: string) => void;
  onChangeHandle: (value: string) => void;
  onToggleHideTokens: (hide: boolean) => void;
  onExportCard: () => void;
}

export function ShareStudioSlide({
  dataset,
  activeFocus,
  headlineText,
  hideTokens,
  handleText,
  staticMotion,
  cardRef,
  isExporting,
  justExported,
  exportError,
  onSelectFocus,
  onChangeHeadline,
  onChangeHandle,
  onToggleHideTokens,
  onExportCard,
}: Readonly<ShareStudioSlideProps>) {
  const slide = STORY_SLIDES[4];

  return (
    <section className="studio-layout" aria-label={slide.shortTitle}>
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

      <div className="studio-controls-card">
        <div>
          <h1 className="slide-heading">{slide.title}</h1>
          <p className="slide-subtitle">{slide.subtitle}</p>
        </div>

        <div className="field-group">
          <label htmlFor="card-headline-input" className="field-label">
            {APP_COPY.headlineInputLabel}
          </label>
          <input
            id="card-headline-input"
            type="text"
            className="text-input"
            value={headlineText}
            maxLength={72}
            onChange={(e) => onChangeHeadline(e.target.value)}
          />
        </div>

        <div className="field-group">
          <label htmlFor="card-handle-input" className="field-label">
            {APP_COPY.handleInputLabel}
          </label>
          <input
            id="card-handle-input"
            type="text"
            className="text-input"
            placeholder="@yourhandle"
            value={handleText}
            maxLength={32}
            onChange={(e) => onChangeHandle(e.target.value)}
          />
        </div>

        <label className="toggle-row">
          <input
            type="checkbox"
            className="toggle-checkbox"
            checked={hideTokens}
            onChange={(e) => onToggleHideTokens(e.target.checked)}
          />
          <span>{APP_COPY.privacyToggleLabel}</span>
        </label>

        {exportError && (
          <div className="drawer-feedback is-err" role="alert">
            {exportError}
          </div>
        )}

        <div className="side-cta-row">
          <button
            type="button"
            className="btn-tactile btn-primary"
            onClick={onExportCard}
            disabled={isExporting}
          >
            <Download size={16} aria-hidden="true" />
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
    </section>
  );
}
