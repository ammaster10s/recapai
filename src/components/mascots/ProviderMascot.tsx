import { motion } from 'motion/react';
import { AUTHENTIC_MASCOT_PALETTE, type AuthenticMascotPalette } from '../../data/providerThemes';
import type { CardFocusId } from '../../types/recap';

export interface ProviderMascotProps {
  focus: CardFocusId;
  staticMotion: boolean;
  bounceKey?: number;
  compact?: boolean;
}

// Official 20x16 Clawd sprite matrix from Anthropic Claude Code / Claude Desktop:
// '0' = clawdBody, '1' = clawdShadow, '2' = clawdEye, '.' = empty
const CLAWD_ROWS_IDLE: readonly string[] = [
  '..0000000000000000..',
  '..0000000000000000..',
  '..0022000000002200..',
  '..0022000000002200..',
  '..1111000000001111..',
  '00001000000000010000',
  '00001000000000010000',
  '00001000000000010000',
  '00001000000000010000',
  '..1111000000001111..',
  '..0000000000000000..',
  '..0000000000000000..',
  '..00..00....00..00..',
  '..00..00....00..00..',
  '..00..00....00..00..',
  '..00..00....00..00..',
];

const CLAWD_ROWS_BLINK: readonly string[] = [
  '..0000000000000000..',
  '..0000000000000000..',
  '..0200000000000020..',
  '..0022000000002200..',
  '..1111000000001111..',
  '00001000000000010000',
  '00001000000000010000',
  '00001000000000010000',
  '00001000000000010000',
  '..1111000000001111..',
  '..0000000000000000..',
  '..0000000000000000..',
  '..00..00....00..00..',
  '..00..00....00..00..',
  '..00..00....00..00..',
  '..00..00....00..00..',
];

export function ProviderMascot({
  focus,
  staticMotion,
  bounceKey = 0,
  compact = false,
}: Readonly<ProviderMascotProps>) {
  const m = AUTHENTIC_MASCOT_PALETTE;
  const width = focus === 'all' ? (compact ? 214 : 262) : compact ? 138 : 172;
  const height = compact ? 108 : 132;
  const isWink = bounceKey > 0 && bounceKey % 2 === 1;

  return (
    <motion.div
      key={`${focus}-${bounceKey}`}
      initial={staticMotion ? false : { y: 6, scale: 0.95 }}
      animate={
        staticMotion
          ? { y: 0, scale: 1 }
          : {
              y: [0, -4, 0],
              scale: 1,
            }
      }
      transition={
        staticMotion
          ? { duration: 0 }
          : {
              y: { duration: 3.4, repeat: Infinity, ease: 'easeInOut' },
              scale: { type: 'spring', stiffness: 320, damping: 20 },
            }
      }
      style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}
    >
      {focus === 'all' && (
        <AllSquadMascotsSvg m={m} width={width} height={height} wink={isWink} />
      )}
      {focus === 'claude' && (
        <ClawdPixelMascotSvg m={m} width={width} height={height} wink={isWink} compact={compact} />
      )}
      {focus === 'openai' && (
        <CodexTerminalPetSvg m={m} width={width} height={height} wink={isWink} compact={compact} />
      )}
      {focus === 'gemini' && (
        <GeminiBugdroidSvg m={m} width={width} height={height} wink={isWink} compact={compact} />
      )}
      {focus === 'cursor' && (
        <CopilotCursorPilotSvg m={m} width={width} height={height} wink={isWink} compact={compact} />
      )}
    </motion.div>
  );
}

interface MascotPartProps {
  m: AuthenticMascotPalette;
  width: number;
  height: number;
  wink: boolean;
  compact?: boolean;
}

