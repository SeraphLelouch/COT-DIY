import path from 'node:path';
import { loadCachedBundle } from './lib/upstream.mjs';
import { loadConfig, loadDeltaLayers, mergeDeltaLayers } from './lib/patcher.mjs';
import { validateMerged } from './lib/validator.mjs';
import { writeZip } from './lib/zip.mjs';

const repoRoot = process.cwd();
const args = process.argv.slice(2);
let tagArg = null;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--tag' && args[i + 1]) tagArg = args[++i];
}

const config = loadConfig(repoRoot);
const tag = tagArg || config.upstreamTag;
const bundle = loadCachedBundle(repoRoot, tag);
const deltas = loadDeltaLayers(repoRoot);

const { mergedI18n, stats } = mergeDeltaLayers(bundle.upstreamI18n, bundle.gameData, deltas);

if (stats.orphaned.length > 0 || stats.conflicts.length > 0) {
  console.error(`Refusing to build: ${stats.orphaned.length} orphaned and ${stats.conflicts.length} conflicting delta entries.`);
  process.exit(1);
}

const diyBootJson = {
  ...bundle.bootJson,
  name: 'ModI18N',
  version: `${bundle.bootJson.version}-${config.diySuffix}`,
};

const result = validateMerged({
  mergedI18n,
  gameData: bundle.gameData,
  bootJson: diyBootJson,
  deltaEntries: deltas,
});

if (!result.ok) {
  console.error(`Validation failed with ${result.errors.length} error(s):`);
  for (const e of result.errors.slice(0, 30)) console.error(`  [ERROR] ${e}`);
  process.exit(1);
}

const outEntries = new Map(bundle.modEntries);
outEntries.set('boot.json', Buffer.from(JSON.stringify(diyBootJson, null, 1), 'utf8'));
outEntries.set('i18n.json', Buffer.from(JSON.stringify(mergedI18n), 'utf8'));

const outFileName = `ModI18N-${tag}-${config.diySuffix}.mod.zip`;
const outPath = path.join(repoRoot, 'dist', outFileName);
const buf = writeZip(outEntries, outPath);

console.log(`Built dist/${outFileName} (${(buf.length / 1024 / 1024).toFixed(2)} MB)`);
console.log(`  boot.json name: ${diyBootJson.name}`);
console.log(`  boot.json version: ${diyBootJson.version}`);
console.log(`  JS entries: ${mergedI18n.typeB.TypeBOutputText.length} (applied=${result.summary.jsApplied}, failed=${result.summary.jsFailed}, syntaxErrors=${result.summary.jsSyntaxErrors})`);
console.log(`  Passage entries: ${mergedI18n.typeB.TypeBInputStoryScript.length} (applied=${result.summary.passageApplied}, failed=${result.summary.passageFailed})`);
console.log(`  DIY deltas applied: overrides=${stats.appliedOverrides.length}, adds=${stats.appliedAdds.length}`);
