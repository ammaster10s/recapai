import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import zlib from 'node:zlib';
import { spawn } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import type {
  CodexCloudSyncData,
  CodexCloudUsageBucket,
  LocalScanResult,
  ParsedEventRecord,
  ProviderId,
} from '../src/types/recap.ts';

const POLITE_RE = /\b(please|thanks|thank you|appreciate)\b/i;
const BUG_RE = /\b(fix|bug|error|debug|broken|failing|traceback|crash|issue)\b/i;
const SHIP_RE = /\b(ship|deploy|build|release|launch|publish|commit|merge)\b/i;

const UUID_TAIL_RE = /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

interface ZstCacheEntry {
  size: number;
  mtimeMs: number;
  events: ParsedEventRecord[];
}

type ZstCacheMap = Record<string, ZstCacheEntry>;

function extractQuirkCounts(text: string): { politeHits: number; bugFixHits: number; shipHits: number } {
  if (!text) return { politeHits: 0, bugFixHits: 0, shipHits: 0 };
  return {
    politeHits: POLITE_RE.test(text) ? 1 : 0,
    bugFixHits: BUG_RE.test(text) ? 1 : 0,
    shipHits: SHIP_RE.test(text) ? 1 : 0,
  };
}

function normalizeTimestampMs(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    return raw > 1e12 ? raw : raw * 1000;
  }
  if (typeof raw === 'string' && raw.trim().length > 0) {
    const parsed = Date.parse(raw);
    if (!Number.isNaN(parsed) && parsed > 0) {
      return parsed;
    }
    const numeric = Number(raw);
    if (Number.isFinite(numeric) && numeric > 0) {
      return numeric > 1e12 ? numeric : numeric * 1000;
    }
  }
  return null;
}

function collectFiles(rootDir: string, predicate: (filePath: string) => boolean, maxFiles = 4000): string[] {
  const results: string[] = [];
  if (!fs.existsSync(rootDir)) {
    return results;
  }
  const stack = [rootDir];
  while (stack.length > 0 && results.length < maxFiles) {
    const current = stack.pop();
    if (!current) continue;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === 'node_modules' || entry.name === '.git') continue;
        stack.push(fullPath);
      } else if (entry.isFile() && predicate(fullPath)) {
        results.push(fullPath);
        if (results.length >= maxFiles) break;
      }
    }
  }
  return results;
}

function textLengthFromContent(content: unknown): { len: number; sample: string } {
  if (typeof content === 'string') {
    return { len: content.length, sample: content.slice(0, 800) };
  }
  if (Array.isArray(content)) {
    let totalLen = 0;
    let combined = '';
    for (const part of content) {
      if (typeof part === 'string') {
        totalLen += part.length;
        if (combined.length < 800) combined += ` ${part.slice(0, 400)}`;
      } else if (part && typeof part === 'object') {
        const record = part as Record<string, unknown>;
        const txt =
          typeof record.text === 'string'
            ? record.text
            : typeof record.content === 'string'
              ? record.content
              : '';
        totalLen += txt.length;
        if (combined.length < 800 && txt) combined += ` ${txt.slice(0, 400)}`;
      }
    }
    return { len: totalLen, sample: combined };
  }
  return { len: 0, sample: '' };
}

function iterateBufferLines(buf: Buffer, onLine: (line: string) => void): void {
  let start = 0;
  const maxLineBytes = 512 * 1024; // skip giant base64 image lines safely
  for (let i = 0; i < buf.length; i++) {
    if (buf[i] === 0x0a) {
      const len = i - start;
      if (len > 2 && len <= maxLineBytes) {
        onLine(buf.toString('utf8', start, i));
      }
      start = i + 1;
    }
  }
  if (start < buf.length && buf.length - start <= maxLineBytes) {
    onLine(buf.toString('utf8', start));
  }
}

