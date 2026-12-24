import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadCachedBundle } from '../../../tools/lib/upstream.mjs';
import { loadConfig } from '../../../tools/lib/patcher.mjs';
import { parseGameHtml } from '../../../tools/lib/html-parser.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const modRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(modRoot, '..', '..');

const args = process.argv.slice(2);
let htmlPath = null;
let tagArg = null;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--html' && args[i + 1]) htmlPath = path.resolve(args[++i]);
  else if (args[i] === '--tag' && args[i + 1]) tagArg = args[++i];
}

let gameData;
let sourceLabel;
if (htmlPath) {
  const html = fs.readFileSync(htmlPath, 'utf8');
  gameData = parseGameHtml(html);
  sourceLabel = `HTML file: ${path.relative(repoRoot, htmlPath)} (${gameData.gameVersion || 'unknown'})`;
} else {
  const config = loadConfig(repoRoot);
  const tag = tagArg || config.upstreamTag;
  const bundle = loadCachedBundle(repoRoot, tag);
  gameData = bundle.gameData;
  sourceLabel = `Cached upstream bundle: ${tag} (${gameData.gameVersion || 'unknown'})`;
}

function getJs(name) {
  return gameData.jsFiles.get(name) || '';
}

function getPassage(name) {
  return gameData.passages.get(name)?.content || '';
}

// 1. Entry paths to YourDorm
const dormEntryPassages = [];
for (const [pN, p] of gameData.passages) {
  if (/^(Start|Prologue|Quickstart|Customize)/i.test(pN) && /YourDorm|PrologueFinal/.test(p.content)) {
    dormEntryPassages.push(`\`${pN}\` (tags: \`${p.tags || 'none'}\`)`);
  }
}

// 2. Money & time vars from StoryInit
const storyInit = getPassage('StoryInit');
const moneyDefault = storyInit.match(/<<set \$pcmoney to (\d+)>>/)?.[1] || 'unknown';
const gamedayDefault = storyInit.match(/<<set \$gameday to (\d+)>>/)?.[1] || 'unknown';
const dayDefault = storyInit.match(/<<set \$day to (\d+)>>/)?.[1] || 'unknown';
const hasAddNotif = getJs('storyfunc.js').includes('setup.add_notification =');

// 3. Skills from database_skill.js
const ds = getJs('database_skill.js');
const allSkills = [...ds.matchAll(/"name":\s*"([^"]+)"/g)].map(m => m[1]);
const skillCapCheck = getJs('entity.js').match(/V\.pcskills\[skill\]\s*=\s*Math\.min\([^,]+,\s*(\d+)\)/)?.[1] || '1000';

// 4. BFF structure
const prologue2 = getPassage('Prologue2');
const hasBffNiche = prologue2.includes('setup.people_niches()["The Best Friend"]');
const peopleJs = getJs('people.js');
const hasLearnGender = peopleJs.includes('setup.people.learn_gender');
const hasRepairBff = peopleJs.includes('setup.people.repair_bff');

// 5. NPC Pool, Attraction & Attitudes
const relJs = getJs('relationships.js');
const hasMaxRomance = relJs.includes('max_romance =');
const hasSetAttitude = peopleJs.includes('setup.people.set_attitude =');
const hasAttractedToPc = peopleJs.includes('setup.people.attracted_to_pc =');
const hasIsMasc = peopleJs.includes('setup.people.is_masc =');
const hasIsFemme = peopleJs.includes('setup.people.is_femme =');
const da = getJs('database_archetypes.js');
const maleAttMatch = da.match(/setup\.species\.human\.genders\["male"\][\s\S]*?"attraction":\s*\[([\s\S]*?)\],/);
const maleAttLabels = maleAttMatch
  ? [...maleAttMatch[1].matchAll(/"label":\s*"([^"]+)"/g)].map(m => m[1])
  : [];
const styleBlock = da.match(/setup\.styles\s*=\s*\{([\s\S]*?)\n\};/)?.[1] || '';
const styleKeys = [...styleBlock.matchAll(/^\s{4}"([^"]+)":\s*\{/gm)].map(m => m[1]);

