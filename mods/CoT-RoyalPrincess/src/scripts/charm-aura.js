(function () {
  const rootSetup = (typeof setup !== 'undefined' && setup)
    || (window.SugarCube && window.SugarCube.setup);
  if (!rootSetup || !rootSetup.RoyalPrincess) return;

  rootSetup.RoyalPrincess.tickAllowance = function () {
    const adapter = rootSetup.RoyalPrincess.adapter;
    const cfg = rootSetup.RoyalPrincess.config;
    if (!adapter.isEnabled() || !cfg) return 0;

    const state = adapter.getState();
    const currentWeek = Math.floor((adapter.getGameDay() - 1) / 7);
    const lastWeek = Number.isFinite(Number(state.lastAllowanceWeek)) ? Number(state.lastAllowanceWeek) : 0;

    if (currentWeek > lastWeek) {
      const weeks = currentWeek - lastWeek;
      const payout = weeks * cfg.weeklyAllowance;
      adapter.addMoney(payout);
      state.lastAllowanceWeek = currentWeek;
      adapter.notify(
        '👑 王室信托基金已自动汇入每周生活津贴：$'
        + payout.toLocaleString()
        + '（第 ' + (currentWeek + 1) + ' 周）。'
      );
      return payout;
    }
    return 0;
  };

  rootSetup.RoyalPrincess.tickAura = function () {
    const adapter = rootSetup.RoyalPrincess.adapter;
    const cfg = rootSetup.RoyalPrincess.config;
    if (!adapter.isEnabled() || !cfg) return 0;

    let updated = 0;
    const candidates = adapter.getCandidateAuraNpcs();
    for (const name of candidates) {
      if (adapter.isOppositeSexAndAttracted(name)) {
        if (adapter.lockNpcAttitude(name, cfg.auraCaps.friendship, cfg.auraCaps.lust)) {
          updated++;
        }
      }
    }
    return updated;
  };

  if (typeof jQuery !== 'undefined') {
    jQuery(document).off('.cotrpAura').on(':passagestart.cotrpAura', function (ev) {
      try {
        const adapter = rootSetup.RoyalPrincess.adapter;
        const V = adapter.getV();
        if (!V || !V.pc || !adapter.isEnabled() || adapter.isChargen(ev)) return;
        rootSetup.RoyalPrincess.tickAllowance();
        rootSetup.RoyalPrincess.tickAura();
      } catch (err) {
        console.error('[CoT-RoyalPrincess] aura/allowance tick error:', err);
      }
    });
  }
})();
