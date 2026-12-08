import { AUTHENTIC_MASCOT_PALETTE, PROVIDER_THEMES } from '../../data/providerThemes';
import type { CardFocusId } from '../../types/recap';

export interface ProviderGlyphProps {
  focus: CardFocusId;
  size?: number;
  monochrome?: boolean;
}

export function ProviderGlyph({
  focus,
  size = 16,
  monochrome = false,
}: Readonly<ProviderGlyphProps>) {
  const m = AUTHENTIC_MASCOT_PALETTE;
  const theme = PROVIDER_THEMES[focus];
  const ink = monochrome ? 'currentColor' : theme.accentSolid;

  if (focus === 'claude') {
    // Anthropic Claude 12-ray sunburst asterisk
    const rays = [0, 30, 60, 90, 120, 150];
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        {rays.map((deg) => (
          <line
            key={deg}
            x1="12"
            y1="2.6"
            x2="12"
            y2="21.4"
            stroke={monochrome ? 'currentColor' : m.clawdBody}
            strokeWidth="2.4"
            strokeLinecap="round"
            transform={`rotate(${deg} 12 12)`}
          />
        ))}
        <circle cx="12" cy="12" r="2.6" fill={monochrome ? 'currentColor' : m.clawdBody} />
      </svg>
    );
  }

  if (focus === 'openai') {
    // Official Codex cloud-terminal badge (>_)
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M7.2 19.5C4.6 19.5 2.5 17.5 2.5 15C2.5 13.1 3.7 11.4 5.4 10.8C5.6 7.5 8.3 4.8 11.7 4.8C14.6 4.8 17 6.7 17.8 9.4C19.9 9.8 21.5 11.7 21.5 13.9C21.5 16.5 19.5 18.6 16.9 18.8L16.8 19.5H7.2Z"
          fill={monochrome ? 'currentColor' : m.codexCloudMain}
        />
        <path
          d="M8.6 11.6L11.2 13.8L8.6 16"
          stroke={monochrome ? m.droidHighlight : m.codexPromptGlow}
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <line
          x1="13"
          y1="15.8"
          x2="16.2"
          y2="15.8"
          stroke={monochrome ? m.droidHighlight : m.codexPromptGlow}
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (focus === 'gemini') {
    // Official 4-color Google Gemini concave spark
    const gId = `gem-glyph-${size}`;
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        {!monochrome && (
          <defs>
            <linearGradient id={`${gId}-a`} x1="12" y1="2" x2="12" y2="22" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={m.geminiRed} />
              <stop offset="48%" stopColor={m.geminiBlue} />
              <stop offset="100%" stopColor={m.geminiGreen} />
            </linearGradient>
            <linearGradient id={`${gId}-b`} x1="2" y1="12" x2="18" y2="12" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={m.geminiYellow} />
              <stop offset="55%" stopColor={m.geminiRed} stopOpacity="0.35" />
              <stop offset="100%" stopColor={m.geminiBlue} />
            </linearGradient>
          </defs>
        )}
        <path
          d="M12 1.8C13.1 7.6 16.4 10.9 22.2 12C16.4 13.1 13.1 16.4 12 22.2C10.9 16.4 7.6 13.1 1.8 12C7.6 10.9 10.9 7.6 12 1.8Z"
          fill={monochrome ? 'currentColor' : `url(#${gId}-a)`}
        />
        {!monochrome && (
          <path
            d="M12 1.8C13.1 7.6 16.4 10.9 22.2 12C16.4 13.1 13.1 16.4 12 22.2C10.9 16.4 7.6 13.1 1.8 12C7.6 10.9 10.9 7.6 12 1.8Z"
            fill={`url(#${gId}-b)`}
            opacity="0.72"
          />
        )}
      </svg>
    );
  }

  if (focus === 'cursor') {
    // Official Cursor 3D isometric cube
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <polygon
          points="12,2.4 20.6,7.4 12,12.4 3.4,7.4"
          fill={monochrome ? 'currentColor' : m.copilotHelmet}
          stroke={monochrome ? 'currentColor' : m.cursorRight}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <polygon
          points="3.4,7.4 12,12.4 12,21.6 3.4,16.6"
          fill={monochrome ? 'currentColor' : m.cursorLeft}
          opacity={monochrome ? 0.72 : 1}
        />
        <polygon
          points="12,12.4 20.6,7.4 20.6,16.6 12,21.6"
          fill={monochrome ? 'currentColor' : m.cursorRight}
        />
      </svg>
    );
  }

  // Unified 'all' 4-provider prism grid
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="3" width="8" height="8" rx="2.4" fill={monochrome ? ink : m.clawdBody} />
      <rect x="13" y="3" width="8" height="8" rx="2.4" fill={monochrome ? ink : m.codexCloudMain} opacity={monochrome ? 0.85 : 1} />
      <rect x="3" y="13" width="8" height="8" rx="2.4" fill={monochrome ? ink : m.geminiBlue} opacity={monochrome ? 0.7 : 1} />
      <rect x="13" y="13" width="8" height="8" rx="2.4" fill={monochrome ? ink : m.cursorRight} opacity={monochrome ? 0.55 : 1} />
    </svg>
  );
}
