import { unzipSync, strFromU8 } from 'fflate';
import type { ParsedEventRecord, ProviderId } from '../types/recap';

const POLITE_RE = /\b(please|thanks|thank you|appreciate)\b/i;
const BUG_RE = /\b(fix|bug|error|debug|broken|traceback|crash)\b/i;
const SHIP_RE = /\b(ship|deploy|build|release|launch|publish)\b/i;

function extractQuirks(text: string): { politeHits: number; bugFixHits: number; shipHits: number } {
  return {
    politeHits: POLITE_RE.test(text) ? 1 : 0,
    bugFixHits: BUG_RE.test(text) ? 1 : 0,
    shipHits: SHIP_RE.test(text) ? 1 : 0,
  };
}

function normalizeTs(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return raw > 1e12 ? raw : raw * 1000;
  }
  if (typeof raw === 'string' && raw.trim().length > 0) {
    const parsed = Date.parse(raw);
    if (!Number.isNaN(parsed)) return parsed;
    const num = Number(raw);
    if (Number.isFinite(num) && num > 0) return num > 1e12 ? num : num * 1000;
  }
  return null;
}

function detectProviderFromString(value: string): ProviderId {
  const lower = value.toLowerCase();
  if (lower.includes('claude') || lower.includes('anthropic') || lower.includes('sonnet') || lower.includes('opus') || lower.includes('haiku')) {
    return 'claude';
  }
  if (lower.includes('gemini') || lower.includes('google') || lower.includes('bard')) {
    return 'gemini';
  }
  if (lower.includes('cursor') || lower.includes('copilot')) {
    return 'cursor';
  }
  return 'openai';
}

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

export function parseCsvUsageText(csvText: string, fileName: string): ParsedEventRecord[] {
  const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  const dateIdx = headers.findIndex((h) => h.includes('date') || h.includes('time') || h.includes('created'));
  const modelIdx = headers.findIndex((h) => h.includes('model'));
  const providerIdx = headers.findIndex((h) => h.includes('provider') || h.includes('kind') || h.includes('source'));
  const tokenIdx = headers.findIndex((h) => h === 'tokens' || h.includes('total_tokens') || h.includes('token'));
  const inputIdx = headers.findIndex((h) => h.includes('input') && h.includes('token'));
  const outputIdx = headers.findIndex((h) => h.includes('output') && h.includes('token'));
  const reqIdx = headers.findIndex((h) => h.includes('request') || h.includes('count') || h.includes('prompt'));

  const events: ParsedEventRecord[] = [];
  for (let i = 1; i < lines.length; i++) {
    const row = parseCsvLine(lines[i]);
    const ts = dateIdx >= 0 ? normalizeTs(row[dateIdx]) : Date.now();
    if (!ts) continue;

    const modelVal = modelIdx >= 0 ? row[modelIdx] : '';
    const providerVal = providerIdx >= 0 ? row[providerIdx] : '';
    const provider = detectProviderFromString(`${providerVal} ${modelVal} ${fileName}`);

    let tokens = 0;
    if (inputIdx >= 0 || outputIdx >= 0) {
      const inp = inputIdx >= 0 ? Number(row[inputIdx]) || 0 : 0;
      const out = outputIdx >= 0 ? Number(row[outputIdx]) || 0 : 0;
      tokens = inp + out;
    }
    if (tokens === 0 && tokenIdx >= 0) {
      tokens = Number(row[tokenIdx]) || 0;
    }
    if (tokens === 0) tokens = 420;

    const prompts = reqIdx >= 0 ? Math.max(1, Number(row[reqIdx]) || 1) : 1;
    events.push({
      provider,
      timestampMs: ts,
      tokens: Math.round(tokens),
      prompts,
      sessionKey: `csv:${fileName}:${Math.floor(ts / 86400000)}`,
      model: modelVal || `${provider}-csv`,
      minutesEstimate: prompts * 1.4,
      sourceLabel: fileName,
    });
  }
  return events;
}