function renderClawdPixels(m: AuthenticMascotPalette, wink: boolean, ox: number, oy: number, px: number) {
  const rows = wink ? CLAWD_ROWS_BLINK : CLAWD_ROWS_IDLE;
  const rects: Array<{ key: string; x: number; y: number; w: number; fill: string }> = [];

  rows.forEach((row, rIdx) => {
    let cIdx = 0;
    while (cIdx < row.length) {
      const ch = row[cIdx];
      if (ch === '.') {
        cIdx++;
        continue;
      }
      let end = cIdx + 1;
      while (end < row.length && row[end] === ch) {
        end++;
      }
      const fill =
        ch === '0' ? m.clawdBody : ch === '1' ? m.clawdShadow : m.clawdEye;
      rects.push({
        key: `${rIdx}-${cIdx}`,
        x: ox + cIdx * px,
        y: oy + rIdx * px,
        w: (end - cIdx) * px,
        fill,
      });
      cIdx = end;
    }
  });

  return (
    <g shapeRendering="crispEdges">
      {rects.map((r) => (
        <rect key={r.key} x={r.x} y={r.y} width={r.w} height={px} fill={r.fill} />
      ))}
      <rect x={ox + 2 * px} y={oy} width={16 * px} height={Math.max(1.5, px * 0.36)} fill={m.clawdHighlight} opacity="0.5" />
    </g>
  );
}

function ClawdPixelMascotSvg({ m, width, height, wink, compact }: Readonly<MascotPartProps>) {
  // Grounded so Clawd's 4 pixel legs stand flush on the orb or stage floor
  const oy = compact ? 30 : 28;
  return (
    <svg width={width} height={height} viewBox="0 0 180 140" fill="none" aria-hidden="true">
      {renderClawdPixels(m, wink, 26, oy, 6.4)}
    </svg>
  );
}

function CodexTerminalPetSvg({ m, width, height, wink, compact }: Readonly<MascotPartProps>) {
  // Faithful recreation of OpenAI's official Codex Pet (single lush cloud head + >_ CRT visor + >- torso)
  return (
    <svg width={width} height={height} viewBox="0 0 180 140" fill="none" aria-hidden="true">
      {/* Side arms */}
      <path
        d="M59 96C50 98 45 107 47 116C49 122 55 123 60 118L65 111"
        fill={m.codexCloudMain}
        stroke={m.codexOutline}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M121 96C130 98 135 107 133 116C131 122 125 123 120 118L115 111"
        fill={m.codexCloudMain}
        stroke={m.codexOutline}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Legs & torso */}
      <rect
        x="68"
        y="120"
        width="17"
        height="19"
        rx="7"
        fill={m.codexCloudShade}
        stroke={m.codexOutline}
        strokeWidth="3.2"
      />
      <rect
        x="95"
        y="120"
        width="17"
        height="19"
        rx="7"
        fill={m.codexCloudShade}
        stroke={m.codexOutline}
        strokeWidth="3.2"
      />
      <rect
        x="60"
        y="88"
        width="60"
        height="41"
        rx="18"
        fill={m.codexCloudMain}
        stroke={m.codexOutline}
        strokeWidth="3.2"
      />

      {/* Chest >- terminal glyph */}
      <path
        d="M79 103L86 108L79 113"
        stroke={m.codexChestMark}
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <line
        x1="91"
        y1="109"
        x2="100"
        y2="109"
        stroke={m.codexChestMark}
        strokeWidth="2.6"
        strokeLinecap="round"
      />

      {/* Single continuous scalloped Codex cloud head */}
      <path
        d="M52 92C36 89 28 76 33 61C29 48 37 35 51 33C58 20 74 14 90 19C103 14 119 20 125 32C139 34 149 46 146 60C151 74 143 88 128 92C118 95 62 95 52 92Z"
        fill={m.codexCloudMain}
        stroke={m.codexOutline}
        strokeWidth="3.4"
        strokeLinejoin="round"
      />
      {/* Subtle lower cloud rim depth */}
      <path
        d="M42 82C54 90 68 91 90 91C112 91 126 90 138 82C133 89 124 92 114 92H66C55 92 47 89 42 82Z"
        fill={m.codexCloudShade}
      />

      {/* Dark rounded CRT visor */}
      <rect
        x="53"
        y="43"
        width="74"
        height="39"
        rx="12"
        fill={m.codexVisor}
        stroke={m.codexVisorRim}
        strokeWidth="2.4"
      />

      {/* Glowing cyan >_ prompt face */}
      {wink ? (
        <>
          <path
            d="M66 62C70 68 78 68 82 62"
            stroke={m.codexPromptGlow}
            strokeWidth="3.8"
            strokeLinecap="round"
          />
          <path
            d="M98 62C102 68 110 68 114 62"
            stroke={m.codexPromptGlow}
            strokeWidth="3.8"
            strokeLinecap="round"
          />
        </>
      ) : (
        <>
          <path
            d="M67 54L79 63L67 72"
            stroke={m.codexPromptGlow}
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <line
            x1="93"
            y1="70"
            x2="112"
            y2="70"
            stroke={m.codexPromptGlow}
            strokeWidth="4"
            strokeLinecap="round"
          />
        </>
      )}

      {!compact && (
        <>
          <ellipse cx="60" cy="117" rx="11" ry="7" fill={m.codexCloudTop} stroke={m.codexOutline} strokeWidth="2.8" />
          <ellipse cx="120" cy="117" rx="11" ry="7" fill={m.codexCloudTop} stroke={m.codexOutline} strokeWidth="2.8" />
        </>
      )}
    </svg>
  );
}

