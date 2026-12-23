import fs from 'node:fs';
import path from 'node:path';
import { ensureUpstreamCached, loadCachedBundle } from './lib/upstream.mjs';
import { loadConfig, loadDeltaLayers, mergeDeltaLayers } from './lib/patcher.mjs';

const repoRoot = process.cwd();
const args = process.argv.slice(2);

let tagArg = null;
let checkOnly = false;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--tag' && args[i + 1]) {
    tagArg = args[++i];
  } else if (args[i] === '--latest') {
    tagArg = 'latest';
  } else if (args[i] === '--check-only') {
    checkOnly = true;
  }
}

const configPath = path.join(repoRoot, 'translations', 'config.json');
const config = loadConfig(repoRoot);
const requestedTag = tagArg || 'latest';

const prevTag = config.upstreamTag;
const cachedInfo = await ensureUpstreamCached(repoRoot, config.upstreamRepo, requestedTag);
const resolvedTag = cachedInfo.tag;

console.log(`Upstream release: ${resolvedTag} (game zip: ${cachedInfo.gameZipName}, mod zip: ${cachedInfo.modZipName})`);
console.log(cachedInfo.downloaded ? 'Downloaded fresh assets to .cache/' : 'Using cached assets in .cache/');

if (!checkOnly && resolvedTag !== prevTag) {
  config.upstreamTag = resolvedTag;
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2) + '\n', 'utf8');
  console.log(`Updated translations/config.json upstreamTag: ${prevTag} -> ${resolvedTag}`);
}

const bundle = loadCachedBundle(repoRoot, resolvedTag);
const deltas = loadDeltaLayers(repoRoot);
const { stats } = mergeDeltaLayers(bundle.upstreamI18n, bundle.gameData, deltas);

fs.mkdirSync(path.join(repoRoot, 'reports'), { recursive: true });
const reportLines = [
  `# Upstream Sync & Migration Report`,
  ``,
  `- **Upstream Repo**: \`${config.upstreamRepo}\``,
  `- **Previous Tag**: \`${prevTag}\``,
  `- **Synced Tag**: \`${resolvedTag}\``,
  `- **Detected Game Version**: \`${bundle.gameData.gameVersion}\``,
  `- **Upstream ModI18N Version**: \`${bundle.bootJson.version}\``,
  `- **Assets**: \`${cachedInfo.gameZipName}\`, \`${cachedInfo.modZipName}\``,
  ``,
  `## Delta Layer Merge Summary`,
  ``,
  `- Total DIY delta entries loaded: **${deltas.length}**`,
  `- Applied \`override\` entries: **${stats.appliedOverrides.length}**`,
  `- Applied \`add\` entries: **${stats.appliedAdds.length}**`,
  `- Superseded / matched existing upstream span: **${stats.supersededByUpstream.length}**`,
  `- Partial overlap conflicts: **${stats.conflicts.length}**`,
  `- Orphaned entries (need manual re-anchor): **${stats.orphaned.length}**`,
  ``,
];

if (stats.supersededByUpstream.length > 0) {
  reportLines.push(`## Superseded / Already Covered Upstream (${stats.supersededByUpstream.length})`, '');
  for (const s of stats.supersededByUpstream) {
    reportLines.push(`- \`[${s.delta.kind}] ${s.delta.target}\` (pos=${s.pos}, resolution=\`${s.resolution}\`): ${JSON.stringify(s.delta.f.slice(0, 80))}`);
  }
  reportLines.push('');
}

if (stats.conflicts.length > 0) {
  reportLines.push(`## Partial Overlap Conflicts (${stats.conflicts.length})`, '');
  for (const c of stats.conflicts) {
    reportLines.push(`- \`[${c.delta.kind}] ${c.delta.target}\` (pos=${c.pos ?? 'n/a'}): ${c.reason} — ${JSON.stringify(c.delta.f.slice(0, 80))}`);
  }
  reportLines.push('');
}

if (stats.orphaned.length > 0) {
  reportLines.push(`## Orphaned Entries (${stats.orphaned.length})`, '');
  for (const o of stats.orphaned) {
    reportLines.push(`- \`[${o.delta.kind}] ${o.delta.target}\` (${o.delta.action}): ${o.reason}`);
    reportLines.push(`  - \`f\`: ${JSON.stringify(o.delta.f.slice(0, 120))}`);
    if (o.candidates?.length) {
      reportLines.push(`  - Fuzzy candidates:`);
      for (const cand of o.candidates) {
        reportLines.push(`    - pos=${cand.pos} (score=${cand.score.toFixed(2)}): \`${cand.snippet}\``);
      }
    }
  }
  reportLines.push('');
} else {
  reportLines.push(`All DIY delta entries anchored cleanly with **0 orphaned entries**!`, '');
}

const reportPath = path.join(repoRoot, 'reports', 'migration-report.md');
fs.writeFileSync(reportPath, reportLines.join('\n'), 'utf8');

console.log(`Migration report written to reports/migration-report.md`);
console.log(`  overrides applied: ${stats.appliedOverrides.length}`);
console.log(`  adds applied: ${stats.appliedAdds.length}`);
console.log(`  superseded: ${stats.supersededByUpstream.length}`);
console.log(`  conflicts: ${stats.conflicts.length}`);
console.log(`  orphaned: ${stats.orphaned.length}`);

if (stats.orphaned.length > 0) {
  console.log('\nNext step: inspect reports/migration-report.md and update orphaned entries before building.');
}
