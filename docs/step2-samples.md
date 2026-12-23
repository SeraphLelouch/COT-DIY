# Step 2A 润色样张对照（共 28 条真实条目）

> 全部样张均**逐字提取自上游 `v0.8.5e-1.0.0` `i18n.json`**（含真实 `target` 与 `pos`），按已确认的 **分层中文黄文 / 网文风** 拟定润色稿，并确保所有 SugarCube 宏与 JS 引号安全。
> 请审阅文风力度与用词偏好；确认后即可按此标准批量精修核心模块（约 3,460 条）。

---

## 一、`database_dialogue.js`（色情词汇与脏话台词库，6 条）

### 样张 1 — `database_dialogue.js` (`pos=4359`)
- **EN**：`"Oh, wow. I bet you wish you could get fully hard in there",`
- **上游 ZH**：`"哦，哇。我打赌你希望能在里面完全硬起来",`
- **DIY 润色**：`"哟，真厉害。我敢说你巴不得在里面彻底硬起来吧",`
- **说明**：去除“哦，哇。我打赌”的典型英文腔，改用带撩拨感的中文口语。

### 样张 2 — `database_dialogue.js` (`pos=1916`)
- **EN**：`"Perfect tits",`
- **上游 ZH**：`"奶子好棒棒",`
- **DIY 润色**：`"这对奶子真极品",`
- **说明**：修掉出戏的叠词“好棒棒”，自然且更贴合色情调情语境。

### 样张 3 — `database_dialogue.js` (`pos=1944`)
- **EN**：`"I love your tits"`
- **上游 ZH**：`"完美胸型","极品美乳！", "爱死你的大波波了", "我喜欢你的奶"`
- **DIY 润色**：`"真爱死这对奶子了", "这胸型绝了！", "手掌都快握不住这奶子了", "我就喜欢你这对软肉"`
- **说明**：去掉出戏的“大波波”，统一为兼具质感与色气的多种口语变化。

### 样张 4 — `database_dialogue.js` (`pos=11673`)
- **EN**：`"%N %conj_groan deeply.",`
- **上游 ZH**：`"%N爽得嘶吼出声。",`
- **DIY 润色**：`"%N喉间滚出一声低沉的闷哼。",`
- **说明**：修正把“groan deeply”夸张成野兽“嘶吼”的问题，画面感更细腻，保留 `%N` 占位符。

### 样张 5 — `database_dialogue.js` (`pos=11711`)
- **EN**：`"%N %conj_let out a pleasured moan.",`
- **上游 ZH**：`"%N爽得低声嘶吼。",`
- **DIY 润色**：`"%N舒服得轻轻呻吟了一声。",`
- **说明**：同上，去除“低声嘶吼”违和感，保留 `%N` 占位符。

### 样张 6 — `database_dialogue.js` (`pos=16724`)
- **EN**：`"Get it all wet and messy",`
- **上游 ZH**：`"对，再往里点",`
- **DIY 润色**：`"弄得越湿越好，全糊成一团吧",`
- **说明**：修正上游完全错译，还原 Tier 4 直白煽情指令感。

---

## 二、`database_sex.js`（体位与动作标签库，5 条）

### 样张 7 — `database_sex.js` (`pos=4920`)
- **EN**：`label: "missionary",`
- **上游 ZH**：`label: "传教士",cn_name: "配种",`
- **DIY 润色**：`label: "传教士式",cn_name: "传教士式",`
- **说明**：修正上游离谱的 `cn_name: "配种"`，与常规中文体位名一致且保持 JS 字段完整。

### 样张 8 — `database_sex.js` (`pos=2834`)
- **EN**：`label: "underneath oral service",`
- **上游 ZH**：`label: "下位口交服务",cn_name:"下位口交服务",`
- **DIY 润色**：`label: "胯下仰口",cn_name:"胯下仰口",`
- **说明**：去掉像说明书/服务业的“下位口交服务”，更短更有画面感。

### 样张 9 — `database_sex.js` (`pos=2110`)
- **EN**：`"label bottom": "seated",`
- **上游 ZH**：`"label bottom": "坐位",`
- **DIY 润色**：`"label bottom": "坐姿",`
- **说明**：去掉医院检查感十足的“坐位”，更自然顺口。

### 样张 10 — `database_sex.js` (`pos=3059`)
- **EN**：`"label bottom": "kneeling underneath",`
- **上游 ZH**：`"label bottom": "跪在下面",`
- **DIY 润色**：`"label bottom": "跪伏身下",`
- **说明**：强化动作张力与中文情色标签感，字数精炼。

