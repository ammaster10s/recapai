import { useCallback, useState, type RefObject } from 'react';
import { toPng } from 'html-to-image';
import type { CardFocusId } from '../types/recap';

export interface UseCardExportReturn {
  isExporting: boolean;
  justExported: boolean;
  exportError: string | null;
  downloadCardPng: (nodeRef: RefObject<HTMLDivElement | null>, focus: CardFocusId) => Promise<void>;
}

export function useCardExport(): UseCardExportReturn {
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [justExported, setJustExported] = useState<boolean>(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const downloadCardPng = useCallback(
    async (nodeRef: RefObject<HTMLDivElement | null>, focus: CardFocusId) => {
      if (!nodeRef.current) return;
      setIsExporting(true);
      setExportError(null);
      setJustExported(false);

      try {
        const dataUrl = await toPng(nodeRef.current, {
          pixelRatio: 3,
          cacheBust: true,
        });
        const link = document.createElement('a');
        link.download = `recapai-2026-${focus}.png`;
        link.href = dataUrl;
        link.click();
        setJustExported(true);
        window.setTimeout(() => setJustExported(false), 2400);
      } catch (err) {
        setExportError(
          err instanceof Error ? err.message : 'Unable to export PNG card in this browser.'
        );
      } finally {
        setIsExporting(false);
      }
    },
    []
  );

  return {
    isExporting,
    justExported,
    exportError,
    downloadCardPng,
  };
}
