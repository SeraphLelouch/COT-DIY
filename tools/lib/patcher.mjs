import fs from 'node:fs';
import path from 'node:path';

export const CONTEXT_LEN = 48;

/**
 * Find a replacement span using ModI18N's exact matching rules:
 * check pos, pos-1, pos-2, pos+1, pos+2, then indexOf in [pos-10, pos+f.length+30].
 */
export function findModI18NMatch(content, entry) {
  const f = entry.f ?? entry.from;
  const pos = entry.pos;
  for (const d of [0, -1, -2, 1, 2]) {
    const p = pos + d;
    if (p >= 0 && content.startsWith(f, p)) {
      return { start: p, end: p + f.length, delta: d };
    }
  }
  const winStart = Math.max(0, pos - 10);
  const winEnd = Math.min(content.length, pos + f.length + 30);
  const idx = content.indexOf(f, winStart);
  if (idx !== -1 && idx + f.length <= winEnd) {
    return { start: idx, end: idx + f.length, delta: idx - pos };
  }
  return null;
}

/**
 * Single-pass O(L) patcher matching entries against the original content.
 * Returns { patched, appliedCount, failed, overlaps, spans }.
 */
export function applyI18nEntries(content, entries) {
  const spans = [];
  const failed = [];

  for (const entry of entries) {
    const m = findModI18NMatch(content, entry);
    if (!m) {
      failed.push(entry);
      continue;
    }
    spans.push({
      start: m.start,
      end: m.end,
      f: entry.f ?? entry.from,
      t: entry.t ?? entry.to,
      pos: entry.pos,
      entry,
    });
  }

  spans.sort((a, b) => a.start - b.start || a.end - b.end);

  const overlaps = [];
  const validSpans = [];
  for (const sp of spans) {
    if (validSpans.length > 0) {
      const prev = validSpans[validSpans.length - 1];
      if (sp.start < prev.end) {
        overlaps.push({ prev, curr: sp });
        continue;
      }
    }
    validSpans.push(sp);
  }

  const chunks = [];
  let cursor = 0;
  for (const sp of validSpans) {
    if (sp.start > cursor) {
      chunks.push(content.slice(cursor, sp.start));
    }
    chunks.push(sp.t);
    cursor = sp.end;
  }
  if (cursor < content.length) {
    chunks.push(content.slice(cursor));
  }

  return {
    patched: chunks.join(''),
    appliedCount: validSpans.length,
    failed,
    overlaps,
    spans: validSpans,
  };
}

export function findAllOccurrences(content, needle) {
  if (!needle) return [];
  const out = [];
  let idx = 0;
  while (idx <= content.length - needle.length) {
    const found = content.indexOf(needle, idx);
    if (found === -1) break;
    out.push(found);
    idx = found + 1;
  }
  return out;
}

export function captureContext(content, pos, len, width = CONTEXT_LEN) {
  return {
    contextBefore: content.slice(Math.max(0, pos - width), pos),
    contextAfter: content.slice(pos + len, Math.min(content.length, pos + len + width)),
  };
}

function commonSuffixLen(a, b) {
  let i = 0;
  const max = Math.min(a.length, b.length);
  while (i < max && a[a.length - 1 - i] === b[b.length - 1 - i]) i++;
  return i;
}

function commonPrefixLen(a, b) {
  let i = 0;
  const max = Math.min(a.length, b.length);
  while (i < max && a[i] === b[i]) i++;
  return i;
}

