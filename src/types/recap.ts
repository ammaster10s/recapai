export type ProviderId = 'claude' | 'openai' | 'gemini' | 'cursor';

export type CardFocusId = 'all' | ProviderId;

export type RecapTimeScope = '2026' | '90d';

export interface CloudProfileOverrides {
  enabled: boolean;
  codexLifetimeTokensText: string;
  codexPeakDayTokensText: string;
  codexLongestTaskText: string;
  codexLongestStreakDaysText: string;
}

export interface CodexCloudUsageBucket {
  startDate: string;
  tokens: number;
}

export interface CodexCloudSyncData {
  syncedAt: string;
  lifetimeTokens: number;
  peakDailyTokens: number;
  longestRunningTurnSec: number;
  longestStreakDays: number;
  currentStreakDays: number;
  dailyUsageBuckets: CodexCloudUsageBucket[];
}

export type StatIconKind = 'provider' | 'flame' | 'bolt' | 'clock' | 'bubble' | 'crown';

export interface BentoStatItem {
  id: string;
  icon: StatIconKind;
  valueText: string;
  numericValue: number;
  suffix?: string;
  label: string;
  badgeCode?: string;
}

export interface PromptQuirks {
  politeCount: number;
  bugFixSessions: number;
  shipMoments: number;
  longestMarathonPrompts: number;
  longestMarathonTitle: string;
}

export interface ProviderStats {
  id: ProviderId;
  displayName: string;
  wordmark: string;
  mascotName: string;
  mascotTitle: string;
  prompts: number;
  sessions: number;
  tokens: number;
  uncachedTokens: number;
  cachedTokens: number;
  outputTokens: number;
  minutes: number;
  activeDays: string[];
  longestStreak: number;
  peakDayTokens: number;
  longestTaskMinutes: number;
  topModel: string;
  recentModel: string;
  models: Record<string, number>;
  modelLastSeen: Record<string, number>;
  monthlyTokens: number[];
  hourlyPrompts: number[];
  peakMonthIndex: number;
  peakHour: number;
  chronotypeTitle: string;
  chronotypeDescription: string;
  quirks: PromptQuirks;
  topPercentage: number;
  headline: string;
  quirkLabel: string;
  sources: string[];
  available: boolean;
}

export interface RecapDataset {
  year: number;
  timeScope: RecapTimeScope;
  isDemo: boolean;
  cloudSynced?: boolean;
  dataMode: 'demo' | 'local' | 'export' | 'hybrid';
  windowLabel: string;
  scannedAt: string;
  handle: string;
  totalTokens: number;
  totalUncachedTokens: number;
  totalCachedTokens: number;
  totalOutputTokens: number;
  totalPrompts: number;
  totalSessions: number;
  totalMinutes: number;
  activeDaysCount: number;
  longestStreak: number;
  peakDayTokens: number;
  longestTaskMinutes: number;
  topPercentage: number;
  topProvider: ProviderId;
  headlineOverride: string | null;
  chronotypeTitle: string;
  chronotypeDescription: string;
  peakHour: number;
  peakMonthIndex: number;
  monthlyTokens: number[];
  hourlyPrompts: number[];
  quirks: PromptQuirks;
  providers: Record<ProviderId, ProviderStats>;
  allModels: Record<string, number>;
  allModelLastSeen: Record<string, number>;
  allModelProviders: Record<string, ProviderId>;
  sourcesSummary: string[];
  remoteHints: string[];
}

export interface ParsedEventRecord {
  provider: ProviderId;
  timestampMs: number;
  tokens: number;
  uncachedTokens?: number;
  cachedTokens?: number;
  outputTokens?: number;
  prompts: number;
  sessionKey: string;
  model?: string;
  minutesEstimate?: number;
  politeHits?: number;
  bugFixHits?: number;
  shipHits?: number;
  sourceLabel: string;
}

export interface LocalScanResult {
  targetYear: number;
  windowLabel: string;
  scannedAt: string;
  eventsCount: number;
  events: ParsedEventRecord[];
  codexCloudSync?: CodexCloudSyncData;
  longestTaskMinutesByProvider?: Partial<Record<ProviderId, number>>;
  remoteHints?: string[];
  providerWarnings: Partial<Record<ProviderId, string>>;
  discoveredSources: string[];
}