function GeminiBugdroidSvg({ m, width, height, wink, compact }: Readonly<MascotPartProps>) {
  // Google's Bugdroid developer robot with official 4-color Google Gemini Spark emblem
  return (
    <svg width={width} height={height} viewBox="0 0 180 140" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="gem-mascot-v" x1="126" y1="12" x2="126" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={m.geminiRed} />
          <stop offset="52%" stopColor={m.geminiBlue} />
          <stop offset="100%" stopColor={m.geminiGreen} />
        </linearGradient>
        <linearGradient id="gem-mascot-h" x1="111" y1="27" x2="141" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={m.geminiYellow} />
          <stop offset="55%" stopColor={m.geminiRed} stopOpacity="0.3" />
          <stop offset="100%" stopColor={m.geminiBlue} />
        </linearGradient>
      </defs>

      {/* Authentic 4-color Google Gemini Spark floating beside right antenna */}
      <path
        d="M126 11C127.8 20.5 133 25.8 142.5 27.5C133 29.2 127.8 34.5 126 44C124.2 34.5 119 29.2 109.5 27.5C119 25.8 124.2 20.5 126 11Z"
        fill="url(#gem-mascot-v)"
      />
      <path
        d="M126 11C127.8 20.5 133 25.8 142.5 27.5C133 29.2 127.8 34.5 126 44C124.2 34.5 119 29.2 109.5 27.5C119 25.8 124.2 20.5 126 11Z"
        fill="url(#gem-mascot-h)"
        opacity="0.78"
      />

      {/* Bugdroid angled antennae */}
      <line x1="63" y1="50" x2="51" y2="33" stroke={m.droidOutline} strokeWidth="5" strokeLinecap="round" />
      <line x1="114" y1="50" x2="122" y2="38" stroke={m.droidOutline} strokeWidth="5" strokeLinecap="round" />
      <line x1="63" y1="50" x2="51" y2="33" stroke={m.droidBody} strokeWidth="2.2" strokeLinecap="round" />
      <line x1="114" y1="50" x2="122" y2="38" stroke={m.droidBody} strokeWidth="2.2" strokeLinecap="round" />

      {/* Lower chassis & side arms */}
      <rect x="34" y="94" width="14" height="36" rx="7" fill={m.droidShade} stroke={m.droidOutline} strokeWidth="3" />
      <rect x="132" y="94" width="14" height="36" rx="7" fill={m.droidShade} stroke={m.droidOutline} strokeWidth="3" />
      <rect x="50" y="92" width="80" height="46" rx="12" fill={m.droidBody} stroke={m.droidOutline} strokeWidth="3" />

      {/* Classic hemispherical Bugdroid dome head */}
      <path
        d="M46 88C46 61 65.5 43 90 43C114.5 43 134 61 134 88H46Z"
        fill={m.droidBody}
        stroke={m.droidOutline}
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <path d="M58 63C66 52 78 48 92 48" stroke={m.droidHighlight} strokeWidth="4" strokeLinecap="round" />

      {/* Astral visor band */}
      <rect x="57" y="61" width="66" height="20" rx="10" fill={m.droidVisor} />
      {wink ? (
        <>
          <path d="M68 72C71 68 76 68 79 72" stroke={m.droidEye} strokeWidth="3.2" strokeLinecap="round" />
          <path d="M101 72C104 68 109 68 112 72" stroke={m.droidEye} strokeWidth="3.2" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="73.5" cy="71" r="4.6" fill={m.droidEye} />
          <circle cx="106.5" cy="71" r="4.6" fill={m.droidEye} />
        </>
      )}

      {!compact && (
        <>
          <ellipse cx="58" cy="117" rx="12" ry="7" fill={m.droidHighlight} stroke={m.droidOutline} strokeWidth="2.8" />
          <ellipse cx="122" cy="117" rx="12" ry="7" fill={m.droidHighlight} stroke={m.droidOutline} strokeWidth="2.8" />
        </>
      )}
    </svg>
  );
}

