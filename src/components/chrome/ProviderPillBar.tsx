import { PROVIDER_THEMES, PROVIDER_THEME_ORDER } from '../../data/providerThemes';
import type { CardFocusId } from '../../types/recap';
import { ProviderGlyph } from '../mascots/ProviderGlyph';

export interface ProviderPillBarProps {
  activeFocus: CardFocusId;
  onSelectFocus: (focus: CardFocusId) => void;
}

export function ProviderPillBar({
  activeFocus,
  onSelectFocus,
}: Readonly<ProviderPillBarProps>) {
  return (
    <div className="provider-pill-bar" role="group" aria-label="Filter by AI provider">
      {PROVIDER_THEME_ORDER.map((id) => {
        const theme = PROVIDER_THEMES[id];
        const isActive = activeFocus === id;

        return (
          <button
            key={id}
            type="button"
            aria-pressed={isActive}
            className={`provider-pill-btn ${isActive ? 'is-active' : ''}`}
            onClick={() => onSelectFocus(id)}
          >
            <ProviderGlyph focus={id} size={15} />
            <span>{theme.label}</span>
          </button>
        );
      })}
    </div>
  );
}
