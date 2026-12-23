import fs from 'node:fs';
import path from 'node:path';
import { loadCachedBundle } from './lib/upstream.mjs';
import {
  applyI18nEntries,
  loadConfig,
  loadDeltaLayers,
  loadIgnoreAudit,
  mergeDeltaLayers,
} from './lib/patcher.mjs';
import { scanJsStrings } from './lib/js-lexer.mjs';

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
const ignoreRules = loadIgnoreAudit(repoRoot);

const { mergedI18n } = mergeDeltaLayers(bundle.upstreamI18n, bundle.gameData, deltas);

function isIgnored(kind, target, snippet) {
  for (const rule of ignoreRules) {
    if (rule.kind !== kind) continue;
    if (rule.target !== '*' && rule.target !== target) continue;
    if (rule.snippet === '*') return true;
    if (snippet && rule.snippet && (snippet.includes(rule.snippet) || rule.snippet.includes(snippet))) {
      return true;
    }
  }
  return false;
}

const CODE_NOISE_WORDS = new Set([
  'function', 'return', 'const', 'let', 'var', 'padding', 'margin', 'display',
  'border', 'rgba', 'px', 'setup', 'State', 'variables', 'typeof', 'undefined',
  'null', 'true', 'false', 'window', 'document', 'style', 'class', 'div', 'span',
  'button', 'input', 'table', 'tr', 'td', 'th', 'img', 'src', 'href', 'gte', 'lte',
  'gt', 'lt', 'eq', 'neq', 'and', 'or', 'not', 'is', 'of', 'for', 'if', 'else',
  'console', 'Math', 'Object', 'Array', 'JSON', 'Intl', 'NumberFormat', 'format',
  'length', 'push', 'pop', 'splice', 'slice', 'indexOf', 'includes', 'find',
]);

const USER_JS_PROPS = new Set([
  'description', 'desc', 'text', 'label', 'title', 'msg', 'message', 'hint',
  'tooltip', 'display', 'prompt', 'summary', 'caption', 'intro', 'outro',
  'greeting', 'line', 'response', 'dialogue', 'dialog', 'reply', 'reason',
  'warning', 'error', 'note', 'intro_text', 'outro_text', 'subtext', 'headline',
]);

const hasCjk = s => /[\u4e00-\u9fff]/.test(s);

