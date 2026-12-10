// Token Radar v2 entrypoint (Node 22 TypeScript, standard library only).
//
// Reads /input/snapshot.json (or --input <file|dir>), fits the radar-3 empirical size curve
// (Huber IRLS) and logistic token-odds model, computes 200-resample bootstrap rank ranges,
// costed 8-step farm economics, and the 758-protocol accounting ledger, then writes
// /output/board.json, /output/data.js, /output/dashboard/, /output/screenshots/, and
// /output/dossier.json via buildDossier.
//
// Local run:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <kit>/input/snapshot.json

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boardIssue, buildRadar, dataScript, parseSnapshot } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

const here = fileURLToPath(new URL('.', import.meta.url));

const TEXT_MAX_BYTES = 65_536;
const SCREENSHOT_CAPS = { max: 4, max_bytes: 524_288 };
const IMAGE_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

function arg(name: string, fallback: string): string {
  const at = process.argv.indexOf(`--${name}`);
  if (at >= 0 && at + 1 < process.argv.length) return process.argv[at + 1]!;
  const withEquals = process.argv.find((a) => a.startsWith(`--${name}=`));
  return withEquals === undefined ? fallback : withEquals.slice(name.length + 3);
}

const inputArg = arg('input', '/input');
const inputFile = inputArg.endsWith('.json') ? inputArg : join(inputArg, 'snapshot.json');
if (!existsSync(inputFile)) {
  process.stderr.write(`token radar: no snapshot at ${inputFile}: pass --input <snapshot.json|dir> or mount /input\n`);
  process.exit(2);
}
const out = arg('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const snapshot = parseSnapshot(readFileSync(inputFile, 'utf8'));
const { board, radar } = buildRadar(snapshot);
const issue = boardIssue(board, snapshot);
if (issue !== null) {
  process.stderr.write(`token radar: board failed gate preflight: ${issue}\n`);
  process.exit(1);
}

const ledgerSum = radar.ledger_buckets.reduce((s, b) => s + b.count, 0);
if (ledgerSum !== snapshot.protocols.length) {
  process.stderr.write(`token radar: ledger sum ${ledgerSum} !== ${snapshot.protocols.length}\n`);
  process.exit(1);
}

mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'board.json'), `${JSON.stringify({ model_version: radar.model_version, as_of: radar.as_of, model: radar.model, rows: board })}\n`);
writeFileSync(join(out, 'data.js'), dataScript(radar));

function copyFiles(from: string, to: string): string[] {
  if (!existsSync(from)) return [];
  mkdirSync(to, { recursive: true });
  const copied: string[] = [];
  for (const name of readdirSync(from).sort()) {
    if (name.startsWith('.')) continue;
    const src = join(from, name);
    if (!statSync(src).isFile()) continue;
    copyFileSync(src, join(to, name));
    copied.push(name);
  }
  return copied;
}

const dashFiles = copyFiles(join(here, 'dashboard'), join(out, 'dashboard'));
const shots = copyFiles(join(here, 'screenshots'), join(out, 'screenshots'));
if (shots.length < 3 || shots.length > 4) {
  process.stderr.write(`token radar: screenshots/ holds ${shots.length} image(s); gate requires 3 to 4\n`);
  process.exit(1);
}
for (const name of shots) {
  if (!IMAGE_NAME.test(name)) {
    process.stderr.write(`token radar: screenshots/${name} has an invalid filename\n`);
    process.exit(1);
  }
}

writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: TEXT_MAX_BYTES,
    screenshots: SCREENSHOT_CAPS,
    dashboard: { max_files: 400, max_bytes: 4_194_304 },
  }),
);

const sz = radar.model.size_curve;
const od = radar.model.odds;
process.stdout.write(
  `token radar (${radar.model_version}): ${radar.total_protocols} accounted (${radar.board_size} ranked: ${radar.watchlist_size} watchlist + ${radar.early_size} non-WL; ${radar.live_token_total} has-token; ${radar.set_aside_size} set-aside)\n` +
    `model fit: Huber n=${sz.n_comps} (a=${sz.a.toFixed(4)}, b=${sz.b.toFixed(4)}, CV ${sz.cv_miss.toFixed(2)}x, WF ${sz.wf_miss.toFixed(2)}x vs baseline ${sz.starter_baseline_miss.toFixed(2)}x) | Odds CV AUC ${od.cv_auc.toFixed(3)} Brier ${od.cv_brier.toFixed(3)}, WF AUC ${od.wf_auc.toFixed(3)} Brier ${od.wf_brier.toFixed(3)}\n` +
    `verdicts: FARM ${radar.verdict_counts.FARM}, MARGINAL ${radar.verdict_counts.MARGINAL}, WAIT ${radar.verdict_counts.WAIT}\n` +
    `wrote ${join(out, 'board.json')}, ${join(out, 'data.js')}, ${join(out, 'dashboard')} (${dashFiles.length} files), ${join(out, 'screenshots')} (${shots.length} images), and ${join(out, 'dossier.json')}\n`,
);