function compactSessionEvents(rawEvents: ParsedEventRecord[]): ParsedEventRecord[] {
  const buckets = new Map<string, ParsedEventRecord>();
  for (const ev of rawEvents) {
    const dt = new Date(ev.timestampMs);
    if (Number.isNaN(dt.getTime())) continue;
    const hourSlot = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}T${String(dt.getHours()).padStart(2, '0')}`;
    const modelKey = ev.model ?? '';
    const key = `${ev.provider}|${ev.sessionKey}|${hourSlot}|${modelKey}|${ev.sourceLabel}`;
    const existing = buckets.get(key);
    const evUncached =
      ev.uncachedTokens ??
      Math.max(0, ev.tokens - (ev.cachedTokens ?? 0) - (ev.outputTokens ?? 0));
    const evCached = ev.cachedTokens ?? 0;
    const evOutput = ev.outputTokens ?? 0;
    if (!existing) {
      buckets.set(key, {
        provider: ev.provider,
        timestampMs: ev.timestampMs,
        tokens: ev.tokens,
        uncachedTokens: evUncached,
        cachedTokens: evCached,
        outputTokens: evOutput,
        prompts: ev.prompts,
        sessionKey: ev.sessionKey,
        model: ev.model,
        minutesEstimate: Math.min(60, ev.minutesEstimate ?? 0),
        politeHits: ev.politeHits ?? 0,
        bugFixHits: ev.bugFixHits ?? 0,
        shipHits: ev.shipHits ?? 0,
        sourceLabel: ev.sourceLabel,
      });
    } else {
      existing.tokens += ev.tokens;
      existing.uncachedTokens = (existing.uncachedTokens ?? 0) + evUncached;
      existing.cachedTokens = (existing.cachedTokens ?? 0) + evCached;
      existing.outputTokens = (existing.outputTokens ?? 0) + evOutput;
      existing.prompts += ev.prompts;
      existing.minutesEstimate = Math.min(60, (existing.minutesEstimate ?? 0) + (ev.minutesEstimate ?? 0));
      existing.politeHits = (existing.politeHits ?? 0) + (ev.politeHits ?? 0);
      existing.bugFixHits = (existing.bugFixHits ?? 0) + (ev.bugFixHits ?? 0);
      existing.shipHits = (existing.shipHits ?? 0) + (ev.shipHits ?? 0);
    }
  }
  return Array.from(buckets.values());
}

interface T3UsageScanCache {
  files: Record<string, { s?: number; m?: number; p?: string; r?: unknown[][] }>;
  models: string[];
}

function findT3CacheCandidates(homeDir: string, prefixRe: RegExp, fallbackFile: string): string[] {
  const userDataDir = path.join(homeDir, '.t3', 'userdata');
  const candidates: string[] = [];
  if (fs.existsSync(userDataDir)) {
    try {
      const matched = fs
        .readdirSync(userDataDir)
        .filter((name) => prefixRe.test(name))
        .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
      for (const name of matched) {
        candidates.push(path.join(userDataDir, name));
      }
    } catch {
      // fall through to deterministic fallback path
    }
  }
  const fallbackPath = path.join(userDataDir, fallbackFile);
  if (!candidates.includes(fallbackPath) && fs.existsSync(fallbackPath)) {
    candidates.push(fallbackPath);
  }
  return candidates;
}

function loadT3UsageScanCache(homeDir: string): T3UsageScanCache | null {
  const candidates = findT3CacheCandidates(
    homeDir,
    /^usage-scan-cache.*\.json$/i,
    'usage-scan-cache-v18.json'
  );
  for (const cachePath of candidates) {
    try {
      const parsed = JSON.parse(fs.readFileSync(cachePath, 'utf8')) as {
        files?: Record<string, { s?: number; m?: number; p?: string; r?: unknown[][] }>;
        models?: string[];
      };
      if (parsed && parsed.files && Array.isArray(parsed.models)) {
        return { files: parsed.files, models: parsed.models };
      }
    } catch {
      // ignore malformed cache and try older candidate
    }
  }
  return null;
}

function getLocalCacheFilePath(fileName: string): string {
  const cacheDir = path.resolve(process.cwd(), 'node_modules', '.cache');
  try {
    fs.mkdirSync(cacheDir, { recursive: true });
    return path.join(cacheDir, fileName);
  } catch {
    return path.join(os.tmpdir(), fileName);
  }
}

function loadCachedCloudSync(): CodexCloudSyncData | null {
  const p = getLocalCacheFilePath('recapai-cloud-cache-v1.json');
  if (!fs.existsSync(p)) return null;
  try {
    const parsed = JSON.parse(fs.readFileSync(p, 'utf8')) as Partial<CodexCloudSyncData>;
    if (
      parsed &&
      typeof parsed.lifetimeTokens === 'number' &&
      Array.isArray(parsed.dailyUsageBuckets)
    ) {
      return parsed as CodexCloudSyncData;
    }
  } catch {
    // ignore malformed cache
  }
  return null;
}

function saveCachedCloudSync(data: CodexCloudSyncData): void {
  try {
    fs.writeFileSync(
      getLocalCacheFilePath('recapai-cloud-cache-v1.json'),
      JSON.stringify(data),
      'utf8'
    );
  } catch {
    // non-fatal
  }
}

function loadZstCache(): ZstCacheMap {
  const p = getLocalCacheFilePath('recapai-zst-cache-v7.json');
  if (!fs.existsSync(p)) return {};
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8')) as ZstCacheMap;
  } catch {
    return {};
  }
}

function saveZstCache(cache: ZstCacheMap): void {
  try {
    fs.writeFileSync(getLocalCacheFilePath('recapai-zst-cache-v7.json'), JSON.stringify(cache), 'utf8');
  } catch {
    // non-fatal
  }
}

function extractCodexUuid(filePath: string): string {
  const stem = path.basename(filePath).replace(/\.jsonl(\.zst)?$/i, '');
  const match = UUID_TAIL_RE.exec(stem);
  return match ? match[1].toLowerCase() : stem;
}

function scanClaudeLogs(
  homeDir: string,
  t3Cache: T3UsageScanCache | null
): { events: ParsedEventRecord[]; sources: string[]; warning?: string } {
  const claudeDir = path.join(homeDir, '.claude');
  const events: ParsedEventRecord[] = [];
  const sources = new Set<string>();
  const coveredSessionIds = new Set<string>();
  const seenTokenKeys = new Set<string>();

  if (fs.existsSync(claudeDir)) {
    const projectsDir = path.join(claudeDir, 'projects');
    const jsonlFiles = collectFiles(
      projectsDir,
      (f) => f.endsWith('.jsonl') && !path.basename(f).startsWith('agent-'),
      1500
    );

    if (jsonlFiles.length > 0) {
      sources.add('~/.claude/projects');
    }

    for (const filePath of jsonlFiles) {
      const baseUuid = path.basename(filePath, '.jsonl').toLowerCase();
      coveredSessionIds.add(baseUuid);
      const sessionKey = `claude:${baseUuid}`;
      const t3Entry = t3Cache?.files[filePath];
      const hasT3Tokens = Boolean(t3Entry && Array.isArray(t3Entry.r) && t3Entry.r.length > 0);
      const activeSlots = new Set<number>();

      if (hasT3Tokens && t3Entry?.r) {
        for (const row of t3Entry.r) {
          const ts = Number(row[0] ?? 0);
          if (!ts) continue;
          const uncachedIn = Number(row[3] ?? 0) || 0;
          const cacheRead = Number(row[4] ?? 0) || 0;
          const cacheWrite = Number(row[5] ?? 0) || 0;
          const outTok = Number(row[6] ?? 0) || 0;
          const uncachedTotal = uncachedIn + cacheWrite;
          const processed = uncachedTotal + cacheRead + outTok;
          if (processed <= 0) continue;

          const dedupId =
            typeof row[8] === 'string' && row[8].length > 0
              ? row[8]
              : `${Math.floor(ts / 1000)}|${uncachedTotal}|${cacheRead}|${outTok}`;
          if (seenTokenKeys.has(dedupId)) continue;
          seenTokenKeys.add(dedupId);

          const modelIdx = Number(row[1] ?? -1);
          const modelName =
            t3Cache && modelIdx >= 0 && modelIdx < t3Cache.models.length
              ? t3Cache.models[modelIdx]
              : 'claude-sonnet-4-6';

          const slot = Math.floor(ts / 180_000);
          const slotMin = activeSlots.has(slot) ? 0 : 3;
          activeSlots.add(slot);

          events.push({
            provider: 'claude',
            timestampMs: ts,
            tokens: processed,
            uncachedTokens: uncachedTotal,
            cachedTokens: cacheRead,
            outputTokens: outTok,
            prompts: 0,
            sessionKey,
            model: modelName,
            minutesEstimate: slotMin,
            sourceLabel: '~/.claude/projects',
          });
        }
      }

      let buf: Buffer;
      try {
        buf = fs.readFileSync(filePath);
      } catch {
        continue;
      }

      const streamMsgBest = new Map<string, ParsedEventRecord>();
      const unkeyedTokenEvents: ParsedEventRecord[] = [];

      iterateBufferLines(buf, (line) => {
        if (!line.trim()) return;
        let parsed: Record<string, unknown>;
        try {
          parsed = JSON.parse(line) as Record<string, unknown>;
        } catch {
          return;
        }
        const ts = normalizeTimestampMs(parsed.timestamp ?? parsed.createdAt ?? parsed.ts);
        if (!ts) return;

        if (typeof parsed.sessionId === 'string') {
          coveredSessionIds.add(parsed.sessionId.toLowerCase());
        }

        const msg = (
          parsed.message && typeof parsed.message === 'object' ? parsed.message : parsed
        ) as Record<string, unknown>;
        const role = String(msg.role ?? parsed.type ?? '').toLowerCase();
        const isUserTurn = role === 'user' || parsed.type === 'user';
        const effectiveSessionKey =
          typeof parsed.sessionId === 'string'
            ? `claude:${parsed.sessionId.toLowerCase()}`
            : sessionKey;

        if (isUserTurn) {
          const { sample } = textLengthFromContent(msg.content);
          const quirks = extractQuirkCounts(sample);
          const slot = Math.floor(ts / 180_000);
          const slotMin = activeSlots.has(slot) ? 0 : 3;
          activeSlots.add(slot);

          events.push({
            provider: 'claude',
            timestampMs: ts,
            tokens: 0,
            uncachedTokens: 0,
            cachedTokens: 0,
            outputTokens: 0,
            prompts: 1,
            sessionKey: effectiveSessionKey,
            model: typeof msg.model === 'string' ? msg.model : undefined,
            minutesEstimate: slotMin,
            ...quirks,
            sourceLabel: '~/.claude/projects',
          });
          return;
        }

        if (hasT3Tokens) return;

        const usage = (
          msg.usage && typeof msg.usage === 'object' ? msg.usage : parsed.usage
        ) as Record<string, unknown> | undefined;
        if (!usage) return;

        const uncachedInput = Number(usage.input_tokens ?? 0) || 0;
        const outputTokens = Number(usage.output_tokens ?? 0) || 0;
        const cacheRead = Number(usage.cache_read_input_tokens ?? 0) || 0;
        const cacheCreate = Number(usage.cache_creation_input_tokens ?? 0) || 0;
        const uncachedTotal = uncachedInput + cacheCreate;
        const processedTokens = uncachedTotal + cacheRead + outputTokens;
        if (processedTokens <= 0) return;

        const msgIdPart = typeof msg.id === 'string' ? msg.id : '';
        const reqIdPart = typeof parsed.requestId === 'string' ? parsed.requestId : '';
        const dedupId =
          msgIdPart && reqIdPart
            ? `${msgIdPart}:${reqIdPart}`
            : msgIdPart || reqIdPart;

        const candidate: ParsedEventRecord = {
          provider: 'claude',
          timestampMs: ts,
          tokens: processedTokens,
          uncachedTokens: uncachedTotal,
          cachedTokens: cacheRead,
          outputTokens,
          prompts: 0,
          sessionKey: effectiveSessionKey,
          model:
            typeof msg.model === 'string' && msg.model.trim()
              ? msg.model.trim()
              : 'claude-sonnet-4-6',
          minutesEstimate: 0,
          sourceLabel: '~/.claude/projects',
        };

        if (dedupId) {
          const prev = streamMsgBest.get(dedupId);
          if (!prev || candidate.tokens >= prev.tokens) {
            streamMsgBest.set(dedupId, candidate);
          }
        } else {
          unkeyedTokenEvents.push(candidate);
        }
      });

      if (!hasT3Tokens) {
        for (const [dedupId, ev] of streamMsgBest.entries()) {
          if (seenTokenKeys.has(dedupId)) continue;
          seenTokenKeys.add(dedupId);
          const slot = Math.floor(ev.timestampMs / 180_000);
          const slotMin = activeSlots.has(slot) ? 0 : 3;
          activeSlots.add(slot);
          events.push({ ...ev, minutesEstimate: slotMin });
        }
        for (const ev of unkeyedTokenEvents) {
          const sig = `${Math.floor(ev.timestampMs / 1000)}|${ev.uncachedTokens ?? 0}|${ev.cachedTokens ?? 0}|${ev.outputTokens ?? 0}`;
          if (seenTokenKeys.has(sig)) continue;
          seenTokenKeys.add(sig);
          const slot = Math.floor(ev.timestampMs / 180_000);
          const slotMin = activeSlots.has(slot) ? 0 : 3;
          activeSlots.add(slot);
          events.push({ ...ev, minutesEstimate: slotMin });
        }
      }
    }

    // Always merge ~/.claude/history.jsonl for earlier sessions cleaned up from projects/
    const historyPath = path.join(claudeDir, 'history.jsonl');
    if (fs.existsSync(historyPath)) {
      try {
        const lines = fs.readFileSync(historyPath, 'utf8').split('\n');
        let addedHistory = false;
        for (const line of lines) {
          if (!line.trim()) continue;
          const row = JSON.parse(line) as Record<string, unknown>;
          const ts = normalizeTimestampMs(row.timestamp ?? row.ts);
          if (!ts) continue;
          const rawSid = String(row.sessionId ?? row.project ?? 'history').toLowerCase();
          if (coveredSessionIds.has(rawSid)) continue;
          const display = typeof row.display === 'string' ? row.display : '';
          addedHistory = true;
          const estTok = Math.max(320, Math.round(display.length / 3) + 640);
          events.push({
            provider: 'claude',
            timestampMs: ts,
            tokens: estTok,
            uncachedTokens: estTok,
            cachedTokens: 0,
            outputTokens: 0,
            prompts: 1,
            sessionKey: `claude:${rawSid}`,
            model: 'claude-sonnet-4-6',
            minutesEstimate: 1.8,
            ...extractQuirkCounts(display),
            sourceLabel: '~/.claude/history.jsonl',
          });
        }
        if (addedHistory) {
          sources.add('~/.claude/history.jsonl');
        }
      } catch {
        // non-fatal
      }
    }

    const statsCachePath = path.join(claudeDir, 'stats-cache.json');
    if (events.length === 0 && fs.existsSync(statsCachePath)) {
      try {
        const cache = JSON.parse(fs.readFileSync(statsCachePath, 'utf8')) as Record<string, unknown>;
        const daily = Array.isArray(cache.dailyActivity) ? (cache.dailyActivity as Array<Record<string, unknown>>) : [];
        if (daily.length > 0) sources.add('~/.claude/stats-cache.json');
        for (const day of daily) {
          const ts = normalizeTimestampMs(day.date);
          if (!ts) continue;
          const msgCount = Number(day.messageCount ?? 0) || 0;
          const sessionCount = Number(day.sessionCount ?? 1) || 1;
          events.push({
            provider: 'claude',
            timestampMs: ts,
            tokens: msgCount * 1040,
            uncachedTokens: msgCount * 420,
            cachedTokens: msgCount * 620,
            outputTokens: 0,
            prompts: Math.max(1, Math.round(msgCount / 2)),
            sessionKey: `claude-cache:${String(day.date)}:${sessionCount}`,
            model: 'claude-sonnet-4-6',
            minutesEstimate: msgCount * 1.4,
            sourceLabel: '~/.claude/stats-cache.json',
          });
        }
      } catch {
        return { events: compactSessionEvents(events), sources: Array.from(sources), warning: 'Could not parse ~/.claude/stats-cache.json' };
      }
    }
  }

  return { events: compactSessionEvents(events), sources: Array.from(sources) };
}

function parseCodexRolloutBuffer(
  buf: Buffer,
  sessionKey: string,
  sourceLabel: string,
  defaultModel: string,
  isSubagent: boolean
): ParsedEventRecord[] {
  const fileEvents: ParsedEventRecord[] = [];
  let lastTs = 0;
  let prevTotalTokens = -1;
  let prevInput = 0;
  let prevCached = 0;
  let prevOutput = 0;
  let latestModel = defaultModel || 'gpt-6.2-sol';

  iterateBufferLines(buf, (line) => {
    if (
      !line.includes('"turn_context"') &&
      !line.includes('"token_count"') &&
      !line.includes('"user_message"') &&
      !line.includes('"model"')
    ) {
      return;
    }
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(line) as Record<string, unknown>;
    } catch {
      return;
    }
    const ts = normalizeTimestampMs(parsed.timestamp ?? parsed.ts) ?? lastTs;
    if (ts > 0) lastTs = ts;

    const payload = (
      parsed.payload && typeof parsed.payload === 'object' ? parsed.payload : {}
    ) as Record<string, unknown>;

    if (
      parsed.type === 'turn_context' &&
      typeof payload.model === 'string' &&
      payload.model.trim()
    ) {
      latestModel = payload.model.trim();
    } else if (typeof payload.model === 'string' && payload.model.trim()) {
      latestModel = payload.model.trim();
    } else if (typeof parsed.model === 'string' && parsed.model.trim()) {
      latestModel = parsed.model.trim();
    }

    if (
      parsed.type === 'event_msg' &&
      payload.type === 'user_message' &&
      !isSubagent &&
      lastTs > 0
    ) {
      const { sample } = textLengthFromContent(payload.message ?? payload.content ?? '');
      const quirks = extractQuirkCounts(sample);
      fileEvents.push({
        provider: 'openai',
        timestampMs: lastTs,
        tokens: 0,
        uncachedTokens: 0,
        cachedTokens: 0,
        outputTokens: 0,
        prompts: 1,
        sessionKey,
        model: latestModel,
        minutesEstimate: 0,
        ...quirks,
        sourceLabel,
      });
    }

    if (payload.type === 'token_count' && lastTs > 0) {
      const info = (
        payload.info && typeof payload.info === 'object' ? payload.info : undefined
      ) as Record<string, unknown> | undefined;
      const totalUsage = (info?.total_token_usage ?? payload.usage) as
        | Record<string, unknown>
        | undefined;
      const curTotal = Number(totalUsage?.total_tokens ?? 0) || 0;
      if (curTotal > 0 && curTotal === prevTotalTokens) {
        return;
      }
      if (curTotal > 0) {
        prevTotalTokens = curTotal;
      }

      const lastUsage = info?.last_token_usage as Record<string, unknown> | undefined;
      let uncachedTotal = 0;
      let cac = 0;
      let out = 0;

      if (lastUsage && typeof lastUsage === 'object') {
        // In OpenAI Codex, input_tokens includes cached_input_tokens.
        const inp = Number(lastUsage.input_tokens ?? 0) || 0;
        cac = Number(lastUsage.cached_input_tokens ?? 0) || 0;
        const cw = Number(lastUsage.cache_write_input_tokens ?? 0) || 0;
        out = Number(lastUsage.output_tokens ?? 0) || 0;
        const uncached = Math.max(0, inp - cac);
        uncachedTotal = uncached + cw;
      } else if (totalUsage) {
        const inp = Number(totalUsage.input_tokens ?? 0) || 0;
        const totCac = Number(totalUsage.cached_input_tokens ?? 0) || 0;
        const totOut = Number(totalUsage.output_tokens ?? 0) || 0;
        const cw = Number(totalUsage.cache_write_input_tokens ?? 0) || 0;
        // Strict monotonic delta only; never re-add full counter on dips.
        if (inp >= prevInput && totCac >= prevCached && totOut >= prevOutput) {
          const dIn = inp - prevInput;
          cac = totCac - prevCached;
          out = totOut - prevOutput;
          const uncached = Math.max(0, dIn - cac);
          uncachedTotal = uncached + cw;
          prevInput = inp;
          prevCached = totCac;
          prevOutput = totOut;
        }
      }

      const processed = uncachedTotal + cac + out;
      if (processed > 0) {
        fileEvents.push({
          provider: 'openai',
          timestampMs: lastTs,
          tokens: processed,
          uncachedTokens: uncachedTotal,
          cachedTokens: cac,
          outputTokens: out,
          prompts: 0,
          sessionKey,
          model: latestModel,
          minutesEstimate: 0,
          sourceLabel,
        });
      }
    }
  });

  return fileEvents;
}

function scanCodexLogs(
  homeDir: string,
  t3Cache: T3UsageScanCache | null
): {
  events: ParsedEventRecord[];
  sources: string[];
  longestTaskMinutes: number;
  remoteHints: string[];
  warning?: string;
} {
  const codexDirs: Array<{ dirPath: string; homeLabel: string }> = [];
  const defaultCodexDir = path.join(homeDir, '.codex');
  if (fs.existsSync(defaultCodexDir)) {
    codexDirs.push({ dirPath: defaultCodexDir, homeLabel: '~/.codex' });
  }
  try {
    for (const entry of fs.readdirSync(homeDir, { withFileTypes: true })) {
      if (!entry.isDirectory() || !entry.name.startsWith('.codex-')) continue;
      const altPath = path.join(homeDir, entry.name);
      if (
        fs.existsSync(path.join(altPath, 'sessions')) ||
        fs.existsSync(path.join(altPath, 'archived_sessions'))
      ) {
        codexDirs.push({ dirPath: altPath, homeLabel: `~/${entry.name}` });
      }
    }
  } catch {
    // non-fatal
  }

  if (codexDirs.length === 0) {
    return { events: [], sources: [], longestTaskMinutes: 0, remoteHints: [] };
  }

  const events: ParsedEventRecord[] = [];
  const sources = new Set<string>();
  const coveredUuids = new Set<string>();
  const seenTurnSigs = new Set<string>();
  const zstCache = loadZstCache();
  let zstCacheDirty = false;
  let longestTaskMinutes = 0;

  for (const { dirPath: codexDir, homeLabel } of codexDirs) {
    const activeFiles = collectFiles(
      path.join(codexDir, 'sessions'),
      (f) => f.endsWith('.jsonl') || f.endsWith('.jsonl.zst'),
      2500
    );
    const archivedFiles = collectFiles(
      path.join(codexDir, 'archived_sessions'),
      (f) => f.endsWith('.jsonl') || f.endsWith('.jsonl.zst'),
      2500
    );

    const sessionsLabel = `${homeLabel}/sessions`;
    const archivedLabel = `${homeLabel}/archived_sessions`;
    const historyLabel = `${homeLabel}/history.jsonl`;

    if (activeFiles.length > 0) sources.add(sessionsLabel);
    if (archivedFiles.length > 0) sources.add(archivedLabel);

    const activeUuids = new Set(activeFiles.map((fp) => extractCodexUuid(fp)));

    const threadModelMap = new Map<string, string>();
    const subagentThreadIds = new Set<string>();
    const stateDbPath = path.join(codexDir, 'state_5.sqlite');
    if (fs.existsSync(stateDbPath)) {
      let db: DatabaseSync | null = null;
      try {
        db = new DatabaseSync(stateDbPath, { open: true, readOnly: true });
        const rows = db.prepare('SELECT id, model, source FROM threads').all() as Array<{
          id?: string;
          model?: string;
          source?: string;
        }>;
        for (const r of rows) {
          const tid = typeof r.id === 'string' ? r.id.toLowerCase() : '';
          if (!tid) continue;
          if (typeof r.model === 'string' && r.model.trim()) {
            threadModelMap.set(tid, r.model.trim());
          }
          if (typeof r.source === 'string' && r.source.startsWith('{"subagent":')) {
            subagentThreadIds.add(tid);
          }
        }
      } catch {
        // non-fatal
      } finally {
        try {
          db?.close();
        } catch {
          // ignore
        }
      }
    }

    const turnsByUuid = new Map<string, number[]>();
    const threadUuidsInHistoryDb = new Set<string>();
    const turnHistoryDbPath = path.join(codexDir, 'thread_history_1.sqlite');
    if (fs.existsSync(turnHistoryDbPath)) {
      let db: DatabaseSync | null = null;
      try {
        db = new DatabaseSync(turnHistoryDbPath, { open: true, readOnly: true });
        const maxRow = db
          .prepare('SELECT MAX(duration_ms) AS max_dur FROM thread_turns')
          .get() as { max_dur?: number } | undefined;
        if (maxRow && typeof maxRow.max_dur === 'number' && maxRow.max_dur > 0) {
          longestTaskMinutes = Math.max(
            longestTaskMinutes,
            Math.round(maxRow.max_dur / 60_000)
          );
        }

        const turnRows = db
          .prepare(
            'SELECT thread_id, started_at, completed_at, first_user_item_id FROM thread_turns WHERE first_user_item_id IS NOT NULL'
          )
          .all() as Array<{
          thread_id?: string;
          started_at?: number | string | null;
          completed_at?: number | string | null;
          first_user_item_id?: string;
        }>;

        // Prefer active threads in sessions/ over archived ancestors when deduplicating forks
        turnRows.sort((a, b) => {
          const aId = typeof a.thread_id === 'string' ? a.thread_id.toLowerCase() : '';
          const bId = typeof b.thread_id === 'string' ? b.thread_id.toLowerCase() : '';
          const aAct = activeUuids.has(aId) ? 0 : 1;
          const bAct = activeUuids.has(bId) ? 0 : 1;
          if (aAct !== bAct) return aAct - bAct;
          return Number(a.started_at ?? 0) - Number(b.started_at ?? 0);
        });

        const seenUserItemIds = new Set<string>();
        for (const r of turnRows) {
          const tid = typeof r.thread_id === 'string' ? r.thread_id.toLowerCase() : '';
          const itemId = typeof r.first_user_item_id === 'string' ? r.first_user_item_id : '';
          if (!tid || !itemId) continue;
          threadUuidsInHistoryDb.add(tid);
          if (subagentThreadIds.has(tid)) continue;
          if (seenUserItemIds.has(itemId)) continue;
          seenUserItemIds.add(itemId);
          const turnTs = normalizeTimestampMs(r.started_at ?? r.completed_at);
          if (!turnTs) continue;
          const list = turnsByUuid.get(tid);
          if (list) list.push(turnTs);
          else turnsByUuid.set(tid, [turnTs]);
        }
      } catch {
        // non-fatal
      } finally {
        try {
          db?.close();
        } catch {
          // ignore
        }
      }
    }

    const allRolloutFiles = [
      ...activeFiles.map((fp) => ({ fp, label: sessionsLabel })),
      ...archivedFiles.map((fp) => ({ fp, label: archivedLabel })),
    ];

    for (const { fp, label } of allRolloutFiles) {
      const uuid = extractCodexUuid(fp);
      if (coveredUuids.has(uuid)) continue;

      let stat: fs.Stats;
      try {
        stat = fs.statSync(fp);
      } catch {
        continue;
      }

      const sessionKey = `codex:${uuid}`;
      const defaultModel = threadModelMap.get(uuid) ?? 'gpt-6.2-sol';
      const isSubagent = subagentThreadIds.has(uuid);
      const knownInTurnDb = isSubagent || threadUuidsInHistoryDb.has(uuid);
      const fileActiveSlots = new Set<number>();
      let fileHasUniqueTokens = false;

      const t3Entry = t3Cache?.files[fp];
      if (t3Entry && Array.isArray(t3Entry.r) && t3Entry.r.length > 0) {
        let prevTs = 0;
        for (const row of t3Entry.r) {
          const ts = Number(row[0] ?? 0);
          if (!ts) continue;
          const modelIdx = Number(row[1] ?? -1);
          const modelName =
            t3Cache && modelIdx >= 0 && modelIdx < t3Cache.models.length
              ? t3Cache.models[modelIdx]
              : defaultModel;
          const uncachedIn = Number(row[3] ?? 0) || 0;
          const cacheRead = Number(row[4] ?? 0) || 0;
          const cacheWrite = Number(row[5] ?? 0) || 0;
          const outTok = Number(row[6] ?? 0) || 0;
          const uncachedTotal = uncachedIn + cacheWrite;
          const processed = uncachedTotal + cacheRead + outTok;
          if (processed <= 0) continue;

          const sig = `${Math.floor(ts / 1000)}|${uncachedTotal}|${cacheRead}|${outTok}`;
          if (seenTurnSigs.has(sig)) continue;
          seenTurnSigs.add(sig);
          fileHasUniqueTokens = true;

          const slot = Math.floor(ts / 180_000);
          const activeMin = fileActiveSlots.has(slot) ? 0 : 3;
          fileActiveSlots.add(slot);

          const gapMs = prevTs > 0 ? ts - prevTs : Infinity;
          prevTs = ts;
          const fallbackPrompt = !knownInTurnDb && !isSubagent && gapMs >= 300_000 ? 1 : 0;

          events.push({
            provider: 'openai',
            timestampMs: ts,
            tokens: processed,
            uncachedTokens: uncachedTotal,
            cachedTokens: cacheRead,
            outputTokens: outTok,
            prompts: fallbackPrompt,
            sessionKey,
            model: modelName,
            minutesEstimate: activeMin,
            sourceLabel: label,
          });
        }

        if (fileHasUniqueTokens) {
          coveredUuids.add(uuid);
          if (knownInTurnDb && !isSubagent) {
            const turnTsList = turnsByUuid.get(uuid);
            if (turnTsList && turnTsList.length > 0) {
              turnsByUuid.delete(uuid);
              for (const turnTs of turnTsList) {
                events.push({
                  provider: 'openai',
                  timestampMs: turnTs,
                  tokens: 0,
                  uncachedTokens: 0,
                  cachedTokens: 0,
                  outputTokens: 0,
                  prompts: 1,
                  sessionKey,
                  model: defaultModel,
                  minutesEstimate: 0,
                  sourceLabel: label,
                });
              }
            }
          }
        }
        continue;
      }

      const floorMtime = Math.floor(stat.mtimeMs);
      let rawFileEvents: ParsedEventRecord[] | null = null;
      const cachedZst = zstCache[fp];
      const isValidV7Shape =
        cachedZst &&
        cachedZst.size === stat.size &&
        cachedZst.mtimeMs === floorMtime &&
        cachedZst.events.every(
          (e) => typeof e.uncachedTokens === 'number' && e.tokens >= (e.cachedTokens ?? 0)
        );
      if (isValidV7Shape) {
        rawFileEvents = cachedZst.events;
      } else {
        try {
          const rawBuf = fs.readFileSync(fp);
          const plainBuf = fp.endsWith('.zst') ? zlib.zstdDecompressSync(rawBuf) : rawBuf;
          rawFileEvents = parseCodexRolloutBuffer(
            plainBuf,
            sessionKey,
            label,
            defaultModel,
            isSubagent
          );
          zstCache[fp] = {
            size: stat.size,
            mtimeMs: floorMtime,
            events: rawFileEvents,
          };
          zstCacheDirty = true;
        } catch {
          rawFileEvents = null;
        }
      }

      if (rawFileEvents && rawFileEvents.length > 0) {
        let addedNonToken = false;
        for (const ev of rawFileEvents) {
          if (ev.tokens > 0) {
            const unc = ev.uncachedTokens ?? 0;
            const cac = ev.cachedTokens ?? 0;
            const out = ev.outputTokens ?? 0;
            const sig = `${Math.floor(ev.timestampMs / 1000)}|${unc}|${cac}|${out}`;
            if (seenTurnSigs.has(sig)) continue;
            seenTurnSigs.add(sig);
            fileHasUniqueTokens = true;

            const slot = Math.floor(ev.timestampMs / 180_000);
            const activeMin = fileActiveSlots.has(slot) ? 0 : 3;
            fileActiveSlots.add(slot);
            events.push({ ...ev, prompts: 0, minutesEstimate: activeMin });
          } else if (!isSubagent) {
            addedNonToken = true;
            events.push({
              ...ev,
              prompts: knownInTurnDb ? 0 : ev.prompts,
            });
          }
        }

        if (fileHasUniqueTokens || addedNonToken) {
          coveredUuids.add(uuid);
        }

        if (fileHasUniqueTokens && knownInTurnDb && !isSubagent) {
          const turnTsList = turnsByUuid.get(uuid);
          if (turnTsList && turnTsList.length > 0) {
            turnsByUuid.delete(uuid);
            for (const turnTs of turnTsList) {
              events.push({
                provider: 'openai',
                timestampMs: turnTs,
                tokens: 0,
                uncachedTokens: 0,
                cachedTokens: 0,
                outputTokens: 0,
                prompts: 1,
                sessionKey,
                model: defaultModel,
                minutesEstimate: 0,
                sourceLabel: label,
              });
            }
          }
        }
      }
    }

    // Merge any additional prompts from history.jsonl not already covered
    const historyPath = path.join(codexDir, 'history.jsonl');
    if (fs.existsSync(historyPath)) {
      try {
        const lines = fs.readFileSync(historyPath, 'utf8').split('\n');
        let addedHistory = false;
        for (const line of lines) {
          if (!line.trim()) continue;
          const row = JSON.parse(line) as Record<string, unknown>;
          const ts = normalizeTimestampMs(row.ts ?? row.timestamp);
          if (!ts) continue;
          const rawSid = String(row.session_id ?? 'history').toLowerCase();
          if (coveredUuids.has(rawSid)) continue;
          const text = typeof row.text === 'string' ? row.text : '';
          addedHistory = true;
          const estTok = Math.max(120, Math.round(text.length / 3));
          events.push({
            provider: 'openai',
            timestampMs: ts,
            tokens: estTok,
            uncachedTokens: estTok,
            cachedTokens: 0,
            outputTokens: 0,
            prompts: 1,
            sessionKey: `codex:${rawSid}`,
            model: threadModelMap.get(rawSid) ?? 'gpt-6.2-sol',
            minutesEstimate: 1.5,
            ...extractQuirkCounts(text),
            sourceLabel: historyLabel,
          });
        }
        if (addedHistory) sources.add(historyLabel);
      } catch {
        // non-fatal
      }
    }
  }

  if (zstCacheDirty) {
    saveZstCache(zstCache);
  }

  // Safely inspect Codex Desktop remote-control host config (paths only, never secrets/IDs)
  const remotePaths = new Set<string>();
  let hasRemoteSelection = false;
  const globalStateJsonPath = path.join(homeDir, '.codex', '.codex-global-state.json');
  if (fs.existsSync(globalStateJsonPath)) {
    try {
      const raw = fs.readFileSync(globalStateJsonPath, 'utf8');
      const remotePathRe = /remote-control:[^"\s\\:]+:(\/[^"\s\\]+\/\.codex)/g;
      let match: RegExpExecArray | null;
      while ((match = remotePathRe.exec(raw)) !== null) {
        if (match[1]) remotePaths.add(match[1]);
      }
      if (raw.includes('"selected-remote-host-id"') && raw.includes('remote-control:')) {
        hasRemoteSelection = true;
      }
    } catch {
      // non-fatal
    }
  }

  let latestLocalCodexTs = 0;
  for (const ev of events) {
    if (ev.tokens > 0 && ev.timestampMs > latestLocalCodexTs) {
      latestLocalCodexTs = ev.timestampMs;
    }
  }

  const formatLocalDayStr = (ts: number): string => {
    const dt = new Date(ts);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  };

  const remoteHints: string[] = [];
  if (remotePaths.size > 0 || hasRemoteSelection) {
    const dayStr = latestLocalCodexTs > 0 ? formatLocalDayStr(latestLocalCodexTs) : 'recently';
    const hostDesc =
      remotePaths.size > 0 ? Array.from(remotePaths).join(', ') : 'remote Codex host';
    const localHostLabel =
      process.platform === 'darwin' ? 'Local Mac ~/.codex' : 'Local ~/.codex';
    remoteHints.push(
      `${localHostLabel} logs end ${dayStr} — remote Codex host (${hostDesc}) is configured in Codex Desktop, so sessions & newer models run remotely live on that host until imported.`
    );
  }

  return {
    events: compactSessionEvents(events),
    sources: Array.from(sources),
    longestTaskMinutes,
    remoteHints,
  };
}

function scanGeminiAndAntigravityLogs(homeDir: string): {
  events: ParsedEventRecord[];
  sources: string[];
  warning?: string;
} {
  const geminiDir = path.join(homeDir, '.gemini');
  const events: ParsedEventRecord[] = [];
  const sources = new Set<string>();
  const coveredConversations = new Set<string>();
  const seenAgyIds = new Set<string>();

  // 1. Exact token-level Antigravity cache (covers standalone Antigravity + T3 Antigravity ACP .db conversations)
  const uaCandidates = findT3CacheCandidates(
    homeDir,
    /^usage-antigravity-cache.*\.json$/i,
    'usage-antigravity-cache-v1.json'
  );
  for (const uaPath of uaCandidates) {
    try {
      const ua1 = JSON.parse(fs.readFileSync(uaPath, 'utf8')) as {
        strings?: string[];
        databases?: Record<string, { m?: unknown[][]; c?: unknown[][] }>;
      };
      if (!ua1 || !ua1.databases) continue;
      const strs = Array.isArray(ua1.strings) ? ua1.strings : [];
      const dbs = ua1.databases;
      const globalEnumToModel = new Map<number, string>();
      for (const dbVal of Object.values(dbs)) {
        const pairs = Array.isArray(dbVal.m) ? dbVal.m : [];
        for (const pair of pairs) {
          const enumCode = Number(pair[0]);
          const strIdx = Number(pair[1]);
          const name = strIdx >= 0 && strIdx < strs.length ? strs[strIdx] : '';
          if (Number.isFinite(enumCode) && name && !UUID_TAIL_RE.test(name)) {
            globalEnumToModel.set(enumCode, name);
          }
        }
      }

      for (const [dbPath, dbVal] of Object.entries(dbs)) {
        const rows = Array.isArray(dbVal.c) ? dbVal.c : [];
        if (rows.length === 0) continue;
        const convUuid = path.basename(dbPath, '.db').toLowerCase();
        const isT3 =
          dbPath.includes(`${path.sep}.t3${path.sep}`) ||
          dbPath.includes('/.t3/') ||
          dbPath.includes('\\.t3\\');
        const srcLabel = isT3 ? 'T3 Antigravity' : 'Antigravity';
        const activeSlots = new Set<number>();

        let prevTs = 0;
        let convHasUniqueRows = false;
        for (const row of rows) {
          const ts = Number(row[0] ?? 0);
          if (!ts) continue;
          const uncachedIn = Number(row[3] ?? 0) || 0;
          const cacheRead = Number(row[4] ?? 0) || 0;
          const cacheWrite = Number(row[5] ?? 0) || 0;
          const outTok = Number(row[6] ?? 0) || 0;
          const uncachedTotal = uncachedIn + cacheWrite;
          const processed = uncachedTotal + cacheRead + outTok;
          if (processed <= 0) continue;

          const dedupIds = Array.isArray(row[12])
            ? row[12].map(String).filter(Boolean)
            : typeof row[8] === 'string' && row[8]
              ? [row[8]]
              : [];
          if (dedupIds.length > 0 && dedupIds.some((id) => seenAgyIds.has(id))) {
            continue;
          }
          for (const id of dedupIds) {
            seenAgyIds.add(id);
          }

          convHasUniqueRows = true;
          const modelIdx = Number(row[1] ?? -1);
          const directModel = modelIdx >= 0 && modelIdx < strs.length ? strs[modelIdx] : '';
          const enumCode = Number(row[9] ?? -1);
          const enumModel = globalEnumToModel.get(enumCode) ?? '';
          const modelName = directModel || enumModel || 'gemini-4-carbon';

          const slot = Math.floor(ts / 180_000);
          const activeMin = activeSlots.has(slot) ? 0 : 3;
          activeSlots.add(slot);

          const gapMs = prevTs > 0 ? ts - prevTs : Infinity;
          const isPromptBurst = gapMs >= 180_000;
          prevTs = ts;

          events.push({
            provider: 'gemini',
            timestampMs: ts,
            tokens: processed,
            uncachedTokens: uncachedTotal,
            cachedTokens: cacheRead,
            outputTokens: outTok,
            prompts: isPromptBurst ? 1 : 0,
            sessionKey: `agy:${convUuid}`,
            model: modelName,
            minutesEstimate: activeMin,
            sourceLabel: srcLabel,
          });
        }

        if (convHasUniqueRows) {
          coveredConversations.add(convUuid);
          sources.add(srcLabel);
        }
      }
      break;
    } catch {
      // non-fatal, try older cache file if present
    }
  }

  // 2. Scan brain transcript.jsonl files ONLY for quirk enrichment on covered conversations (zero fake tokens/sessions)
  const brainRoots = [path.join(geminiDir, 'antigravity', 'brain')];
  const t3ProvidersDir = path.join(homeDir, '.t3', 'userdata', 'providers', 'antigravity');
  if (fs.existsSync(t3ProvidersDir)) {
    for (const sub of fs.readdirSync(t3ProvidersDir)) {
      brainRoots.push(path.join(t3ProvidersDir, sub, 'antigravity-acp', 'brain'));
    }
  }

  for (const brainRoot of brainRoots) {
    if (!fs.existsSync(brainRoot)) continue;
    let convDirs: fs.Dirent[];
    try {
      convDirs = fs.readdirSync(brainRoot, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const dirent of convDirs) {
      if (!dirent.isDirectory()) continue;
      const cid = dirent.name.toLowerCase();
      if (!coveredConversations.has(cid)) continue;
      const transcriptPath = path.join(
        brainRoot,
        dirent.name,
        '.system_generated',
        'logs',
        'transcript.jsonl'
      );
      if (!fs.existsSync(transcriptPath)) continue;

      try {
        const buf = fs.readFileSync(transcriptPath);
        const fallbackTs = fs.statSync(transcriptPath).mtimeMs;
        iterateBufferLines(buf, (line) => {
          if (!line.includes('"user"') && !line.includes('"USER_REQUEST"')) return;
          let row: Record<string, unknown>;
          try {
            row = JSON.parse(line) as Record<string, unknown>;
          } catch {
            return;
          }
          const role = String(row.role ?? row.type ?? '').toLowerCase();
          if (role !== 'user' && !line.includes('USER_REQUEST')) return;
          const ts = normalizeTimestampMs(row.timestamp ?? row.createdAt ?? row.created_at) ?? fallbackTs;
          const { sample } = textLengthFromContent(row.content ?? row.text ?? '');
          const quirks = extractQuirkCounts(sample);
          if (quirks.politeHits === 0 && quirks.bugFixHits === 0 && quirks.shipHits === 0) return;
          events.push({
            provider: 'gemini',
            timestampMs: ts,
            tokens: 0,
            uncachedTokens: 0,
            cachedTokens: 0,
            outputTokens: 0,
            prompts: 0,
            sessionKey: `agy:${cid}`,
            model: 'gemini-4-carbon',
            minutesEstimate: 0,
            ...quirks,
            sourceLabel: 'Antigravity',
          });
        });
      } catch {
        // ignore
      }
    }
  }

  // 3. Gemini CLI ~/.gemini/tmp/**/chats/*.json
  if (fs.existsSync(geminiDir)) {
    const chatFiles = collectFiles(
      path.join(geminiDir, 'tmp'),
      (f) => f.endsWith('.json') && f.includes(`${path.sep}chats${path.sep}`),
      1000
    );
    if (chatFiles.length > 0) {
      sources.add('~/.gemini/tmp');
    }
    for (const filePath of chatFiles) {
      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Record<string, unknown>;
      } catch {
        continue;
      }
      const sessionKey = `gemini:${String(parsed.sessionId ?? path.basename(filePath, '.json'))}`;
      const messages = Array.isArray(parsed.messages)
        ? (parsed.messages as Array<Record<string, unknown>>)
        : [];
      for (const msg of messages) {
        const ts = normalizeTimestampMs(msg.timestamp ?? parsed.lastUpdated ?? parsed.startTime);
        if (!ts) continue;
        const msgType = String(msg.type ?? msg.role ?? '').toLowerCase();
        const isUser = msgType === 'user';
        const { len, sample } = textLengthFromContent(msg.content);
        const tokenObj = (
          msg.tokens && typeof msg.tokens === 'object' ? msg.tokens : undefined
        ) as Record<string, unknown> | undefined;
        const cached = tokenObj ? Number(tokenObj.cached ?? 0) || 0 : 0;
        const rawInput = tokenObj ? Number(tokenObj.input ?? 0) || 0 : 0;
        const rawOutput = tokenObj ? Number(tokenObj.output ?? 0) || 0 : 0;
        const uncachedIn = Math.max(0, rawInput - cached);
        const fallbackTok = Math.max(0, Math.round(len / 4));
        const processed = tokenObj ? uncachedIn + cached + rawOutput : fallbackTok;

        events.push({
          provider: 'gemini',
          timestampMs: ts,
          tokens: processed,
          uncachedTokens: tokenObj ? uncachedIn : fallbackTok,
          cachedTokens: cached,
          outputTokens: rawOutput,
          prompts: isUser ? 1 : 0,
          sessionKey,
          model: typeof msg.model === 'string' ? msg.model : 'gemini-2.5-pro',
          minutesEstimate: isUser ? 1.6 : 0.35,
          ...(isUser ? extractQuirkCounts(sample) : { politeHits: 0, bugFixHits: 0, shipHits: 0 }),
          sourceLabel: 'Gemini CLI',
        });
      }
    }
  }

  return {
    events: compactSessionEvents(events),
    sources: Array.from(sources),
  };
}

function scanCursorAndCopilot(homeDir: string): { events: ParsedEventRecord[]; sources: string[]; warning?: string } {
  const events: ParsedEventRecord[] = [];
  const sources = new Set<string>();
  const warnings: string[] = [];

  const appSupportRoots = Array.from(
    new Set(
      [
        path.join(homeDir, 'Library', 'Application Support'),
        path.join(homeDir, '.config'),
        process.env.APPDATA || '',
        path.join(homeDir, 'AppData', 'Roaming'),
      ].filter(Boolean)
    )
  );

  const vscdbFileSet = new Set<string>();
  for (const root of appSupportRoots) {
    const cursorWorkspaceDir = path.join(root, 'Cursor', 'User', 'workspaceStorage');
    for (const f of collectFiles(cursorWorkspaceDir, (fp) => path.basename(fp) === 'state.vscdb', 120)) {
      vscdbFileSet.add(f);
    }
  }
  const vscdbFiles = Array.from(vscdbFileSet);

  for (const dbFile of vscdbFiles) {
    let db: DatabaseSync | null = null;
    try {
      db = new DatabaseSync(dbFile, { open: true, readOnly: true });
      const stmt = db.prepare(
        "SELECT key, value FROM ItemTable WHERE key IN ('aiService.prompts', 'composer.composerData', 'workbench.panel.aichat.view.aichat.chatdata')"
      );
      const rows = stmt.all() as Array<{ key: string; value: unknown }>;
      if (rows.length > 0) {
        sources.add('Cursor IDE');
      }
      for (const row of rows) {
        if (typeof row.value !== 'string') continue;
        let json: unknown;
        try {
          json = JSON.parse(row.value);
        } catch {
          continue;
        }
        if (row.key === 'aiService.prompts' && Array.isArray(json)) {
          const fallbackTs = fs.statSync(dbFile).mtimeMs;
          for (const item of json) {
            if (!item || typeof item !== 'object') continue;
            const rec = item as Record<string, unknown>;
            const text = typeof rec.text === 'string' ? rec.text : '';
            const ts = normalizeTimestampMs(rec.timestamp ?? rec.createdAt) ?? fallbackTs;
            events.push({
              provider: 'cursor',
              timestampMs: ts,
              tokens: Math.max(180, Math.round(text.length / 3) + 540),
              prompts: 1,
              sessionKey: `cursor:${path.basename(path.dirname(dbFile))}`,
              model: 'cursor-agent',
              minutesEstimate: 1.5,
              ...extractQuirkCounts(text),
              sourceLabel: 'Cursor IDE',
            });
          }
        } else if (row.key === 'composer.composerData' && json && typeof json === 'object') {
          const obj = json as Record<string, unknown>;
          const allComposers = Array.isArray(obj.allComposers) ? (obj.allComposers as Array<Record<string, unknown>>) : [];
          for (const comp of allComposers) {
            const ts = normalizeTimestampMs(comp.lastUpdatedAt ?? comp.createdAt);
            if (!ts) continue;
            events.push({
              provider: 'cursor',
              timestampMs: ts,
              tokens: 2400,
              prompts: 3,
              sessionKey: `cursor-composer:${String(comp.composerId ?? ts)}`,
              model: 'cursor-composer',
              minutesEstimate: 4.5,
              sourceLabel: 'Cursor IDE',
            });
          }
        }
      }
    } catch {
      warnings.push('Skipped locked or unreadable Cursor state.vscdb');
    } finally {
      try {
        db?.close();
      } catch {
        // ignore
      }
    }
  }

  // Cursor globalStorage daily AI code tracking (macOS, Linux, Windows)
  const cursorGlobalDbSet = new Set<string>();
  for (const root of appSupportRoots) {
    const candidate = path.join(root, 'Cursor', 'User', 'globalStorage', 'state.vscdb');
    if (fs.existsSync(candidate)) {
      cursorGlobalDbSet.add(candidate);
    }
  }
  for (const cursorGlobalDb of cursorGlobalDbSet) {
    let db: DatabaseSync | null = null;
    try {
      db = new DatabaseSync(cursorGlobalDb, { open: true, readOnly: true });
      const rows = db
        .prepare("SELECT key, value FROM ItemTable WHERE key LIKE 'aiCodeTracking.dailyStats.%'")
        .all() as Array<{ key: string; value: unknown }>;
      for (const row of rows) {
        if (typeof row.value !== 'string') continue;
        const parsed = JSON.parse(row.value) as Record<string, unknown>;
        const ts = normalizeTimestampMs(parsed.date);
        if (!ts) continue;
        const accepted =
          (Number(parsed.composerAcceptedLines ?? 0) || 0) +
          (Number(parsed.tabAcceptedLines ?? 0) || 0);
        if (accepted > 0) {
          sources.add('Cursor IDE');
          events.push({
            provider: 'cursor',
            timestampMs: ts + 14 * 3600_000,
            tokens: accepted * 14,
            prompts: Math.max(1, Math.round(accepted / 180)),
            sessionKey: `cursor-daily:${String(parsed.date)}`,
            model: 'cursor-composer',
            minutesEstimate: Math.min(60, Math.max(4, Math.round(accepted / 80))),
            shipHits: 1,
            sourceLabel: 'Cursor IDE',
          });
        }
      }
    } catch {
      // ignore
    } finally {
      try {
        db?.close();
      } catch {
        // ignore
      }
    }
  }

  const codeDirs: string[] = [];
  for (const root of appSupportRoots) {
    codeDirs.push(path.join(root, 'Code', 'User', 'workspaceStorage'));
    codeDirs.push(path.join(root, 'Code - Insiders', 'User', 'workspaceStorage'));
  }
  const copilotFileSet = new Set<string>();
  for (const baseDir of codeDirs) {
    for (const fp of collectFiles(
      baseDir,
      (f) => f.includes(`${path.sep}chatSessions${path.sep}`) && f.endsWith('.json'),
      160
    )) {
      copilotFileSet.add(fp);
    }
  }
  if (copilotFileSet.size > 0) {
    sources.add('GitHub Copilot');
  }
  for (const filePath of copilotFileSet) {
      try {
        const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Record<string, unknown>;
        const baseTs = normalizeTimestampMs(parsed.creationDate ?? parsed.lastMessageDate) ?? fs.statSync(filePath).mtimeMs;
        const requests = Array.isArray(parsed.requests) ? (parsed.requests as Array<Record<string, unknown>>) : [];
        const sessionKey = `copilot:${String(parsed.sessionId ?? path.basename(filePath, '.json'))}`;
        for (const req of requests) {
          const ts = normalizeTimestampMs(req.timestamp) ?? baseTs;
          const msgObj = (req.message && typeof req.message === 'object' ? req.message : undefined) as Record<string, unknown> | undefined;
          const text = typeof msgObj?.text === 'string' ? msgObj.text : '';
          events.push({
            provider: 'cursor',
            timestampMs: ts,
            tokens: Math.max(200, Math.round(text.length / 3) + 640),
            prompts: 1,
            sessionKey,
            model: typeof req.modelId === 'string' ? req.modelId : 'copilot-chat',
            minutesEstimate: 1.6,
            ...extractQuirkCounts(text),
            sourceLabel: 'GitHub Copilot',
          });
        }
      } catch {
        continue;
      }
  }

  return {
    events: compactSessionEvents(events),
    sources: Array.from(sources),
    warning: warnings.length > 0 ? warnings[0] : undefined,
  };
}

function resolveCodexBinary(homeDir: string): string {
  const candidates = [
    process.env.CODEX_BIN ?? '',
    path.join(homeDir, '.local', 'bin', 'codex'),
    '/opt/homebrew/bin/codex',
    '/usr/local/bin/codex',
    '/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex',
  ].filter(Boolean);
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return 'codex';
}

export async function fetchCodexCloudUsage(
  homeDir = os.homedir(),
  timeoutMs = 4500
): Promise<CodexCloudSyncData | null> {
  const codexBin = resolveCodexBinary(homeDir);
  return new Promise((resolve) => {
    let settled = false;
    let proc: ReturnType<typeof spawn> | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const finish = (result: CodexCloudSyncData | null) => {
      if (settled) return;
      settled = true;
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      if (proc && !proc.killed) {
        try {
          proc.kill();
        } catch {
          // ignore cleanup failures
        }
      }
      resolve(result);
    };

    try {
      const binDir = path.isAbsolute(codexBin) ? path.dirname(codexBin) : '';
      const env = binDir
        ? { ...process.env, PATH: `${binDir}:${process.env.PATH ?? ''}` }
        : process.env;
      proc = spawn(codexBin, ['app-server', '--stdio'], {
        stdio: ['pipe', 'pipe', 'ignore'],
        env,
      });
    } catch {
      finish(null);
      return;
    }

    timer = setTimeout(() => finish(null), timeoutMs);

    proc.on('error', () => finish(null));
    proc.on('exit', () => finish(null));
    proc.stdin?.on('error', () => finish(null));

    let buf = '';
    proc.stdout?.setEncoding('utf8');
    proc.stdout?.on('data', (chunk: string) => {
      if (settled) return;
      buf += chunk;
      let idx: number;
      while ((idx = buf.indexOf('\n')) !== -1) {
        const line = buf.slice(0, idx).trim();
        buf = buf.slice(idx + 1);
        if (!line) continue;
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(line) as Record<string, unknown>;
        } catch {
          continue;
        }
        if (msg.id === 1) {
          if (msg.error) {
            finish(null);
            return;
          }
          try {
            proc?.stdin?.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'initialized' })}\n`);
            proc?.stdin?.write(
              `${JSON.stringify({
                jsonrpc: '2.0',
                id: 2,
                method: 'account/usage/read',
                params: null,
              })}\n`
            );
          } catch {
            finish(null);
            return;
          }
        } else if (msg.id === 2) {
          if (msg.error || !msg.result || typeof msg.result !== 'object') {
            finish(null);
            return;
          }
          const resultObj = msg.result as Record<string, unknown>;
          const rawSummary = (
            resultObj.summary && typeof resultObj.summary === 'object'
              ? resultObj.summary
              : {}
          ) as Record<string, unknown>;
          const rawBuckets = Array.isArray(resultObj.dailyUsageBuckets)
            ? resultObj.dailyUsageBuckets
            : [];

          const toNonNegInt = (val: unknown): number => {
            const n = Number(val);
            return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
          };

          const dailyUsageBuckets: CodexCloudUsageBucket[] = [];
          for (const entry of rawBuckets) {
            if (!entry || typeof entry !== 'object') continue;
            const rec = entry as Record<string, unknown>;
            const startDate = typeof rec.startDate === 'string' ? rec.startDate.trim() : '';
            const tokens = toNonNegInt(rec.tokens);
            if (/^\d{4}-\d{2}-\d{2}$/.test(startDate) && tokens > 0) {
              dailyUsageBuckets.push({ startDate, tokens });
            }
          }
          dailyUsageBuckets.sort((a, b) => a.startDate.localeCompare(b.startDate));

          const lifetimeTokens = toNonNegInt(rawSummary.lifetimeTokens);
          if (lifetimeTokens <= 0 && dailyUsageBuckets.length === 0) {
            finish(null);
            return;
          }

          finish({
            syncedAt: new Date().toISOString(),
            lifetimeTokens:
              lifetimeTokens > 0
                ? lifetimeTokens
                : dailyUsageBuckets.reduce((acc, b) => acc + b.tokens, 0),
            peakDailyTokens: toNonNegInt(rawSummary.peakDailyTokens),
            longestRunningTurnSec: toNonNegInt(rawSummary.longestRunningTurnSec),
            longestStreakDays: toNonNegInt(rawSummary.longestStreakDays),
            currentStreakDays: toNonNegInt(rawSummary.currentStreakDays),
            dailyUsageBuckets,
          });
          return;
        }
      }
    });

    try {
      proc.stdin?.write(
        `${JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'initialize',
          params: {
            clientInfo: { name: 'recapai', version: '1.0.0' },
            capabilities: { experimentalApi: true },
          },
        })}\n`
      );
    } catch {
      finish(null);
    }
  });
}

