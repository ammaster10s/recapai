import { DEMO_DATASET } from '../data/demoDataset';
import { PROVIDER_ONLY_ORDER } from '../data/providerThemes';
import type {
  CloudProfileOverrides,
  ParsedEventRecord,
  ProviderId,
  ProviderStats,
  RecapDataset,
  RecapTimeScope,
} from '../types/recap';

export function computeLongestStreak(dayStrings: Iterable<string>): number {
  const uniqueSorted = Array.from(new Set(dayStrings)).sort();
  if (uniqueSorted.length === 0) return 0;

  let best = 1;
  let current = 1;
  for (let i = 1; i < uniqueSorted.length; i++) {
    const prevMs = Date.parse(`${uniqueSorted[i - 1]}T00:00:00Z`);
    const currMs = Date.parse(`${uniqueSorted[i]}T00:00:00Z`);
    const diffDays = Math.round((currMs - prevMs) / 86400000);
    if (diffDays === 1) {
      current++;
      if (current > best) best = current;
    } else if (diffDays > 1) {
      current = 1;
    }
  }
  return best;
}

function estimatePercentile(totalTokens: number, totalPrompts: number): number {
  const score = totalTokens + totalPrompts * 1200;
  if (score >= 5_000_000_000) return 1;
  if (score >= 1_000_000_000) return 2;
  if (score >= 300_000_000) return 3;
  if (score >= 100_000_000) return 5;
  if (score >= 25_000_000) return 8;
  if (score >= 5_000_000) return 12;
  if (score >= 1_000_000) return 18;
  if (score >= 100_000) return 24;
  return 32;
}

export function classifyChronotype(hourlyPrompts: number[]): {
  title: string;
  description: string;
  peakHour: number;
} {
  let peakHour = 14;
  let maxCount = -1;
  for (let h = 0; h < 24; h++) {
    if (hourlyPrompts[h] > maxCount) {
      maxCount = hourlyPrompts[h];
      peakHour = h;
    }
  }

  if (maxCount <= 0) {
    return {
      title: 'Steady Studio Cadence',
      description: 'No hourly prompt bursts recorded for this filter yet.',
      peakHour: 14,
    };
  }

  if (peakHour >= 22 || peakHour <= 3) {
    return {
      title: 'Late-Night Systems Builder',
      description: 'Deepest prompt volume fired late at night during uninterrupted build blocks.',
      peakHour,
    };
  }
  if (peakHour >= 4 && peakHour <= 9) {
    return {
      title: 'Morning Spec Architect',
      description: 'Highest output started early with clean specs, reviews, and first-coffee sprints.',
      peakHour,
    };
  }
  if (peakHour >= 10 && peakHour <= 16) {
    return {
      title: 'Core-Hours Pair Engineer',
      description: 'Peak momentum landed midday across active coding, debugging, and research loops.',
      peakHour,
    };
  }
  return {
    title: 'Evening Ship Cadence',
    description: 'Strongest throughput hit in the late-afternoon to evening push toward final commits.',
    peakHour,
  };
}