function parseChatGptJson(data: unknown[], fileName: string): ParsedEventRecord[] {
  const events: ParsedEventRecord[] = [];
  for (const item of data) {
    if (!item || typeof item !== 'object') continue;
    const conv = item as Record<string, unknown>;
    const mapping = conv.mapping as Record<string, Record<string, unknown>> | undefined;
    if (!mapping || typeof mapping !== 'object') continue;

    const convId = String(conv.conversation_id ?? conv.id ?? conv.create_time ?? Math.random());
    const convDefaultTs = normalizeTs(conv.create_time) ?? Date.now();

    for (const node of Object.values(mapping)) {
      const msg = node?.message as Record<string, unknown> | undefined;
      if (!msg || typeof msg !== 'object') continue;
      const author = msg.author as Record<string, unknown> | undefined;
      const role = String(author?.role ?? '').toLowerCase();
      if (role !== 'user' && role !== 'assistant') continue;

      const content = msg.content as Record<string, unknown> | undefined;
      const parts = Array.isArray(content?.parts) ? content.parts : [];
      let text = '';
      for (const p of parts) {
        if (typeof p === 'string') text += `${p} `;
      }
      const ts = normalizeTs(msg.create_time) ?? convDefaultTs;
      const metadata = msg.metadata as Record<string, unknown> | undefined;
      const modelSlug = typeof metadata?.model_slug === 'string'
        ? metadata.model_slug
        : typeof conv.default_model_slug === 'string'
          ? conv.default_model_slug
          : 'gpt-4o';

      const isUser = role === 'user';
      events.push({
        provider: 'openai',
        timestampMs: ts,
        tokens: Math.max(8, Math.round(text.length / 4)),
        prompts: isUser ? 1 : 0,
        sessionKey: `chatgpt:${convId}`,
        model: modelSlug,
        minutesEstimate: isUser ? 1.7 : 0.4,
        ...(isUser ? extractQuirks(text) : { politeHits: 0, bugFixHits: 0, shipHits: 0 }),
        sourceLabel: fileName,
      });
    }
  }
  return events;
}

function parseClaudeJson(data: unknown[], fileName: string): ParsedEventRecord[] {
  const events: ParsedEventRecord[] = [];
  for (const item of data) {
    if (!item || typeof item !== 'object') continue;
    const conv = item as Record<string, unknown>;
    const messages = Array.isArray(conv.chat_messages) ? (conv.chat_messages as Array<Record<string, unknown>>) : [];
    const convId = String(conv.uuid ?? conv.id ?? Math.random());
    const fallbackTs = normalizeTs(conv.created_at) ?? Date.now();

    for (const msg of messages) {
      const sender = String(msg.sender ?? msg.role ?? '').toLowerCase();
      const isUser = sender === 'human' || sender === 'user';
      const ts = normalizeTs(msg.created_at ?? msg.timestamp) ?? fallbackTs;
      const text = typeof msg.text === 'string' ? msg.text : '';
      events.push({
        provider: 'claude',
        timestampMs: ts,
        tokens: Math.max(8, Math.round(text.length / 4)),
        prompts: isUser ? 1 : 0,
        sessionKey: `claude-web:${convId}`,
        model: typeof conv.model === 'string' ? conv.model : 'claude-sonnet-4-5',
        minutesEstimate: isUser ? 1.8 : 0.4,
        ...(isUser ? extractQuirks(text) : { politeHits: 0, bugFixHits: 0, shipHits: 0 }),
        sourceLabel: fileName,
      });
    }
  }
  return events;
}

function parseGeminiTakeoutJson(data: unknown[], fileName: string): ParsedEventRecord[] {
  const events: ParsedEventRecord[] = [];
  for (const item of data) {
    if (!item || typeof item !== 'object') continue;
    const entry = item as Record<string, unknown>;
    const header = String(entry.header ?? entry.title ?? '');
    if (!header.toLowerCase().includes('gemini') && !header.toLowerCase().includes('bard') && !entry.time) {
      continue;
    }
    const ts = normalizeTs(entry.time ?? entry.timestamp);
    if (!ts) continue;
    const title = String(entry.title ?? '');
    const safeText = title.replace(/^Prompted\s+/i, '');
    const dayBucket = new Date(ts).toISOString().slice(0, 10);
    events.push({
      provider: 'gemini',
      timestampMs: ts,
      tokens: Math.max(120, Math.round(safeText.length / 3) + 640),
      prompts: 1,
      sessionKey: `gemini-takeout:${dayBucket}`,
      model: 'gemini-2.5-pro',
      minutesEstimate: 1.8,
      ...extractQuirks(safeText),
      sourceLabel: fileName,
    });
  }
  return events;
}