### 样张 11 — `database_sex.js` (`pos=1822`)
- **EN**：`label: "perched",`
- **上游 ZH**：`label: "背坐式",cn_name:"背坐式",`
- **DIY 润色**：`label: "跨坐式",cn_name:"跨坐式",`
- **说明**：`perched` 搭配 `between thighs` / `seated` 实为骑坐/跨坐姿势，“背坐式”容易误解。

---

## 三、`EncounterActs` & `EncounterRound`（核心动态 H 场景，9 条）

### 样张 12 — `EncounterActs` (`pos=37740`)
- **EN**：`<<default>><<encounternamec _doer>> intensely <<conjname _doer suck>> _opp <<clit _target>> while skillfully teasing it with _spp2 tongue.`
- **上游 ZH**：`<<default>><<encounternamec _doer>>用力吮吸着_opp<<clit _target>>，同时熟练地用_spp2舌头挑逗。`
- **DIY 润色**：`<<default>><<encounternamec _doer>>狠狠噙住_opp的<<clit _target>>吮吸不停，_spp2的舌尖还不忘贴着那颗敏感点反复打转撩拨。`
- **说明**：把生硬的“用力/熟练地”换成具体动作画面，宏原样保留。

### 样张 13 — `EncounterActs` (`pos=50264`)
- **EN**：`<<case 1>><<encounternamec _doer>> <<conjname _doer take>> _opp hand and wrap _opp2 fingers around _spp2 <<cock _doer>>.`
- **上游 ZH**：`<<case 1>><<encounternamec _doer>>引导着_opp，让_opp用手指握住自己的鸡巴。`
- **DIY 润色**：`<<case 1>><<encounternamec _doer>>抓过_opp的手腕，顺势带着_opp2的手指握住_spp2滚烫的<<cock _doer>>。`
- **说明**：补回动态 `<<cock _doer>>` 宏（上游直接写死了“鸡巴”），并增强肢体引导感。

### 样张 14 — `EncounterActs` (`pos=60991`)
- **EN**：`<<case 0>><<encounternamec _doer>> <<conjname _doer work>> _opp <<cock _target>> with _spp2 mouth, _spp2 cheeks sucking inward.`
- **上游 ZH**：`<<case 0>><<encounternamec _doer>>用力收缩口腔，吮吸_opp的鸡巴。`
- **DIY 润色**：`<<case 0>><<encounternamec _doer>>腮帮微微凹陷，用_spp2的小嘴紧裹着_opp的<<cock _target>>卖力吞吐吮弄。`
- **说明**：替换“收缩口腔”这种牙科说明书表达，恢复动态 `<<cock _target>>` 宏。

### 样张 15 — `EncounterActs` (`pos=72441`)
- **EN**：`<<case 1>><<encounternamec _doer>> <<conjname _doer rock>> _spp2 hips, moving with _opp <<cock _target>> as it pumps _spp2 <<pussy _doer>>.`
- **上游 ZH**：`<<case 1>><<encounternamec _doer>>摇动_spp2的臀部，随着_opp<<cock _target>>抽插_spp2<<pussy _doer>>而移动。`
- **DIY 润色**：`<<case 1>><<encounternamec _doer>>腰臀轻摆，迎着正顶进_spp2<<pussy _doer>>里的那根_opp<<cock _target>>，踩着节奏主动套弄起来。`
- **说明**：消除“随着……而移动”的长难句翻译腔，所有宏完整保留。

### 样张 16 — `EncounterActs` (`pos=86082`)
- **EN**：`<<case 1>><<encounternamec _doer>> <<conjname _doer push>> _spp2 finger into _opp <<anus _target>>, stroking it in and out skillfully.`
- **上游 ZH**：`<<case 1>><<encounternamec _doer>>将_spp2手指插入_opp<<anus _target>>，熟练地抽插。`
- **DIY 润色**：`<<case 1>><<encounternamec _doer>>将_spp2的手指顶进_opp的<<anus _target>>，有节奏地来回抠弄抽送。`
- **说明**：用“顶进/抠弄抽送”替代单一动词“插入/抽插”，手感更鲜活，宏完整。

