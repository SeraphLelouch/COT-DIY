import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { loadCachedBundle } from '../../../tools/lib/upstream.mjs';
import { loadConfig } from '../../../tools/lib/patcher.mjs';
import { readZip, writeZip } from '../../../tools/lib/zip.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const modRoot = path.resolve(__dirname, '..');
const srcRoot = path.join(modRoot, 'src');
const repoRoot = path.resolve(modRoot, '..', '..');

const bootPath = path.join(modRoot, 'boot.json');
const boot = JSON.parse(fs.readFileSync(bootPath, 'utf8'));

// 1. Validate boot.json required fields
const requiredArrays = ['styleFileList', 'scriptFileList', 'tweeFileList', 'imgFileList'];
if (typeof boot.name !== 'string' || !boot.name.trim()) throw new Error('boot.json missing name');
if (typeof boot.version !== 'string' || !boot.version.trim()) throw new Error('boot.json missing version');
for (const key of requiredArrays) {
  if (!Array.isArray(boot[key]) || boot[key].some(v => typeof v !== 'string')) {
    throw new Error(`boot.json field "${key}" must be an array of strings`);
  }
}

// 2. Collect files and validate existence + JS syntax + Twee macro balance
const allRelPaths = [
  ...boot.styleFileList,
  ...(boot.scriptFileList_earlyload || []),
  ...(boot.scriptFileList_inject_early || []),
  ...(boot.scriptFileList_preload || []),
  ...boot.scriptFileList,
  ...boot.tweeFileList,
  ...boot.imgFileList,
  ...(boot.additionFile || []),
];

const entries = new Map();
entries.set('boot.json', Buffer.from(JSON.stringify(boot, null, 2) + '\n', 'utf8'));

for (const rel of allRelPaths) {
  const abs = path.join(srcRoot, rel);
  if (!fs.existsSync(abs)) throw new Error(`Missing declared file: ${abs}`);
  const buf = fs.readFileSync(abs);

  if (rel.endsWith('.js')) {
    // Syntax check via vm.Script (does not execute)
    new vm.Script(buf.toString('utf8'), { filename: rel });
  } else if (rel.endsWith('.twee')) {
    const text = buf.toString('utf8');
    const opens = (text.match(/<</g) || []).length;
    const closes = (text.match(/>>/g) || []).length;
    if (opens !== closes) {
      throw new Error(`Unbalanced SugarCube delimiters in ${rel}: << (${opens}) != >> (${closes})`);
    }
    const passages = [...text.matchAll(/^::\s+([^\[\n]+)/gm)].map(m => m[1].trim());
    if (passages.length === 0) throw new Error(`No passages found in ${rel}`);
    for (const pairTag of ['button', 'link', 'if', 'silently', 'script']) {
      const openCount = (text.match(new RegExp(`<<${pairTag}\\b`, 'g')) || []).length;
      const closeCount = (text.match(new RegExp(`<</${pairTag}>>`, 'g')) || []).length;
      if (openCount !== closeCount) {
        throw new Error(`Unbalanced <<${pairTag}>> in ${rel}: open=${openCount}, close=${closeCount}`);
      }
    }
    console.log(`  twee OK: ${rel} (${passages.join(', ')})`);
  }
  entries.set(rel, buf);
}

// 3. Cross-check config skills & wardrobe IDs/subs against cached game data
const config = loadConfig(repoRoot);
const bundle = loadCachedBundle(repoRoot, config.upstreamTag);
const ds = bundle.gameData.jsFiles.get('database_skill.js') || '';
const validSkills = new Set([...ds.matchAll(/"name":\s*"([^"]+)"/g)].map(m => m[1]));
const dcl = bundle.gameData.jsFiles.get('database_clothes.js') || '';

const mockSetup = {};
const cfgCode = fs.readFileSync(path.join(srcRoot, 'scripts/config.js'), 'utf8');
vm.runInNewContext(cfgCode, { setup: mockSetup, window: { SugarCube: { setup: mockSetup } }, console });
const rpCfg = mockSetup.RoyalPrincess?.config;
if (!rpCfg) throw new Error('Failed to load setup.RoyalPrincess.config');

for (const sk of [...Object.keys(rpCfg.skillsHigh), ...Object.keys(rpCfg.skillsLow)]) {
  if (!validSkills.has(sk)) {
    throw new Error(`Unknown skill in config.js: "${sk}"`);
  }
}

for (const spec of rpCfg.wardrobeItems) {
  const rx = new RegExp(`"${spec.id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}":\\s*\\{([\\s\\S]*?)(?=\\n\\s{4}"[^"]+":\\s*\\{|\\n\\};)`);
  const m = dcl.match(rx);
  if (!m) throw new Error(`Unknown clothing item ID in config.js: "${spec.id}"`);
  const body = m[1];
  for (const [subKey, subVal] of Object.entries(spec.subs || {})) {
    const arrMatch = body.match(new RegExp(`"sub ${subKey}":\\s*\\[([^\\]]*)\\]`));
    if (!arrMatch) {
      // Allow common color/metal keys injected by template defaults
      if (subKey === 'metal' && /setup\.clothes_standard_metals|"metal"/.test(body)) continue;
      if (subKey === 'color' && /setup\.clothes_|"color"/.test(body)) continue;
      throw new Error(`Clothing "${spec.id}" has no explicit "sub ${subKey}" array`);
    }
    const rawArr = arrMatch[1];
    if (!rawArr.includes(`"${subVal}"`) && !rawArr.includes('...setup.')) {
      throw new Error(`Clothing "${spec.id}" sub "${subKey}" does not contain "${subVal}"`);
    }
  }
}
console.log(`  config validation OK: ${Object.keys(rpCfg.skillsHigh).length + Object.keys(rpCfg.skillsLow).length} skills, ${rpCfg.wardrobeItems.length} wardrobe items`);

// 4. Validate styles list & write zip
const outFile = path.join(repoRoot, 'dist', `${boot.name}-${boot.version}.mod.zip`);
writeZip(entries, outFile);

// 5. Roundtrip check
const readBack = readZip(outFile);
if (readBack.size !== entries.size) {
  throw new Error(`ZIP roundtrip mismatch: expected ${entries.size} files, got ${readBack.size}`);
}
for (const [k, v] of entries) {
  const got = readBack.get(k);
  if (!got || !got.equals(v)) throw new Error(`ZIP roundtrip byte mismatch on ${k}`);
}
const sizeKb = (fs.statSync(outFile).size / 1024).toFixed(1);
console.log(`Built ${path.relative(repoRoot, outFile)} (${sizeKb} KB, ${readBack.size} entries, roundtrip OK)`);
