(function () {
  const rootSetup = (typeof setup !== 'undefined' && setup)
    || (window.SugarCube && window.SugarCube.setup);
  if (!rootSetup) {
    console.error('[CoT-RoyalPrincess] SugarCube setup not found when loading config.js');
    return;
  }

  rootSetup.RoyalPrincess = rootSetup.RoyalPrincess || {};
  rootSetup.RoyalPrincess.config = {
    version: '0.1.0',
    initialAllowance: 50000,
    weeklyAllowance: 5000,
    defaultDukeSonName: 'Arthur Cavendish',
    skillsHigh: {
      Charisma: 900,
      Intellectual: 850,
      Artistic: 800,
      Dancing: 800,
      Studying: 700,
    },
    skillsLow: {
      Willpower: 0,
      Disinhibition: 0,
      'Sexual Knowledge': 0,
      Troublemaking: 0,
      Exhibitionism: 0,
      Voyeurism: 0,
      Dominance: 0,
      Submission: 0,
      Hand: 0,
      Oral: 0,
      Vaginal: 0,
      Penetrative: 0,
      Anal: 0,
    },
    pcStyle: 'Glam',
    dukeSonStyle: 'Prep',
    dukeSonWealth: 950,
    auraCaps: {
      friendship: 1000,
      lust: 1000,
    },
    wardrobeItems: [
      { id: 'Formal Gown', subs: { neck_cut: 'scoop neck', skirt: 'ankle-length', material: 'silk' } },
      { id: 'Cocktail Dress', subs: { style: 'fitted' } },
      { id: 'Imported Knit Dress', subs: { style: 'form-fitting', sleeves: 'long-sleeved' } },
      { id: 'Pencil Midi Dress', subs: { style: 'form-fitting', material: 'silk', sleeves: 'short-sleeved' } },
      { id: 'Silk Shirt', subs: { style: 'fitted' } },
      { id: 'Long-Sleeved Blouse', subs: { style: 'fitted' } },
      { id: 'Pencil Skirt', subs: {} },
      { id: 'Trenchcoat', subs: { color: 'tan' } },
      { id: 'Fur Coat', subs: { animal: 'mink' } },
      { id: 'Expensive Heels', subs: { metal: 'gold' } },
      { id: 'Kitten Heels', subs: {} },
      { id: 'Loafers', subs: { color: 'dark brown' } },
      { id: 'Jeweled Pendant Necklace', subs: { metal: 'gold', jewel: 'sapphire' } },
      { id: 'Jeweled Ring', subs: { metal: 'platinum', jewel: 'sapphire' } },
      { id: 'Solid Metal Bracelet', subs: { metal: 'gold' } },
      { id: 'Hairpin', subs: { metal: 'gold' } },
      { id: 'Silk Robe', subs: {} },
      { id: 'Lace Bra', subs: {} },
      { id: 'Lace Panties', subs: {} },
    ],
    easterEggs: {
      dukeChance: 0.35,
      npcChance: 0.22,
      cooldownTurns: 2,
      dukeSon: [
        '他趁周围没人注意，微微倾身压低声音提醒你：“殿下，这儿的咖啡厅可不是白金汉宫的下午茶室，端杯子的时候别翘那么标准的指尖。”',
        '他不动声色地扫了一眼四周频频望向你的目光，低声无奈一笑：“陛下让我护着你体验平民生活，可没教我怎么拦住全校男生为你着迷。”',
        '他把手机屏幕悄悄转给你看了一眼：“家族信托这周的对账单没异常，管家还在问你要不要再寄几套换季礼服——我替你挡回去了。”',
        '他顺手接过你手里的东西，压低嗓门打趣：“大小姐，在大学里遇到排队别一脸茫然地等人让路，实在不习惯就叫我。”',
        '他目光略带警觉地掠过几个盯着你看的路人，轻声叮嘱：“这里人心可不像宫廷礼官那样规矩，你又太容易相信别人，出门多留点神。”',
        '他忍着笑意替你理了理肩边碎发：“刚才差点就叫你‘殿下’了，还好及时改口……以后在人前我可得多练练叫你的化名。”',
        '他压低声音叹了口气：“你连自动贩卖机都觉得新奇，这副不谙世事的样子，偏偏最勾人。”',
        '他轻轻咳嗽了一声：“如果需要车或者私人医生，随时给我发消息。不过——今晚你确定要自己去逛平民夜市？”',
      ],
      charmedNpc: [
        '他的视线不自觉地落在你身上停了好几秒，回过神时耳根微红，说话都比平时温柔了几分。',
        '他似乎完全没意识到自己的语气变得异常殷勤，眼神里满是压不住的惊艳与渴望。',
        '一阵若即若离的贵气让你看起来与周围人格格不同，他咽了口唾沫，忍不住轻声感叹你简直像画报里走出来的小姐。',
        '你明明只是寻常地站在那里，他却看得有些失神，连原本要说的话都差点忘在嘴边。',
        '他的呼吸微微急促了一拍，目光顺着你精致的眉眼滑下去，带着自己都难以克制的灼热。',
        '他挠了挠后颈，略显局促又充满期待地望着你：“那个……你举止真优雅，是不是从小接受过什么特别的礼仪训练？”',
        '他悄悄往你这边凑近了半步，仿佛被某种看不见的引力牢牢勾住了注意力。',
        '你的笑意刚一落进他眼里，他整个人便像被电到似的僵了一瞬，眼里只剩下了浓得化不开的好感与躁动。',
        '他盯着你看了片刻，低声嘟囔了一句：“奇怪，怎么总觉得你身上有股让人移不开眼的气质……”',
        '他目光炽热得几乎毫不掩饰，明明不知道你的真实来历，却本能地想把一切最好的都捧到你面前。',
      ],
    },
  };
})();
