export interface SlideDescriptor {
  id: 'overview' | 'squad' | 'rhythm' | 'superpowers' | 'studio';
  shortTitle: string;
  title: string;
  subtitle: string;
}

export const STORY_SLIDES: readonly SlideDescriptor[] = [
  {
    id: 'overview',
    shortTitle: 'Overview',
    title: '2026 AI Telemetry',
    subtitle: 'Local sessions, active days, processed vs. cached tokens, and model distribution.',
  },
  {
    id: 'squad',
    shortTitle: 'Mascot Squad',
    title: 'Provider Roster',
    subtitle: 'Compare Clawd, Codex, Bugdroid, and Copilot across your local logs.',
  },
  {
    id: 'rhythm',
    shortTitle: 'Streaks & Rhythm',
    title: 'Monthly & Hourly Cadence',
    subtitle: 'Token throughput across the calendar and prompt density around the 24-hour clock.',
  },
  {
    id: 'superpowers',
    shortTitle: 'Superpowers',
    title: 'Working Habits & Context Reuse',
    subtitle: 'Derived locally from session timestamps, cache hits, and turn patterns.',
  },
  {
    id: 'studio',
    shortTitle: 'Card Studio',
    title: 'Share Card & PNG Export',
    subtitle: 'Customize the headline or handle and export a 3x portrait card.',
  },
];

export const MONTH_LABELS: readonly string[] = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export const APP_COPY = {
  appName: 'RecapAI',
  yearBadge: '2026 YEAR IN REVIEW',
  demoIndicator: 'DEMO PREVIEW',
  demoHint: 'Showing sample preview figures. Connect local logs or drop chat exports to inspect real usage.',
  loadDataBtn: 'Load Your Data',
  exportCardBtn: 'Download PNG Card',
  exportingBtn: 'Exporting 3x PNG...',
  exportedBtn: 'Saved PNG',
  prevSlideLabel: 'Previous chapter',
  nextSlideLabel: 'Next chapter',
  drawerTitle: 'Local Telemetry & Exports',
  drawerSubtitle:
    'Processed strictly on your machine. Scans ~/.claude, ~/.codex (.jsonl & .zst), Antigravity/Gemini DBs, Cursor, and Copilot.',
  localScanHeading: 'Rescan local coding logs',
  localScanDesc:
    'Reads ~/.claude, ~/.codex/sessions & archived_sessions (.jsonl.zst), Antigravity & Gemini CLI, Cursor state.vscdb, and GitHub Copilot Chat.',
  localScanAction: 'Rescan Local Logs',
  localScanRunning: 'Scanning local logs...',
  dropzoneHeading: 'Merge remote Codex logs or exports',
  dropzoneDesc:
    'Drop remote .codex/sessions .jsonl/.zip logs, Codex daily-token-usage.json, T3 usage-scan-cache.json, ChatGPT/Claude exports, Gemini Takeout, or Cursor CSVs.',
  dropzoneAction: 'Select files',
  resetDemoAction: 'Switch to Demo Preview',
  privacyToggleLabel: 'Replace token counts with prompt counts on card',
  handleInputLabel: 'Card footer handle (optional)',
  headlineInputLabel: 'Card headline',
} as const;
