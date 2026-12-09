import { useCallback, useEffect, useRef, useState } from 'react';
import { DEMO_DATASET } from '../data/demoDataset';
import { parseUploadedFiles } from '../parsers/exportParser';
import { buildRecapDataset } from '../parsers/mergeRecap';
import type {
  CardFocusId,
  CloudProfileOverrides,
  CodexCloudSyncData,
  LocalScanResult,
  ParsedEventRecord,
  ProviderId,
  RecapDataset,
  RecapTimeScope,
} from '../types/recap';

const CLOUD_OVERRIDES_STORAGE_KEY = 'recapai.cloudOverrides.v1';
const INCLUDE_CLOUD_SYNC_STORAGE_KEY = 'recapai.includeCloudSync.v1';

function loadSavedIncludeCloudSync(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(INCLUDE_CLOUD_SYNC_STORAGE_KEY);
    if (raw === '0' || raw === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

const DEFAULT_CLOUD_OVERRIDES: CloudProfileOverrides = {
  enabled: false,
  codexLifetimeTokensText: '',
  codexPeakDayTokensText: '',
  codexLongestTaskText: '',
  codexLongestStreakDaysText: '',
};

function loadSavedCloudOverrides(): CloudProfileOverrides {
  if (typeof window === 'undefined') return DEFAULT_CLOUD_OVERRIDES;
  try {
    const raw = window.localStorage.getItem(CLOUD_OVERRIDES_STORAGE_KEY);
    if (!raw) return DEFAULT_CLOUD_OVERRIDES;
    const parsed = JSON.parse(raw) as Partial<CloudProfileOverrides>;
    return {
      enabled: Boolean(parsed.enabled),
      codexLifetimeTokensText:
        typeof parsed.codexLifetimeTokensText === 'string'
          ? parsed.codexLifetimeTokensText
          : '',
      codexPeakDayTokensText:
        typeof parsed.codexPeakDayTokensText === 'string'
          ? parsed.codexPeakDayTokensText
          : '',
      codexLongestTaskText:
        typeof parsed.codexLongestTaskText === 'string' ? parsed.codexLongestTaskText : '',
      codexLongestStreakDaysText:
        typeof parsed.codexLongestStreakDaysText === 'string'
          ? parsed.codexLongestStreakDaysText
          : '',
    };
  } catch {
    return DEFAULT_CLOUD_OVERRIDES;
  }
}

export interface UseRecapDataReturn {
  dataset: RecapDataset;
  activeFocus: CardFocusId;
  setActiveFocus: (focus: CardFocusId) => void;
  timeScope: RecapTimeScope;
  setTimeScope: (scope: RecapTimeScope) => void;
  codexCloudSync: CodexCloudSyncData | null;
  includeCloudSync: boolean;
  setIncludeCloudSync: (enabled: boolean) => void;
  cloudOverrides: CloudProfileOverrides;
  setCloudOverrides: (next: CloudProfileOverrides) => void;
  hideTokens: boolean;
  setHideTokens: (hide: boolean) => void;
  handleText: string;
  setHandleText: (value: string) => void;
  headlineText: string;
  setHeadlineText: (value: string) => void;
  isScanningLocal: boolean;
  isParsingFiles: boolean;
  statusMessage: string | null;
  errorMessage: string | null;
  scanLocalLogs: () => Promise<void>;
  importExportFiles: (files: File[]) => Promise<void>;
  resetToDemo: () => void;
}

export function useRecapData(): UseRecapDataReturn {
  const [localEvents, setLocalEvents] = useState<ParsedEventRecord[]>([]);
  const [exportEvents, setExportEvents] = useState<ParsedEventRecord[]>([]);
  const [localWindowLabel, setLocalWindowLabel] = useState<string | undefined>(undefined);
  const [longestTaskByProvider, setLongestTaskByProvider] = useState<
    Partial<Record<ProviderId, number>>
  >({});
  const [remoteHints, setRemoteHints] = useState<string[]>([]);
  const [codexCloudSync, setCodexCloudSync] = useState<CodexCloudSyncData | null>(null);
  const [includeCloudSync, setIncludeCloudSyncState] = useState<boolean>(
    loadSavedIncludeCloudSync
  );
  const [timeScope, setTimeScope] = useState<RecapTimeScope>('2026');
  const [cloudOverrides, setCloudOverridesState] = useState<CloudProfileOverrides>(
    loadSavedCloudOverrides
  );
  const [dataset, setDataset] = useState<RecapDataset>(DEMO_DATASET);
  const [activeFocus, setActiveFocus] = useState<CardFocusId>('all');
  const [hideTokens, setHideTokens] = useState<boolean>(false);
  const [handleText, setHandleText] = useState<string>('');
  const [headlineOverrideMap, setHeadlineOverrideMap] = useState<
    Partial<Record<CardFocusId, string>>
  >({});
  const [isScanningLocal, setIsScanningLocal] = useState<boolean>(false);
  const [isParsingFiles, setIsParsingFiles] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const didAutoScanRef = useRef<boolean>(false);

  const setCloudOverrides = useCallback((next: CloudProfileOverrides) => {
    setCloudOverridesState(next);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(CLOUD_OVERRIDES_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // non-fatal
      }
    }
  }, []);

  const setIncludeCloudSync = useCallback((enabled: boolean) => {
    setIncludeCloudSyncState(enabled);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(INCLUDE_CLOUD_SYNC_STORAGE_KEY, enabled ? '1' : '0');
      } catch {
        // non-fatal
      }
    }
  }, []);

  useEffect(() => {
    const combined = [...localEvents, ...exportEvents];
    const activeCloudSync = includeCloudSync ? codexCloudSync : null;
    if (combined.length === 0 && !activeCloudSync) {
      setDataset((prev) => ({
        ...DEMO_DATASET,
        timeScope,
        handle: handleText,
        headlineOverride: prev.headlineOverride,
      }));
      return;
    }

    const mode: 'local' | 'export' | 'hybrid' =
      localEvents.length > 0 && exportEvents.length > 0
        ? 'hybrid'
        : localEvents.length > 0 || activeCloudSync
          ? 'local'
          : 'export';

    setDataset(
      buildRecapDataset(combined, {
        year: 2026,
        timeScope,
        windowLabel: exportEvents.length === 0 ? localWindowLabel : undefined,
        dataMode: mode,
        handle: handleText,
        longestTaskMinutesByProvider: longestTaskByProvider,
        codexCloudSync: activeCloudSync,
        cloudOverrides,
        remoteHints: activeCloudSync ? [] : remoteHints,
      })
    );
  }, [
    localEvents,
    exportEvents,
    localWindowLabel,
    timeScope,
    codexCloudSync,
    includeCloudSync,
    cloudOverrides,
    longestTaskByProvider,
    remoteHints,
    handleText,
  ]);

  const fetchLocalPayload = useCallback(async (): Promise<LocalScanResult | null> => {
    try {
      const res = await fetch('/api/local-scan?year=2026&includeRecent=1');
      if (res.ok) {
        const json = (await res.json()) as LocalScanResult;
        if (json && Array.isArray(json.events)) return json;
      }
    } catch {
      // try static fallback
    }
    try {
      const fallbackRes = await fetch('/local-recap.json');
      if (fallbackRes.ok) {
        const json = (await fallbackRes.json()) as LocalScanResult;
        if (json && Array.isArray(json.events)) return json;
      }
    } catch {
      // no static snapshot available
    }
    return null;
  }, []);

  const applyLocalPayload = useCallback((payload: LocalScanResult) => {
    setLocalEvents(payload.events);
    setLocalWindowLabel(payload.windowLabel);
    setLongestTaskByProvider(payload.longestTaskMinutesByProvider ?? {});
    setRemoteHints(payload.remoteHints ?? []);
    setCodexCloudSync(payload.codexCloudSync ?? null);
  }, []);

  const scanLocalLogs = useCallback(async () => {
    setIsScanningLocal(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const payload = await fetchLocalPayload();
      if (!payload) {
        throw new Error('Local scanner endpoint is unavailable in this environment.');
      }
      if (payload.events.length === 0 && !payload.codexCloudSync) {
        setStatusMessage(
          'No ~/.claude, ~/.codex, ~/.gemini, Antigravity, Cursor, or Copilot logs were found on this machine.'
        );
        return;
      }
      applyLocalPayload(payload);
      const cloudNote = payload.codexCloudSync ? ' + Codex Cloud usage' : '';
      setStatusMessage(
        `Synced ${payload.eventsCount.toLocaleString('en-US')} local telemetry buckets${cloudNote} from ${payload.discoveredSources.join(', ')}.`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to reach local scanner middleware.'
      );
    } finally {
      setIsScanningLocal(false);
    }
  }, [applyLocalPayload, fetchLocalPayload]);

  // Automatically hydrate real local telemetry on startup unless ?demo=1 is requested
  useEffect(() => {
    if (didAutoScanRef.current) return;
    didAutoScanRef.current = true;
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('demo') === '1') return;
    }
    void (async () => {
      setIsScanningLocal(true);
      try {
        const payload = await fetchLocalPayload();
        if (payload && (payload.events.length > 0 || payload.codexCloudSync)) {
          applyLocalPayload(payload);
        }
      } finally {
        setIsScanningLocal(false);
      }
    })();
  }, [applyLocalPayload, fetchLocalPayload]);

  const importExportFiles = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;
      setIsParsingFiles(true);
      setErrorMessage(null);
      setStatusMessage(null);

      try {
        const result = await parseUploadedFiles(files);
        if (result.events.length === 0) {
          setErrorMessage(result.warnings[0] ?? 'No supported AI conversations found in those files.');
          return;
        }
        setExportEvents((prev) => [...prev, ...result.events]);
        const warningTail = result.warnings.length > 0 ? ` (${result.warnings.join(' ')})` : '';
        setStatusMessage(
          `Imported ${result.events.length.toLocaleString('en-US')} events from ${result.acceptedFiles.join(', ')}.${warningTail}`
        );
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'Could not parse dropped export files.');
      } finally {
        setIsParsingFiles(false);
      }
    },
    []
  );

  const resetToDemo = useCallback(() => {
    setLocalEvents([]);
    setExportEvents([]);
    setLocalWindowLabel(undefined);
    setLongestTaskByProvider({});
    setRemoteHints([]);
    setCodexCloudSync(null);
    setHeadlineOverrideMap({});
    setTimeScope('2026');
    setStatusMessage('Switched to synthetic demo preview data.');
    setErrorMessage(null);
  }, []);

  const currentDefaultHeadline =
    activeFocus === 'all'
      ? `Top ${dataset.topPercentage}% AI builder across ${dataset.windowLabel}!`
      : dataset.providers[activeFocus].headline;

  const headlineText = headlineOverrideMap[activeFocus] ?? currentDefaultHeadline;

  const setHeadlineText = useCallback(
    (value: string) => {
      setHeadlineOverrideMap((prev) => ({ ...prev, [activeFocus]: value }));
    },
    [activeFocus]
  );

  return {
    dataset,
    activeFocus,
    setActiveFocus,
    timeScope,
    setTimeScope,
    codexCloudSync,
    includeCloudSync,
    setIncludeCloudSync,
    cloudOverrides,
    setCloudOverrides,
    hideTokens,
    setHideTokens,
    handleText,
    setHandleText,
    headlineText,
    setHeadlineText,
    isScanningLocal,
    isParsingFiles,
    statusMessage,
    errorMessage,
    scanLocalLogs,
    importExportFiles,
    resetToDemo,
  };
}
