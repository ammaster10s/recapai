import type { CardFocusId, ProviderId } from '../types/recap';

export interface ProviderThemeSpec {
  id: CardFocusId;
  label: string;
  shortLabel: string;
  wordmark: string;
  mascotName: string;
  mascotRole: string;
  skyTop: string;
  skyMid: string;
  skyGlow: string;
  iceBottom: string;
  swirlTint: string;
  accentSolid: string;
  accentDeep: string;
  accentSoft: string;
  tileLip: string;
  tileBorder: string;
  headlineInk: string;
  bodyInk: string;
  mutedInk: string;
  cardHeaderInk: string;
  yearShadow: string;
  pillActiveBg: string;
  pillActiveInk: string;
  orbOuter: string;
  orbMid: string;
  orbCore: string;
  orbHighlight: string;
  orbRimGold: string;
  orbRimAmber: string;
}

export const PROVIDER_THEME_ORDER: readonly CardFocusId[] = [
  'all',
  'claude',
  'openai',
  'gemini',
  'cursor',
];

export const PROVIDER_ONLY_ORDER: readonly ProviderId[] = [
  'claude',
  'openai',
  'gemini',
  'cursor',
];

export const PROVIDER_THEMES: Record<CardFocusId, ProviderThemeSpec> = {
  all: {
    id: 'all',
    label: 'All AI',
    shortLabel: 'All AI',
    wordmark: 'RecapAI',
    mascotName: '2026 Crew',
    mascotRole: 'Clawd · Codex · Bugdroid · Copilot',
    skyTop: '#0E64CE',
    skyMid: '#43A2FA',
    skyGlow: '#8AD2FF',
    iceBottom: '#E3F3FF',
    swirlTint: 'rgba(255, 255, 255, 0.13)',
    accentSolid: '#1458B8',
    accentDeep: '#0D3F8A',
    accentSoft: '#DCEBFA',
    tileLip: 'rgba(15, 45, 92, 0.08)',
    tileBorder: 'rgba(15, 45, 92, 0.09)',
    headlineInk: '#1C2736',
    bodyInk: '#3E5066',
    mutedInk: '#5A6D82',
    cardHeaderInk: '#FFFFFF',
    yearShadow: '#0D5AB8',
    pillActiveBg: '#18181B',
    pillActiveInk: '#FFFFFF',
    orbOuter: '#0B7AE8',
    orbMid: '#25AEFF',
    orbCore: '#95E8FF',
    orbHighlight: '#FFFFFF',
    orbRimGold: '#E6B84C',
    orbRimAmber: '#8F6A1B',
  },
  claude: {
    id: 'claude',
    label: 'Claude',
    shortLabel: 'Claude',
    wordmark: 'Claude',
    mascotName: 'Clawd',
    mascotRole: 'Claude Code Pixel Mascot',
    skyTop: '#B85032',
    skyMid: '#DE7A5A',
    skyGlow: '#F8B99F',
    iceBottom: '#FAF0E8',
    swirlTint: 'rgba(255, 246, 238, 0.14)',
    accentSolid: '#C45736',
    accentDeep: '#963D22',
    accentSoft: '#F8E3DA',
    tileLip: 'rgba(110, 42, 20, 0.08)',
    tileBorder: 'rgba(110, 42, 20, 0.1)',
    headlineInk: '#2B1D17',
    bodyInk: '#573D33',
    mutedInk: '#6E5145',
    cardHeaderInk: '#FFFFFF',
    yearShadow: '#963D22',
    pillActiveBg: '#C45736',
    pillActiveInk: '#FFFFFF',
    orbOuter: '#BD4F2E',
    orbMid: '#E87E5B',
    orbCore: '#FFD4BF',
    orbHighlight: '#FFF9F5',
    orbRimGold: '#E6B84C',
    orbRimAmber: '#8F6A1B',
  },
  openai: {
    id: 'openai',
    label: 'ChatGPT & Codex',
    shortLabel: 'Codex',
    wordmark: 'Codex',
    mascotName: 'Codex',
    mascotRole: 'OpenAI Codex Terminal Pet',
    skyTop: '#2641C7',
    skyMid: '#5574F7',
    skyGlow: '#9EB3FF',
    iceBottom: '#ECF0FF',
    swirlTint: 'rgba(242, 245, 255, 0.15)',
    accentSolid: '#3352DE',
    accentDeep: '#2138A8',
    accentSoft: '#DFE6FF',
    tileLip: 'rgba(25, 42, 118, 0.08)',
    tileBorder: 'rgba(25, 42, 118, 0.1)',
    headlineInk: '#1A223B',
    bodyInk: '#3C486E',
    mutedInk: '#54618A',
    cardHeaderInk: '#FFFFFF',
    yearShadow: '#2038B0',
    pillActiveBg: '#3352DE',
    pillActiveInk: '#FFFFFF',
    orbOuter: '#2543CF',
    orbMid: '#5A7DFF',
    orbCore: '#B5C8FF',
    orbHighlight: '#F8FAFF',
    orbRimGold: '#E6B84C',
    orbRimAmber: '#8F6A1B',
  },
  gemini: {
    id: 'gemini',
    label: 'Gemini & Antigravity',
    shortLabel: 'Antigravity',
    wordmark: 'Gemini · Antigravity',
    mascotName: 'Bugdroid',
    mascotRole: 'Antigravity & Gemini Spark',
    skyTop: '#1854D4',
    skyMid: '#4A89F6',
    skyGlow: '#97C4FF',
    iceBottom: '#E9F2FF',
    swirlTint: 'rgba(244, 249, 255, 0.15)',
    accentSolid: '#1D5CE0',
    accentDeep: '#1443A8',
    accentSoft: '#DCE8FF',
    tileLip: 'rgba(20, 56, 128, 0.08)',
    tileBorder: 'rgba(20, 56, 128, 0.1)',
    headlineInk: '#1B263B',
    bodyInk: '#3D4F70',
    mutedInk: '#56688A',
    cardHeaderInk: '#FFFFFF',
    yearShadow: '#1547B8',
    pillActiveBg: '#1D5CE0',
    pillActiveInk: '#FFFFFF',
    orbOuter: '#1955D6',
    orbMid: '#4F92FF',
    orbCore: '#B2D6FF',
    orbHighlight: '#FFFFFF',
    orbRimGold: '#E6B84C',
    orbRimAmber: '#8F6A1B',
  },
  cursor: {
    id: 'cursor',
    label: 'Cursor & Copilot',
    shortLabel: 'Copilot',
    wordmark: 'Cursor · Copilot',
    mascotName: 'Copilot',
    mascotRole: 'GitHub Copilot & Cursor Cube',
    skyTop: '#1E293B',
    skyMid: '#3E5278',
    skyGlow: '#829AB8',
    iceBottom: '#EBF0F6',
    swirlTint: 'rgba(241, 245, 249, 0.12)',
    accentSolid: '#28364E',
    accentDeep: '#161F2E',
    accentSoft: '#DEE5F0',
    tileLip: 'rgba(15, 23, 42, 0.08)',
    tileBorder: 'rgba(15, 23, 42, 0.1)',
    headlineInk: '#18202C',
    bodyInk: '#3A4659',
    mutedInk: '#556378',
    cardHeaderInk: '#FFFFFF',
    yearShadow: '#1A2536',
    pillActiveBg: '#28364E',
    pillActiveInk: '#FFFFFF',
    orbOuter: '#22314A',
    orbMid: '#476591',
    orbCore: '#9EC5E8',
    orbHighlight: '#F8FAFC',
    orbRimGold: '#E6B84C',
    orbRimAmber: '#8F6A1B',
  },
};