function parseGeminiTakeoutHtml(htmlText: string, fileName: string): ParsedEventRecord[] {
  const events: ParsedEventRecord[] = [];
  const matches = htmlText.matchAll(/Prompted\s+([^<]{1,400})<br>([^<]{8,80})</gi);
  for (const match of matches) {
    const promptBody = match[1] ?? '';
    const dateRaw = (match[2] ?? '').replace(/\s+[A-Z]{2,5}$/, '').trim();
    const ts = normalizeTs(dateRaw);
    if (!ts) continue;
    events.push({
      provider: 'gemini',
      timestampMs: ts,
      tokens: Math.max(140, Math.round(promptBody.length / 3) + 580),
      prompts: 1,
      sessionKey: `gemini-html:${new Date(ts).toISOString().slice(0, 10)}`,
      model: 'gemini-2.5-pro',
      minutesEstimate: 1.7,
      ...extractQuirks(promptBody),
      sourceLabel: fileName,
    });
  }
  return events;
}

function extractUuidFromText(name: string): string | null {
  const m = /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i.exec(name);
  return m ? m[1].toLowerCase() : null;
}

function readContentSample(content: unknown): string {
  if (typeof content === 'string') return content.slice(0, 800);
  if (Array.isArray(content)) {
    let out = '';
    for (const part of content) {
      if (typeof part === 'string') {
        out += ` ${part.slice(0, 400)}`;
      } else if (part && typeof part === 'object') {
        const rec = part as Record<string, unknown>;
        const t =
          typeof rec.text === 'string'
            ? rec.text
            : typeof rec.content === 'string'
              ? rec.content
              : '';
        if (t) out += ` ${t.slice(0, 400)}`;
      }
      if (out.length >= 800) break;
    }
    return out;
  }
  return '';
}