export async function scanLocalAiUsage(
  targetYear = 2026,
  includeRecentFallback = true
): Promise<LocalScanResult> {
  const homeDir = os.homedir();
  const warnings: Partial<Record<ProviderId, string>> = {};
  const allEvents: ParsedEventRecord[] = [];
  const allSources = new Set<string>();
  const longestTaskMinutesByProvider: Partial<Record<ProviderId, number>> = {};
  const remoteHints: string[] = [];
  const t3Cache = loadT3UsageScanCache(homeDir);

  try {
    const claudeRes = scanClaudeLogs(homeDir, t3Cache);
    allEvents.push(...claudeRes.events);
    for (const s of claudeRes.sources) allSources.add(s);
    if (claudeRes.warning) warnings.claude = claudeRes.warning;
  } catch {
    warnings.claude = 'Failed to scan Claude local directory safely';
  }

  try {
    const codexRes = scanCodexLogs(homeDir, t3Cache);
    allEvents.push(...codexRes.events);
    for (const s of codexRes.sources) allSources.add(s);
    if (codexRes.longestTaskMinutes > 0) {
      longestTaskMinutesByProvider.openai = codexRes.longestTaskMinutes;
    }
    remoteHints.push(...codexRes.remoteHints);
    if (codexRes.warning) warnings.openai = codexRes.warning;
  } catch {
    warnings.openai = 'Failed to scan Codex local directory safely';
  }

  try {
    const geminiRes = scanGeminiAndAntigravityLogs(homeDir);
    allEvents.push(...geminiRes.events);
    for (const s of geminiRes.sources) allSources.add(s);
    if (geminiRes.warning) warnings.gemini = geminiRes.warning;
  } catch {
    warnings.gemini = 'Failed to scan Gemini & Antigravity directories safely';
  }

  try {
    const cursorRes = scanCursorAndCopilot(homeDir);
    allEvents.push(...cursorRes.events);
    for (const s of cursorRes.sources) allSources.add(s);
    if (cursorRes.warning) warnings.cursor = cursorRes.warning;
  } catch {
    warnings.cursor = 'Failed to scan Cursor & Copilot directories safely';
  }

  // Query Codex Cloud usage AFTER synchronous disk scans so the event loop is unblocked for stdio RPC
  const cachedCloud = loadCachedCloudSync();
  let codexCloudSync: CodexCloudSyncData | null = null;
  if (cachedCloud) {
    const ageMs = Date.now() - Date.parse(cachedCloud.syncedAt);
    if (Number.isFinite(ageMs) && ageMs >= 0 && ageMs < 5 * 60_000) {
      codexCloudSync = cachedCloud;
    }
  }
  if (!codexCloudSync) {
    codexCloudSync = await fetchCodexCloudUsage(homeDir, 8000);
    if (codexCloudSync) {
      saveCachedCloudSync(codexCloudSync);
    } else if (cachedCloud) {
      codexCloudSync = cachedCloud;
    }
  }
  if (codexCloudSync) {
    allSources.add('Codex Cloud');
  }

  const targetYearEvents = allEvents.filter((ev) => new Date(ev.timestampMs).getFullYear() === targetYear);
  let selectedEvents = targetYearEvents;
  let windowLabel = String(targetYear);

  if (selectedEvents.length === 0 && includeRecentFallback && allEvents.length > 0) {
    selectedEvents = allEvents;
    const years = Array.from(new Set(allEvents.map((ev) => new Date(ev.timestampMs).getFullYear()))).sort();
    windowLabel = years.length > 1 ? `${years[0]}–${years[years.length - 1]}` : String(years[0]);
  }

  return {
    targetYear,
    windowLabel,
    scannedAt: new Date().toISOString(),
    eventsCount: selectedEvents.length,
    events: selectedEvents,
    ...(codexCloudSync ? { codexCloudSync } : {}),
    longestTaskMinutesByProvider,
    remoteHints,
    providerWarnings: warnings,
    discoveredSources: Array.from(allSources),
  };
}
