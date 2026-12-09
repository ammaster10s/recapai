import fs from 'node:fs';
import path from 'node:path';
import { scanLocalAiUsage } from './localScannerCore.ts';

async function main() {
  const result = await scanLocalAiUsage(2026, true);
  const outDir = path.resolve(process.cwd(), 'public');
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, 'local-recap.json');
  fs.writeFileSync(outPath, `${JSON.stringify(result, null, 2)}\n`, 'utf8');
  console.log(
    `Scanned ${result.eventsCount} aggregated events across ${result.discoveredSources.length} source(s) -> ${outPath}`
  );
}

void main();
