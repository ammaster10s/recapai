import { useEffect, useRef, useState, type DragEvent } from 'react';
import { FolderSearch, RotateCcw, Upload, X } from 'lucide-react';
import { APP_COPY } from '../../data/recapCopy';
import { formatCompactNumber, formatTaskDuration } from '../../parsers/mergeRecap';
import type { CloudProfileOverrides, CodexCloudSyncData, RecapDataset } from '../../types/recap';

export interface DataImportDrawerProps {
  isOpen: boolean;
  dataset: RecapDataset;
  codexCloudSync: CodexCloudSyncData | null;
  includeCloudSync: boolean;
  cloudOverrides: CloudProfileOverrides;
  isScanningLocal: boolean;
  isParsingFiles: boolean;
  statusMessage: string | null;
  errorMessage: string | null;
  onClose: () => void;
  onToggleCloudSync: (enabled: boolean) => void;
  onChangeCloudOverrides: (next: CloudProfileOverrides) => void;
  onScanLocal: () => Promise<void>;
  onUploadFiles: (files: File[]) => Promise<void>;
  onResetDemo: () => void;
}

export function DataImportDrawer({
  isOpen,
  dataset,
  codexCloudSync,
  includeCloudSync,
  cloudOverrides,
  isScanningLocal,
  isParsingFiles,
  statusMessage,
  errorMessage,
  onClose,
  onToggleCloudSync,
  onChangeCloudOverrides,
  onScanLocal,
  onUploadFiles,
  onResetDemo,
}: Readonly<DataImportDrawerProps>) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const dropped = Array.from(event.dataTransfer.files ?? []);
    if (dropped.length > 0) {
      void onUploadFiles(dropped);
    }
  };

  return (
    <div
      className="drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="data-drawer-title"
      onClick={onClose}
    >
      <div className="drawer-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <div>
            <h2 id="data-drawer-title" className="chart-panel-title">
              {APP_COPY.drawerTitle}
            </h2>
            <p className="slide-subtitle">{APP_COPY.drawerSubtitle}</p>
          </div>
          <button
            type="button"
            className="btn-icon-round"
            aria-label="Close data panel"
            onClick={onClose}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <section className="drawer-section">
          <h3 className="squad-name">{APP_COPY.localScanHeading}</h3>
          <p className="superpower-copy">{APP_COPY.localScanDesc}</p>
          <div className="side-cta-row">
            <button
              type="button"
              className="btn-tactile btn-primary"
              onClick={() => void onScanLocal()}
              disabled={isScanningLocal}
            >
              <FolderSearch size={16} aria-hidden="true" />
              <span>
                {isScanningLocal ? APP_COPY.localScanRunning : APP_COPY.localScanAction}
              </span>
            </button>
          </div>
        </section>

        <section className="drawer-section">
          <h3 className="squad-name">Codex Cloud & Account Sync</h3>
          {codexCloudSync ? (
            <>
              <div className="drawer-feedback is-ok" role="status">
                Auto-synced via Codex CLI (account/usage/read):{' '}
                {formatCompactNumber(codexCloudSync.lifetimeTokens)} lifetime tokens ·{' '}
                {formatCompactNumber(codexCloudSync.peakDailyTokens)} peak day ·{' '}
                {formatTaskDuration(Math.round(codexCloudSync.longestRunningTurnSec / 60))} max
                task · {codexCloudSync.longestStreakDays}d longest streak.
              </div>
              <label className="toggle-row">
                <input
                  type="checkbox"
                  className="toggle-checkbox"
                  checked={includeCloudSync}
                  onChange={(e) => onToggleCloudSync(e.target.checked)}
                />
                <span>Include auto-synced Codex Cloud & remote usage</span>
              </label>
            </>
          ) : (
            <p className="superpower-copy">
              Log in with the Codex CLI or Desktop app to auto-sync your account usage, or enter
              your profile totals from chatgpt.com/codex manually below.
            </p>
          )}

          <label className="toggle-row">
            <input
              type="checkbox"
              className="toggle-checkbox"
              checked={cloudOverrides.enabled}
              onChange={(e) =>
                onChangeCloudOverrides({
                  ...cloudOverrides,
                  enabled: e.target.checked,
                })
              }
            />
            <span>Manual profile override (optional fallback for 2026 Full Year)</span>
          </label>

          <div className="cloud-grid-inputs">
            <div className="field-group">
              <label htmlFor="cloud-lifetime-tokens" className="field-label">
                Account lifetime tokens
              </label>
              <input
                id="cloud-lifetime-tokens"
                type="text"
                className="text-input"
                placeholder="e.g. 79.7B"
                value={cloudOverrides.codexLifetimeTokensText}
                onChange={(e) =>
                  onChangeCloudOverrides({
                    ...cloudOverrides,
                    enabled: true,
                    codexLifetimeTokensText: e.target.value,
                  })
                }
              />
            </div>

            <div className="field-group">
              <label htmlFor="cloud-peak-day" className="field-label">
                Peak day tokens
              </label>
              <input
                id="cloud-peak-day"
                type="text"
                className="text-input"
                placeholder="e.g. 4.3B"
                value={cloudOverrides.codexPeakDayTokensText}
                onChange={(e) =>
                  onChangeCloudOverrides({
                    ...cloudOverrides,
                    enabled: true,
                    codexPeakDayTokensText: e.target.value,
                  })
                }
              />
            </div>

            <div className="field-group">
              <label htmlFor="cloud-longest-task" className="field-label">
                Longest task
              </label>
              <input
                id="cloud-longest-task"
                type="text"
                className="text-input"
                placeholder="e.g. 18h 14m"
                value={cloudOverrides.codexLongestTaskText}
                onChange={(e) =>
                  onChangeCloudOverrides({
                    ...cloudOverrides,
                    enabled: true,
                    codexLongestTaskText: e.target.value,
                  })
                }
              />
            </div>

            <div className="field-group">
              <label htmlFor="cloud-longest-streak" className="field-label">
                Longest streak (days)
              </label>
              <input
                id="cloud-longest-streak"
                type="text"
                className="text-input"
                placeholder="e.g. 104"
                value={cloudOverrides.codexLongestStreakDaysText}
                onChange={(e) =>
                  onChangeCloudOverrides({
                    ...cloudOverrides,
                    enabled: true,
                    codexLongestStreakDaysText: e.target.value,
                  })
                }
              />
            </div>
          </div>
        </section>

        <section className="drawer-section">
          <h3 className="squad-name">{APP_COPY.dropzoneHeading}</h3>
          <p className="superpower-copy">{APP_COPY.dropzoneDesc}</p>

          {!dataset.isDemo && dataset.remoteHints.length > 0 && (
            <div className="remote-hint-callout" role="note">
              <span className="remote-hint-text">
                {dataset.remoteHints[0]} Zip or drop .jsonl session files from your remote host
                here to include remote models and recent remote runs.
              </span>
            </div>
          )}

          <div
            className={`dropzone-box ${isDragging ? 'is-dragging' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
          >
            <Upload size={22} aria-hidden="true" />
            <p className="superpower-copy">
              {isParsingFiles
                ? 'Parsing exports in browser...'
                : 'Drop .jsonl, .zip, .json, .csv, or .html files'}
            </p>
            <button
              type="button"
              className="btn-tactile btn-secondary"
              onClick={() => inputRef.current?.click()}
              disabled={isParsingFiles}
            >
              <span>{APP_COPY.dropzoneAction}</span>
            </button>
            <input
              ref={inputRef}
              type="file"
              multiple
              accept=".zip,.json,.jsonl,.csv,.html,.htm"
              hidden
              onChange={(e) => {
                const picked = Array.from(e.target.files ?? []);
                if (picked.length > 0) {
                  void onUploadFiles(picked);
                }
                e.currentTarget.value = '';
              }}
            />
          </div>
        </section>

        {statusMessage && (
          <div className="drawer-feedback is-ok" role="status">
            {statusMessage}
          </div>
        )}

        {errorMessage && (
          <div className="drawer-feedback is-err" role="alert">
            {errorMessage}
          </div>
        )}

        <div className="top-bar-row">
          <span className="footer-hint-text">
            Active sources: {dataset.sourcesSummary.join(', ')}
          </span>
          {!dataset.isDemo && (
            <button
              type="button"
              className="btn-tactile btn-secondary"
              onClick={onResetDemo}
            >
              <RotateCcw size={15} aria-hidden="true" />
              <span>{APP_COPY.resetDemoAction}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