export function parseJsonlUsageText(jsonlText: string, fileName: string): ParsedEventRecord[] {
  const lines = jsonlText.split(/\r?\n/);
  const fileUuid = extractUuidFromText(fileName);
  let codexSessionKey = fileUuid ? `codex:${fileUuid}` : `codex-import:${fileName}`;
  const claudeSessionKey = fileUuid ? `claude:${fileUuid}` : `claude-import:${fileName}`;

  let lastTs = 0;
  let prevTotalTokens = -1;
  let prevInput = 0;
  let prevCached = 0;
  let prevOutput = 0;
  let latestModel = 'gpt-6.2-sol';

  const events: ParsedEventRecord[] = [];
  const claudeStreamBest = new Map<string, ParsedEventRecord>();
  const claudeUnkeyed: ParsedEventRecord[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.length > 512 * 1024) continue;
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(line) as Record<string, unknown>;
    } catch {
      continue;
    }

    const ts = normalizeTs(parsed.timestamp ?? parsed.createdAt ?? parsed.ts) ?? lastTs;
    if (ts > 0) lastTs = ts;

    const payload = (
      parsed.payload && typeof parsed.payload === 'object' ? parsed.payload : {}
    ) as Record<string, unknown>;

    if (parsed.type === 'session_meta') {
      if (typeof payload.id === 'string' && payload.id.trim()) {
        codexSessionKey = `codex:${payload.id.trim().toLowerCase()}`;
      }
      if (typeof payload.model === 'string' && payload.model.trim()) {
        latestModel = payload.model.trim();
      }
      continue;
    }

    if (parsed.type === 'turn_context') {
      if (typeof payload.model === 'string' && payload.model.trim()) {
        latestModel = payload.model.trim();
      }
      continue;
    }

    if (
      parsed.type === 'event_msg' &&
      payload.type === 'user_message' &&
      lastTs > 0
    ) {
      const sample = readContentSample(payload.message ?? payload.content ?? '');
      events.push({
        provider: 'openai',
        timestampMs: lastTs,
        tokens: 0,
        uncachedTokens: 0,
        cachedTokens: 0,
        outputTokens: 0,
        prompts: 1,
        sessionKey: codexSessionKey,
        model: latestModel,
        minutesEstimate: 1.5,
        ...extractQuirks(sample),
        sourceLabel: fileName,
      });
      continue;
    }

    if (payload.type === 'token_count' && lastTs > 0) {
      if (typeof payload.model === 'string' && payload.model.trim()) {
        latestModel = payload.model.trim();
      }
      const info = (
        payload.info && typeof payload.info === 'object' ? payload.info : undefined
      ) as Record<string, unknown> | undefined;
      const totalUsage = (info?.total_token_usage ?? payload.usage) as
        | Record<string, unknown>
        | undefined;
      const curTotal = Number(totalUsage?.total_tokens ?? 0) || 0;
      if (curTotal > 0 && curTotal === prevTotalTokens) continue;
      if (curTotal > 0) prevTotalTokens = curTotal;

      const lastUsage = info?.last_token_usage as Record<string, unknown> | undefined;
      let uncachedTotal = 0;
      let cac = 0;
      let out = 0;

      if (lastUsage && typeof lastUsage === 'object') {
        const inp = Number(lastUsage.input_tokens ?? 0) || 0;
        cac = Number(lastUsage.cached_input_tokens ?? 0) || 0;
        const cw = Number(lastUsage.cache_write_input_tokens ?? 0) || 0;
        out = Number(lastUsage.output_tokens ?? 0) || 0;
        uncachedTotal = Math.max(0, inp - cac) + cw;
      } else if (totalUsage) {
        const inp = Number(totalUsage.input_tokens ?? 0) || 0;
        const totCac = Number(totalUsage.cached_input_tokens ?? 0) || 0;
        const totOut = Number(totalUsage.output_tokens ?? 0) || 0;
        const cw = Number(totalUsage.cache_write_input_tokens ?? 0) || 0;
        if (inp >= prevInput && totCac >= prevCached && totOut >= prevOutput) {
          const dIn = inp - prevInput;
          cac = totCac - prevCached;
          out = totOut - prevOutput;
          uncachedTotal = Math.max(0, dIn - cac) + cw;
          prevInput = inp;
          prevCached = totCac;
          prevOutput = totOut;
        }
      }

      const processed = uncachedTotal + cac + out;
      if (processed > 0) {
        events.push({
          provider: 'openai',
          timestampMs: lastTs,
          tokens: processed,
          uncachedTokens: uncachedTotal,
          cachedTokens: cac,
          outputTokens: out,
          prompts: 0,
          sessionKey: codexSessionKey,
          model: latestModel,
          minutesEstimate: 1.5,
          sourceLabel: fileName,
        });
      }
      continue;
    }

    // Claude Code JSONL format
    const msg = (
      parsed.message && typeof parsed.message === 'object' ? parsed.message : parsed
    ) as Record<string, unknown>;
    const role = String(msg.role ?? parsed.type ?? '').toLowerCase();
    const effectiveClaudeSid =
      typeof parsed.sessionId === 'string'
        ? `claude:${parsed.sessionId.toLowerCase()}`
        : claudeSessionKey;

    if ((role === 'user' || parsed.type === 'user') && ts > 0 && !parsed.payload) {
      const sample = readContentSample(msg.content);
      events.push({
        provider: 'claude',
        timestampMs: ts,
        tokens: 0,
        uncachedTokens: 0,
        cachedTokens: 0,
        outputTokens: 0,
        prompts: 1,
        sessionKey: effectiveClaudeSid,
        model: typeof msg.model === 'string' ? msg.model : undefined,
        minutesEstimate: 1.5,
        ...extractQuirks(sample),
        sourceLabel: fileName,
      });
      continue;
    }

    const usage = (
      msg.usage && typeof msg.usage === 'object' ? msg.usage : parsed.usage
    ) as Record<string, unknown> | undefined;
    if (
      usage &&
      ts > 0 &&
      (usage.input_tokens !== undefined ||
        usage.output_tokens !== undefined ||
        usage.cache_read_input_tokens !== undefined)
    ) {
      const uncachedIn = Number(usage.input_tokens ?? 0) || 0;
      const outputTok = Number(usage.output_tokens ?? 0) || 0;
      const cacheRead = Number(usage.cache_read_input_tokens ?? 0) || 0;
      const cacheCreate = Number(usage.cache_creation_input_tokens ?? 0) || 0;
      const uncachedTotal = uncachedIn + cacheCreate;
      const processed = uncachedTotal + cacheRead + outputTok;
      if (processed <= 0) continue;

      const msgId = typeof msg.id === 'string' ? msg.id : '';
      const reqId = typeof parsed.requestId === 'string' ? parsed.requestId : '';
      const dedupKey = msgId && reqId ? `${msgId}:${reqId}` : msgId || reqId;
      const candidate: ParsedEventRecord = {
        provider: 'claude',
        timestampMs: ts,
        tokens: processed,
        uncachedTokens: uncachedTotal,
        cachedTokens: cacheRead,
        outputTokens: outputTok,
        prompts: 0,
        sessionKey: effectiveClaudeSid,
        model: typeof msg.model === 'string' ? msg.model : 'claude-sonnet-4-6',
        minutesEstimate: 1.2,
        sourceLabel: fileName,
      };
      if (dedupKey) {
        const prev = claudeStreamBest.get(dedupKey);
        if (!prev || candidate.tokens >= prev.tokens) {
          claudeStreamBest.set(dedupKey, candidate);
        }
      } else {
        claudeUnkeyed.push(candidate);
      }
    }
  }

  for (const ev of claudeStreamBest.values()) events.push(ev);
  for (const ev of claudeUnkeyed) events.push(ev);

  return events;
}

