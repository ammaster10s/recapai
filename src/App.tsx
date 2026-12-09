import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { TopStoryBar } from './components/chrome/TopStoryBar';
import { DataImportDrawer } from './components/drawer/DataImportDrawer';
import { OverviewSlide } from './components/slides/OverviewSlide';
import { RhythmSlide } from './components/slides/RhythmSlide';
import { ShareStudioSlide } from './components/slides/ShareStudioSlide';
import { SquadSlide } from './components/slides/SquadSlide';
import { SuperpowersSlide } from './components/slides/SuperpowersSlide';
import { APP_COPY } from './data/recapCopy';
import { PROVIDER_THEMES } from './data/providerThemes';
import { useCardExport } from './hooks/useCardExport';
import { useRecapData } from './hooks/useRecapData';
import { useStaticMotion } from './hooks/useStaticMotion';
import { useStoryNavigation } from './hooks/useStoryNavigation';
import type { CardFocusId } from './types/recap';

export interface AppProps {
  initialFocus?: CardFocusId;
}

export function App({ initialFocus = 'all' }: Readonly<AppProps>) {
  const staticMotion = useStaticMotion();
  const recap = useRecapData();
  const nav = useStoryNavigation();
  const exporter = useCardExport();

  useEffect(() => {
    if (initialFocus !== 'all') {
      recap.setActiveFocus(initialFocus);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cardRef = useRef<HTMLDivElement | null>(null);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [pendingExport, setPendingExport] = useState<boolean>(false);
  const [forceSettled, setForceSettled] = useState<boolean>(false);

  const activeTheme = PROVIDER_THEMES[recap.activeFocus];
  const shellThemeVars = {
    '--theme-accent': activeTheme.accentSolid,
    '--theme-accent-deep': activeTheme.accentDeep,
    '--theme-accent-soft': activeTheme.accentSoft,
  } as CSSProperties;

  useEffect(() => {
    if (pendingExport && (nav.slideIndex === 0 || nav.slideIndex === 4) && cardRef.current) {
      setPendingExport(false);
      void exporter.downloadCardPng(cardRef, recap.activeFocus).finally(() => {
        setForceSettled(false);
      });
    }
  }, [exporter, nav.slideIndex, pendingExport, recap.activeFocus]);

  const handleExport = useCallback(() => {
    setForceSettled(true);
    if (nav.slideIndex !== 0 && nav.slideIndex !== 4) {
      nav.goToSlide(4);
      setPendingExport(true);
      return;
    }
    void exporter.downloadCardPng(cardRef, recap.activeFocus).finally(() => {
      setForceSettled(false);
    });
  }, [exporter, nav, recap.activeFocus]);

  const handleInspectProviderCard = useCallback(
    (focus: CardFocusId) => {
      recap.setActiveFocus(focus);
      nav.goToSlide(4);
    },
    [nav, recap]
  );

  return (
    <div className="app-shell" style={shellThemeVars}>
      <TopStoryBar
        slideIndex={nav.slideIndex}
        dataset={recap.dataset}
        isExporting={exporter.isExporting}
        justExported={exporter.justExported}
        onSelectSlide={nav.goToSlide}
        onOpenDrawer={() => setDrawerOpen(true)}
        onExportCard={handleExport}
      />

      <main className="stage-main">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={nav.slideIndex}
            initial={staticMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={staticMotion ? { opacity: 1 } : { opacity: 0, y: -6 }}
            transition={
              staticMotion
                ? { duration: 0 }
                : { duration: 0.2, ease: [0.22, 1, 0.36, 1] }
            }
          >
            {nav.slideIndex === 0 && (
              <OverviewSlide
                dataset={recap.dataset}
                activeFocus={recap.activeFocus}
                timeScope={recap.timeScope}
                hasCloudSync={Boolean(recap.codexCloudSync)}
                includeCloudSync={recap.includeCloudSync}
                headlineText={recap.headlineText}
                hideTokens={recap.hideTokens}
                staticMotion={staticMotion || forceSettled}
                cardRef={cardRef}
                onSelectFocus={recap.setActiveFocus}
                onChangeTimeScope={recap.setTimeScope}
                onToggleCloudSync={recap.setIncludeCloudSync}
                onOpenDrawer={() => setDrawerOpen(true)}
                onNextSlide={nav.nextSlide}
              />
            )}

            {nav.slideIndex === 1 && (
              <SquadSlide
                dataset={recap.dataset}
                staticMotion={staticMotion}
                onInspectProviderCard={handleInspectProviderCard}
              />
            )}

            {nav.slideIndex === 2 && (
              <RhythmSlide
                dataset={recap.dataset}
                activeFocus={recap.activeFocus}
                onSelectFocus={recap.setActiveFocus}
              />
            )}

            {nav.slideIndex === 3 && (
              <SuperpowersSlide
                dataset={recap.dataset}
                activeFocus={recap.activeFocus}
                onSelectFocus={recap.setActiveFocus}
              />
            )}

            {nav.slideIndex === 4 && (
              <ShareStudioSlide
                dataset={recap.dataset}
                activeFocus={recap.activeFocus}
                headlineText={recap.headlineText}
                hideTokens={recap.hideTokens}
                handleText={recap.handleText}
                staticMotion={staticMotion || forceSettled}
                cardRef={cardRef}
                isExporting={exporter.isExporting}
                justExported={exporter.justExported}
                exportError={exporter.exportError}
                onSelectFocus={recap.setActiveFocus}
                onChangeHeadline={recap.setHeadlineText}
                onChangeHandle={recap.setHandleText}
                onToggleHideTokens={recap.setHideTokens}
                onExportCard={handleExport}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <footer className="deck-footer-nav">
        <button
          type="button"
          className="btn-icon-round"
          aria-label={APP_COPY.prevSlideLabel}
          onClick={nav.prevSlide}
          disabled={!nav.canGoPrev}
        >
          <ChevronLeft size={18} aria-hidden="true" />
        </button>

        <span className="footer-hint-text tabular-nums">
          {nav.slideIndex + 1} / {nav.totalSlides}
          <span className="desktop-only-hint"> · Arrow keys to navigate</span>
        </span>

        <button
          type="button"
          className="btn-icon-round"
          aria-label={APP_COPY.nextSlideLabel}
          onClick={nav.nextSlide}
          disabled={!nav.canGoNext}
        >
          <ChevronRight size={18} aria-hidden="true" />
        </button>
      </footer>

      <DataImportDrawer
        isOpen={drawerOpen}
        dataset={recap.dataset}
        codexCloudSync={recap.codexCloudSync}
        includeCloudSync={recap.includeCloudSync}
        cloudOverrides={recap.cloudOverrides}
        isScanningLocal={recap.isScanningLocal}
        isParsingFiles={recap.isParsingFiles}
        statusMessage={recap.statusMessage}
        errorMessage={recap.errorMessage}
        onClose={() => setDrawerOpen(false)}
        onToggleCloudSync={recap.setIncludeCloudSync}
        onChangeCloudOverrides={recap.setCloudOverrides}
        onScanLocal={recap.scanLocalLogs}
        onUploadFiles={recap.importExportFiles}
        onResetDemo={recap.resetToDemo}
      />
    </div>
  );
}

export default App;
