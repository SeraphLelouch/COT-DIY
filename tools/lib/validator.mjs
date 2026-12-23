import vm from 'node:vm';
import { applyI18nEntries } from './patcher.mjs';

const PAIRED_MACROS = ['if', 'link', 'highlight', 'for', 'widget', 'switch', 'button', 'replace', 'append', 'prepend', 'timed', 'repeat', 'capture', 'silently', 'nobr', 'script'];

function countPairedMacros(text) {
  const counts = {};
  for (const name of PAIRED_MACROS) {
    // Exclude self-closing? None of these are self-closing except <<link [[...]]>> which has no <</link>>.
    // Specifically track if/link/highlight/for/switch/widget/nobr balance cleanly.
    const openRe = new RegExp(`<<${name}(?:\\s|>>)`, 'g');
    const closeRe = new RegExp(`<</${name}\\s*>>`, 'g');
    const opens = (text.match(openRe) || []).length;
    const closes = (text.match(closeRe) || []).length;
    if (opens > 0 || closes > 0) {
      counts[name] = { opens, closes };
    }
  }
  return counts;
}

function extractMacrosAndVars(text) {
  const vars = new Set(text.match(/[\$_][A-Za-z_][A-Za-z0-9_.]*/g) || []);
  const macroTags = new Set(text.match(/<<\/?[a-zA-Z_][a-zA-Z0-9_-]*/g) || []);
  return { vars, macroTags };
}

function checkDeltaMacroIntegrity(delta) {
  const errors = [];
  const warnings = [];
  const { kind, target, f, t, upstream_t: upstreamT } = delta;

  if (kind === 'js') {
    const fOpen = (f.match(/<</g) || []).length;
    const fClose = (f.match(/>>/g) || []).length;
    const tOpen = (t.match(/<</g) || []).length;
    const tClose = (t.match(/>>/g) || []).length;
    if (fOpen === fClose && tOpen !== tClose) {
      errors.push(`Unbalanced << / >> delimiters in JS delta (${target}): t has ${tOpen} '<<' vs ${tClose} '>>'`);
    }
    return { errors, warnings };
  }

  // Passage macro checks: compare against upstream_t if available, else f
  const ref = upstreamT ?? f;
  const tOpen = (t.match(/<</g) || []).length;
  const tClose = (t.match(/>>/g) || []).length;
  if (tOpen !== tClose) {
    errors.push(`Unbalanced << / >> delimiters in passage delta (${target}): ${tOpen} '<<' vs ${tClose} '>>'`);
  }

  const refBal = countPairedMacros(ref);
  const tBal = countPairedMacros(t);
  for (const name of ['if', 'highlight', 'for', 'widget', 'switch', 'replace', 'append', 'prepend', 'capture', 'silently']) {
    const rb = refBal[name] || { opens: 0, closes: 0 };
    const tb = tBal[name] || { opens: 0, closes: 0 };
    const refDiff = rb.opens - rb.closes;
    const tDiff = tb.opens - tb.closes;
    if (refDiff !== tDiff) {
      errors.push(`Macro balance mismatch for <<${name}>> in "${target}": expected net ${refDiff}, got ${tDiff}`);
    }
  }

  // Compare link opens/closes only when ref itself is balanced (since <<link [[a|b]]>> or <<link "x" "y">> has no closing tag)
  if (refBal.link) {
    const rDiff = refBal.link.opens - refBal.link.closes;
    const tDiff = (tBal.link?.opens || 0) - (tBal.link?.closes || 0);
    if (rDiff !== tDiff && rDiff === 0) {
      errors.push(`Macro balance mismatch for <<link>> in "${target}": expected net 0, got ${tDiff}`);
    }
  }

  // Warn if dynamic SugarCube variables or macros disappeared compared to ref
  const refInfo = extractMacrosAndVars(ref);
  const tInfo = extractMacrosAndVars(t);
  for (const v of refInfo.vars) {
    if (!tInfo.vars.has(v)) {
      warnings.push(`Variable ${v} present in reference but missing in DIY translation ("${target}")`);
    }
  }
  for (const m of refInfo.macroTags) {
    if (!tInfo.macroTags.has(m)) {
      warnings.push(`Macro ${m} present in reference but missing in DIY translation ("${target}")`);
    }
  }

  return { errors, warnings };
}

/**
 * Validate a merged i18n.json against gameData, boot.json, and optional DIY deltas.
 */
