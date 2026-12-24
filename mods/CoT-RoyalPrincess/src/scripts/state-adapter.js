(function () {
  const rootSetup = (typeof setup !== 'undefined' && setup)
    || (window.SugarCube && window.SugarCube.setup);
  const getSugarState = () => (typeof State !== 'undefined' && State)
    || (window.SugarCube && window.SugarCube.State);

  if (!rootSetup) {
    console.error('[CoT-RoyalPrincess] SugarCube setup not found when loading state-adapter.js');
    return;
  }

  rootSetup.RoyalPrincess = rootSetup.RoyalPrincess || {};

  const adapter = {
    getV() {
      const S = getSugarState();
      return S && S.variables ? S.variables : null;
    },

    getTurns() {
      const S = getSugarState();
      return S && typeof S.turns === 'number' ? S.turns : 0;
    },

    getState() {
      const V = this.getV();
      return V && V.royalPrincess ? V.royalPrincess : null;
    },

    ensureState() {
      const V = this.getV();
      if (!V) return null;
      const cfg = rootSetup.RoyalPrincess.config;
      if (!V.royalPrincess || typeof V.royalPrincess !== 'object') {
        V.royalPrincess = {
          version: cfg ? cfg.version : '0.1.0',
          decided: false,
          enabled: false,
          applied: false,
          dukeSonId: null,
          dukeSonName: null,
          lastAllowanceWeek: 0,
          lastEasterEggTurn: -99,
        };
      }
      return V.royalPrincess;
    },

    isEnabled() {
      const st = this.getState();
      return Boolean(st && st.enabled);
    },

    isChargen(ev) {
      const V = this.getV();
      const evTags = ev && ev.passage && Array.isArray(ev.passage.tags)
        ? ev.passage.tags
        : (typeof tags === 'function' ? tags() : []);
      if (evTags.includes('chargen')) return true;
      if (V && Array.isArray(V.preencountertags) && V.preencountertags.includes('chargen')) return true;
      return false;
    },

    getGameDay() {
      const V = this.getV();
      return Math.max(1, Number(V && V.gameday) || 1);
    },

    setMoney(amount) {
      const V = this.getV();
      if (!V) return;
      const val = Math.max(0, Math.round(Number(amount) || 0));
      V.pcmoney = val;
      V.prevmoney = val;
    },

    addMoney(amount) {
      const V = this.getV();
      if (!V) return;
      const cur = Number.isFinite(Number(V.pcmoney)) ? Number(V.pcmoney) : 0;
      V.pcmoney = Math.max(0, Math.round(cur + (Number(amount) || 0)));
    },

    notify(msg) {
      if (typeof rootSetup.add_notification === 'function') {
        rootSetup.add_notification(msg);
      } else {
        console.log('[CoT-RoyalPrincess]', msg);
      }
    },

    setPcSkill(skill, value) {
      const V = this.getV();
      if (!V) return;
      const clamped = Math.max(0, Math.min(1000, Math.round(Number(value) || 0)));
      if (!V.pcskills || typeof V.pcskills !== 'object') V.pcskills = {};
      V.pcskills[skill] = clamped;
      if (V.pc && V.pc.skills && typeof V.pc.skills === 'object') {
        V.pc.skills[skill] = clamped;
      }
    },

    getBffId() {
      const V = this.getV();
      if (!V) return null;
      return V.bestfriend || (V.niches && V.niches['The Best Friend']) || null;
    },

    getNpcData(name) {
      const V = this.getV();
      if (!V || !V.people || typeof name !== 'string' || !name) return null;
      return V.people[name] || null;
    },

    isOppositeSexAndAttracted(name) {
      const V = this.getV();
      if (!V || !V.people || typeof name !== 'string' || !name || name === 'PC' || name === V.pcname) {
        return false;
      }
      const pdata = V.people[name];
      if (!pdata || !Array.isArray(pdata.species)) return false;
      if (!rootSetup.people || typeof rootSetup.people.attracted_to_pc !== 'function') return false;

      let opposite = false;
      if (typeof rootSetup.is_femme === 'function' && rootSetup.is_femme(V.pcgender)) {
        opposite = typeof rootSetup.people.is_masc === 'function' && rootSetup.people.is_masc(name);
      } else if (typeof rootSetup.is_masc === 'function' && rootSetup.is_masc(V.pcgender)) {
        opposite = typeof rootSetup.people.is_femme === 'function' && rootSetup.people.is_femme(name);
      } else {
        opposite = typeof rootSetup.people.is_masc === 'function' && rootSetup.people.is_masc(name);
      }
      if (!opposite) return false;

      try {
        return Boolean(rootSetup.people.attracted_to_pc(name));
      } catch (err) {
        console.warn('[CoT-RoyalPrincess] attracted_to_pc check failed for', name, err);
        return false;
      }
    },

    getCandidateAuraNpcs() {
      const V = this.getV();
      const targets = new Set();
      if (!V || !V.people) return targets;

      if (Array.isArray(V.peopleatlocation)) {
        for (const n of V.peopleatlocation) {
          if (typeof n === 'string' && V.people[n]) targets.add(n);
        }
      }
      if (typeof V.eventnpc === 'string' && V.people[V.eventnpc]) {
        targets.add(V.eventnpc);
      }
      for (const [name, pdata] of Object.entries(V.people)) {
        if (pdata && pdata.known === true) {
          targets.add(name);
        }
      }
      return targets;
    },

    lockNpcAttitude(name, friendshipCap, lustCap) {
      if (!rootSetup.people || typeof rootSetup.people.set_attitude !== 'function') return false;
      const pdata = this.getNpcData(name);
      if (!pdata) return false;

      const curFriend = typeof rootSetup.people.get_attitude === 'function'
        ? rootSetup.people.get_attitude(name, 'friendship')
        : (pdata.attitude && pdata.attitude.friendship) || 0;
      const curLust = typeof rootSetup.people.get_attitude === 'function'
        ? rootSetup.people.get_attitude(name, 'lust')
        : (pdata.attitude && pdata.attitude.lust) || 0;

      let changed = false;
      if (curFriend < friendshipCap) {
        rootSetup.people.set_attitude(name, 'friendship', friendshipCap);
        changed = true;
      }
      if (curLust < lustCap) {
        rootSetup.people.set_attitude(name, 'lust', lustCap);
        changed = true;
      }
      // Never touch `romance` so dynamic max_romance(name) and relationship terms remain intact.
      if (changed && rootSetup.people.cached_attitudes && rootSetup.people.cached_attitudes[0] === name) {
        rootSetup.people.cached_attitudes = null;
      }
      return changed;
    },

    addWardrobeItems(specs) {
      const V = this.getV();
      if (!V || !V.pc || !Array.isArray(specs)) return 0;
      if (!V.dormbed && typeof rootSetup.init_dorm === 'function') {
        try {
          rootSetup.init_dorm();
        } catch (err) {
          console.warn('[CoT-RoyalPrincess] init_dorm failed:', err);
        }
      }
      if (typeof V.pc.get_storage_location !== 'function' || typeof window.ClothingItem !== 'function') {
        console.warn('[CoT-RoyalPrincess] Wardrobe API unavailable.');
        return 0;
      }

      const closet = V.pc.get_storage_location('dormcloset');
      if (!closet) return 0;

      let added = 0;
      for (const spec of specs) {
        if (!spec || !spec.id) continue;
        if (!rootSetup.clothes || !(spec.id in rootSetup.clothes)) {
          console.warn('[CoT-RoyalPrincess] Skipping unknown clothing item:', spec.id);
          continue;
        }
        try {
          const item = new window.ClothingItem(spec.id, spec.subs && Object.keys(spec.subs).length > 0 ? spec.subs : null);
          if (typeof item.repair_subs === 'function') item.repair_subs();
          closet.push(item);
          added++;
        } catch (err) {
          console.warn('[CoT-RoyalPrincess] Failed to add clothing item:', spec.id, err);
        }
      }
      V.clothingStorage_dormcloset = closet.clothes;
      return added;
    },
  };

  rootSetup.RoyalPrincess.adapter = adapter;
})();
