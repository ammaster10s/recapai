# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

delegated: React + TypeScript + Vite + Motion (runs as a client-side web app anywhere, with an optional local Node/Vite scanner for local coding logs)

## Users

Developers, builders, and everyday AI power-users looking back at a year of building, chatting, and pair-programming across multiple AI tools who want a joyful, shareable summary of their real usage without uploading private chat histories to third-party servers.

## Product Purpose

Turn scattered local AI coding logs and downloaded chat exports across Claude, ChatGPT/Codex, Gemini, and Cursor/Copilot into an animated "Year in Review" story deck and downloadable portrait summary cards.

## Positioning

100% local/hybrid cross-provider recap—combines local CLI/IDE session telemetry (`~/.claude`, `~/.codex`, `~/.gemini`, Cursor/Copilot) with browser-parsed chat exports (`conversations.json` / `.zip` / `.csv` / `.html`) so no raw prompt ever leaves the user's machine.

## Operating Context

Used at year-end (or any milestone check-in) on desktop or mobile browsers to explore personal AI habits and export high-DPI portrait PNG cards for X, Discord, Slack, and team channels.

## Capabilities and Constraints

- Instant synthetic demo mode out of the box (must be clearly labeled synthetic/demo in the app shell chrome, omitted from exported PNG cards) so every slide, mascot, and interaction works immediately.
- On-demand read-only local machine scan via `/api/local-scan` or `npm run scan` aggregating `~/.claude`, `~/.codex`, `~/.gemini`, Cursor, and GitHub Copilot metadata without storing or transmitting raw prompts.
- Client-side `.zip`, `.json`, `.csv`, and `.html` drag-and-drop merging for ChatGPT, Claude.ai, Google Takeout Gemini, and Cursor/provider usage exports.
- Animated 5-slide story deck, per-provider mascot switcher (All AI, Claude, ChatGPT & Codex, Gemini, Cursor & Copilot), inline privacy/metric controls, and high-DPI PNG card export.
- Initial provider lineup covers All AI, Claude (Anthropic), ChatGPT & Codex (OpenAI), Gemini (Google), and Cursor & GitHub Copilot.

## Brand Commitments

Binding visual reference from the celebratory Duolingo "2026 Year in Review" collector card layout: celebratory sky-to-ice (and provider-signature) radial gradients, expressive illustrated mascot character peering over a glossy crystal `2026` orb with chunky rounded white numerals, bold centered 2-line percentile/achievement headline, and a 2x2 grid of crisp white rounded tactile stat tiles with colorful flat icons.

## Evidence on Hand

- Visual reference: Celebratory Year in Review collector card layout.
- Default demo numbers are synthetic demonstration data and must be labeled as demo in the app shell until replaced by real local scan or uploaded exports.

## Product Principles

1. **Privacy by architecture**: Aggregate locally in the browser or local read-only Node scanner; never transmit raw prompts externally.
2. **Living characters over sterile charts**: Every AI provider gets an expressive illustrated mascot and signature palette rather than a generic corporate logo.
3. **Share-card clarity first**: The portrait card must read effortlessly in two seconds on social feeds.
4. **Instant delight with real depth**: Open immediately in full animated demo mode, upgrade seamlessly to real hybrid data in one click or drop.
