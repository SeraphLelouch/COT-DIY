# CoT-RoyalPrincess Schema Map (Phase 0)

- **Source**: Cached upstream bundle: v0.8.5e-1.0.0 (v0.8.5e)
- **Generated At**: 2026-12-24T06:47:01.557Z

## 1. Entry Paths to `YourDorm`

- `Prologue16` (tags: `chargen noevents nobr`)
- `PrologueFinal` (tags: `noevents suppressemoji nobr`)
- `Quickstart4` (tags: `chargen noevents nobr`)
- `QuickstartMenu` (tags: `chargen noevents suppressemoji nobr`)
- `Config.navigation.override` present in `nav_override.js`: **true**
- **Hook strategy**: Wrap `Config.navigation.override` inside `scripts/entry-hook.js` to redirect `dest === "YourDorm"` to `RoyalIntro` when `V.neversaved && !(V.royalPrincess && V.royalPrincess.decided)`. Zero edits to original passages.

## 2. Money & Time

- Cash variable: `V.pcmoney` (default: `500`)
- Previous money cache (sidebar delta display): `V.prevmoney`
- Calendar day-of-month: `V.day` (default: `1`) — **do NOT use for weekly payout**
- Cumulative game day: `V.gameday` (default: `1`) — week index = `Math.floor((gameday - 1) / 7)`
- Notification API: `setup.add_notification(msg)` present: **true**

## 3. Player Skills & Styles

- Storage: `V.pcskills` (linked to `V.pc.skills`), numeric cap detected: `0..1000`
- Total skills in `database_skill.js`: **24**
- Skill list: `Disinhibition`, `Sexual Knowledge`, `Charisma`, `Willpower`, `Exhibitionism`, `Voyeurism`, `Dominance`, `Submission`, `Hand`, `Oral`, `Vaginal`, `Penetrative`, `Anal`, `Physical`, `Intellectual`, `Artistic`, `Photography`, `Writing`, `Video Gaming`, `Dancing`, `Gardening`, `Studying`, `Cooking`, `Troublemaking`
- Valid styles in `database_archetypes.js`: `Basic`, `Business Casual`, `Business Suit`, `Formal`, `Sporty`, `Nerd`, `Punk`, `Grunge`, `Hipster`, `Goth`, `Scene`, `Prep`, `Boho`, `Country`, `Glam`, `Risqué`, `Conservative`, `Law Enforcement`, `Campus Police`, `Medical`, `Delivery Driver`

## 4. Best Friend (Duke's Son)

- ID pointers: `V.bestfriend` / `V.niches["The Best Friend"]` (verified in `Prologue2`: **true**)
- NPC record: `V.people[bffId]`
- Gender field: `pdata.species = [speciesName || "human", "male"]` (`pdata.species[1]` is gender)
- Display name field: `pdata.displayname` (read by `setup.people.get_display_name`)
- Background/appearance fields: `pdata.wealth`, `pdata.style`, `pdata.attraction`, `pdata.known`, `pdata.special`, `pdata.relationship`
- Helpers: `setup.people.learn_gender` (**true**), `setup.people.repair_bff` (**true**)

## 5. NPC Pool, Gender, Attraction & Attitude Caps

- Current scene NPCs: `V.peopleatlocation` (array of NPC IDs), active dialogue NPC: `V.eventnpc`
- Known NPC flag: `V.people[name].known === true` (never mutate unmet NPCs)
- Gender helpers: `setup.is_femme(V.pcgender)`, `setup.people.is_masc(name)` (**true**), `setup.people.is_femme(name)` (**true**)
- Orientation helper: `setup.people.attracted_to_pc(name)` (**true**); male attraction labels: `straight`, `gay`, `bi`
- Attitude setter: `setup.people.set_attitude(name, type, value)` (**true**); cache must be invalidated via `setup.people.cached_attitudes = null`
- Attitude caps: `friendship` = `-1000..1000`, `lust` = `-1000..1000`
- `romance` dynamic cap: `setup.Relationships.max_romance(name)` (**true**) — **left untouched by aura** to respect relationship milestones & `v0.8.6` terms

