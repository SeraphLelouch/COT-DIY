import fs from 'node:fs';
import path from 'node:path';
import { readZip } from './zip.mjs';
import { parseGameHtml } from './html-parser.mjs';

function authHeaders() {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'cot-diy-toolchain/1.0',
  };
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export async function fetchReleaseMetadata(repo, tag) {
  const url = tag && tag !== 'latest'
    ? `https://api.github.com/repos/${repo}/releases/tags/${encodeURIComponent(tag)}`
    : `https://api.github.com/repos/${repo}/releases/latest`;
  const resp = await fetch(url, { headers: authHeaders() });
  if (!resp.ok) {
    throw new Error(`Failed to fetch release metadata from ${url}: HTTP ${resp.status} ${resp.statusText}`);
  }
  return resp.json();
}

export function selectReleaseAssets(release) {
  const assets = release.assets || [];
  // Prefer non-polyfill CoT-ModLoader .zip
  const gameZip = assets.find(a => /^CoT-ModLoader-.*\.zip$/i.test(a.name) && !/polyfill/i.test(a.name))
    || assets.find(a => /^CoT-ModLoader-.*\.zip$/i.test(a.name));
  const modZip = assets.find(a => /^ModI18N-.*\.mod\.zip$/i.test(a.name))
    || assets.find(a => /ModI18N.*\.zip$/i.test(a.name));
  if (!gameZip) throw new Error(`No CoT-ModLoader-*.zip asset found in release ${release.tag_name}`);
  if (!modZip) throw new Error(`No ModI18N-*.mod.zip asset found in release ${release.tag_name}`);
  return { gameZip, modZip };
}

async function downloadFile(url, destPath) {
  const resp = await fetch(url, { headers: authHeaders(), redirect: 'follow' });
  if (!resp.ok) {
    throw new Error(`Failed to download ${url}: HTTP ${resp.status} ${resp.statusText}`);
  }
  const buf = Buffer.from(await resp.arrayBuffer());
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  fs.writeFileSync(destPath, buf);
  return buf.length;
}

export function getCacheDir(repoRoot, tag) {
  return path.join(repoRoot, '.cache', tag);
}

export function findCachedAssets(repoRoot, tag) {
  const dir = getCacheDir(repoRoot, tag);
  if (!fs.existsSync(dir)) return null;
  const files = fs.readdirSync(dir);
  const gameZipName = files.find(f => /^CoT-ModLoader-.*\.zip$/i.test(f) && !/polyfill/i.test(f))
    || files.find(f => /^CoT-ModLoader-.*\.zip$/i.test(f));
  const modZipName = files.find(f => /^ModI18N-.*\.mod\.zip$/i.test(f))
    || files.find(f => /ModI18N.*\.zip$/i.test(f));
  if (!gameZipName || !modZipName) return null;
  return {
    dir,
    gameZipPath: path.join(dir, gameZipName),
    modZipPath: path.join(dir, modZipName),
    gameZipName,
    modZipName,
  };
}

export async function ensureUpstreamCached(repoRoot, repo, tag) {
  if (tag && tag !== 'latest') {
    const cached = findCachedAssets(repoRoot, tag);
    if (cached) {
      return { tag, ...cached, downloaded: false };
    }
  }

  const release = await fetchReleaseMetadata(repo, tag);
  const resolvedTag = release.tag_name;
  const cached = findCachedAssets(repoRoot, resolvedTag);
  if (cached) {
    return { tag: resolvedTag, ...cached, downloaded: false, release };
  }

  const { gameZip, modZip } = selectReleaseAssets(release);
  const dir = getCacheDir(repoRoot, resolvedTag);
  fs.mkdirSync(dir, { recursive: true });

  const gameZipPath = path.join(dir, gameZip.name);
  const modZipPath = path.join(dir, modZip.name);

  if (!fs.existsSync(gameZipPath)) {
    console.log(`Downloading ${gameZip.name} (${(gameZip.size / 1024 / 1024).toFixed(1)} MB)...`);
    await downloadFile(gameZip.browser_download_url, gameZipPath);
  }
  if (!fs.existsSync(modZipPath)) {
    console.log(`Downloading ${modZip.name} (${(modZip.size / 1024 / 1024).toFixed(1)} MB)...`);
    await downloadFile(modZip.browser_download_url, modZipPath);
  }

  return {
    tag: resolvedTag,
    dir,
    gameZipPath,
    modZipPath,
    gameZipName: gameZip.name,
    modZipName: modZip.name,
    downloaded: true,
    release,
  };
}

export function loadCachedBundle(repoRoot, tag) {
  const cached = findCachedAssets(repoRoot, tag);
  if (!cached) {
    throw new Error(`Upstream tag "${tag}" is not cached in .cache/${tag}. Run "npm run sync -- --tag ${tag}" first.`);
  }

  const gameEntries = readZip(cached.gameZipPath);
  const htmlEntry = [...gameEntries.entries()].find(([name]) => name.toLowerCase().endsWith('.html'));
  if (!htmlEntry) {
    throw new Error(`No .html file found inside ${cached.gameZipName}`);
  }
  const gameData = parseGameHtml(htmlEntry[1].toString('utf8'));

  const modEntries = readZip(cached.modZipPath);
  const bootBuf = modEntries.get('boot.json');
  const i18nBuf = modEntries.get('i18n.json');
  if (!bootBuf || !i18nBuf) {
    throw new Error(`Missing boot.json or i18n.json inside ${cached.modZipName}`);
  }
  const bootJson = JSON.parse(bootBuf.toString('utf8'));
  const upstreamI18n = JSON.parse(i18nBuf.toString('utf8'));

  return {
    ...cached,
    gameHtmlName: htmlEntry[0],
    gameData,
    modEntries,
    bootJson,
    upstreamI18n,
  };
}
