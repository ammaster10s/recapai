import { motion } from 'motion/react';
import { PROVIDER_THEMES } from '../../data/providerThemes';
import type { CardFocusId } from '../../types/recap';

export interface CrystalYearOrbProps {
  focus: CardFocusId;
  year: number;
  staticMotion: boolean;
  bounceKey: number;
}

export function CrystalYearOrb({
  focus,
  year,
  staticMotion,
  bounceKey,
}: Readonly<CrystalYearOrbProps>) {
  const theme = PROVIDER_THEMES[focus];
  const digits = String(year).split('');
  const gradPrefix = `orb-${focus}`;

  return (
    <div className="crystal-orb-wrap">
      {/* Crisp optical 4-point star glint */}
      <motion.svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        style={{ position: 'absolute', top: '-26px', right: '28px', zIndex: 4 }}
        animate={staticMotion ? { scale: 1, opacity: 0.95 } : { scale: [0.92, 1.1, 0.92], opacity: [0.8, 1, 0.8] }}
        transition={staticMotion ? { duration: 0 } : { duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
      >
        <path
          d="M12 1.5L14.3 9.7L22.5 12L14.3 14.3L12 22.5L9.7 14.3L1.5 12L9.7 9.7L12 1.5Z"
          fill={theme.orbHighlight}
        />
      </motion.svg>

      {/* Refractive crystal sphere and metallic pedestal */}
      <svg
        width="142"
        height="126"
        viewBox="0 0 148 132"
        fill="none"
        aria-hidden="true"
        style={{ position: 'relative', zIndex: 2 }}
      >
        <defs>
          <radialGradient id={`${gradPrefix}-body`} cx="44%" cy="30%" r="70%">
            <stop offset="0%" stopColor={theme.orbHighlight} stopOpacity="0.96" />
            <stop offset="30%" stopColor={theme.orbCore} stopOpacity="0.92" />
            <stop offset="68%" stopColor={theme.orbMid} stopOpacity="0.96" />
            <stop offset="100%" stopColor={theme.orbOuter} />
          </radialGradient>
          <linearGradient id={`${gradPrefix}-pedestal`} x1="34" y1="108" x2="114" y2="124" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={theme.orbRimGold} />
            <stop offset="50%" stopColor={theme.orbHighlight} stopOpacity="0.88" />
            <stop offset="100%" stopColor={theme.orbRimAmber} />
          </linearGradient>
        </defs>

        {/* Metallic pedestal */}
        <ellipse cx="74" cy="115" rx="30" ry="8.5" fill={theme.orbRimAmber} />
        <ellipse cx="74" cy="111.5" rx="28" ry="7" fill={`url(#${gradPrefix}-pedestal)`} />

        {/* Glass sphere */}
        <circle cx="74" cy="62" r="48" fill={`url(#${gradPrefix}-body)`} />

        {/* Internal caustic refraction arcs */}
        <path
          d="M33 58C47 41 78 46 95 34C108 44 115 64 108 82C94 94 72 79 50 87C39 83 31 71 33 58Z"
          fill={theme.orbOuter}
          opacity="0.3"
        />
        <path
          d="M45 33C55 23 70 19 85 22C71 26 57 32 45 43C43 39 43 36 45 33Z"
          fill={theme.orbHighlight}
          opacity="0.82"
        />
        <circle cx="74" cy="62" r="47" stroke={theme.orbHighlight} strokeOpacity="0.52" strokeWidth="1.75" />
      </svg>

      {/* Sculpted 2026 numerals wrapping across the sphere */}
      <motion.div
        key={bounceKey}
        initial={staticMotion ? false : { scale: 0.92, y: 4 }}
        animate={{ scale: 1, y: 0 }}
        transition={
          staticMotion
            ? { duration: 0 }
            : { type: 'spring', stiffness: 380, damping: 22 }
        }
        className="crystal-orb-year"
        style={{
          color: theme.orbHighlight,
          textShadow: `0 3px 0 ${theme.yearShadow}, 0 8px 18px rgba(12, 24, 52, 0.24)`,
        }}
      >
        {digits.map((digit, index) => {
          const tilts = [-6, 3, -3, 6];
          const offsets = [2, -2, 1, -1];
          return (
            <span
              key={`${digit}-${index}`}
              style={{
                display: 'inline-block',
                transform: `rotate(${tilts[index % tilts.length]}deg) translateY(${offsets[index % offsets.length]}px)`,
              }}
            >
              {digit}
            </span>
          );
        })}
      </motion.div>
    </div>
  );
}