### 样张 17 — `EncounterActs` (`pos=181067`)
- **EN**：`<<cap _tn>> <<conjname _target drive>> _opp2 hips into _spo, burying _spp2 <<dcock _doer>> inside _opp2 <<dpussy _target>>.`
- **上游 ZH**：`<<cap _tn>>把_opp2的腰往_spo上一送，把_spp2的<<dcock _doer>>埋进_opp2的<<dpussy _target>>里。`
- **DIY 润色**：`<<cap _tn>>主动把_opp2的腰胯往_spo怀里一撞，将_spp2的<<dcock _doer>>整根吞进_opp2的<<dpussy _target>>深处。`
- **说明**：把“一送/埋进”强化为更有肉体碰撞感的“一撞/整根吞进深处”，宏完整。

### 样张 18 — `EncounterRound` (`pos=746`)
- **EN**：`<<elseif $pc.swallowing_cum>>You duck your head and gulp, feeling the warm thickness of the cum as it passes your throat and you swallow it down.<<run delete $pc.swallowing_cum>>`
- **上游 ZH**：`<<elseif $pc.swallowing_cum>>你低下头，用力吞咽着，感受着温热浓稠的液体在喉咙中流过，然后将其咽下。<<run delete $pc.swallowing_cum>>`
- **DIY 润色**：`<<elseif $pc.swallowing_cum>>你垂下头用力一吞，感受着那股滚烫浓稠的精液滑过喉咙，一口咽进了肚里。<<run delete $pc.swallowing_cum>>`
- **说明**：修正“温热浓稠的液体”这种回避词，还原吞精张力，保留逻辑宏。

### 样张 19 — `EncounterRound` (`pos=9040`)
- **EN**：`<<button "Ask not to use condom" EncounterRound>>`
- **上游 ZH**：`<<button "说不要用套" EncounterRound>>`
- **DIY 润色**：`<<button "提议不戴套" EncounterRound>>`
- **说明**：按钮文案更简练自然，保留宏结构。

### 样张 20 — `EncounterRound` (`pos=19271`)
- **EN**：`<<set _linkname to "Say you're on birth control">>`
- **上游 ZH**：`<<set _linkname to "说你正在节育">>`
- **DIY 润色**：`<<set _linkname to "说自己吃了避孕药">>`
- **说明**：把公文风的“正在节育”改成大学生日常口语。

---

## 四、`Makeout*`（亲热与前戏引擎，4 条）

### 样张 21 — `Makeout` (`pos=238`)
- **EN**：`You and <<anonorfullname _p>> get very close, the heat of your bodies mingling.`
- **上游 ZH**：`你和<<anonorfullname _p>>贴得很近，两人的体温都相互交融。`
- **DIY 润色**：`你和<<anonorfullname _p>>几乎贴在了一起，温热的气息交缠弥漫，烫得人心头微痒。`
- **说明**：用“气息交缠/心头微痒”营造暧昧前戏氛围，不冗长，保留宏。

### 样张 22 — `Makeout` (`pos=3529`)
- **EN**：`<<highlight narrate-sexact-clothes>>You take off your <<pants $pc>><<if !$pc.wearing_underwear()>>, exposing your <<if $pc.has_part("vagina")>><<pussy $pc>><<else>><<cock $pc>><</if>><</if>>.<</highlight>>`
- **上游 ZH**：`<<highlight narrate-sexact-clothes>>你脱下你的<<pants $pc>><<if !$pc.wearing_underwear()>>，暴露出你的<<if $pc.has_part("vagina")>><<pussy $pc>><<else>><<cock $pc>><</if>><</if>>。<</highlight>>`
- **DIY 润色**：`<<highlight narrate-sexact-clothes>>你褪下<<pants $pc>><<if !$pc.wearing_underwear()>>，毫无遮拦地露出了<<if $pc.has_part("vagina")>><<pussy $pc>><<else>><<cock $pc>><</if>><</if>>。<</highlight>>`
- **说明**：删掉重复的“你的”，把“脱下/暴露出”改为更有撩人节奏的“褪下/毫无遮拦地露出”，所有条件宏完整。

### 样张 23 — `Makeout` (`pos=6612`)
- **EN**：`<<psc>> <<conj give>> you a defiant smirk. "For you to masturbate to later? Fine, but you owe me a present."`
- **上游 ZH**：`<<psc>>给你一个挑衅的坏笑。“想留着以后自慰用？行，但你欠我一个礼物。”`
- **DIY 润色**：`<<psc>>挑衅地冲你勾起嘴角。“想留着晚上自己撸着用？行啊，不过你得欠我一份礼物。”`
- **说明**：把书面翻译腔“给你一个坏笑/以后自慰用”改成更活灵活现的口语调情。