// 6. Wardrobe & royal clothing candidates
const clothesJs = getJs('clothes.js');
const hasWindowClothingItem = clothesJs.includes('window.ClothingItem = ClothingItem');
const hasClothingGroupPush = clothesJs.includes('push(item)');
const dcl = getJs('database_clothes.js');
const royalIds = [
  'Formal Gown',
  'Cocktail Dress',
  'Imported Knit Dress',
  'Pencil Midi Dress',
  'Silk Shirt',
  'Long-Sleeved Blouse',
  'Pencil Skirt',
  'Trenchcoat',
  'Fur Coat',
  'Expensive Heels',
  'Kitten Heels',
  'Loafers',
  'Jeweled Pendant Necklace',
  'Jeweled Ring',
  'Solid Metal Bracelet',
  'Hairpin',
  'Silk Robe',
  'Lace Bra',
  'Lace Panties',
];

const clothesRows = royalIds.map(id => {
  const rx = new RegExp(`"${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}":\\s*\\{([\\s\\S]*?)(?=\\n\\s{4}"[^"]+":\\s*\\{|\\n\\};)`);
  const m = dcl.match(rx);
  if (!m) return `| \`${id}\` | MISSING | - | - |`;
  const cat = m[1].match(/"category":\s*"([^"]+)"/)?.[1] || '?';
  const subs = [...m[1].matchAll(/"(sub [^"]+)":\s*\[([^\]]*)\]/g)]
    .map(x => `${x[1]}=[${x[2].replace(/\s+/g, ' ').trim().slice(0, 60)}${x[2].trim().length > 60 ? '...' : ''}]`)
    .join('; ');
  return `| \`${id}\` | OK | \`${cat}\` | ${subs || '(default subs)'} |`;
});

// 7. UI & Dialogue hooks
const sc = getPassage('StoryCaption');
const hasEssentialStats = sc.includes('class="essential-stats"');
const hasUiBarMini = sc.includes('class="ui-bar-mini"');
const dialoguePassages = ['InPersonDialogue', 'InPersonDialogueOngoing'].filter(p => gameData.passages.has(p));

// 8. Check nav override hook
const hasNavOverride = getJs('nav_override.js').includes('Config.navigation.override =');

