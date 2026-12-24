(function () {
  function wrapNavOverride() {
    const cfg = (typeof Config !== 'undefined' && Config)
      || (window.SugarCube && window.SugarCube.Config);
    if (!cfg || !cfg.navigation || window.__cotrpNavWrapped) return;

    const origOverride = cfg.navigation.override;
    cfg.navigation.override = function (dest) {
      try {
        const S = (typeof State !== 'undefined' && State)
          || (window.SugarCube && window.SugarCube.State);
        const V = S && S.variables ? S.variables : null;
        if (dest === 'YourDorm' && V && V.neversaved && !(V.royalPrincess && V.royalPrincess.decided)) {
          return 'RoyalIntro';
        }
      } catch (err) {
        console.error('[CoT-RoyalPrincess] entry-hook error:', err);
      }
      return typeof origOverride === 'function' ? origOverride.apply(this, arguments) : undefined;
    };
    window.__cotrpNavWrapped = true;
  }

  wrapNavOverride();
  if (typeof jQuery !== 'undefined') {
    jQuery(document).one(':storyready.cotrpEntry', wrapNavOverride);
  }
})();
