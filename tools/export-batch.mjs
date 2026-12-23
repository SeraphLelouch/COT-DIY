import fs from 'node:fs';
import path from 'node:path';
import { loadCachedBundle } from './lib/upstream.mjs';
import {
  captureContext,
  findModI18NMatch,
  getSourceContent,
  loadConfig,
  loadDeltaLayers,
} from './lib/patcher.mjs';

const repoRoot = process.cwd();
const args = process.argv.slice(2);
let modulePattern = null;
let outPath = null;
let kindFilter = 'all';
let tagArg = null;

for (let i = 0; i < args.length; i++) {
  if (args[i] === '--module' && args[i + 1]) modulePattern = args[++i];
  else if (args[i] === '--out' && args[i + 1]) outPath = args[++i];
  else if (args[i] === '--kind' && args[i + 1]) kindFilter = args[++i];
  else if (args[i] === '--tag' && args[i + 1]) tagArg = args[++i];
}

if (!modulePattern || !outPath) {
  console.error('Usage: node tools/export-batch.mjs --module <name|regex> --out <path> [--kind all|passage|js] [--tag <tag>]');
  process.exit(1);
}

const config = loadConfig(repoRoot);
const tag = tagArg || config.upstreamTag;
const bundle = loadCachedBundle(repoRoot, tag);
const deltas = loadDeltaLayers(repoRoot);

const existingOverrides = new Map();
for (const d of deltas) {
  if (d.action === 'override') {
    existingOverrides.set(`${d.kind}\0${d.target}\0${d.f}\0${d.occurrence ?? 0}`, d);
  }
}

const re = new RegExp(modulePattern);
const items = [];

function addEntry(kind, target, entry) {
  const content = getSourceContent(bundle.gameData, kind, target);
  if (content == null) return;
  const m = findModI18NMatch(content, entry);
  const pos = m ? m.start : entry.pos;
  const { contextBefore, contextAfter } = captureContext(content, pos, entry.f.length);
  const ovKey = `${kind}\0${target}\0${entry.f}\00`;
  const existing = existingOverrides.get(ovKey);
  items.push({
    kind,
    target,
    pos,
    f: entry.f,
    upstream_t: entry.t,
    t: existing ? existing.t : entry.t,
    contextBefore,
    contextAfter,
    note: existing?.note || '',
  });
}

if (kindFilter === 'all' || kindFilter === 'js') {
  for (const e of bundle.upstreamI18n.typeB.TypeBOutputText) {
    if (e.fileName && re.test(e.fileName)) {
      addEntry('js', e.fileName, e);
    }
  }
}

if (kindFilter === 'all' || kindFilter === 'passage') {
  for (const e of bundle.upstreamI18n.typeB.TypeBInputStoryScript) {
    if (e.pN && re.test(e.pN)) {
      addEntry('passage', e.pN, e);
    }
  }
}

const fullOut = path.resolve(repoRoot, outPath);
fs.mkdirSync(path.dirname(fullOut), { recursive: true });
fs.writeFileSync(fullOut, JSON.stringify({ tag, module: modulePattern, count: items.length, items }, null, 2) + '\n', 'utf8');
console.log(`Exported ${items.length} entries matching /${modulePattern}/ to ${outPath}`);
