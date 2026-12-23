import { loadCachedBundle } from './lib/upstream.mjs';
import { loadConfig, loadDeltaLayers, mergeDeltaLayers } from './lib/patcher.mjs';
import { validateMerged } from './lib/validator.mjs';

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
const bootJson = {
  ...bundle.bootJson,
  version: `${bundle.bootJson.version}-${config.diySuffix}`,
};

const result = validateMerged({ mergedI18n, gameData: bundle.gameData, bootJson, deltaEntries: deltas });
const s = result.summary;

console.log(`Validation report for ${tag} (gameVersion=${s.gameVersion}, diyVersion=${bootJson.version}):`);
console.log(`  deltas: total=${s.deltaCount}, overrides=${stats.appliedOverrides.length}, adds=${stats.appliedAdds.length}, superseded=${stats.supersededByUpstream.length}, conflicts=${stats.conflicts.length}, orphaned=${stats.orphaned.length}`);
console.log(`  JS: files=${s.jsFilesChecked}, applied=${s.jsApplied}, failed=${s.jsFailed}, overlaps=${s.jsOverlaps}, syntaxErrors=${s.jsSyntaxErrors}`);
console.log(`  Passages: total=${s.passageEntriesTotal}, applied=${s.passageApplied}, failed=${s.passageFailed}, overlaps=${s.passageOverlaps}`);
console.log(`  Delta checks: errors=${s.deltaErrors}, warnings=${s.deltaWarnings}`);

if (result.warnings.length > 0) {
  console.log(`\nWarnings (${result.warnings.length}):`);
  for (const w of result.warnings.slice(0, 30)) {
    console.log(`  [WARN] ${w}`);
  }
  if (result.warnings.length > 30) {
    console.log(`  ... and ${result.warnings.length - 30} more`);
  }
}

if (stats.orphaned.length > 0 || stats.conflicts.length > 0 || !result.ok) {
  console.log(`\nErrors (${result.errors.length + stats.orphaned.length + stats.conflicts.length}):`);
  for (const o of stats.orphaned) {
    console.log(`  [ORPHANED] [${o.delta.kind}] ${o.delta.target}: ${o.reason}`);
  }
  for (const c of stats.conflicts) {
    console.log(`  [CONFLICT] [${c.delta.kind}] ${c.delta.target}: ${c.reason}`);
  }
  for (const e of result.errors) {
    console.log(`  [ERROR] ${e}`);
  }
  process.exit(1);
}

console.log('\nValidation PASSED with 0 errors!');
