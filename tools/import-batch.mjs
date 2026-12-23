import fs from 'node:fs';
import path from 'node:path';
import { loadCachedBundle } from './lib/upstream.mjs';
import {
  captureContext,
  findAllOccurrences,
  getSourceContent,
  loadConfig,
} from './lib/patcher.mjs';

const repoRoot = process.cwd();
const args = process.argv.slice(2);
let inPath = null;
let targetPath = null;
let tagArg = null;

for (let i = 0; i < args.length; i++) {
  if (args[i] === '--in' && args[i + 1]) inPath = args[++i];
  else if (args[i] === '--target' && args[i + 1]) targetPath = args[++i];
  else if (args[i] === '--tag' && args[i + 1]) tagArg = args[++i];
}

if (!inPath || !targetPath) {
  console.error('Usage: node tools/import-batch.mjs --in <batch.json> --target translations/overrides/<module>.json [--tag <tag>]');
  process.exit(1);
}

const config = loadConfig(repoRoot);
const tag = tagArg || config.upstreamTag;
const bundle = loadCachedBundle(repoRoot, tag);

const rawBatch = JSON.parse(fs.readFileSync(path.resolve(repoRoot, inPath), 'utf8'));
const batchItems = Array.isArray(rawBatch) ? rawBatch : (rawBatch.items || []);

// Keep track of upstream t lookup
const upstreamMap = new Map();
for (const e of bundle.upstreamI18n.typeB.TypeBOutputText) {
  const k = `js\0${e.fileName}\0${e.f}`;
  if (!upstreamMap.has(k)) upstreamMap.set(k, []);
  upstreamMap.get(k).push(e);
}
for (const e of bundle.upstreamI18n.typeB.TypeBInputStoryScript) {
  const k = `passage\0${e.pN}\0${e.f}`;
  if (!upstreamMap.has(k)) upstreamMap.set(k, []);
  upstreamMap.get(k).push(e);
}

const fullTarget = path.resolve(repoRoot, targetPath);
const existingList = fs.existsSync(fullTarget)
  ? JSON.parse(fs.readFileSync(fullTarget, 'utf8'))
  : [];
const existingByKey = new Map();
for (const item of existingList) {
  existingByKey.set(`${item.kind}\0${item.target}\0${item.f}\0${item.occurrence ?? 0}`, item);
}

let added = 0;
let updated = 0;
let skipped = 0;

for (const item of batchItems) {
  const { kind, target, f, t, note } = item;
  const content = getSourceContent(bundle.gameData, kind, target);
  if (content == null) {
    console.warn(`[SKIP] target not found: ${kind} "${target}"`);
    skipped++;
    continue;
  }
  const indices = findAllOccurrences(content, f);
  if (indices.length === 0) {
    console.warn(`[SKIP] f not found in ${kind} "${target}": ${JSON.stringify(f.slice(0, 60))}`);
    skipped++;
    continue;
  }

  let occ = item.occurrence ?? 0;
  let pos = indices[occ] ?? indices[0];
  if (typeof item.pos === 'number') {
    const exactIdx = indices.indexOf(item.pos);
    if (exactIdx !== -1) {
      occ = exactIdx;
      pos = item.pos;
    } else {
      let best = 0;
      for (let idx = 1; idx < indices.length; idx++) {
        if (Math.abs(indices[idx] - item.pos) < Math.abs(indices[best] - item.pos)) best = idx;
      }
      occ = best;
      pos = indices[best];
    }
  }

  const upCandidates = upstreamMap.get(`${kind}\0${target}\0${f}`) || [];
  let upEntry = upCandidates[0] || null;
  if (upCandidates.length > 1) {
    upEntry = upCandidates.reduce((best, c) =>
      Math.abs(c.pos - pos) < Math.abs(best.pos - pos) ? c : best,
    );
  }

  const upstreamT = item.upstream_t ?? upEntry?.t;
  // Only import modified overrides (or explicit add actions)
  const action = item.action || (upEntry ? 'override' : 'add');
  if (action === 'override' && t === upstreamT) {
    skipped++;
    continue;
  }

  const { contextBefore, contextAfter } = captureContext(content, pos, f.length);
  const entry = {
    kind,
    target,
    action,
    f,
    t,
    occurrence: occ,
    contextBefore,
    contextAfter,
    ...(upstreamT != null ? { upstream_t: upstreamT } : {}),
    ...(note ? { note } : {}),
  };

  const key = `${kind}\0${target}\0${f}\0${occ}`;
  if (existingByKey.has(key)) updated++;
  else added++;
  existingByKey.set(key, entry);
}

const outArr = [...existingByKey.values()].sort((a, b) =>
  a.kind.localeCompare(b.kind) || a.target.localeCompare(b.target) || (a.occurrence ?? 0) - (b.occurrence ?? 0),
);

fs.mkdirSync(path.dirname(fullTarget), { recursive: true });
fs.writeFileSync(fullTarget, JSON.stringify(outArr, null, 2) + '\n', 'utf8');
console.log(`Imported batch into ${targetPath}: added=${added}, updated=${updated}, skipped=${skipped}, total=${outArr.length}`);
