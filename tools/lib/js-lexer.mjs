const REGEX_PREV_KEYWORDS = new Set([
  'return', 'throw', 'case', 'in', 'of', 'typeof', 'void', 'delete', 'new', 'do', 'else', 'yield', 'await',
]);
const REGEX_PREV_CHARS = new Set(['(', ',', '=', '[', '!', '&', '|', '?', ':', ';', '{', '}', '+', '-', '*', '/', '%', '^', '~', '<', '>', '\n']);

function isIdentStart(ch) {
  return /[A-Za-z_$]/.test(ch);
}

function isIdentPart(ch) {
  return /[A-Za-z0-9_$]/.test(ch);
}

function skipWhitespaceBackward(code, idx) {
  let i = idx;
  while (i >= 0 && /\s/.test(code[i])) i--;
  return i;
}

function readPrevWord(code, idx) {
  let end = idx;
  while (end >= 0 && isIdentPart(code[end])) end--;
  return code.slice(end + 1, idx + 1);
}

function canStartRegex(code, slashIdx) {
  const prevIdx = skipWhitespaceBackward(code, slashIdx - 1);
  if (prevIdx < 0) return true;
  const ch = code[prevIdx];
  if (REGEX_PREV_CHARS.has(ch)) return true;
  if (isIdentPart(ch)) {
    const word = readPrevWord(code, prevIdx);
    return REGEX_PREV_KEYWORDS.has(word);
  }
  return false;
}

function findEnclosingProperty(code, startIdx) {
  let i = skipWhitespaceBackward(code, startIdx - 1);
  if (i < 0) return { propertyName: null, op: null };
  const opChar = code[i];
  if (opChar === ':' || opChar === '=') {
    // Check not === or == or != or <= or >=
    if (opChar === '=' && (code[i - 1] === '=' || code[i - 1] === '!' || code[i - 1] === '<' || code[i - 1] === '>')) {
      return { propertyName: null, op: null };
    }
    const j = skipWhitespaceBackward(code, i - 1);
    if (j >= 0 && (code[j] === '"' || code[j] === "'")) {
      const q = code[j];
      let k = j - 1;
      while (k >= 0 && !(code[k] === q && code[k - 1] !== '\\')) k--;
      return { propertyName: code.slice(k + 1, j), op: opChar };
    }
    if (j >= 0 && isIdentPart(code[j])) {
      let k = j;
      while (k >= 0 && (isIdentPart(code[k]) || code[k] === '.')) k--;
      const prop = code.slice(k + 1, j + 1);
      // For `retval.reason = "..."`, return the final property segment as well
      const lastSeg = prop.includes('.') ? prop.split('.').pop() : prop;
      return { propertyName: lastSeg, fullTarget: prop, op: opChar };
    }
  }
  return { propertyName: null, op: null };
}

function isObjectKeyAt(code, endIdx) {
  let i = endIdx;
  while (i < code.length && (code[i] === ' ' || code[i] === '\t')) i++;
  if (code[i] !== ':') return false;
  // Exclude ternary `cond ? "a" : "b"` by checking if '?' appears earlier on the same line
  const lineStart = code.lastIndexOf('\n', endIdx) + 1;
  const before = code.slice(lineStart, endIdx);
  if (before.includes('?') && !before.includes('{')) return false;
  return true;
}