### 样张 24 — `Makeout` (`pos=9870`)
- **EN**：`<<psc _p>> <<conj run>> <<pp>> hands over your body, groping you, exploring you.`
- **上游 ZH**：`<<psc _p>>的手在你身上游走，抚摸你，探索你。`
- **DIY 润色**：`<<psc _p>>的大手沿着你的曲线缓缓游走，又揉又捏，寸寸掠过你发烫的肌肤。`
- **说明**：去除“抚摸你，探索你”的直译叠句，增强触感画面，保留宏。

---

## 五、`EventQuickie*` & `InPersonDialogue*`（快餐 H 与日常调情，4 条）

### 样张 25 — `EventQuickieBurgerPicketSuccessSexBegin` (`pos=474`)
- **EN**：`<<firstname $qbleader>> does that too, after only a little hesitation. <<psc $qbleader>> <<conj $qbleader look>> up at <<po $qbowner>> as <<pp $qbleader>> pursed lips press to the head of <<pp $qbowner>> cock.`
- **上游 ZH**：`<<firstname $qbleader>>仅仅犹豫了一下，然后也照做了。<<psc $qbleader>>抬起头看向<<po $qbowner>>，<<pp $qbleader>>紧闭的嘴唇压在了<<pp $qbowner>>的龟头上。`
- **DIY 润色**：`<<firstname $qbleader>>只犹豫了片刻，终究还是照做了。<<psc $qbleader>>抬眼望向<<po $qbowner>>，微抿着唇，轻轻贴上<<pp $qbowner>>发胀的龟头。`
- **说明**：去掉连续重复的 `<<pp $qbleader>>` 翻译腔和“紧闭的嘴唇”僵硬感，画面柔腻而有羞耻张力。

### 样张 26 — `EventQuickieBurgerSplash` (`pos=488`)
- **EN**：`skin and your <<breasts $pc>>. You feel your face growing hot even as your nipples react to the chilly dampness, growing very obviously hard thanks to your lack of a bra.`
- **上游 ZH**：`皮肤上和你的<<breasts $pc>>上。你感觉你的脸颊开始发烫，你意识到因为淋湿而发冷的衣服让你的乳头变硬了，而你没有穿胸罩，清晰可见。`
- **DIY 润色**：`肌肤和<<breasts $pc>>。冰凉的湿意一激，偏偏没穿内衣，两点乳尖瞬间顶得笔挺，隔着薄布一览无余，烫得你耳根一阵发红。`
- **说明**：拆掉长而啰嗦的“你感觉……你意识到……而你没有……”欧化长句，节奏紧凑诱人。

### 样张 27 — `InPersonDialogueConfessCrush` (`pos=1247`)
- **EN**：`<<anonorfirstnamec $eventnpc>> smiles. "I... I like you too, actually. Hey... let's go out to dinner... say, tomorrow night... and we'll see how things go."`
- **上游 ZH**：`<<anonorfirstnamec $eventnpc>>露出微笑。“我……其实我也喜欢你。嘿……我们明天晚上……出去吃晚饭……然后看看情况如何。”`
- **DIY 润色**：`<<anonorfirstnamec $eventnpc>>弯起嘴角笑了。“其实……我也喜欢你。要不……明晚一起吃个饭？后面的事，到时候再看呗。”`
- **说明**：Tier 1/2 校园告白，把“看看情况如何”变成青涩自然的口语。

### 样张 28 — `InPersonDialogueFlirtExhib` (`pos=4615`)
- **EN**：`<<psc>> <<conj smirk>> and <<conj 'let'>> <<pp>> eyes roam over your body.`
- **上游 ZH**：`<<psc>>坏笑着让自己的目光于你身上游移。`
- **DIY 润色**：`<<psc>>嘴角一勾，眼神毫不掩饰地从你身上细细刮过。`
- **说明**：用“细细刮过”替代书面文气的“于你身上游移”，暧昧侵略感瞬间拉满。

---

## 待你确认的问题

1. **色情尺度**：以上 Tier 3/4 用词（`肉棒/鸡巴/小穴/骚穴/精液/奶子/龟头/低沉闷哼`）是否正好符合你的口味？需不需要更露骨或更收一点？
2. **体位标签命名**：`missionary` 修正为 `传教士式`、`underneath oral service` 改成 `胯下仰口`、`seated` 改成 `坐姿`，这类简化风格是否满意？
3. **下一步批次**：确认后我将按 `database_dialogue.js` → `database_sex.js` → `Encounter*` → `Makeout*` 的顺序通过 `export-batch` / `import-batch` 批量写入 `translations/overrides/`。
