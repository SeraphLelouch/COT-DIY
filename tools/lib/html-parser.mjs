/**
 * Unescape HTML entities in passage attributes and body.
 * Order matters: &amp; must be decoded last so &amp;lt; becomes &lt;, not <.
 */
export function unescapeHtml(s) {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&amp;/g, '&');
}

function getAttr(attrStr, attrName) {
  const re = new RegExp(`\\b${attrName}\\s*=\\s*"([^"]*)"`, 'i');
  const m = attrStr.match(re);
  return m ? unescapeHtml(m[1]) : '';
}

/**
 * Parse a SugarCube 2 / CoT ModLoader HTML file into passages, JS user scripts,
 * CSS stylesheets, and the game version string.
 * Normalizes CRLF -> LF to match browser HTML5 DOM parsing and ModI18N UTF-16 offsets.
 */
export function parseGameHtml(htmlText) {
  const doc = htmlText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  const passages = new Map();
  const pRe = /<tw-passagedata\s+([^>]*)>([\s\S]*?)<\/tw-passagedata>/g;
  let m;
  while ((m = pRe.exec(doc)) !== null) {
    const attrs = m[1];
    const body = m[2];
    const name = getAttr(attrs, 'name');
    const tags = getAttr(attrs, 'tags');
    if (name) {
      passages.set(name, {
        name,
        tags,
        content: unescapeHtml(body),
      });
    }
  }

  // Extract twine-user-script without HTML-unescaping (<script> is raw text in HTML5)
  const jsFiles = new Map();
  const mUs = doc.match(/<script[^>]*id="twine-user-script"[^>]*>([\s\S]*?)<\/script>/);
  if (mUs) {
    const us = mUs[1];
    const spRe = /\/\* twine-user-script #\d+: "([^"]+)" \*\//g;
    const splits = [];
    while ((m = spRe.exec(us)) !== null) {
      splits.push({ name: m[1], start: m.index, end: m.index + m[0].length });
    }
    for (let i = 0; i < splits.length; i++) {
      const s = splits[i];
      const nextStart = i + 1 < splits.length ? splits[i + 1].start : us.length;
      const chunk = us.slice(s.end, nextStart).replace(/^\n+/, '');
      jsFiles.set(s.name, chunk);
    }
  }

  // Extract twine-user-stylesheet sections if present (future-proofing)
  const cssFiles = new Map();
  const mCs = doc.match(/<style[^>]*id="twine-user-stylesheet"[^>]*>([\s\S]*?)<\/style>/);
  if (mCs) {
    const cs = mCs[1];
    const cspRe = /\/\* twine-user-stylesheet #\d+: "([^"]+)" \*\//g;
    const splits = [];
    while ((m = cspRe.exec(cs)) !== null) {
      splits.push({ name: m[1], start: m.index, end: m.index + m[0].length });
    }
    for (let i = 0; i < splits.length; i++) {
      const s = splits[i];
      const nextStart = i + 1 < splits.length ? splits[i + 1].start : cs.length;
      cssFiles.set(s.name, cs.slice(s.end, nextStart).replace(/^\n+/, ''));
    }
  }

  // Match ModI18N's exact version extraction regex
  const verPassage = passages.get('Version')?.content || '';
  const verMatch = verPassage.match(/"([vV]\d+(?:\.\w+)+)"/);
  const gameVersion = verMatch ? verMatch[1] : '';

  return { passages, jsFiles, cssFiles, gameVersion };
}
