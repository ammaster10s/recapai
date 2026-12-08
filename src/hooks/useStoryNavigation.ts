import { useCallback, useEffect, useState } from 'react';
import { STORY_SLIDES } from '../data/recapCopy';

export interface UseStoryNavigationReturn {
  slideIndex: number;
  totalSlides: number;
  goToSlide: (index: number) => void;
  nextSlide: () => void;
  prevSlide: () => void;
  canGoNext: boolean;
  canGoPrev: boolean;
}

export function useStoryNavigation(): UseStoryNavigationReturn {
  const [slideIndex, setSlideIndex] = useState<number>(0);
  const totalSlides = STORY_SLIDES.length;

  const goToSlide = useCallback(
    (index: number) => {
      const clamped = Math.max(0, Math.min(totalSlides - 1, index));
      setSlideIndex(clamped);
    },
    [totalSlides]
  );

  const nextSlide = useCallback(() => {
    setSlideIndex((prev) => Math.min(totalSlides - 1, prev + 1));
  }, [totalSlides]);

  const prevSlide = useCallback(() => {
    setSlideIndex((prev) => Math.max(0, prev - 1));
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || target?.isContentEditable) {
        return;
      }
      if (event.key === 'ArrowRight') {
        nextSlide();
      } else if (event.key === 'ArrowLeft') {
        prevSlide();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [nextSlide, prevSlide]);

  return {
    slideIndex,
    totalSlides,
    goToSlide,
    nextSlide,
    prevSlide,
    canGoNext: slideIndex < totalSlides - 1,
    canGoPrev: slideIndex > 0,
  };
}