export function formatCompactNumber(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0';
  if (value >= 1_000_000_000) {
    return `${(value / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}B`;
  }
  if (value >= 100_000_000) {
    return `${Math.round(value / 1_000_000)}M`;
  }
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (value >= 10_000) {
    return `${(value / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return Math.round(value).toLocaleString('en-US');
}

export function formatPreciseCompactNumber(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0';
  if (value >= 1_000_000_000 && value < 10_000_000_000) {
    return `${(value / 1_000_000_000).toFixed(2).replace(/\.?0+$/, '')}B`;
  }
  return formatCompactNumber(value);
}

export function formatDurationCompact(minutes: number): string {
  if (minutes >= 600) {
    const hrs = Math.round(minutes / 60);
    return `${hrs.toLocaleString('en-US')}h`;
  }
  return `${Math.round(minutes).toLocaleString('en-US')}m`;
}

export function formatTaskDuration(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return '0m';
  const totalMin = Math.round(minutes);
  const hrs = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  if (hrs > 0 && mins > 0) return `${hrs.toLocaleString('en-US')}h ${mins}m`;
  if (hrs > 0) return `${hrs.toLocaleString('en-US')}h`;
  return `${mins}m`;
}

export function parseCompactTokenInput(raw: string): number {
  const cleaned = raw.replace(/,/g, '').trim();
  if (!cleaned) return 0;
  const match = /^([0-9]+(?:\.[0-9]+)?)\s*([kmb]?)$/i.exec(cleaned);
  if (!match) return 0;
  const num = Number(match[1]);
  if (!Number.isFinite(num) || num <= 0) return 0;
  const unit = match[2].toLowerCase();
  if (unit === 'b') return Math.round(num * 1_000_000_000);
  if (unit === 'm') return Math.round(num * 1_000_000);
  if (unit === 'k') return Math.round(num * 1_000);
  return Math.round(num);
}

export function parseDurationToMinutes(raw: string): number {
  const cleaned = raw.trim().toLowerCase();
  if (!cleaned) return 0;
  if (cleaned.includes('h') || cleaned.includes('m')) {
    const match = /^(?:([0-9]+(?:\.[0-9]+)?)\s*h)?\s*(?:([0-9]+(?:\.[0-9]+)?)\s*m)?$/.exec(
      cleaned
    );
    if (!match || (!match[1] && !match[2])) return 0;
    const hrs = match[1] ? Number(match[1]) : 0;
    const mins = match[2] ? Number(match[2]) : 0;
    if (!Number.isFinite(hrs) || !Number.isFinite(mins)) return 0;
    return Math.max(0, Math.round(hrs * 60 + mins));
  }
  const plain = Number(cleaned);
  if (!Number.isFinite(plain) || plain <= 0) return 0;
  return Math.round(plain);
}

export function formatHourLabel(hour: number): string {
  const normalized = ((hour % 24) + 24) % 24;
  if (normalized === 0) return '12 AM';
  if (normalized < 12) return `${normalized} AM`;
  if (normalized === 12) return '12 PM';
  return `${normalized - 12} PM`;
}

function findPeakIndex(values: number[]): number {
  let bestIdx = 0;
  let bestVal = -1;
  for (let i = 0; i < values.length; i++) {
    if (values[i] > bestVal) {
      bestVal = values[i];
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function buildRecapDataset(
  events: ParsedEventRecord[],
  options: {
    year?: number;
    timeScope?: RecapTimeScope;
    windowLabel?: string;
    dataMode: 'local' | 'export' | 'hybrid';
    handle?: string;
    headlineOverride?: string | null;
    longestTaskMinutesByProvider?: Partial<Record<ProviderId, number>>;
    cloudOverrides?: CloudProfileOverrides;
    remoteHints?: string[];
  }
): RecapDataset {
  const targetYear = options.year ?? 2026;
  const timeScope: RecapTimeScope = options.timeScope ?? '2026';

  if (events.length === 0) {
    return {
      ...DEMO_DATASET,
      timeScope,
      handle: options.handle ?? '',
      headlineOverride: options.headlineOverride ?? null,
      remoteHints: options.remoteHints ?? [],
    };
  }

  let activeEvents: ParsedEventRecord[];
  let derivedWindowLabel: string;

  if (timeScope === '90d') {
    let maxTs = 0;
    for (const ev of events) {
      if (Number.isFinite(ev.timestampMs) && ev.timestampMs > maxTs) {
        maxTs = ev.timestampMs;
      }
    }
    const anchor = maxTs > 0 ? new Date(maxTs) : new Date();
    const since90dMs = new Date(
      anchor.getFullYear(),
      anchor.getMonth(),
      anchor.getDate() - 89
    ).getTime();

    activeEvents = events.filter(
      (ev) =>
        ev.timestampMs >= since90dMs &&
        !ev.sourceLabel.endsWith('/archived_sessions') &&
        !ev.sourceLabel.endsWith('/history.jsonl')
    );
    derivedWindowLabel = 'Last 90 Days';
  } else {
    const yearFiltered = events.filter(
      (ev) => new Date(ev.timestampMs).getFullYear() === targetYear
    );
    activeEvents = yearFiltered.length > 0 ? yearFiltered : events;
    const derivedYears = Array.from(
      new Set(activeEvents.map((ev) => new Date(ev.timestampMs).getFullYear()))
    ).sort();
    derivedWindowLabel =
      options.windowLabel ??
      (yearFiltered.length > 0
        ? String(targetYear)
        : derivedYears.length > 1
          ? `${derivedYears[0]}–${derivedYears[derivedYears.length - 1]}`
          : String(derivedYears[0] ?? targetYear));
  }

  if (options.dataMode === 'hybrid') {
    const seenHybridKeys = new Set<string>();
    activeEvents = activeEvents.filter((ev) => {
      if (ev.tokens <= 0) return true;
      const k = `${ev.provider}|${ev.sessionKey}|${Math.floor(ev.timestampMs / 3_600_000)}|${ev.model ?? ''}|${ev.tokens}`;
      if (seenHybridKeys.has(k)) return false;
      seenHybridKeys.add(k);
      return true;
    });
  }

  const allDays = new Set<string>();
  const monthlyTokens = new Array<number>(12).fill(0);
  const hourlyPrompts = new Array<number>(24).fill(0);
  const sessionPromptCounts = new Map<string, number>();
  const globalHourMinutes = new Map<number, number>();
  const globalDailyTokens = new Map<string, number>();
  const allModels: Record<string, number> = {};
  const allModelLastSeen: Record<string, number> = {};
  const allModelProvScores = new Map<string, Partial<Record<ProviderId, number>>>();

  let politeCount = 0;
  let bugFixSessions = 0;
  let shipMoments = 0;

  const providerBuckets: Record<
    ProviderId,
    {
      prompts: number;
      tokens: number;
      uncachedTokens: number;
      cachedTokens: number;
      outputTokens: number;
      hourMinutes: Map<number, number>;
      dailyTokens: Map<string, number>;
      sittingMinutes: Map<string, number>;
      tokenSessions: Set<string>;
      allSessions: Set<string>;
      sessionPrompts: Map<string, number>;
      days: Set<string>;
      models: Record<string, number>;
      modelLastSeen: Record<string, number>;
      monthlyTokens: number[];
      hourlyPrompts: number[];
      sources: Set<string>;
      polite: number;
      bugs: number;
      ships: number;
    }
  > = {
    claude: createEmptyBucket(),
    openai: createEmptyBucket(),
    gemini: createEmptyBucket(),
    cursor: createEmptyBucket(),
  };

  for (const ev of activeEvents) {
    const dt = new Date(ev.timestampMs);
    if (Number.isNaN(dt.getTime())) continue;

    const dayKey = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    const monthIdx = dt.getMonth();
    const hourIdx = dt.getHours();
    const hourEpoch = Math.floor(ev.timestampMs / 3_600_000);

    const evUncached =
      ev.uncachedTokens ??
      Math.max(0, ev.tokens - (ev.cachedTokens ?? 0) - (ev.outputTokens ?? 0));
    const evCached = ev.cachedTokens ?? 0;
    const evOutput = ev.outputTokens ?? 0;
    const evMin = ev.minutesEstimate ?? (ev.prompts > 0 ? 1.5 : 0);

    allDays.add(dayKey);
    monthlyTokens[monthIdx] += ev.tokens;
    hourlyPrompts[hourIdx] += ev.prompts;
    globalDailyTokens.set(dayKey, (globalDailyTokens.get(dayKey) ?? 0) + ev.tokens);
    if (evMin > 0) {
      globalHourMinutes.set(
        hourEpoch,
        Math.min(60, (globalHourMinutes.get(hourEpoch) ?? 0) + evMin)
      );
    }

    const bucket = providerBuckets[ev.provider];
    const sittingKey = `${ev.sessionKey}:${dayKey}`;
    bucket.prompts += ev.prompts;
    bucket.tokens += ev.tokens;
    bucket.uncachedTokens += evUncached;
    bucket.cachedTokens += evCached;
    bucket.outputTokens += evOutput;
    if (evMin > 0) {
      bucket.hourMinutes.set(
        hourEpoch,
        Math.min(60, (bucket.hourMinutes.get(hourEpoch) ?? 0) + evMin)
      );
      bucket.sittingMinutes.set(
        sittingKey,
        Math.min(1440, (bucket.sittingMinutes.get(sittingKey) ?? 0) + evMin)
      );
    }
    bucket.allSessions.add(ev.sessionKey);
    if (ev.tokens > 0) {
      bucket.tokenSessions.add(ev.sessionKey);
    }
    bucket.days.add(dayKey);
    bucket.dailyTokens.set(dayKey, (bucket.dailyTokens.get(dayKey) ?? 0) + ev.tokens);
    bucket.monthlyTokens[monthIdx] += ev.tokens;
    bucket.hourlyPrompts[hourIdx] += ev.prompts;
    bucket.sources.add(ev.sourceLabel);

    const modelName = ev.model?.trim();
    if (modelName && ev.tokens > 0) {
      bucket.models[modelName] = (bucket.models[modelName] ?? 0) + ev.tokens;
      if (ev.timestampMs > (bucket.modelLastSeen[modelName] ?? 0)) {
        bucket.modelLastSeen[modelName] = ev.timestampMs;
      }
      allModels[modelName] = (allModels[modelName] ?? 0) + ev.tokens;
      if (ev.timestampMs > (allModelLastSeen[modelName] ?? 0)) {
        allModelLastSeen[modelName] = ev.timestampMs;
      }
      let scoreMap = allModelProvScores.get(modelName);
      if (!scoreMap) {
        scoreMap = {};
        allModelProvScores.set(modelName, scoreMap);
      }
      scoreMap[ev.provider] = (scoreMap[ev.provider] ?? 0) + ev.tokens;
    }

    const prevCount = sessionPromptCounts.get(sittingKey) ?? 0;
    sessionPromptCounts.set(sittingKey, prevCount + ev.prompts);

    const prevProvCount = bucket.sessionPrompts.get(sittingKey) ?? 0;
    bucket.sessionPrompts.set(sittingKey, prevProvCount + ev.prompts);

    const pHits = ev.politeHits ?? 0;
    const bHits = ev.bugFixHits ?? 0;
    const sHits = ev.shipHits ?? 0;
    politeCount += pHits;
    bugFixSessions += bHits;
    shipMoments += sHits;
    bucket.polite += pHits;
    bucket.bugs += bHits;
    bucket.ships += sHits;
  }

  let longestMarathonPrompts = 0;
  for (const count of sessionPromptCounts.values()) {
    if (count > longestMarathonPrompts) longestMarathonPrompts = count;
  }

  const providers = {} as Record<ProviderId, ProviderStats>;
  let totalTokens = 0;
  let totalUncachedTokens = 0;
  let totalCachedTokens = 0;
  let totalOutputTokens = 0;
  let totalPrompts = 0;
  let totalSessions = 0;

  let topProvider: ProviderId = 'openai';
  let topScore = -1;

  for (const pid of PROVIDER_ONLY_ORDER) {
    const base = DEMO_DATASET.providers[pid];
    const b = providerBuckets[pid];
    const activeDays = Array.from(b.days).sort();
    const longestStreak = computeLongestStreak(activeDays);
    const modelEntries = Object.entries(b.models).sort((a, z) => z[1] - a[1]);
    const topModel = modelEntries[0]?.[0] ?? base.topModel;
    const recentEntries = Object.entries(b.modelLastSeen).sort(
      (a, z) => z[1] - a[1] || (b.models[z[0]] ?? 0) - (b.models[a[0]] ?? 0)
    );
    const recentModel = recentEntries[0]?.[0] ?? topModel;
    const roundedTokens = Math.round(b.tokens);
    const roundedUncached = Math.round(b.uncachedTokens);
    const roundedCached = Math.round(b.cachedTokens);
    const roundedOutput = Math.round(b.outputTokens);
    const roundedPrompts = Math.round(b.prompts);
    const sessionsCount =
      b.tokenSessions.size > 0 ? b.tokenSessions.size : b.allSessions.size;

    let hourMinSum = 0;
    for (const m of b.hourMinutes.values()) {
      hourMinSum += m;
    }
    const roundedMinutes = Math.max(sessionsCount > 0 ? 1 : 0, Math.round(hourMinSum));

    let provPeakDay = 0;
    for (const dayTok of b.dailyTokens.values()) {
      if (dayTok > provPeakDay) provPeakDay = dayTok;
    }

    let maxSittingMin = 0;
    for (const sMin of b.sittingMinutes.values()) {
      if (sMin > maxSittingMin) maxSittingMin = sMin;
    }
    const sqlLongestMin = options.longestTaskMinutesByProvider?.[pid] ?? 0;
    const provLongestTask = sqlLongestMin > 0 ? sqlLongestMin : Math.round(maxSittingMin);

    const available = roundedPrompts > 0 || roundedTokens > 0 || sessionsCount > 0;
    const topPercentage = available ? estimatePercentile(roundedTokens, roundedPrompts) : 0;

    let provLongestMarathon = 0;
    for (const c of b.sessionPrompts.values()) {
      if (c > provLongestMarathon) provLongestMarathon = c;
    }

    const provPeakMonth = findPeakIndex(b.monthlyTokens);
    const provChrono = classifyChronotype(b.hourlyPrompts);

    totalTokens += roundedTokens;
    totalUncachedTokens += roundedUncached;
    totalCachedTokens += roundedCached;
    totalOutputTokens += roundedOutput;
    totalPrompts += roundedPrompts;
    totalSessions += sessionsCount;

    const providerScore = roundedTokens + sessionsCount * 25_000 + roundedPrompts * 1500;
    if (available && providerScore > topScore) {
      topScore = providerScore;
      topProvider = pid;
    }

    let quirkLabel = base.quirkLabel;
    if (available) {
      quirkLabel =
        recentModel && recentModel !== topModel
          ? `${sessionsCount.toLocaleString('en-US')} sessions across ${activeDays.length} active days · top volume ${topModel} · latest ${recentModel}.`
          : `${sessionsCount.toLocaleString('en-US')} sessions across ${activeDays.length} active days · led by ${topModel}.`;
    } else {
      quirkLabel = `No local logs or exports found for ${base.displayName} yet.`;
    }

    providers[pid] = {
      id: pid,
      displayName: base.displayName,
      wordmark: base.wordmark,
      mascotName: base.mascotName,
      mascotTitle: base.mascotTitle,
      prompts: roundedPrompts,
      sessions: sessionsCount,
      tokens: roundedTokens,
      uncachedTokens: roundedUncached,
      cachedTokens: roundedCached,
      outputTokens: roundedOutput,
      minutes: roundedMinutes,
      activeDays,
      longestStreak,
      peakDayTokens: Math.round(provPeakDay),
      longestTaskMinutes: provLongestTask,
      topModel,
      recentModel,
      models: b.models,
      modelLastSeen: b.modelLastSeen,
      monthlyTokens: b.monthlyTokens,
      hourlyPrompts: b.hourlyPrompts,
      peakMonthIndex: provPeakMonth,
      peakHour: provChrono.peakHour,
      chronotypeTitle: provChrono.title,
      chronotypeDescription: provChrono.description,
      quirks: {
        politeCount: b.polite,
        bugFixSessions: b.bugs,
        shipMoments: b.ships,
        longestMarathonPrompts: Math.max(available ? 1 : 0, provLongestMarathon),
        longestMarathonTitle: `Peak ${base.displayName} session`,
      },
      topPercentage: available ? topPercentage : 25,
      headline: available
        ? `Top ${topPercentage}% builder on ${base.displayName}!`
        : `No ${base.displayName} sessions logged yet`,
      quirkLabel,
      sources: Array.from(b.sources),
      available,
    };
  }

  let totalHourMin = 0;
  for (const m of globalHourMinutes.values()) {
    totalHourMin += m;
  }
  const totalMinutes = Math.max(totalSessions > 0 ? 1 : 0, Math.round(totalHourMin));

  let peakDayTokens = 0;
  for (const dayTok of globalDailyTokens.values()) {
    if (dayTok > peakDayTokens) peakDayTokens = dayTok;
  }
  peakDayTokens = Math.round(peakDayTokens);

  let longestTaskMinutes = 0;
  for (const pid of PROVIDER_ONLY_ORDER) {
    if (providers[pid].longestTaskMinutes > longestTaskMinutes) {
      longestTaskMinutes = providers[pid].longestTaskMinutes;
    }
  }

  let longestStreak = computeLongestStreak(allDays);
  const sourcesSummary = Array.from(new Set(activeEvents.map((e) => e.sourceLabel)));

  // Optional user-supplied Cloud / Account Profile Overrides (2026 full-year view only)
  if (options.cloudOverrides?.enabled && timeScope === '2026') {
    const codexProv = providers.openai;
    const overrideTokens = parseCompactTokenInput(options.cloudOverrides.codexLifetimeTokensText);
    const overridePeakDay = parseCompactTokenInput(options.cloudOverrides.codexPeakDayTokensText);
    const overrideTaskMin = parseDurationToMinutes(options.cloudOverrides.codexLongestTaskText);
    const overrideStreak = Math.round(
      Number(options.cloudOverrides.codexLongestStreakDaysText) || 0
    );
    let cloudApplied = false;

    if (overrideTokens > codexProv.tokens) {
      const delta = overrideTokens - codexProv.tokens;
      const cachedRatio = codexProv.tokens > 0 ? codexProv.cachedTokens / codexProv.tokens : 0.96;
      const outputRatio = codexProv.tokens > 0 ? codexProv.outputTokens / codexProv.tokens : 0.003;
      const deltaCached = Math.round(delta * cachedRatio);
      const deltaOutput = Math.round(delta * outputRatio);
      const deltaUncached = Math.max(0, delta - deltaCached - deltaOutput);

      codexProv.tokens = overrideTokens;
      codexProv.cachedTokens += deltaCached;
      codexProv.outputTokens += deltaOutput;
      codexProv.uncachedTokens += deltaUncached;
      const cloudModelKey = 'Codex Cloud (synced)';
      codexProv.models[cloudModelKey] = (codexProv.models[cloudModelKey] ?? 0) + delta;
      allModels[cloudModelKey] = (allModels[cloudModelKey] ?? 0) + delta;
      const prevCloudScores = allModelProvScores.get(cloudModelKey) ?? {};
      prevCloudScores.openai = (prevCloudScores.openai ?? 0) + delta;
      allModelProvScores.set(cloudModelKey, prevCloudScores);
      totalTokens += delta;
      totalCachedTokens += deltaCached;
      totalOutputTokens += deltaOutput;
      totalUncachedTokens += deltaUncached;
      cloudApplied = true;
    }

    if (overridePeakDay > codexProv.peakDayTokens) {
      codexProv.peakDayTokens = overridePeakDay;
      if (overridePeakDay > peakDayTokens) peakDayTokens = overridePeakDay;
      cloudApplied = true;
    }

    if (overrideTaskMin > codexProv.longestTaskMinutes) {
      codexProv.longestTaskMinutes = overrideTaskMin;
      if (overrideTaskMin > longestTaskMinutes) longestTaskMinutes = overrideTaskMin;
      cloudApplied = true;
    }

    if (overrideStreak > codexProv.longestStreak) {
      codexProv.longestStreak = overrideStreak;
      if (overrideStreak > longestStreak) longestStreak = overrideStreak;
      cloudApplied = true;
    }

    if (cloudApplied) {
      codexProv.available = true;
      if (!codexProv.sources.includes('Codex Cloud Profile')) {
        codexProv.sources.push('Codex Cloud Profile');
      }
      if (!sourcesSummary.includes('Codex Cloud Profile')) {
        sourcesSummary.push('Codex Cloud Profile');
      }
      let bestScore = -1;
      for (const pid of PROVIDER_ONLY_ORDER) {
        const ps = providers[pid];
        const score = ps.tokens + ps.sessions * 25_000 + ps.prompts * 1500;
        if (ps.available && score > bestScore) {
          bestScore = score;
          topProvider = pid;
        }
      }
      codexProv.topPercentage = estimatePercentile(codexProv.tokens, codexProv.prompts);
      codexProv.headline = `Top ${codexProv.topPercentage}% builder on ${codexProv.displayName}!`;
    }
  }

  const allModelProviders: Record<string, ProviderId> = {};
  for (const [modelName, scoreMap] of allModelProvScores.entries()) {
    let bestPid: ProviderId = 'openai';
    let bestTok = -1;
    for (const pid of PROVIDER_ONLY_ORDER) {
      const tok = scoreMap[pid] ?? 0;
      if (tok > bestTok) {
        bestTok = tok;
        bestPid = pid;
      }
    }
    allModelProviders[modelName] = bestPid;
  }

  const peakMonthIndex = findPeakIndex(monthlyTokens);
  const chronotype = classifyChronotype(hourlyPrompts);
  const topPercentage = estimatePercentile(totalTokens, totalPrompts);

  return {
    year: targetYear,
    timeScope,
    isDemo: false,
    dataMode: options.dataMode,
    windowLabel: derivedWindowLabel,
    scannedAt: new Date().toISOString(),
    handle: options.handle ?? '',
    totalTokens,
    totalUncachedTokens,
    totalCachedTokens,
    totalOutputTokens,
    totalPrompts,
    totalSessions,
    totalMinutes,
    activeDaysCount: allDays.size,
    longestStreak,
    peakDayTokens,
    longestTaskMinutes,
    topPercentage,
    topProvider,
    headlineOverride: options.headlineOverride ?? null,
    chronotypeTitle: chronotype.title,
    chronotypeDescription: chronotype.description,
    peakHour: chronotype.peakHour,
    peakMonthIndex,
    monthlyTokens,
    hourlyPrompts,
    quirks: {
      politeCount,
      bugFixSessions,
      shipMoments,
      longestMarathonPrompts: Math.max(1, longestMarathonPrompts),
      longestMarathonTitle: 'Peak single-session marathon',
    },
    providers,
    allModels,
    allModelLastSeen,
    allModelProviders,
    sourcesSummary,
    remoteHints: options.remoteHints ?? [],
  };
}

function createEmptyBucket() {
  return {
    prompts: 0,
    tokens: 0,
    uncachedTokens: 0,
    cachedTokens: 0,
    outputTokens: 0,
    hourMinutes: new Map<number, number>(),
    dailyTokens: new Map<string, number>(),
    sittingMinutes: new Map<string, number>(),
    tokenSessions: new Set<string>(),
    allSessions: new Set<string>(),
    sessionPrompts: new Map<string, number>(),
    days: new Set<string>(),
    models: {} as Record<string, number>,
    modelLastSeen: {} as Record<string, number>,
    monthlyTokens: new Array<number>(12).fill(0),
    hourlyPrompts: new Array<number>(24).fill(0),
    sources: new Set<string>(),
    polite: 0,
    bugs: 0,
    ships: 0,
  };
}