function fuzzyCandidates(content, f, limit = 3) {
  const probe = f.replace(/\s+/g, ' ').trim();
  if (probe.length < 8) return [];
  const tokens = probe.split(/[^A-Za-z0-9\u4e00-\u9fff]+/).filter(t => t.length >= 4);
  if (tokens.length === 0) return [];
  const seed = tokens.reduce((best, t) => (t.length > best.length ? t : best), '');
  const hits = findAllOccurrences(content, seed);
  const scored = [];
  const tokenSet = new Set(tokens.map(t => t.toLowerCase()));
  for (const h of hits.slice(0, 50)) {
    const winStart = Math.max(0, h - Math.floor(f.length / 2));
    const winEnd = Math.min(content.length, h + f.length);
    const snippet = content.slice(winStart, winEnd);
    const snipWords = new Set(
      snippet.toLowerCase().split(/[^a-z0-9\u4e00-\u9fff]+/).filter(Boolean),
    );
    let score = 0;
    for (const tk of tokenSet) {
      if (snipWords.has(tk)) score++;
    }
    scored.push({ pos: h, score: score / tokenSet.size, snippet: snippet.replace(/\n/g, '\\n').slice(0, 140) });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.filter(s => s.score >= 0.4).slice(0, limit);
}

/**
 * Resolve a semantic delta entry inside raw source content.
 */
export function resolveAnchor(content, { f, occurrence, contextBefore = '', contextAfter = '' }) {
  const indices = findAllOccurrences(content, f);
  if (indices.length === 0) {
    return { status: 'orphaned', positions: [], candidates: fuzzyCandidates(content, f) };
  }
  if (indices.length === 1) {
    return { status: 'exact', positions: [indices[0]], occurrence: 0 };
  }
  if (occurrence === 'all') {
    return { status: 'exact', positions: indices, occurrence: 'all' };
  }

  // Disambiguate using surrounding context overlap
  if (contextBefore || contextAfter) {
    const scored = indices.map((pos, idx) => {
      const actualBefore = content.slice(Math.max(0, pos - CONTEXT_LEN), pos);
      const actualAfter = content.slice(pos + f.length, Math.min(content.length, pos + f.length + CONTEXT_LEN));
      const bScore = contextBefore ? commonSuffixLen(actualBefore, contextBefore) : 0;
      const aScore = contextAfter ? commonPrefixLen(actualAfter, contextAfter) : 0;
      return { pos, idx, score: bScore + aScore, bScore, aScore };
    });
    scored.sort((a, b) => b.score - a.score);
    if (scored[0].score > 0 && (scored.length === 1 || scored[0].score > scored[1].score)) {
      return { status: 'exact', positions: [scored[0].pos], occurrence: scored[0].idx, disambiguatedByContext: true };
    }
  }

  const fallbackIdx = typeof occurrence === 'number' && occurrence >= 0 && occurrence < indices.length
    ? occurrence
    : 0;
  return {
    status: 'ambiguous-fallback',
    positions: [indices[fallbackIdx]],
    occurrence: fallbackIdx,
    totalMatches: indices.length,
  };
}

export function getSourceContent(gameData, kind, target) {
  if (kind === 'passage') {
    return gameData.passages.get(target)?.content ?? null;
  }
  if (kind === 'js') {
    return gameData.jsFiles.get(target) ?? null;
  }
  if (kind === 'css') {
    return gameData.cssFiles?.get(target) ?? null;
  }
  return null;
}

/**
 * Load all delta entries from translations/missing.json and translations/overrides/*.json.
 */
export function loadDeltaLayers(repoRoot) {
  const missingPath = path.join(repoRoot, 'translations', 'missing.json');
  const overridesDir = path.join(repoRoot, 'translations', 'overrides');
  const entries = [];

  if (fs.existsSync(missingPath)) {
    const data = JSON.parse(fs.readFileSync(missingPath, 'utf8'));
    for (const item of data) {
      entries.push({ ...item, _source: 'translations/missing.json' });
    }
  }

  if (fs.existsSync(overridesDir)) {
    const files = fs.readdirSync(overridesDir).filter(f => f.endsWith('.json')).sort();
    for (const file of files) {
      const fullPath = path.join(overridesDir, file);
      const data = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
      for (const item of data) {
        entries.push({ ...item, _source: `translations/overrides/${file}` });
      }
    }
  }

  return entries;
}

export function loadIgnoreAudit(repoRoot) {
  const p = path.join(repoRoot, 'translations', 'ignore-audit.json');
  if (!fs.existsSync(p)) return [];
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

export function loadConfig(repoRoot) {
  const p = path.join(repoRoot, 'translations', 'config.json');
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

/**
 * Merge DIY delta entries into a deep-cloned copy of upstream i18n.json.
 * Returns { mergedI18n, stats: { appliedOverrides, appliedAdds, supersededByUpstream, orphaned, conflicts } }.
 */
export function mergeDeltaLayers(upstreamI18n, gameData, deltaEntries, { preferDiyOnConflict = true } = {}) {
  const outJs = upstreamI18n.typeB.TypeBOutputText.map(x => ({ ...x }));
  const outP = upstreamI18n.typeB.TypeBInputStoryScript.map(x => ({ ...x }));

  // Index upstream entries by (kind, target)
  const jsByFile = new Map();
  for (let i = 0; i < outJs.length; i++) {
    const e = outJs[i];
    const key = e.fileName || '';
    if (!jsByFile.has(key)) jsByFile.set(key, []);
    jsByFile.get(key).push({ idx: i, entry: e });
  }
  const pByName = new Map();
  for (let i = 0; i < outP.length; i++) {
    const e = outP[i];
    const key = e.pN || '';
    if (!pByName.has(key)) pByName.set(key, []);
    pByName.get(key).push({ idx: i, entry: e });
  }

  // Cache resolved spans of upstream entries per (kind, target)
  const spanCache = new Map();
  function getUpstreamSpans(kind, target) {
    const ck = `${kind}\0${target}`;
    if (spanCache.has(ck)) return spanCache.get(ck);
    const content = getSourceContent(gameData, kind, target);
    const list = kind === 'js' ? (jsByFile.get(target) || []) : (pByName.get(target) || []);
    const resolved = [];
    if (content != null) {
      for (const item of list) {
        const m = findModI18NMatch(content, item.entry);
        if (m) {
          resolved.push({ ...item, start: m.start, end: m.end });
        }
      }
    }
    spanCache.set(ck, resolved);
    return resolved;
  }

  const stats = {
    appliedOverrides: [],
    appliedAdds: [],
    supersededByUpstream: [],
    orphaned: [],
    conflicts: [],
  };

  for (const delta of deltaEntries) {
    const { kind, target, action, f, t, occurrence, contextBefore, contextAfter } = delta;
    const content = getSourceContent(gameData, kind, target);

    if (content == null) {
      stats.orphaned.push({ delta, reason: `target ${kind} "${target}" not found in game HTML`, candidates: [] });
      continue;
    }

    const list = kind === 'js' ? (jsByFile.get(target) || []) : (pByName.get(target) || []);
    const arr = kind === 'js' ? outJs : outP;

    if (action === 'override') {
      const exactMatches = list.filter(item => item.entry.f === f);
      if (exactMatches.length === 0) {
        const res = resolveAnchor(content, { f, occurrence, contextBefore, contextAfter });
        stats.orphaned.push({
          delta,
          reason: `upstream entry not found for (${kind}, "${target}")`,
          candidates: res.candidates || [],
        });
        continue;
      }

      if (exactMatches.length === 1 || occurrence === 'all') {
        for (const item of exactMatches) {
          const prevT = item.entry.t;
          item.entry.t = t;
          stats.appliedOverrides.push({ delta, pos: item.entry.pos, prevT });
        }
        continue;
      }

      // Disambiguate duplicate (target, f) using resolveAnchor
      const res = resolveAnchor(content, { f, occurrence, contextBefore, contextAfter });
      const targetPos = res.positions[0];
      if (targetPos == null) {
        stats.orphaned.push({ delta, reason: 'could not resolve duplicate anchor', candidates: res.candidates || [] });
        continue;
      }
      // Pick upstream entry whose pos is closest to resolved targetPos
      let best = exactMatches[0];
      let bestDist = Math.abs(best.entry.pos - targetPos);
      for (const item of exactMatches.slice(1)) {
        const d = Math.abs(item.entry.pos - targetPos);
        if (d < bestDist) {
          best = item;
          bestDist = d;
        }
      }
      const prevT = best.entry.t;
      best.entry.t = t;
      stats.appliedOverrides.push({ delta, pos: best.entry.pos, prevT });
    } else if (action === 'add') {
      const res = resolveAnchor(content, { f, occurrence, contextBefore, contextAfter });
      if (res.status === 'orphaned') {
        stats.orphaned.push({
          delta,
          reason: `source string not found in ${kind} "${target}"`,
          candidates: res.candidates || [],
        });
        continue;
      }

      const upSpans = getUpstreamSpans(kind, target);
      for (const pos of res.positions) {
        const end = pos + f.length;
        const overlapping = upSpans.filter(sp => pos < sp.end && end > sp.start);
        if (overlapping.length > 0) {
          const exactSpan = overlapping.find(sp => sp.start === pos && sp.end === end);
          if (exactSpan) {
            stats.supersededByUpstream.push({
              delta,
              pos,
              upstreamT: exactSpan.entry.t,
              resolution: preferDiyOnConflict ? 'kept-diy' : 'kept-upstream',
            });
            if (preferDiyOnConflict) {
              exactSpan.entry.t = t;
            }
          } else {
            stats.conflicts.push({
              delta,
              pos,
              reason: 'partial overlap with existing upstream entry',
              overlapping: overlapping.map(sp => ({ pos: sp.entry.pos, f: sp.entry.f, t: sp.entry.t })),
            });
          }
          continue;
        }

        const newEntry = kind === 'js'
          ? { pos, f, t, fileName: target, js: true }
          : { pos, pN: target, f, t };
        arr.push(newEntry);
        const newIdx = arr.length - 1;
        const wrapped = { idx: newIdx, entry: newEntry };
        list.push(wrapped);
        if (kind === 'js') jsByFile.set(target, list);
        else pByName.set(target, list);
        upSpans.push({ ...wrapped, start: pos, end });
        stats.appliedAdds.push({ delta, pos });
      }
    } else {
      stats.conflicts.push({ delta, reason: `unknown action "${action}"` });
    }
  }

  return {
    mergedI18n: {
      typeB: {
        TypeBOutputText: outJs,
        TypeBInputStoryScript: outP,
      },
    },
    stats,
  };
}