function CopilotCursorPilotSvg({ m, width, height, wink, compact }: Readonly<MascotPartProps>) {
  // Official GitHub Copilot Flight-Goggle Pilot head + official Cursor 3D Isometric Cube chest emblem
  return (
    <svg width={width} height={height} viewBox="0 0 180 140" fill="none" aria-hidden="true">
      {/* Copilot shoulders & ear pods */}
      <path
        d="M44 102C44 90 64 85 90 85C116 85 136 90 136 102V138H44V102Z"
        fill={m.copilotHelmetShade}
        stroke={m.copilotOutline}
        strokeWidth="3.2"
      />
      <rect x="33" y="67" width="13" height="28" rx="6.5" fill={m.copilotGoggleFrame} stroke={m.copilotOutline} strokeWidth="3" />
      <rect x="134" y="67" width="13" height="28" rx="6.5" fill={m.copilotGoggleFrame} stroke={m.copilotOutline} strokeWidth="3" />

      {/* Main Copilot helmet shell */}
      <path
        d="M43 70C43 43 61 27 90 27C119 27 137 43 137 70V94C137 107 116 115 90 115C64 115 43 107 43 94V70Z"
        fill={m.copilotHelmet}
        stroke={m.copilotOutline}
        strokeWidth="3.2"
      />

      {/* Raised iconic twin aviation goggles resting on helmet brow */}
      <rect x="48" y="32" width="39" height="28" rx="12" fill={m.copilotGoggleFrame} stroke={m.copilotOutline} strokeWidth="3" />
      <rect x="93" y="32" width="39" height="28" rx="12" fill={m.copilotGoggleFrame} stroke={m.copilotOutline} strokeWidth="3" />
      <line x1="87" y1="46" x2="93" y2="46" stroke={m.copilotOutline} strokeWidth="4" />
      <rect x="53" y="37" width="29" height="18" rx="8.5" fill={m.copilotGoggleLens} />
      <rect x="98" y="37" width="29" height="18" rx="8.5" fill={m.copilotGoggleLens} />
      <path d="M57 42L65 39" stroke={m.copilotGoggleGlint} strokeWidth="2.6" strokeLinecap="round" />
      <path d="M102 42L110 39" stroke={m.copilotGoggleGlint} strokeWidth="2.6" strokeLinecap="round" />

      {/* Copilot lower face visor & glowing vertical pill eyes */}
      <rect x="53" y="66" width="74" height="35" rx="14" fill={m.copilotVisor} />
      {wink ? (
        <>
          <line x1="71" y1="84" x2="81" y2="84" stroke={m.copilotEye} strokeWidth="4" strokeLinecap="round" />
          <line x1="99" y1="84" x2="109" y2="84" stroke={m.copilotEye} strokeWidth="4" strokeLinecap="round" />
        </>
      ) : (
        <>
          <rect x="73" y="75" width="6.5" height="17" rx="3.25" fill={m.copilotEye} />
          <rect x="100.5" y="75" width="6.5" height="17" rx="3.25" fill={m.copilotEye} />
        </>
      )}

      {/* Official Cursor 3D Isometric Cube badge centered on pilot chest */}
      <g transform="translate(77 110) scale(0.82)">
        <polygon points="16,2 30,10 16,18 2,10" fill={m.cursorTop} stroke={m.cursorStroke} strokeWidth="2" strokeLinejoin="round" />
        <polygon points="2,10 16,18 16,34 2,26" fill={m.cursorLeft} stroke={m.cursorStroke} strokeWidth="2" strokeLinejoin="round" />
        <polygon points="16,18 30,10 30,26 16,34" fill={m.cursorRight} stroke={m.cursorStroke} strokeWidth="2" strokeLinejoin="round" />
      </g>

      {!compact && (
        <>
          <ellipse cx="58" cy="118" rx="11" ry="7" fill={m.copilotHelmetLight} stroke={m.copilotOutline} strokeWidth="2.8" />
          <ellipse cx="122" cy="118" rx="11" ry="7" fill={m.copilotHelmetLight} stroke={m.copilotOutline} strokeWidth="2.8" />
        </>
      )}
    </svg>
  );
}

