import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { zipSync, strToU8 } from 'fflate';
import {
  parseCsvUsageText,
  parseJsonExportText,
  parseJsonlUsageText,
} from '../src/parsers/exportParser.ts';
import {
  buildRecapDataset,
  computeLongestStreak,
  formatCompactNumber,
  formatPreciseCompactNumber,
  formatTaskDuration,
  parseCompactTokenInput,
  parseDurationToMinutes,
} from '../src/parsers/mergeRecap.ts';
import { scanLocalAiUsage } from './localScannerCore.ts';

async function runParserTests() {
  // 1. Streak computation test
  const streak = computeLongestStreak([
    '2026-01-01',
    '2026-01-02',
    '2026-01-03',
    '2026-01-05',
    '2026-01-06',
  ]);
  assert.equal(streak, 3, 'Expected longest streak of 3 consecutive days');

  // 2. ChatGPT conversations.json test
  const chatGptPayload = JSON.stringify([
    {
      conversation_id: 'cgpt-1',
      create_time: 1770000000,
      default_model_slug: 'gpt-5-codex',
      mapping: {
        n1: {
          message: {
            author: { role: 'user' },
            create_time: 1770000010,
            content: { parts: ['Please fix this bug and ship the release'] },
          },
        },
        n2: {
          message: {
            author: { role: 'assistant' },
            create_time: 1770000020,
            metadata: { model_slug: 'gpt-5-codex' },
            content: { parts: ['Here is the clean patch ready for production.'] },
          },
        },
      },
    },
  ]);
  const chatGptEvents = parseJsonExportText(chatGptPayload, 'conversations.json');
  assert.equal(chatGptEvents.length, 2);
  assert.equal(chatGptEvents[0].provider, 'openai');
  assert.equal(chatGptEvents[0].politeHits, 1);
  assert.equal(chatGptEvents[0].bugFixHits, 1);
  assert.equal(chatGptEvents[0].shipHits, 1);

  // 3. Claude conversations.json test
  const claudePayload = JSON.stringify([
    {
      uuid: 'cl-1',
      created_at: '2026-04-12T10:00:00Z',
      chat_messages: [
        { sender: 'human', text: 'Thank you for designing the mascot SVG!', created_at: '2026-04-12T10:00:00Z' },
        { sender: 'assistant', text: 'Happy to help!', created_at: '2026-04-12T10:00:10Z' },
      ],
    },
  ]);
  const claudeEvents = parseJsonExportText(claudePayload, 'claude-conversations.json');
  assert.equal(claudeEvents.length, 2);
  assert.equal(claudeEvents[0].provider, 'claude');
  assert.equal(claudeEvents[0].politeHits, 1);

  // 4. Gemini Takeout JSON test
  const geminiPayload = JSON.stringify([
    {
      header: 'Gemini Apps',
      title: 'Prompted build a multi-provider AI year recap',
      time: '2026-05-04T22:15:00Z',
    },
  ]);
  const geminiEvents = parseJsonExportText(geminiPayload, 'MyActivity.json');
  assert.equal(geminiEvents.length, 1);
  assert.equal(geminiEvents[0].provider, 'gemini');
  assert.equal(geminiEvents[0].shipHits, 1);

  // 5. Cursor/Provider CSV test (including fallback model when Model column is omitted)
  const csvPayload = [
    'Date,Provider,Model,Input Tokens,Output Tokens,Requests',
    '2026-05-05T14:00:00Z,cursor,cursor-composer,12000,4000,6',
  ].join('\n');
  const csvEvents = parseCsvUsageText(csvPayload, 'cursor-usage.csv');
  assert.equal(csvEvents.length, 1);
  assert.equal(csvEvents[0].provider, 'cursor');
  assert.equal(csvEvents[0].tokens, 16000);
  assert.equal(csvEvents[0].prompts, 6);

  const csvNoModelPayload = [
    'Date,Provider,Tokens,Requests',
    '2026-05-06T12:00:00Z,cursor,8500,3',
  ].join('\n');
  const csvNoModelEvents = parseCsvUsageText(csvNoModelPayload, 'cursor-summary.csv');
  assert.equal(csvNoModelEvents.length, 1);
  assert.equal(csvNoModelEvents[0].model, 'cursor-csv');
  assert.equal(csvNoModelEvents[0].tokens, 8500);

  // 6. Zip packing smoke check (ensures fflate works symmetrically)
  const zipped = zipSync({ 'conversations.json': strToU8(chatGptPayload) });
  assert.ok(zipped.byteLength > 20);

  // 6b. Remote Codex JSONL & Codex Usage daily-token-usage.json importer checks
  const remoteJsonlSample = [
    JSON.stringify({
      timestamp: '2026-12-08T05:00:00Z',
      type: 'session_meta',
      payload: { id: '01a99999-aaaa-bbbb-cccc-1234567890ef', model: 'gpt-6.2-astra' },
    }),
    JSON.stringify({
      timestamp: '2026-12-08T05:00:02Z',
      type: 'turn_context',
      payload: { model: 'gpt-6.2-astra' },
    }),
    JSON.stringify({
      timestamp: '2026-12-08T05:00:03Z',
      type: 'event_msg',
      payload: { type: 'user_message', message: 'Please build a fast exporter' },
    }),
    JSON.stringify({
      timestamp: '2026-12-08T05:00:10Z',
      type: 'event_msg',
      payload: {
        type: 'token_count',
        info: {
          total_token_usage: { total_tokens: 100000 },
          last_token_usage: {
            input_tokens: 95000,
            cached_input_tokens: 80000,
            output_tokens: 5000,
          },
        },
      },
    }),
  ].join('\n');
  const remoteJsonlEvents = parseJsonlUsageText(
    remoteJsonlSample,
    'rollout-2026-12-08-01a99999-aaaa-bbbb-cccc-1234567890ef.jsonl'
  );
  assert.equal(remoteJsonlEvents.length, 2);
  assert.equal(remoteJsonlEvents[1].provider, 'openai');
  assert.equal(remoteJsonlEvents[1].model, 'gpt-6.2-astra');
  assert.equal(remoteJsonlEvents[1].tokens, 100000);
  assert.equal(remoteJsonlEvents[1].cachedTokens, 80000);
  const remoteMerged = buildRecapDataset(remoteJsonlEvents, {
    year: 2026,
    dataMode: 'export',
  });
  assert.equal(remoteMerged.providers.openai.recentModel, 'gpt-6.2-astra');
  assert.ok((remoteMerged.providers.openai.modelLastSeen['gpt-6.2-astra'] ?? 0) > 0);

  const codexUsageSample = JSON.stringify({
    version: 1,
    modelDays: [
      {
        date: '2026-12-08',
        model: 'gpt-6.2-astra',
        inputTokens: 1_200_000_000,
        cachedInputTokens: 1_150_000_000,
        outputTokens: 12_000_000,
        totalTokens: 1_212_000_000,
      },
    ],
  });
  const dtuEvents = parseJsonExportText(codexUsageSample, 'daily-token-usage.json');
  assert.equal(dtuEvents.length, 1);
  assert.equal(dtuEvents[0].provider, 'openai');
  assert.equal(dtuEvents[0].model, 'gpt-6.2-astra');
  assert.equal(dtuEvents[0].tokens, 1_212_000_000);
  assert.equal(dtuEvents[0].cachedTokens, 1_150_000_000);

  // 7. Hybrid merge, 90d vs 2026 scope, formatters & cloud override check
  assert.equal(formatCompactNumber(18_400_000_000), '18.4B');
  assert.equal(formatCompactNumber(590_735_769), '591M');
  assert.equal(formatPreciseCompactNumber(7_162_000_000), '7.16B');
  assert.equal(formatTaskDuration(1094), '18h 14m');
  assert.equal(parseCompactTokenInput('79.7B'), 79_700_000_000);
  assert.equal(parseDurationToMinutes('18h 14m'), 1094);

  const syntheticYearEvents = [
    ...chatGptEvents,
    ...claudeEvents,
    ...geminiEvents,
    ...csvEvents,
    {
      provider: 'openai' as const,
      timestampMs: Date.parse('2026-10-15T14:00:00Z'),
      tokens: 2_000_000_000,
      uncachedTokens: 100_000_000,
      cachedTokens: 1_880_000_000,
      outputTokens: 20_000_000,
      prompts: 12,
      sessionKey: 'codex:recent-1',
      model: 'gpt-6.2-sol',
      minutesEstimate: 45,
      sourceLabel: '~/.codex/sessions',
    },
    {
      provider: 'openai' as const,
      timestampMs: Date.parse('2026-06-01T14:00:00Z'),
      tokens: 500_000_000,
      uncachedTokens: 50_000_000,
      cachedTokens: 440_000_000,
      outputTokens: 10_000_000,
      prompts: 8,
      sessionKey: 'codex:arch-1',
      model: 'gpt-5.6-sol',
      minutesEstimate: 25,
      sourceLabel: '~/.codex/archived_sessions',
    },
  ];

  const merged2026 = buildRecapDataset(syntheticYearEvents, {
    year: 2026,
    timeScope: '2026',
    dataMode: 'hybrid',
    cloudOverrides: {
      enabled: true,
      codexLifetimeTokensText: '79.7B',
      codexPeakDayTokensText: '4.3B',
      codexLongestTaskText: '18h 14m',
      codexLongestStreakDaysText: '104',
    },
  });
  assert.equal(merged2026.isDemo, false);
  assert.equal(merged2026.dataMode, 'hybrid');
  assert.ok(merged2026.providers.claude.available);
  assert.ok(merged2026.providers.openai.available);
  assert.ok(merged2026.providers.gemini.available);
  assert.ok(merged2026.providers.cursor.available);
  assert.equal(merged2026.quirks.politeCount, 2);
  assert.equal(merged2026.providers.openai.tokens, 79_700_000_000);
  assert.equal(merged2026.peakDayTokens, 4_300_000_000);
  assert.equal(merged2026.longestTaskMinutes, 1094);
  assert.equal(merged2026.longestStreak, 104);
  assert.ok(
    (merged2026.providers.openai.models['Codex Cloud (synced)'] ?? 0) > 0,
    'Cloud token delta must be attributed under Codex Cloud (synced) in models'
  );
  assert.equal(
    Math.round(Object.values(merged2026.providers.openai.models).reduce((a, b) => a + b, 0)),
    merged2026.providers.openai.tokens,
    'Provider model tokens must sum to provider total tokens even with cloudOverrides'
  );
  assert.equal(
    Math.round(Object.values(merged2026.allModels).reduce((a, b) => a + b, 0)),
    merged2026.totalTokens,
    'allModels tokens must sum to dataset.totalTokens'
  );

  // Also check CSV without Model column populates provider models cleanly
  const csvOnlyMerged = buildRecapDataset(csvNoModelEvents, {
    year: 2026,
    timeScope: '2026',
    dataMode: 'export',
  });
  assert.equal(csvOnlyMerged.providers.cursor.models['cursor-csv'], 8500);

  const merged90d = buildRecapDataset(syntheticYearEvents, {
    year: 2026,
    timeScope: '90d',
    dataMode: 'local',
    cloudOverrides: {
      enabled: true,
      codexLifetimeTokensText: '79.7B',
      codexPeakDayTokensText: '4.3B',
      codexLongestTaskText: '18h 14m',
      codexLongestStreakDaysText: '104',
    },
  });
  assert.equal(merged90d.windowLabel, 'Last 90 Days');
  // 90d excludes archived_sessions and ignores cloudOverrides
  assert.equal(merged90d.providers.openai.tokens, 2_000_000_000);

  // 7b. Automatic codexCloudSync daily-bucket & exact lifetime reconciliation test
  const cloudSyncTestPayload = {
    syncedAt: '2026-12-08T12:00:00.000Z',
    lifetimeTokens: 50_000_000_000,
    peakDailyTokens: 3_500_000_000,
    longestRunningTurnSec: 54_000,
    longestStreakDays: 60,
    currentStreakDays: 0,
    dailyUsageBuckets: [
      // Synthetic UTC day where local is 500M and cloud is 200M (tests negative day offset)
      { startDate: '2026-06-01', tokens: 200_000_000 },
      // Synthetic UTC days inside 90d window with extra remote/cloud usage
      { startDate: '2026-10-15', tokens: 20_000_000_000 },
      { startDate: '2026-11-20', tokens: 30_000_000_000 },
    ],
  };
  const cloudSynced2026 = buildRecapDataset(syntheticYearEvents, {
    year: 2026,
    timeScope: '2026',
    dataMode: 'local',
    codexCloudSync: cloudSyncTestPayload,
  });
  assert.equal(cloudSynced2026.cloudSynced, true);
  assert.equal(
    cloudSynced2026.providers.openai.tokens,
    50_000_000_000,
    '2026 codexCloudSync must reconcile exactly to lifetimeTokens even with negative UTC-day offsets'
  );
  assert.ok(
    (cloudSynced2026.providers.openai.models['Codex Cloud & Remote'] ?? 0) > 0,
    'Cloud delta must populate Codex Cloud & Remote model'
  );
  assert.equal(
    Math.round(Object.values(cloudSynced2026.providers.openai.models).reduce((a, b) => a + b, 0)),
    cloudSynced2026.providers.openai.tokens
  );
  assert.equal(
    Math.round(Object.values(cloudSynced2026.allModels).reduce((a, b) => a + b, 0)),
    cloudSynced2026.totalTokens
  );

  const cloudSynced90d = buildRecapDataset(syntheticYearEvents, {
    year: 2026,
    timeScope: '90d',
    dataMode: 'local',
    codexCloudSync: cloudSyncTestPayload,
  });
  assert.ok(cloudSynced90d.cloudSynced);
  assert.ok(
    cloudSynced90d.providers.openai.tokens > 40_000_000_000 &&
      cloudSynced90d.providers.openai.tokens <= cloudSynced2026.providers.openai.tokens
  );

  // 8. Local scanner privacy & accuracy check
  const localScan = await scanLocalAiUsage(2026, true);
  assert.ok(Array.isArray(localScan.events));
  for (const ev of localScan.events.slice(0, 50)) {
    const keys = Object.keys(ev);
    assert.ok(!keys.includes('text'), 'Local scan must never leak raw text fields');
    assert.ok(!keys.includes('content'), 'Local scan must never leak raw content fields');
  }

  for (const hint of localScan.remoteHints ?? []) {
    assert.ok(!/env_e_[0-9a-f]+/i.test(hint), 'remoteHints must never expose env_e_ IDs');
    assert.ok(!/\buser-[A-Za-z0-9]{10,}/.test(hint), 'remoteHints must never expose user IDs');
  }

  if (localScan.codexCloudSync) {
    const allowedCloudKeys = new Set([
      'syncedAt',
      'lifetimeTokens',
      'peakDailyTokens',
      'longestRunningTurnSec',
      'longestStreakDays',
      'currentStreakDays',
      'dailyUsageBuckets',
    ]);
    for (const k of Object.keys(localScan.codexCloudSync)) {
      assert.ok(allowedCloudKeys.has(k), `Unexpected field in codexCloudSync: ${k}`);
    }
  }

  const local2026 = buildRecapDataset(localScan.events, {
    year: 2026,
    timeScope: '2026',
    dataMode: 'local',
    codexCloudSync: null,
    longestTaskMinutesByProvider: localScan.longestTaskMinutesByProvider,
    remoteHints: localScan.remoteHints,
  });
  const local90d = buildRecapDataset(localScan.events, {
    year: 2026,
    timeScope: '90d',
    dataMode: 'local',
    codexCloudSync: null,
    longestTaskMinutesByProvider: localScan.longestTaskMinutesByProvider,
    remoteHints: localScan.remoteHints,
  });
  const localCloud2026 = localScan.codexCloudSync
    ? buildRecapDataset(localScan.events, {
        year: 2026,
        timeScope: '2026',
        dataMode: 'local',
        codexCloudSync: localScan.codexCloudSync,
        longestTaskMinutesByProvider: localScan.longestTaskMinutesByProvider,
      })
    : null;
  const localCloud90d = localScan.codexCloudSync
    ? buildRecapDataset(localScan.events, {
        year: 2026,
        timeScope: '90d',
        dataMode: 'local',
        codexCloudSync: localScan.codexCloudSync,
        longestTaskMinutesByProvider: localScan.longestTaskMinutesByProvider,
      })
    : null;
  // Universal mathematical & telemetry consistency invariants (work on any machine, 0 or >10B tokens)
  assert.ok(local90d.totalTokens <= local2026.totalTokens, '90d tokens cannot exceed full-year tokens');
  assert.ok(local90d.totalSessions <= local2026.totalSessions, '90d sessions cannot exceed full-year sessions');
  if (localCloud2026 && localCloud90d) {
    assert.ok(
      localCloud90d.totalTokens <= localCloud2026.totalTokens,
      'Cloud-synced 90d tokens cannot exceed full-year tokens'
    );
  }

  const invariantSets: Array<[string, ReturnType<typeof buildRecapDataset>]> = [
    ['local2026', local2026],
    ['local90d', local90d],
  ];
  if (localCloud2026) invariantSets.push(['localCloud2026', localCloud2026]);
  if (localCloud90d) invariantSets.push(['localCloud90d', localCloud90d]);

  for (const [label, ds] of invariantSets) {
    assert.ok(ds.totalCachedTokens <= ds.totalTokens, `${label}: cachedTokens cannot exceed totalTokens`);
    const breakdownSum = ds.totalUncachedTokens + ds.totalCachedTokens + ds.totalOutputTokens;
    assert.ok(
      Math.abs(ds.totalTokens - breakdownSum) <= 4,
      `${label}: totalTokens must equal uncached + cached + output (got ${ds.totalTokens} vs ${breakdownSum})`
    );
    const allModelSum = Math.round(Object.values(ds.allModels).reduce((a, b) => a + b, 0));
    assert.equal(allModelSum, ds.totalTokens, `${label}: allModels sum must match totalTokens`);

    for (const pid of ['claude', 'openai', 'gemini', 'cursor'] as const) {
      const prov = ds.providers[pid];
      assert.ok(prov.cachedTokens <= prov.tokens, `${label}.${pid}: cachedTokens <= tokens`);
      const provModelSum = Math.round(Object.values(prov.models).reduce((a, b) => a + b, 0));
      assert.equal(provModelSum, prov.tokens, `${label}.${pid}: models sum must match provider.tokens`);
    }
  }

  // Verify any remoteHints YYYY-MM-DD uses the same local calendar date as the latest Codex token event
  let latestLocalCodexTs = 0;
  for (const ev of localScan.events) {
    if (ev.provider === 'openai' && ev.tokens > 0 && ev.timestampMs > latestLocalCodexTs) {
      latestLocalCodexTs = ev.timestampMs;
    }
  }
  if (latestLocalCodexTs > 0) {
    const dt = new Date(latestLocalCodexTs);
    const expectedDay = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    for (const hint of localScan.remoteHints ?? []) {
      const m = /\b(20\d{2}-\d{2}-\d{2})\b/.exec(hint);
      if (m) {
        assert.equal(m[1], expectedDay, 'remoteHints date must match local calendar day');
      }
    }
  }

  // 9. Google stitch::react-components structural audit on src/components & src/App.tsx
  const tsxFiles: string[] = [path.resolve('src/App.tsx')];
  const compRoot = path.resolve('src/components');
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.tsx')) tsxFiles.push(full);
    }
  };
  walk(compRoot);

  for (const filePath of tsxFiles) {
    const base = path.basename(filePath, '.tsx');
    const code = fs.readFileSync(filePath, 'utf8');
    assert.match(
      code,
      new RegExp(`export\\s+interface\\s+${base}Props\\b`),
      `${filePath} must export interface ${base}Props`
    );
    assert.match(
      code,
      new RegExp(`Readonly<${base}Props>`),
      `${filePath} must type props as Readonly<${base}Props>`
    );
    assert.equal(
      /#[0-9a-fA-F]{3,8}/.test(code),
      false,
      `${filePath} must not contain raw hex colors (keep tokens in src/data/providerThemes.ts or src/styles/tokens.css)`
    );
  }

  console.log(
    `All parser, merge, local scanner privacy (${localScan.eventsCount} local events found), and React architecture checks passed (${tsxFiles.length} TSX files verified).`
  );
}

void runParserTests();
