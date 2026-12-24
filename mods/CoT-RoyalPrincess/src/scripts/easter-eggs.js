(function () {
  const rootSetup = (typeof setup !== 'undefined' && setup)
    || (window.SugarCube && window.SugarCube.setup);
  if (!rootSetup || !rootSetup.RoyalPrincess) return;

  function pickRandom(list) {
    if (!Array.isArray(list) || list.length === 0) return '';
    return list[Math.floor(Math.random() * list.length)];
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderBadges() {
    const $sidebar = jQuery('#ui-bar-body .essential-stats');
    const $target = $sidebar.length ? $sidebar : jQuery('#ui-bar-body');
    jQuery('.cotrp-badge-bar, .cotrp-mini-badges, .cotrp-mini-popover').remove();

    if ($target.length) {
      const barHtml = [
        '<div class="cotrp-badge-bar" role="region" aria-label="皇室公主专属被动">',
        '  <div class="cotrp-badge-row">',
        '    <button type="button" class="cotrp-badge cotrp-badge-royal" data-tip="隐姓埋名体验平民大学生活。初始信托 $50,000，每满 7 天自动汇入 $5,000。" title="隐姓埋名体验平民大学生活。初始信托 $50,000，每满 7 天自动汇入 $5,000。">👑 皇室公主</button>',
        '    <button type="button" class="cotrp-badge cotrp-badge-charm" data-tip="常驻魅惑光环：所有在场或已结识、且对你有性取向的异性 NPC，好感与情欲恒定满值（不强改爱意上限）。" title="常驻魅惑光环：所有在场或已结识、且对你有性取向的异性 NPC，好感与情欲恒定满值（不强改爱意上限）。">✨ 天生尤物</button>',
        '  </div>',
        '  <div class="cotrp-badge-tip" style="display:none;"></div>',
        '</div>',
      ].join('');
      $target.prepend(barHtml);
    }

    const $mini = jQuery('.ui-bar-mini .sideways');
    if ($mini.length) {
      $mini.append('<button type="button" class="cotrp-mini-badges" title="皇室公主 · 天生尤物" aria-label="查看专属被动">👑✨</button>');
    }
  }

  function maybeInjectEasterEgg(ev) {
    const adapter = rootSetup.RoyalPrincess.adapter;
    const cfg = rootSetup.RoyalPrincess.config;
    const V = adapter.getV();
    const state = adapter.getState();
    if (!V || !state || !cfg || !cfg.easterEggs) return false;

    const pTitle = (ev && ev.passage && ev.passage.title)
      || (typeof passage === 'function' ? passage() : '');
    const pTags = (ev && ev.passage && Array.isArray(ev.passage.tags))
      ? ev.passage.tags
      : (typeof tags === 'function' ? tags() : []);

    const isDialogue = pTitle === 'InPersonDialogue'
      || pTitle === 'InPersonDialogueOngoing'
      || pTags.includes('dialogue');
    if (!isDialogue) return false;

    const npcId = V.eventnpc;
    if (typeof npcId !== 'string' || !npcId || !V.people || !V.people[npcId]) return false;

    const $passage = jQuery('#passages .passage').first();
    if (!$passage.length || $passage.find('.cotrp-easter-egg').length > 0) return false;

    const turns = adapter.getTurns();
    const lastTurn = Number.isFinite(Number(state.lastEasterEggTurn)) ? Number(state.lastEasterEggTurn) : -99;
    if (turns - lastTurn < cfg.easterEggs.cooldownTurns) return false;

    let text = '';
    let extraClass = '';
    let label = '';

    if (state.dukeSonId && npcId === state.dukeSonId) {
      if (Math.random() < cfg.easterEggs.dukeChance) {
        text = pickRandom(cfg.easterEggs.dukeSon);
        extraClass = 'cotrp-egg-duke';
        label = '👑 公爵之子私下低语';
      }
    } else if (adapter.isOppositeSexAndAttracted(npcId)) {
      if (Math.random() < cfg.easterEggs.npcChance) {
        text = pickRandom(cfg.easterEggs.charmedNpc);
        extraClass = 'cotrp-egg-aura';
        label = '✨ 魅惑余韵';
      }
    }

    if (!text) return false;

    const html = '<div class="cotrp-easter-egg ' + extraClass + '">'
      + '<span class="cotrp-egg-label">' + escapeHtml(label) + '</span>'
      + '<span class="cotrp-egg-text">' + escapeHtml(text) + '</span>'
      + '</div>';
    $passage.append(html);
    state.lastEasterEggTurn = turns;
    return true;
  }

  rootSetup.RoyalPrincess.renderBadges = renderBadges;
  rootSetup.RoyalPrincess.maybeInjectEasterEgg = maybeInjectEasterEgg;

  if (typeof jQuery !== 'undefined') {
    jQuery(document)
      .off('.cotrpUi')
      .on(':passageend.cotrpUi', function (ev) {
        try {
          const adapter = rootSetup.RoyalPrincess.adapter;
          const V = adapter.getV();
          if (!V || !V.pc || !adapter.isEnabled() || adapter.isChargen(ev)) {
            jQuery('.cotrp-badge-bar, .cotrp-mini-badges, .cotrp-mini-popover').remove();
            return;
          }
          renderBadges();
          maybeInjectEasterEgg(ev);
        } catch (err) {
          console.error('[CoT-RoyalPrincess] UI/easter-egg hook error:', err);
        }
      })
      .on('click.cotrpUi', '.cotrp-badge', function () {
        const $btn = jQuery(this);
        const tip = $btn.attr('data-tip') || '';
        const $bar = $btn.closest('.cotrp-badge-bar');
        const $tipBox = $bar.find('.cotrp-badge-tip');
        if ($tipBox.is(':visible') && $tipBox.attr('data-active') === tip) {
          $tipBox.hide().attr('data-active', '');
        } else {
          $tipBox.text(tip).attr('data-active', tip).show();
        }
      })
      .on('click.cotrpUi', '.cotrp-mini-badges', function () {
        const $existing = jQuery('.cotrp-mini-popover');
        if ($existing.length) {
          $existing.remove();
          return;
        }
        jQuery('body').append(
          '<div class="cotrp-mini-popover" role="tooltip">'
          + '<div><strong>👑 皇室公主</strong>：初始 $50,000，每 7 天自动入账 $5,000。</div>'
          + '<div><strong>✨ 天生尤物</strong>：对你有性取向的在场/已结识异性好感与情欲恒定满值。</div>'
          + '<button type="button" class="cotrp-popover-close">知道了</button>'
          + '</div>'
        );
      })
      .on('click.cotrpUi', '.cotrp-popover-close', function () {
        jQuery('.cotrp-mini-popover').remove();
      });
  }
})();