function isInsideConsoleCall(code, startIdx) {
  const lineStart = code.lastIndexOf('\n', startIdx) + 1;
  const before = code.slice(lineStart, startIdx);
  return /\bconsole\.(?:log|warn|error|info|debug|trace)\s*\(/.test(before);
}

function hasCnSiblingAround(code, startIdx, endIdx, propertyName) {
  if (!propertyName) return false;
  let re;
  if (propertyName === 'desc' || propertyName === 'description') {
    re = /\bcn_(?:desc|description)\s*:/;
  } else {
    re = new RegExp(`\\bcn_${propertyName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*:`);
  }

  // Check same line first
  const lineStart = code.lastIndexOf('\n', startIdx) + 1;
  let lineEnd = code.indexOf('\n', endIdx);
  if (lineEnd === -1) lineEnd = code.length;
  const sameLine = code.slice(lineStart, lineEnd);
  if (re.test(sameLine)) return true;

  // Check enclosing { ... } block up to 600 chars each way
  let braceStart = -1;
  let depth = 0;
  for (let i = startIdx - 1; i >= Math.max(0, startIdx - 600); i--) {
    const c = code[i];
    if (c === '}') depth++;
    else if (c === '{') {
      if (depth === 0) { braceStart = i; break; }
      depth--;
    }
  }
  if (braceStart === -1) return false;

  let braceEnd = -1;
  depth = 0;
  for (let i = endIdx; i < Math.min(code.length, endIdx + 600); i++) {
    const c = code[i];
    if (c === '{') depth++;
    else if (c === '}') {
      if (depth === 0) { braceEnd = i; break; }
      depth--;
    }
  }
  if (braceEnd === -1) braceEnd = Math.min(code.length, endIdx + 300);
  const block = code.slice(braceStart, braceEnd + 1);
  return re.test(block);
}

/**
 * Linear JS lexer that skips comments and regex literals and yields string tokens
 * ('...', "...", `...`) with structural context for translation auditing.
 */
export function scanJsStrings(code) {
  const tokens = [];
  const len = code.length;
  let i = 0;
  let line = 1;

  const advance = (count = 1) => {
    for (let k = 0; k < count && i < len; k++) {
      if (code[i] === '\n') line++;
      i++;
    }
  };

  const skipTemplateExpr = () => {
    let braceDepth = 1;
    while (i < len && braceDepth > 0) {
      const ch = code[i];
      if (ch === '/' && code[i + 1] === '/') {
        while (i < len && code[i] !== '\n') i++;
      } else if (ch === '/' && code[i + 1] === '*') {
        advance(2);
        while (i < len && !(code[i] === '*' && code[i + 1] === '/')) advance(1);
        advance(2);
      } else if (ch === "'" || ch === '"') {
        const q = ch;
        advance(1);
        while (i < len) {
          if (code[i] === '\\') { advance(2); continue; }
          if (code[i] === q) { advance(1); break; }
          advance(1);
        }
      } else if (ch === '`') {
        advance(1);
        while (i < len) {
          if (code[i] === '\\') { advance(2); continue; }
          if (code[i] === '$' && code[i + 1] === '{') { advance(2); skipTemplateExpr(); continue; }
          if (code[i] === '`') { advance(1); break; }
          advance(1);
        }
      } else if (ch === '{') {
        braceDepth++;
        advance(1);
      } else if (ch === '}') {
        braceDepth--;
        advance(1);
      } else {
        advance(1);
      }
    }
  };

  while (i < len) {
    const ch = code[i];

    // Single-line comment
    if (ch === '/' && code[i + 1] === '/') {
      while (i < len && code[i] !== '\n') i++;
      continue;
    }

    // Block comment
    if (ch === '/' && code[i + 1] === '*') {
      advance(2);
      while (i < len && !(code[i] === '*' && code[i + 1] === '/')) advance(1);
      advance(2);
      continue;
    }

    // Regex literal
    if (ch === '/' && canStartRegex(code, i)) {
      advance(1);
      let inClass = false;
      while (i < len) {
        const rc = code[i];
        if (rc === '\\') { advance(2); continue; }
        if (rc === '[') { inClass = true; advance(1); continue; }
        if (rc === ']') { inClass = false; advance(1); continue; }
        if (rc === '/' && !inClass) { advance(1); break; }
        if (rc === '\n') break; // malformed regex safeguard
        advance(1);
      }
      while (i < len && /[a-z]/i.test(code[i])) advance(1);
      continue;
    }

    // String / Template literal
    if (ch === "'" || ch === '"' || ch === '`') {
      const quote = ch;
      const start = i;
      const startLine = line;
      advance(1);
      while (i < len) {
        const sc = code[i];
        if (sc === '\\') {
          advance(2);
          continue;
        }
        if (quote === '`' && sc === '$' && code[i + 1] === '{') {
          advance(2);
          skipTemplateExpr();
          continue;
        }
        if (sc === quote) {
          advance(1);
          break;
        }
        if (quote !== '`' && sc === '\n') {
          break;
        }
        advance(1);
      }
      const end = i;
      const raw = code.slice(start, end);
      const value = raw.slice(1, raw.endsWith(quote) && raw.length >= 2 ? -1 : undefined);
      const propInfo = findEnclosingProperty(code, start);
      const isObjKey = isObjectKeyAt(code, end);
      tokens.push({
        quote,
        raw,
        value,
        start,
        end,
        line: startLine,
        isObjectKey: isObjKey,
        propertyName: propInfo.propertyName,
        propertyOp: propInfo.op,
        hasCnSibling: hasCnSiblingAround(code, start, end, propInfo.propertyName),
        isConsoleCall: isInsideConsoleCall(code, start),
      });
      continue;
    }

    // Skip identifier words quickly
    if (isIdentStart(ch)) {
      advance(1);
      while (i < len && isIdentPart(code[i])) advance(1);
      continue;
    }

    advance(1);
  }

  return tokens;
}