function AllSquadMascotsSvg({ m, width, height, wink }: Readonly<MascotPartProps>) {
  // All 4 real provider mascots grounded cleanly behind the 2026 crystal sphere
  return (
    <svg width={width} height={height} viewBox="0 0 264 138" fill="none" aria-hidden="true">
      {/* Left outer: Clawd (Claude Code) */}
      <g transform="translate(8 54)">
        {renderClawdPixels(m, wink, 0, 0, 3.4)}
      </g>

      {/* Right outer: Copilot Pilot (Cursor & Copilot) */}
      <g transform="translate(182 40) scale(0.5)">
        <path
          d="M43 72C43 44 61 28 90 28C119 28 137 44 137 72V136H43V72Z"
          fill={m.copilotHelmet}
          stroke={m.copilotOutline}
          strokeWidth="5"
        />
        <rect x="48" y="33" width="39" height="28" rx="11" fill={m.copilotGoggleFrame} stroke={m.copilotOutline} strokeWidth="4" />
        <rect x="93" y="33" width="39" height="28" rx="11" fill={m.copilotGoggleFrame} stroke={m.copilotOutline} strokeWidth="4" />
        <rect x="53" y="38" width="29" height="18" rx="8" fill={m.copilotGoggleLens} />
        <rect x="98" y="38" width="29" height="18" rx="8" fill={m.copilotGoggleLens} />
        <rect x="53" y="68" width="74" height="34" rx="13" fill={m.copilotVisor} />
        <rect x="73" y="77" width="7" height="16" rx="3.5" fill={m.copilotEye} />
        <rect x="100" y="77" width="7" height="16" rx="3.5" fill={m.copilotEye} />
      </g>

      {/* Center-left lead: Codex Terminal Pet (OpenAI Codex) */}
      <g transform="translate(54 24) scale(0.64)">
        <rect x="60" y="88" width="60" height="48" rx="16" fill={m.codexCloudMain} stroke={m.codexOutline} strokeWidth="4.2" />
        <path
          d="M52 92C36 89 28 76 33 61C29 48 37 35 51 33C58 20 74 14 90 19C103 14 119 20 125 32C139 34 149 46 146 60C151 74 143 88 128 92C118 95 62 95 52 92Z"
          fill={m.codexCloudMain}
          stroke={m.codexOutline}
          strokeWidth="4.4"
          strokeLinejoin="round"
        />
        <rect x="53" y="43" width="74" height="39" rx="12" fill={m.codexVisor} stroke={m.codexVisorRim} strokeWidth="3" />
        <path d="M67 54L79 63L67 72" stroke={m.codexPromptGlow} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        <line x1="93" y1="70" x2="112" y2="70" stroke={m.codexPromptGlow} strokeWidth="5" strokeLinecap="round" />
      </g>

      {/* Center-right lead: Bugdroid + 4-color Gemini Spark */}
      <g transform="translate(122 20) scale(0.64)">
        <path
          d="M126 11C127.8 20.5 133 25.8 142.5 27.5C133 29.2 127.8 34.5 126 44C124.2 34.5 119 29.2 109.5 27.5C119 25.8 124.2 20.5 126 11Z"
          fill={m.geminiYellow}
        />
        <line x1="63" y1="50" x2="51" y2="33" stroke={m.droidOutline} strokeWidth="6" strokeLinecap="round" />
        <line x1="114" y1="50" x2="122" y2="38" stroke={m.droidOutline} strokeWidth="6" strokeLinecap="round" />
        <rect x="50" y="90" width="80" height="48" rx="12" fill={m.droidBody} stroke={m.droidOutline} strokeWidth="4.2" />
        <path
          d="M46 88C46 61 65.5 43 90 43C114.5 43 134 61 134 88H46Z"
          fill={m.droidBody}
          stroke={m.droidOutline}
          strokeWidth="4.4"
          strokeLinejoin="round"
        />
        <rect x="57" y="61" width="66" height="20" rx="10" fill={m.droidVisor} />
        <circle cx="73.5" cy="71" r="5" fill={m.droidEye} />
        <circle cx="106.5" cy="71" r="5" fill={m.droidEye} />
      </g>
    </svg>
  );
}