export function parseJsonExportText(jsonText: string, fileName: string): ParsedEventRecord[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return [];
  }

  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(obj.events)) {
      return obj.events as ParsedEventRecord[];
    }

    // 1. Codex Usage daily-token-usage.json format
    if (Array.isArray(obj.modelDays)) {
      const outEvents: ParsedEventRecord[] = [];
      for (const item of obj.modelDays) {
        if (!item || typeof item !== 'object') continue;
        const row = item as Record<string, unknown>;
        const rawDate = typeof row.date === 'string' ? row.date.trim() : '';
        const baseTs = normalizeTs(row.date);
        if (!baseTs) continue;
        const ts = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? baseTs + 12 * 3600_000 : baseTs;
        const inp = Number(row.inputTokens ?? 0) || 0;
        const cac = Number(row.cachedInputTokens ?? 0) || 0;
        const outTok = Number(row.outputTokens ?? 0) || 0;
        const tot = Number(row.totalTokens ?? 0) || Math.max(0, inp - cac) + cac + outTok;
        if (tot <= 0) continue;
        const unc = Math.max(0, tot - cac - outTok);
        const mod =
          typeof row.model === 'string' && row.model.trim() ? row.model.trim() : 'gpt-6.2-sol';
        outEvents.push({
          provider: 'openai',
          timestampMs: ts,
          tokens: tot,
          uncachedTokens: unc,
          cachedTokens: cac,
          outputTokens: outTok,
          prompts: 1,
          sessionKey: `codex-daily:${rawDate || ts}:${mod}`,
          model: mod,
          minutesEstimate: Math.min(240, Math.max(5, Math.round(tot / 5_000_000))),
          sourceLabel: fileName,
        });
      }
      return outEvents;
    }

    // 2. T3 Code usage-scan-cache*.json format
    if (obj.files && typeof obj.files === 'object' && Array.isArray(obj.models)) {
      const filesMap = obj.files as Record<string, { r?: unknown[][] }>;
      const models = obj.models as string[];
      const seenSigs = new Set<string>();
      const outEvents: ParsedEventRecord[] = [];
      for (const [fp, entry] of Object.entries(filesMap)) {
        const rows = Array.isArray(entry?.r) ? entry.r : [];
        if (rows.length === 0) continue;
        const prov: ProviderId = fp.includes('.claude') ? 'claude' : 'openai';
        const uuid = extractUuidFromText(fp) ?? fp;
        const sKey = `${prov === 'claude' ? 'claude' : 'codex'}:${uuid}`;
        for (const r of rows) {
          const ts = Number(r[0] ?? 0);
          if (!ts) continue;
          const mIdx = Number(r[1] ?? -1);
          const modelName =
            mIdx >= 0 && mIdx < models.length
              ? models[mIdx]
              : prov === 'claude'
                ? 'claude-sonnet-4-6'
                : 'gpt-6.2-sol';
          const uncIn = Number(r[3] ?? 0) || 0;
          const cac = Number(r[4] ?? 0) || 0;
          const cw = Number(r[5] ?? 0) || 0;
          const outTok = Number(r[6] ?? 0) || 0;
          const unc = uncIn + cw;
          const proc = unc + cac + outTok;
          if (proc <= 0) continue;
          const sig =
            typeof r[8] === 'string' && r[8]
              ? r[8]
              : `${prov}|${Math.floor(ts / 1000)}|${unc}|${cac}|${outTok}`;
          if (seenSigs.has(sig)) continue;
          seenSigs.add(sig);
          outEvents.push({
            provider: prov,
            timestampMs: ts,
            tokens: proc,
            uncachedTokens: unc,
            cachedTokens: cac,
            outputTokens: outTok,
            prompts: 0,
            sessionKey: sKey,
            model: modelName,
            minutesEstimate: 1,
            sourceLabel: fileName,
          });
        }
      }
      return outEvents;
    }

    // 3. T3 Code usage-summary-cache*.json format
    if (Array.isArray(obj.entries)) {
      let bestBuckets: Array<Record<string, unknown>> = [];
      for (const item of obj.entries) {
        if (!item || typeof item !== 'object') continue;
        const summary = (item as Record<string, unknown>).summary as
          | Record<string, unknown>
          | undefined;
        const buckets = Array.isArray(summary?.buckets)
          ? (summary.buckets as Array<Record<string, unknown>>)
          : [];
        if (buckets.length > bestBuckets.length) {
          bestBuckets = buckets;
        }
      }
      if (bestBuckets.length > 0) {
        const outEvents: ParsedEventRecord[] = [];
        for (const b of bestBuckets) {
          const dayStr = typeof b.day === 'string' ? b.day.trim() : '';
          const baseTs = normalizeTs(dayStr);
          if (!baseTs) continue;
          const ts = /^\d{4}-\d{2}-\d{2}$/.test(dayStr) ? baseTs + 12 * 3600_000 : baseTs;
          const rawProv = String(b.provider ?? '').toLowerCase();
          const prov: ProviderId =
            rawProv === 'antigravity' || rawProv.includes('gemini')
              ? 'gemini'
              : rawProv.includes('claude')
                ? 'claude'
                : rawProv.includes('cursor') || rawProv.includes('copilot')
                  ? 'cursor'
                  : 'openai';
          const totals = (b.totals && typeof b.totals === 'object' ? b.totals : {}) as Record<
            string,
            unknown
          >;
          const uncIn = Number(totals.uncachedInputTokens ?? 0) || 0;
          const cac = Number(totals.cachedInputTokens ?? 0) || 0;
          const cw = Number(totals.cacheCreationTokens ?? 0) || 0;
          const outTok = Number(totals.outputTokens ?? 0) || 0;
          const unc = uncIn + cw;
          const proc = unc + cac + outTok;
          if (proc <= 0) continue;
          const model = typeof b.model === 'string' && b.model.trim() ? b.model.trim() : undefined;
          const sess = Number(b.sessions ?? 1) || 1;
          outEvents.push({
            provider: prov,
            timestampMs: ts,
            tokens: proc,
            uncachedTokens: unc,
            cachedTokens: cac,
            outputTokens: outTok,
            prompts: sess,
            sessionKey: `t3-summary:${prov}:${dayStr}:${model ?? 'unknown'}`,
            model,
            minutesEstimate: sess * 15,
            sourceLabel: fileName,
          });
        }
        return outEvents;
      }
    }

    if (Array.isArray(obj.conversations)) {
      parsed = obj.conversations;
    }
  }

  if (!Array.isArray(parsed) || parsed.length === 0) return [];
  const sample = parsed[0] as Record<string, unknown>;

  if (sample && typeof sample === 'object') {
    if ('mapping' in sample) {
      return parseChatGptJson(parsed, fileName);
    }
    if ('chat_messages' in sample) {
      return parseClaudeJson(parsed, fileName);
    }
    if ('header' in sample || 'titleUrl' in sample || ('time' in sample && 'title' in sample)) {
      return parseGeminiTakeoutJson(parsed, fileName);
    }
  }
  return [];
}

