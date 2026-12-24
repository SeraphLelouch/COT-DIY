(function () {
  const rootSetup = (typeof setup !== 'undefined' && setup)
    || (window.SugarCube && window.SugarCube.setup);
  if (!rootSetup || !rootSetup.RoyalPrincess) return;

  rootSetup.RoyalPrincess.applyRoyalStart = function (customDukeName, keepOrigBffName) {
    const adapter = rootSetup.RoyalPrincess.adapter;
    const cfg = rootSetup.RoyalPrincess.config;
    const V = adapter.getV();
    if (!V || !cfg) return false;

    const state = adapter.ensureState();
    if (!state || state.applied) return false;

    const currentWeek = Math.floor((adapter.getGameDay() - 1) / 7);
    state.version = cfg.version;
    state.decided = true;
    state.enabled = true;
    state.applied = true;
    state.lastAllowanceWeek = currentWeek;
    state.lastEasterEggTurn = -99;

    // 1. Royal initial allowance
    adapter.setMoney(cfg.initialAllowance);

    // 2. Skills contrast (high noble accomplishments / low guard & naive)
    for (const [skill, val] of Object.entries(cfg.skillsHigh)) {
      adapter.setPcSkill(skill, val);
    }
    for (const [skill, val] of Object.entries(cfg.skillsLow)) {
      adapter.setPcSkill(skill, val);
    }
    if (V.pc) {
      V.pc.style = cfg.pcStyle;
    }

    // 3. Best friend -> Duke's son (in-the-know male confidant)
    const bffId = adapter.getBffId();
    const pdata = adapter.getNpcData(bffId);
    if (pdata) {
      const speciesName = (Array.isArray(pdata.species) && pdata.species[0]) || 'human';
      const wasMale = Array.isArray(pdata.species) && pdata.species[1] === 'male';
      pdata.species = [speciesName, 'male'];

      if (!wasMale) {
        pdata['breast size'] = 0;
        if (!pdata['penis size']) pdata['penis size'] = 550;
        if (!pdata['penis girth']) pdata['penis girth'] = 520;
      }

      if (rootSetup.people && typeof rootSetup.people.attracted_to_pc === 'function') {
        try {
          if (!rootSetup.people.attracted_to_pc(bffId)) {
            pdata.attraction = (typeof rootSetup.is_femme === 'function' && rootSetup.is_femme(V.pcgender))
              ? 'straight'
              : 'bi';
          }
        } catch (err) {
          pdata.attraction = 'bi';
        }
      }

      pdata.wealth = Math.max(Number(pdata.wealth) || 0, cfg.dukeSonWealth);
      pdata.style = cfg.dukeSonStyle;
      pdata.known = true;
      pdata.special = true;
      pdata.relationship = 'best friend';

      if (!keepOrigBffName) {
        const trimmed = typeof customDukeName === 'string' ? customDukeName.trim() : '';
        pdata.displayname = trimmed || cfg.defaultDukeSonName;
      }

      if (rootSetup.people) {
        if (typeof rootSetup.people.learn_gender === 'function') {
          rootSetup.people.learn_gender(bffId);
        }
        if (typeof rootSetup.people.set_attitude === 'function') {
          rootSetup.people.set_attitude(bffId, 'friendship', cfg.auraCaps.friendship);
          if (adapter.isOppositeSexAndAttracted(bffId)) {
            rootSetup.people.set_attitude(bffId, 'lust', cfg.auraCaps.lust);
          }
          if (rootSetup.people.cached_attitudes && rootSetup.people.cached_attitudes[0] === bffId) {
            rootSetup.people.cached_attitudes = null;
          }
        }
        state.dukeSonName = typeof rootSetup.people.get_display_name === 'function'
          ? rootSetup.people.get_display_name(bffId)
          : (pdata.displayname || bffId);
      } else {
        state.dukeSonName = pdata.displayname || bffId;
      }
      state.dukeSonId = bffId;
    }

    // 4. Royal wardrobe
    const addedCount = adapter.addWardrobeItems(cfg.wardrobeItems);

    // 5. Initial aura tick
    if (typeof rootSetup.RoyalPrincess.tickAura === 'function') {
      rootSetup.RoyalPrincess.tickAura();
    }

    // 6. Welcome notification
    adapter.notify(
      '👑 欢迎入读大学，殿下！王室信托初始生活费 $'
      + cfg.initialAllowance.toLocaleString()
      + ' 与 ' + addedCount + ' 件王室常服饰品已送达宿舍衣柜。'
    );
    return true;
  };

  rootSetup.RoyalPrincess.declineRoyalStart = function () {
    const adapter = rootSetup.RoyalPrincess.adapter;
    const state = adapter.ensureState();
    if (!state) return;
    state.decided = true;
    state.enabled = false;
    state.applied = false;
  };
})();