export function validateMerged({ mergedI18n, gameData, bootJson, deltaEntries = [] }) {
  const errors = [];
  const warnings = [];

  // 1. Validate boot.json
  if (bootJson) {
    if (bootJson.name !== 'ModI18N') {
      errors.push(`boot.json name must be "ModI18N", got "${bootJson.name}"`);
    }
    if (!gameData.gameVersion) {
      warnings.push('Could not extract gameVersion from Version passage');
    } else if (!bootJson.version || !bootJson.version.includes(gameData.gameVersion)) {
      errors.push(`boot.json version "${bootJson.version}" does not include gameVersion "${gameData.gameVersion}"`);
    }
  }

  // 2. Patch all JS files & check exact match, overlaps, and vm.Script syntax
  const jsEntriesByFile = new Map();
  for (const entry of mergedI18n.typeB.TypeBOutputText) {
    if (!entry.js || !entry.fileName) continue;
    if (!jsEntriesByFile.has(entry.fileName)) jsEntriesByFile.set(entry.fileName, []);
    jsEntriesByFile.get(entry.fileName).push(entry);
  }

  let jsApplied = 0;
  let jsFailed = 0;
  let jsOverlaps = 0;
  let jsSyntaxErrors = 0;

  for (const [fn, rawCode] of gameData.jsFiles) {
    const entries = jsEntriesByFile.get(fn) || [];
    const res = applyI18nEntries(rawCode, entries);
    jsApplied += res.appliedCount;
    jsFailed += res.failed.length;
    jsOverlaps += res.overlaps.length;
    for (const f of res.failed) {
      errors.push(`JS patch failed in ${fn} at pos=${f.pos}: ${JSON.stringify(f.f.slice(0, 80))}`);
    }
    for (const ov of res.overlaps) {
      errors.push(`JS span overlap in ${fn}: [${ov.prev.start},${ov.prev.end}) vs [${ov.curr.start},${ov.curr.end})`);
    }
    try {
      new vm.Script(res.patched, { filename: fn });
    } catch (err) {
      jsSyntaxErrors++;
      errors.push(`JS SyntaxError in patched ${fn}: ${err.message}`);
    }
  }

  // Detect entries targeting non-existent JS files
  for (const [fn, entries] of jsEntriesByFile) {
    if (!gameData.jsFiles.has(fn)) {
      jsFailed += entries.length;
      errors.push(`JS file "${fn}" referenced by ${entries.length} i18n entries does not exist in game HTML`);
    }
  }

  // 3. Patch all Passages & check exact match and overlaps
  const pEntriesByName = new Map();
  for (const entry of mergedI18n.typeB.TypeBInputStoryScript) {
    if (!entry.pN) continue;
    if (!pEntriesByName.has(entry.pN)) pEntriesByName.set(entry.pN, []);
    pEntriesByName.get(entry.pN).push(entry);
  }

  let passageApplied = 0;
  let passageFailed = 0;
  let passageOverlaps = 0;

  for (const [pn, pObj] of gameData.passages) {
    const entries = pEntriesByName.get(pn) || [];
    if (entries.length === 0) continue;
    const res = applyI18nEntries(pObj.content, entries);
    passageApplied += res.appliedCount;
    passageFailed += res.failed.length;
    passageOverlaps += res.overlaps.length;
    for (const f of res.failed) {
      errors.push(`Passage patch failed in "${pn}" at pos=${f.pos}: ${JSON.stringify(f.f.slice(0, 80))}`);
    }
    for (const ov of res.overlaps) {
      errors.push(`Passage span overlap in "${pn}": [${ov.prev.start},${ov.prev.end}) vs [${ov.curr.start},${ov.curr.end})`);
    }
  }

  for (const [pn, entries] of pEntriesByName) {
    if (!gameData.passages.has(pn)) {
      passageFailed += entries.length;
      errors.push(`Passage "${pn}" referenced by ${entries.length} i18n entries does not exist in game HTML`);
    }
  }

  // 4. Macro/variable/delimiter checks on every DIY delta entry
  let deltaErrors = 0;
  let deltaWarnings = 0;
  for (const delta of deltaEntries) {
    const { errors: de, warnings: dw } = checkDeltaMacroIntegrity(delta);
    deltaErrors += de.length;
    deltaWarnings += dw.length;
    errors.push(...de);
    warnings.push(...dw);
  }

  return {
    ok: errors.length === 0,
    summary: {
      gameVersion: gameData.gameVersion,
      jsFilesChecked: gameData.jsFiles.size,
      jsApplied,
      jsFailed,
      jsOverlaps,
      jsSyntaxErrors,
      passageEntriesTotal: mergedI18n.typeB.TypeBInputStoryScript.length,
      passageApplied,
      passageFailed,
      passageOverlaps,
      deltaCount: deltaEntries.length,
      deltaErrors,
      deltaWarnings,
    },
    errors,
    warnings,
  };
}