const lines = [
  '# CoT-RoyalPrincess Schema Map (Phase 0)',
  '',
  `- **Source**: ${sourceLabel}`,
  `- **Generated At**: ${new Date().toISOString()}`,
  '',
  '## 1. Entry Paths to `YourDorm`',
  '',
  ...dormEntryPassages.sort().map(p => `- ${p}`),
  `- \`Config.navigation.override\` present in \`nav_override.js\`: **${hasNavOverride}**`,
  '- **Hook strategy**: Wrap `Config.navigation.override` inside `scripts/entry-hook.js` to redirect `dest === "YourDorm"` to `RoyalIntro` when `V.neversaved && !(V.royalPrincess && V.royalPrincess.decided)`. Zero edits to original passages.',
  '',
  '## 2. Money & Time',
  '',
  `- Cash variable: \`V.pcmoney\` (default: \`${moneyDefault}\`)`,
  `- Previous money cache (sidebar delta display): \`V.prevmoney\``,
  `- Calendar day-of-month: \`V.day\` (default: \`${dayDefault}\`) — **do NOT use for weekly payout**`,
  `- Cumulative game day: \`V.gameday\` (default: \`${gamedayDefault}\`) — week index = \`Math.floor((gameday - 1) / 7)\``,
  `- Notification API: \`setup.add_notification(msg)\` present: **${hasAddNotif}**`,
  '',
  '## 3. Player Skills & Styles',
  '',
  `- Storage: \`V.pcskills\` (linked to \`V.pc.skills\`), numeric cap detected: \`0..${skillCapCheck}\``,
  `- Total skills in \`database_skill.js\`: **${allSkills.length}**`,
  `- Skill list: ${allSkills.map(s => `\`${s}\``).join(', ')}`,
  `- Valid styles in \`database_archetypes.js\`: ${styleKeys.map(s => `\`${s}\``).join(', ')}`,
  '',
  '## 4. Best Friend (Duke\'s Son)',
  '',
  `- ID pointers: \`V.bestfriend\` / \`V.niches["The Best Friend"]\` (verified in \`Prologue2\`: **${hasBffNiche}**)`,
  '- NPC record: `V.people[bffId]`',
  '- Gender field: `pdata.species = [speciesName || "human", "male"]` (`pdata.species[1]` is gender)',
  '- Display name field: `pdata.displayname` (read by `setup.people.get_display_name`)',
  '- Background/appearance fields: `pdata.wealth`, `pdata.style`, `pdata.attraction`, `pdata.known`, `pdata.special`, `pdata.relationship`',
  `- Helpers: \`setup.people.learn_gender\` (**${hasLearnGender}**), \`setup.people.repair_bff\` (**${hasRepairBff}**)`,
  '',
  '## 5. NPC Pool, Gender, Attraction & Attitude Caps',
  '',
  '- Current scene NPCs: `V.peopleatlocation` (array of NPC IDs), active dialogue NPC: `V.eventnpc`',
  '- Known NPC flag: `V.people[name].known === true` (never mutate unmet NPCs)',
  `- Gender helpers: \`setup.is_femme(V.pcgender)\`, \`setup.people.is_masc(name)\` (**${hasIsMasc}**), \`setup.people.is_femme(name)\` (**${hasIsFemme}**)`,
  `- Orientation helper: \`setup.people.attracted_to_pc(name)\` (**${hasAttractedToPc}**); male attraction labels: ${maleAttLabels.map(l => `\`${l}\``).join(', ')}`,
  `- Attitude setter: \`setup.people.set_attitude(name, type, value)\` (**${hasSetAttitude}**); cache must be invalidated via \`setup.people.cached_attitudes = null\``,
  '- Attitude caps: `friendship` = `-1000..1000`, `lust` = `-1000..1000`',
  `- \`romance\` dynamic cap: \`setup.Relationships.max_romance(name)\` (**${hasMaxRomance}**) — **left untouched by aura** to respect relationship milestones & \`v0.8.6\` terms`,
  '',
  '## 6. Wardrobe & Verified Royal Items',
  '',
  '- Closet API: `V.pc.get_storage_location("dormcloset")` (backed by `V.clothingStorage_dormcloset`)',
  `- Global \`window.ClothingItem\`: **${hasWindowClothingItem}**, \`ClothingGroup.push\`: **${hasClothingGroupPush}**`,
  '- Insertion pattern: `const item = new window.ClothingItem(id, subs); item.repair_subs(); closet.push(item); V.clothingStorage_dormcloset = closet.clothes;`',
  '',
  '| Item ID | Status | Category | Explicit `sub` Arrays |',
  '| --- | --- | --- | --- |',
  ...clothesRows,
  '',
  '## 7. UI & Dialogue Injection Points',
  '',
  `- Desktop sidebar container (\`StoryCaption\`): \`#ui-bar-body .essential-stats\` (present: **${hasEssentialStats}**)`,
  `- Mobile mini bar container (\`StoryCaption\`): \`.ui-bar-mini .sideways\` (present: **${hasUiBarMini}**)`,
  `- Main dialogue passages: ${dialoguePassages.map(p => `\`${p}\``).join(', ')} (tag: \`dialogue\`, NPC ID: \`V.eventnpc\`)`,
  '- Lifecycle hooks: `:passagestart` for weekly allowance + charm aura; `:passageend` for badges + non-invasive easter eggs',
  '',
];

const outPath = path.join(modRoot, 'docs', 'schema-map.md');
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, lines.join('\n'), 'utf8');
console.log(`Wrote ${path.relative(repoRoot, outPath)} (${lines.length} lines)`);