export async function parseUploadedFiles(files: File[]): Promise<{
  events: ParsedEventRecord[];
  acceptedFiles: string[];
  warnings: string[];
}> {
  const events: ParsedEventRecord[] = [];
  const acceptedFiles: string[] = [];
  const warnings: string[] = [];

  for (const file of files) {
    const lower = file.name.toLowerCase();
    try {
      if (lower.endsWith('.zip')) {
        const buffer = new Uint8Array(await file.arrayBuffer());
        const entries = unzipSync(buffer);
        let zipCount = 0;
        for (const [entryPath, content] of Object.entries(entries)) {
          const entryLower = entryPath.toLowerCase();
          if (entryLower.endsWith('.jsonl')) {
            const text = strFromU8(content);
            const parsed = parseJsonlUsageText(text, `${file.name}/${entryPath}`);
            if (parsed.length > 0) {
              events.push(...parsed);
              zipCount += parsed.length;
            }
          } else if (entryLower.endsWith('.json')) {
            const text = strFromU8(content);
            const parsed = parseJsonExportText(text, `${file.name}/${entryPath}`);
            if (parsed.length > 0) {
              events.push(...parsed);
              zipCount += parsed.length;
            }
          } else if (entryLower.endsWith('.csv')) {
            const text = strFromU8(content);
            const parsed = parseCsvUsageText(text, `${file.name}/${entryPath}`);
            if (parsed.length > 0) {
              events.push(...parsed);
              zipCount += parsed.length;
            }
          } else if (entryLower.endsWith('.html')) {
            const text = strFromU8(content);
            const parsed = parseGeminiTakeoutHtml(text, `${file.name}/${entryPath}`);
            if (parsed.length > 0) {
              events.push(...parsed);
              zipCount += parsed.length;
            }
          }
        }
        if (zipCount > 0) {
          acceptedFiles.push(file.name);
        } else {
          warnings.push(`No recognized AI conversations found inside ${file.name}.`);
        }
      } else if (lower.endsWith('.jsonl')) {
        const text = await file.text();
        const parsed = parseJsonlUsageText(text, file.name);
        if (parsed.length > 0) {
          events.push(...parsed);
          acceptedFiles.push(file.name);
        } else {
          warnings.push(`No recognized Codex or Claude turns found in ${file.name}.`);
        }
      } else if (lower.endsWith('.json')) {
        const text = await file.text();
        const parsed = parseJsonExportText(text, file.name);
        if (parsed.length > 0) {
          events.push(...parsed);
          acceptedFiles.push(file.name);
        } else {
          warnings.push(`Could not recognize JSON structure in ${file.name}.`);
        }
      } else if (lower.endsWith('.csv')) {
        const text = await file.text();
        const parsed = parseCsvUsageText(text, file.name);
        if (parsed.length > 0) {
          events.push(...parsed);
          acceptedFiles.push(file.name);
        } else {
          warnings.push(`No usage rows recognized in ${file.name}.`);
        }
      } else if (lower.endsWith('.html') || lower.endsWith('.htm')) {
        const text = await file.text();
        const parsed = parseGeminiTakeoutHtml(text, file.name);
        if (parsed.length > 0) {
          events.push(...parsed);
          acceptedFiles.push(file.name);
        } else {
          warnings.push(`No Gemini activity entries found in ${file.name}.`);
        }
      } else {
        warnings.push(`Unsupported file type: ${file.name}`);
      }
    } catch {
      warnings.push(`Failed to read ${file.name}.`);
    }
  }

  return { events, acceptedFiles, warnings };
}