export interface AuthenticMascotPalette {
  clawdBody: string;
  clawdShadow: string;
  clawdHighlight: string;
  clawdEye: string;
  clawdSpark: string;

  codexCloudTop: string;
  codexCloudMain: string;
  codexCloudShade: string;
  codexOutline: string;
  codexVisor: string;
  codexVisorRim: string;
  codexPromptGlow: string;
  codexChestMark: string;

  droidBody: string;
  droidShade: string;
  droidHighlight: string;
  droidVisor: string;
  droidEye: string;
  droidOutline: string;
  geminiRed: string;
  geminiYellow: string;
  geminiGreen: string;
  geminiBlue: string;

  copilotHelmet: string;
  copilotHelmetShade: string;
  copilotHelmetLight: string;
  copilotGoggleFrame: string;
  copilotGoggleLens: string;
  copilotGoggleGlint: string;
  copilotVisor: string;
  copilotEye: string;
  copilotOutline: string;
  cursorTop: string;
  cursorLeft: string;
  cursorRight: string;
  cursorStroke: string;
}

export const AUTHENTIC_MASCOT_PALETTE: AuthenticMascotPalette = {
  // Exact official Clawd colors from Claude Desktop clawdQuestEngine
  clawdBody: '#D97757',
  clawdShadow: '#BF694D',
  clawdHighlight: '#EA9275',
  clawdEye: '#141413',
  clawdSpark: '#FFF3EB',

  // Exact official Codex Pet colors from ChatGPT.app codex-spritesheet-v6
  codexCloudTop: '#7B9CFF',
  codexCloudMain: '#5273FA',
  codexCloudShade: '#3451D1',
  codexOutline: '#121936',
  codexVisor: '#16204A',
  codexVisorRim: '#2C3E86',
  codexPromptGlow: '#8CF4FF',
  codexChestMark: '#EEF4FF',

  // Google Bugdroid + official 4-color Gemini Spark
  droidBody: '#F4F8FF',
  droidShade: '#C9DCFA',
  droidHighlight: '#FFFFFF',
  droidVisor: '#172554',
  droidEye: '#7DD3FC',
  droidOutline: '#172B54',
  geminiRed: '#EA4335',
  geminiYellow: '#FBBC04',
  geminiGreen: '#34A853',
  geminiBlue: '#4285F4',

  // GitHub Copilot Flight-Goggle Pilot + Cursor Isometric Cube
  copilotHelmet: '#E2E8F0',
  copilotHelmetShade: '#94A3B8',
  copilotHelmetLight: '#FFFFFF',
  copilotGoggleFrame: '#334155',
  copilotGoggleLens: '#38BDF8',
  copilotGoggleGlint: '#E0F2FE',
  copilotVisor: '#0F172A',
  copilotEye: '#7DD3FC',
  copilotOutline: '#0F172A',
  cursorTop: '#F8FAFC',
  cursorLeft: '#475569',
  cursorRight: '#1E293B',
  cursorStroke: '#0F172A',
};

export interface StatIconPalette {
  flameOuter: string;
  flameInner: string;
  boltTop: string;
  boltBottom: string;
  clockOuter: string;
  clockFace: string;
  clockHand: string;
  bubbleBody: string;
  bubbleDots: string;
  crownGold: string;
  crownBase: string;
  crownGem: string;
  stackTop: string;
  stackMid: string;
  stackBot: string;
}

export const STAT_ICON_PALETTES: StatIconPalette = {
  flameOuter: '#F97316',
  flameInner: '#FACC15',
  boltTop: '#FBBF24',
  boltBottom: '#D97706',
  clockOuter: '#6366F1',
  clockFace: '#EEF2FF',
  clockHand: '#4338CA',
  bubbleBody: '#0EA5E9',
  bubbleDots: '#FFFFFF',
  crownGold: '#F59E0B',
  crownBase: '#D97706',
  crownGem: '#EF4444',
  stackTop: '#3B82F6',
  stackMid: '#6366F1',
  stackBot: '#1E293B',
};
