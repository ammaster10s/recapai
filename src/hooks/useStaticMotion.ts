import { useEffect, useState } from 'react';

export function useStaticMotion(): boolean {
  const [prefersReduced, setPrefersReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const isStaticQuery = new URLSearchParams(window.location.search).get('static') === '1';
    const mediaQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    return isStaticQuery || mediaQuery;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => {
      const isStaticQuery = new URLSearchParams(window.location.search).get('static') === '1';
      setPrefersReduced(isStaticQuery || mql.matches);
    };
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);

  return prefersReduced;
}
