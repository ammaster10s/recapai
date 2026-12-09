# RecapAI — 2026 AI Year in Review

A local-first **2026 AI Year in Review** web studio that transforms your local coding agent logs and exported chat histories across **Claude**, **ChatGPT & Codex**, **Gemini & Antigravity**, **Cursor**, and **GitHub Copilot** into an interactive 5-chapter story deck and downloadable `3x` PNG collector cards.

## Features

- **Cross-Provider Telemetry Studio**: Switch live between **All AI** (4-mascot ensemble) and individual provider editions (**Claude / Clawd**, **ChatGPT & Codex**, **Gemini & Antigravity / Bugdroid**, **Cursor & Copilot**).
- **2026 Full Year & Last 90 Days Scopes**: Toggle between full-year history and a clean 90-day rolling window (matching terminal usage dashboards).
- **Accurate Processed-Token Accounting**: Separates total processed tokens (`uncached + cached + output`), handles Codex cumulative rollout offsets and thread forks cleanly, and deduplicates overlapping stream chunks.
- **Full Model Explorer**: Sort models by **Most Tokens** or **Newest Active**, inspect exact last-seen dates, expand the full model list, and switch between the **Providers** breakdown and the **All Models** view on the **All AI** tab.
- **Automatic Codex Cloud Sync**: When signed into the Codex CLI / Desktop app, RecapAI automatically queries the official `codex app-server --stdio` JSON-RPC protocol (`account/usage/read`) to merge cloud web runs and remote-host Codex usage with local machine logs, with an instant `Cloud + Local | Local Only` toggle on the overview header.
- **Browser Export Merger**: Drag and drop `.jsonl`, `.zip` (including zipped `.jsonl` logs from remote servers), Codex `daily-token-usage.json`, `usage-scan-cache*.json`, ChatGPT `conversations.json`, Claude exports, Google Takeout Gemini JSON/HTML, or provider CSVs.
- **Manual Profile Override Fallback**: Optionally enter multi-device lifetime totals directly in `Load Your Data` when the Codex CLI is not available.
- **5-Chapter Story Deck & PNG Export**: Step through *Overview*, *Mascot Squad*, *Streaks & Rhythm*, *Superpowers*, and *Card Studio*, toggle privacy mode (prompts instead of token counts), customize your headline/handle, and export `3x` retina portrait PNG cards via `html-to-image`.

## Privacy Architecture

RecapAI runs **100% locally** on your machine and in your browser:

- Local scanning runs strictly via a local Vite dev/preview middleware (`/api/local-scan`) or offline CLI (`npm run scan`).
- Only aggregate counts, session keys, model identifiers, timestamps, and keyword hit counters (`please`/`thank you`, `fix`/`bug`, `ship`/`deploy`) are kept in memory or `public/local-recap.json`.
- Raw prompts, chat messages, API keys, and file contents are **never** stored or uploaded anywhere.
- `public/local-recap.json` is listed in `.gitignore` so personal usage telemetry is never committed by git.

## Requirements

- **Node.js `22.5+`** (uses built-in `node:sqlite` `DatabaseSync` with `npm`). Tested with Node `v26.0.0`.
- **npm** (`package-lock.json` is included).

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:5173`. On startup, RecapAI automatically scans supported local coding logs on your machine (append `?demo=1` to preview the built-in synthetic demo dataset instead).

To generate an offline snapshot for `vite preview` or static hosting:

```bash
npm run scan
npm run preview
```

## Supported Local Log Locations & Browser Imports

### Local Machine Scanner (`scripts/localScannerCore.ts`)
- **Claude Code**: `~/.claude/projects/**/*.jsonl` (and `~/.t3/userdata/usage-scan-cache*.json` when available)
- **Codex CLI & Desktop**: `~/.codex/sessions`, `~/.codex/archived_sessions` (`.jsonl` and `.jsonl.zst`), `~/.codex/history.jsonl`, alternate `~/.codex-*` homes, `~/.codex/state_*.sqlite`
- **Gemini & Antigravity**: `~/.t3/userdata/usage-antigravity-cache*.json`, `~/.gemini/antigravity`, `~/.gemini/tmp/**/chats/*.json`
- **Cursor & GitHub Copilot** (macOS, Linux, and Windows user config paths): Cursor `state.vscdb` (`aiService.prompts`, `composer.composerData`, `aiCodeTracking.dailyStats.*`) and VS Code / VS Code Insiders `chatSessions/*.json`

### Browser Drag-and-Drop (`Load Your Data`)
- Remote Codex `.jsonl` rollouts or `.zip` archives of `.jsonl` session files
- `daily-token-usage.json` and `usage-scan-cache*.json`
- ChatGPT (`conversations.json` / `.zip`) & Claude web exports
- Google Takeout Gemini Activity (`.json` / `.html`)
- CSV usage exports (`Date,Provider,Model,Input Tokens,Output Tokens,Requests`)

## Verification & Build

```bash
# Run parser, merge, local scanner invariants, privacy checks, and TSX component AST checks
npm run verify:data

# Type-check and build production bundle
npm run build
```