## 6. Wardrobe & Verified Royal Items

- Closet API: `V.pc.get_storage_location("dormcloset")` (backed by `V.clothingStorage_dormcloset`)
- Global `window.ClothingItem`: **true**, `ClothingGroup.push`: **true**
- Insertion pattern: `const item = new window.ClothingItem(id, subs); item.repair_subs(); closet.push(item); V.clothingStorage_dormcloset = closet.clothes;`

| Item ID | Status | Category | Explicit `sub` Arrays |
| --- | --- | --- | --- |
| `Formal Gown` | OK | `dresses` | sub neck_cut=["high neck", "scoop neck", "v-cut", "deep v-cut", "cross top...]; sub skirt=["ankle-length", "knee-length", "short", "high-split"]; sub material=["cotton", "wool", "linen", "satin", "velvet", "silk", "vinyl...] |
| `Cocktail Dress` | OK | `dresses` | sub style=["tight", "form-fitting", "fitted", "casual", "loose", "short...] |
| `Imported Knit Dress` | OK | `dresses` | sub style=["practical", "form-fitting", "functional", "casual", "loose"]; sub sleeves=["sleeveless", "short-sleeved", "long-sleeved", "flared-sleev...] |
| `Pencil Midi Dress` | OK | `dresses` | sub style=["tight", "form-fitting", "skintight", "stretchy", "flirty", ...]; sub material=["cotton", "wool", "lace", "satin", "silk", "velvet"]; sub sleeves=["sleeveless", "short-sleeved"] |
| `Silk Shirt` | OK | `tops` | sub style=["tight", "form-fitting", "fitted", "casual", "loose"] |
| `Long-Sleeved Blouse` | OK | `tops` | sub style=["tight", "form-fitting", "fitted", "casual", "loose"] |
| `Pencil Skirt` | OK | `bottoms` | (default subs) |
| `Trenchcoat` | OK | `outerwear` | sub color=["navy blue", "brown", "gray", "tan", "black"] |
| `Fur Coat` | OK | `outerwear` | sub animal=["faux", "mink", "leopard", "fox", "buffalo", "raccoon", "sab...] |
| `Expensive Heels` | OK | `footwear` | sub metal=[...setup.clothes_standard_metals, "black", "white", "red", "...] |
| `Kitten Heels` | OK | `footwear` | (default subs) |
| `Loafers` | OK | `footwear` | sub color=["navy blue", "brown", "gray", "tan", "dark brown", "black"] |
| `Jeweled Pendant Necklace` | OK | `accessories` | sub metal=["gold", "rose gold", "silver", "platinum", "titanium", "niob...]; sub jewel=["cubic zirconia", "sapphire", "pink sapphire", "emerald", "r...] |
| `Jeweled Ring` | OK | `accessories` | sub metal=["gold", "rose gold", "silver", "platinum", "titanium", "niob...]; sub jewel=["cubic zirconia", "sapphire", "pink sapphire", "emerald", "r...] |
| `Solid Metal Bracelet` | OK | `accessories` | sub metal=["gold", "rose gold", "silver", "platinum", "titanium", "niob...] |
| `Hairpin` | OK | `accessories` | (default subs) |
| `Silk Robe` | OK | `bodysuits` | (default subs) |
| `Lace Bra` | OK | `underwear` | (default subs) |
| `Lace Panties` | OK | `underwear` | (default subs) |

## 7. UI & Dialogue Injection Points

- Desktop sidebar container (`StoryCaption`): `#ui-bar-body .essential-stats` (present: **true**)
- Mobile mini bar container (`StoryCaption`): `.ui-bar-mini .sideways` (present: **true**)
- Main dialogue passages: `InPersonDialogue`, `InPersonDialogueOngoing` (tag: `dialogue`, NPC ID: `V.eventnpc`)
- Lifecycle hooks: `:passagestart` for weekly allowance + charm aura; `:passageend` for badges + non-invasive easter eggs
