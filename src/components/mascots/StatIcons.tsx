import { STAT_ICON_PALETTES } from '../../data/providerThemes';
import type { StatIconKind } from '../../types/recap';

export interface StatIconsProps {
  kind: StatIconKind;
  size?: number;
}

export function StatIcons({ kind, size = 32 }: Readonly<StatIconsProps>) {
  const p = STAT_ICON_PALETTES;

  if (kind === 'provider') {
    // Layered multi-provider prism stack (replaces the old Italian-flag clone)
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <path d="M18 22L31 15.5L18 9L5 15.5L18 22Z" fill={p.stackBot} opacity="0.22" transform="translate(0 7)" />
        <path d="M18 22L31 15.5L18 9L5 15.5L18 22Z" fill={p.stackMid} transform="translate(0 3.5)" />
        <path d="M18 20.5L31 14L18 7.5L5 14L18 20.5Z" fill={p.stackTop} />
      </svg>
    );
  }

  if (kind === 'flame') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <path
          d="M19 4C19.5 8.5 26 11.6 27.1 18.4C28.1 24.8 24.1 31.2 18 31.9C11.5 32.6 7.3 27.3 8.1 20.9C8.7 15.9 12.1 12.8 13 8.8C15 10.1 15.8 11.8 16.1 13.3C16.4 9.7 17.4 6.6 19 4Z"
          fill={p.flameOuter}
        />
        <path
          d="M18.3 15.8C18.7 18.8 22.5 20.5 22.7 24.3C22.9 27.6 20.6 30.3 17.8 30.5C14.9 30.7 12.7 28 13.2 24.8C13.6 22.1 15.4 20.6 16 18.4C16.9 19.1 17.4 20 17.6 21C17.8 19.1 18 17.3 18.3 15.8Z"
          fill={p.flameInner}
        />
      </svg>
    );
  }

  if (kind === 'bolt') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <path
          d="M20.8 4L9.8 18.6C9.1 19.5 9.7 20.9 10.9 20.9H16.8L14.7 32L26.2 17.2C26.9 16.3 26.3 14.9 25.1 14.9H19L20.8 4Z"
          fill={p.boltTop}
        />
        <path
          d="M19 14.9H25.1C26.3 14.9 26.9 16.3 26.2 17.2L14.7 32L16.8 20.9H15.2L19 14.9Z"
          fill={p.boltBottom}
          opacity="0.65"
        />
      </svg>
    );
  }

  if (kind === 'clock') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <circle cx="18" cy="18" r="13.5" fill={p.clockOuter} />
        <circle cx="18" cy="18" r="9.8" fill={p.clockFace} />
        <path
          d="M18 11.8V18.2L22.5 21.2"
          stroke={p.clockHand}
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (kind === 'bubble') {
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <path
          d="M6.5 11C6.5 8.2 8.7 6 11.5 6H24.5C27.3 6 29.5 8.2 29.5 11V20C29.5 22.8 27.3 25 24.5 25H15.4L9.8 29.6C8.9 30.3 7.6 29.7 7.6 28.5V24.6C6.9 23.7 6.5 22.6 6.5 21.3V11Z"
          fill={p.bubbleBody}
        />
        <circle cx="13.2" cy="15.5" r="2" fill={p.bubbleDots} />
        <circle cx="18" cy="15.5" r="2" fill={p.bubbleDots} />
        <circle cx="22.8" cy="15.5" r="2" fill={p.bubbleDots} />
      </svg>
    );
  }

  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <path
        d="M6 25.5L8 11.8L14.2 17.2L18 9L21.8 17.2L28 11.8L30 25.5H6Z"
        fill={p.crownGold}
        stroke={p.crownGold}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <rect x="6.5" y="26.8" width="23" height="3.2" rx="1.6" fill={p.crownBase} />
      <circle cx="18" cy="20.5" r="2.2" fill={p.crownGem} />
    </svg>
  );
}