function countRealWords(s) {
  const cleaned = s
    .replace(/\$\{[^}]*\}/g, ' ')
    .replace(/<<[^>]*>>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[\$_][A-Za-z0-9_.\[\]"'()]+/g, ' ');
  return cleaned.match(/[A-Za-z][A-Za-z'-]*/g) || [];
}

function stripMacrosLinear(s) {
  let out = '';
  let i = 0;
  while (i < s.length) {
    if (s[i] === '<' && s[i + 1] === '<') {
      let j = i + 2;
      let q = null;
      while (j < s.length) {
        if (q) {
          if (s[j] === '\\') { j += 2; continue; }
          if (s[j] === q) q = null;
        } else {
          if (s[j] === '"' || s[j] === "'" || s[j] === '`') q = s[j];
          else if (s[j] === '>' && s[j + 1] === '>') { j += 2; break; }
        }
        j++;
      }
      out += ' ';
      i = j;
    } else {
      out += s[i++];
    }
  }
  return out;
}

// 1. Patch all passages and audit them
const pEntriesByName = new Map();
for (const entry of mergedI18n.typeB.TypeBInputStoryScript) {
  if (!entry.pN) continue;
  if (!pEntriesByName.has(entry.pN)) pEntriesByName.set(entry.pN, []);
  pEntriesByName.get(entry.pN).push(entry);
}

const passageFindings = [];
let passagePatchFailures = 0;

for (const [pn, pObj] of bundle.gameData.passages) {
  const tags = (pObj.tags || '').split(/\s+/).filter(Boolean);
  if (tags.includes('script') || tags.includes('stylesheet')) continue;

  const entries = pEntriesByName.get(pn) || [];
  const res = applyI18nEntries(pObj.content, entries);
  passagePatchFailures += res.failed.length;
  const patched = res.patched;

  // Strip comments, <script>...</script>, <style>...</style> for visible prose audit
  const cleanFull = patched
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<<script\b[^>]*>>[\s\S]*?<<\/script\s*>>/g, ' ')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/g, ' ');

  const lines = cleanFull.split('\n');
  const seenInPassage = new Set();

  const record = (category, lineNo, snippet, fullLine) => {
    const key = `${category}\0${snippet}`;
    if (seenInPassage.has(key)) return;
    seenInPassage.add(key);
    if (isIgnored('passage', pn, snippet) || isIgnored('passage', pn, fullLine)) return;
    passageFindings.push({
      kind: 'passage',
      target: pn,
      tags: pObj.tags,
      category,
      line: lineNo,
      snippet: snippet.trim().slice(0, 200),
      context: fullLine.trim().slice(0, 260),
    });
  };

  for (let li = 0; li < lines.length; li++) {
    const line = lines[li];
    const lineNo = li + 1;

    // A. Macro strings: <<link "text">>, <<button "text">>, <<set $header to "...">>, intro_text: "..."
    for (const mm of line.matchAll(/(?:<<(?:link|button)\s+|(?:header|intro_text|outro_text|title|label|msg|desc|description|text)\s*(?:to|=|:)\s*)(["'`])((?:\\.|(?!\1)[^\\])+)\1/g)) {
      const val = mm[2];
      if (hasCjk(val)) continue;
      if (/^(?:Event|Passage|setup\.|State\.|\$|_|https?:|res\/|img\/|#|rgba?\(|[a-z_]+\.[a-z_]+|sans-serif|serif|monospace)/.test(val.trim())) continue;
      // Skip bare identifiers / passage names (no spaces and no punctuation)
      const ws = countRealWords(val);
      const isLinkOrButton = /^<<(?:link|button)\b/.test(mm[0]);
      if (ws.length >= 3 || (isLinkOrButton && ws.length >= 1 && val.trim().length >= 3 && /^[A-Za-z]/.test(val.trim()) && !/^[A-Z][a-z]+[A-Z]/.test(val.trim()))) {
        if (!ws.some(w => ['setup', 'State', 'function', 'return', 'const', 'var'].includes(w))) {
          record('macro-string', lineNo, val, line);
        }
      }
    }

    // B. <<hovertip>>, <<skillgate>>, <<antigate>> display text arguments
    for (const gm of line.matchAll(/<<(hovertip|skillgate|antigate)\b([^>]*)>>/g)) {
      const macro = gm[1];
      const rest = gm[2];
      // Tokenize quoted strings in the macro header
      const quotes = [...rest.matchAll(/(["'])([^"']+)\1/g)].map(x => x[2]);
      // For skillgate/antigate, the first quoted arg can be a skill/type name (e.g. "Video Gaming", "Shy")
      // and trailing quoted args after passage name are post-hook SugarCube code (e.g. "<<dchangerelationship ...>>")
      let checkList;
      if (macro === 'hovertip') {
        checkList = quotes;
      } else {
        // Only check the display text slot (first quoted arg if skill/type is unquoted, else second quoted arg)
        const trimmedRest = rest.trim();
        const firstArgIsQuoted = /^["']/.test(trimmedRest);
        const displayIdx = firstArgIsQuoted ? 1 : 0;
        checkList = quotes[displayIdx] ? [quotes[displayIdx]] : [];
      }
      for (const val of checkList) {
        if (!val || hasCjk(val)) continue;
        if (/^(?:Event|Passage|Prologue|setup\.|State\.|\$|_|https?:|res\/|tooltip-|antigate_|<<)/.test(val.trim())) continue;
        if (/^[A-Z][a-zA-Z0-9_.]*$/.test(val.trim()) && val.trim().length > 14) continue;
        const ws = countRealWords(val);
        if (ws.length >= 1 && /[A-Za-z]{2,}/.test(val)) {
          record(`macro-${macro}`, lineNo, val, line);
        }
      }
    }

    // C. Wiki link display text [[Display|Target]] or [[Display->Target]] or [[Target<-Display]]
    for (const wm of line.matchAll(/\[\[([^|\]]+?)\|[^\]]+?\]\]|\[\[([^\]>-]+?)->[^\]]+?\]\]|\[\[[^\]]+?<-([^\]]+?)\]\]/g)) {
      const disp = (wm[1] || wm[2] || wm[3] || '').trim();
      if (!disp || hasCjk(disp)) continue;
      const ws = countRealWords(disp);
      if (ws.length >= 2 || (ws.length === 1 && disp.length >= 4 && /^[A-Z][a-z]+$/.test(disp))) {
        record('wiki-link', lineNo, disp, line);
      }
    }

    // C. HTML heading / emphasis / button / label text with >= 2 English words
    for (const hm of line.matchAll(/<(h[1-6]|b|strong|button|label|th|caption)\b[^>]*>([^<]+)<\/\1>/gi)) {
      const txt = hm[2].trim();
      if (!txt || hasCjk(txt)) continue;
      const ws = countRealWords(txt);
      if (ws.length >= 2 && !ws.some(w => CODE_NOISE_WORDS.has(w))) {
        record('html-ui', lineNo, txt, line);
      }
    }

    // D. Visible prose (after stripping macros, HTML tags, wiki targets, vars)
    let vis = line.replace(/\[\[([^|\]]+?)\|[^\]]+?\]\]/g, '$1')
      .replace(/\[\[([^\]>-]+?)->[^\]]+?\]\]/g, '$1')
      .replace(/\[\[[^\]]+?<-([^\]]+?)\]\]/g, '$1')
      .replace(/\[\[[^\]]+?\]\]/g, ' ');
    vis = stripMacrosLinear(vis)
      .replace(/<[^>]+>/g, ' ')
      .replace(/[\$_][A-Za-z0-9_.\[\]"'()]+/g, ' ');

    const phrases = vis.match(/(?:[A-Za-z][A-Za-z'-]*\s+){2,}[A-Za-z][A-Za-z'-]*/g) || [];
    for (const ph of phrases) {
      const ws = ph.trim().split(/\s+/);
      if (ws.some(w => CODE_NOISE_WORDS.has(w))) continue;
      const cat = hasCjk(vis) ? 'mixed-english-tail' : 'untranslated-prose';
      record(cat, lineNo, ph, line);
    }
  }
}

// 2. Patch all JS files and audit them with js-lexer
const jsEntriesByFile = new Map();
for (const entry of mergedI18n.typeB.TypeBOutputText) {
  if (!entry.js || !entry.fileName) continue;
  if (!jsEntriesByFile.has(entry.fileName)) jsEntriesByFile.set(entry.fileName, []);
  jsEntriesByFile.get(entry.fileName).push(entry);
}

const jsFindings = [];
let jsPatchFailures = 0;

for (const [fn, rawCode] of bundle.gameData.jsFiles) {
  const entries = jsEntriesByFile.get(fn) || [];
  const res = applyI18nEntries(rawCode, entries);
  jsPatchFailures += res.failed.length;
  const lines = res.patched.split('\n');
  const tokens = scanJsStrings(res.patched);

  for (const tok of tokens) {
    if (tok.isObjectKey) continue;
    if (tok.isConsoleCall) continue;
    if (tok.hasCnSibling) continue;

    const val = tok.value;
    if (!val || val.length < 4) continue;
    if (hasCjk(val)) continue;
    const trimmed = val.trim();
    if (/^(?:https?:|res\/|img\/|#|rgba?\(|hsla?\(|linear-gradient|display:|font-|padding|margin|border|<<|\$|_|setup\.|State\.)/.test(trimmed)) continue;
    if (/(?:\$[a-z_]+\s+(?:gte|lte|gt|lt|eq|neq|is)|&&|\|\|)/.test(val)) continue;
    if (/[{}\[\];]/.test(val) && /\b(?:const|let|var|return|function|this\.|setup\.|V\.)\b/.test(val)) continue;

    const words = countRealWords(val);
    if (words.length === 0) continue;

    const isUserProp = tok.propertyName && USER_JS_PROPS.has(tok.propertyName);
    const fullLine = lines[tok.line - 1] || '';

    // Filter out JS-syntax-like fragments inside concatenation expressions
    if (/^\s*(?:in|of|if|else|and|or)\b/.test(trimmed) && tok.propertyName == null) continue;
    if (words.some(w => ['function', 'return', 'const', 'let', 'var', 'typeof', 'undefined', 'pdata', 'iteminfo', 'gameday'].includes(w))) continue;

    let category = null;
    if (isUserProp && words.length >= 2) {
      category = `js-prop:${tok.propertyName}`;
    } else if (/\b(?:alert|UI\.alert|Dialog\.wiki|notify)\s*\(/.test(fullLine) && words.length >= 2) {
      category = 'js-dialog';
    } else if (words.length >= 5 && /[.!?,'"]/.test(val) && !/^[a-z0-9_.-]+$/i.test(trimmed)) {
      category = 'js-prose';
    }

    if (!category) continue;
    if (isIgnored('js', fn, val) || isIgnored('js', fn, fullLine)) continue;

    jsFindings.push({
      kind: 'js',
      target: fn,
      category,
      line: tok.line,
      propertyName: tok.propertyName,
      snippet: val.slice(0, 200),
      context: fullLine.trim().slice(0, 260),
    });
  }
}

const totalFindings = passageFindings.length + jsFindings.length;
const outputJson = {
  tag,
  gameVersion: bundle.gameData.gameVersion,
  generatedAt: new Date().toISOString(),
  patchFailures: {
    passages: passagePatchFailures,
    js: jsPatchFailures,
  },
  counts: {
    total: totalFindings,
    passages: passageFindings.length,
    js: jsFindings.length,
    ignoreRules: ignoreRules.length,
  },
  passageFindings,
  jsFindings,
};

fs.mkdirSync(path.join(repoRoot, 'reports'), { recursive: true });
fs.writeFileSync(
  path.join(repoRoot, 'reports', 'untranslated.json'),
  JSON.stringify(outputJson, null, 2) + '\n',
  'utf8',
);

const md = [
  `# Localization Completeness Audit Report`,
  ``,
  `- **Upstream Tag**: \`${tag}\``,
  `- **Game Version**: \`${bundle.gameData.gameVersion}\``,
  `- **DIY Delta Entries Applied**: **${deltas.length}**`,
  `- **Ignore Rules Active**: **${ignoreRules.length}**`,
  `- **Patch Failures**: passages=**${passagePatchFailures}**, js=**${jsPatchFailures}**`,
  `- **Untriaged Findings**: **${totalFindings}** (passages=**${passageFindings.length}**, js=**${jsFindings.length}**)`,
  ``,
];

if (passageFindings.length > 0) {
  md.push(`## Passage Findings (${passageFindings.length})`, '');
  for (const f of passageFindings) {
    md.push(`- \`[${f.category}] ${f.target}:${f.line}\` — ${JSON.stringify(f.snippet)}`);
    md.push(`  - Context: \`${f.context.replace(/`/g, '\\`')}\``);
  }
  md.push('');
}

if (jsFindings.length > 0) {
  md.push(`## JS Findings (${jsFindings.length})`, '');
  for (const f of jsFindings) {
    md.push(`- \`[${f.category}] ${f.target}:${f.line}\` — ${JSON.stringify(f.snippet)}`);
    md.push(`  - Context: \`${f.context.replace(/`/g, '\\`')}\``);
  }
  md.push('');
}

if (totalFindings === 0) {
  md.push(`Zero untriaged untranslated strings found across all ${bundle.gameData.passages.size} passages and ${bundle.gameData.jsFiles.size} JS files.`);
}

fs.writeFileSync(path.join(repoRoot, 'reports', 'audit-report.md'), md.join('\n') + '\n', 'utf8');

console.log(`Audit complete for ${tag} (${bundle.gameData.gameVersion}):`);
console.log(`  patch failures: passages=${passagePatchFailures}, js=${jsPatchFailures}`);
console.log(`  untriaged findings: ${totalFindings} (passages=${passageFindings.length}, js=${jsFindings.length})`);
console.log(`  ignore rules active: ${ignoreRules.length}`);
console.log(`  reports written to reports/untranslated.json and reports/audit-report.md`);
