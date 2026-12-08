import { useEffect, useState } from 'react';
import type { BentoStatItem } from '../../types/recap';
import { StatIcons } from '../mascots/StatIcons';

export interface BentoStatTileProps {
  item: BentoStatItem;
  staticMotion: boolean;
}

export function BentoStatTile({ item, staticMotion }: Readonly<BentoStatTileProps>) {
  const [displayText, setDisplayText] = useState<string>(item.valueText);

  useEffect(() => {
    // Skip raw integer count-up when compact suffixes (K/M/B) are displayed
    if (staticMotion || item.numericValue <= 0 || Boolean(item.suffix)) {
      setDisplayText(item.valueText);
      return;
    }

    let frameId = 0;
    const duration = 420;
    const start = performance.now();

    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      if (progress >= 1) {
        setDisplayText(item.valueText);
        return;
      }
      const current = Math.max(1, Math.round(item.numericValue * eased));
      setDisplayText(current.toLocaleString('en-US'));
      frameId = requestAnimationFrame(step);
    };

    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
  }, [item.numericValue, item.suffix, item.valueText, staticMotion]);

  return (
    <div className="bento-stat-tile">
      <div className="bento-tile-icon">
        <StatIcons kind={item.icon} size={32} />
      </div>
      <div className="bento-tile-text">
        <span className="bento-tile-value tabular-nums">{displayText}</span>
        <span className="bento-tile-label">{item.label}</span>
      </div>
    </div>
  );
}
