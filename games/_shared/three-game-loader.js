// Keep the title screen usable while the shared 3D engine is loading.
(() => {
  const SCRIPT_URL = document.currentScript.src;
  const { start, settings, retry } = document.currentScript.dataset;
  const deferred = document.currentScript.hasAttribute('data-on-demand');
  let startScene;
  const firstSelection = deferred && new Promise(resolve => { startScene = resolve; });
  const pendingSettings = [];
  let pendingStart = null;
  let originalContents;
  let failed = false;

  function handleEarlyClick(event) {
    const button = event.target.closest(failed && retry ? start + ", " + retry : start);
    const setting = settings && event.target.closest(settings);
    if (!button && !setting) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (failed) {
      if (button) location.reload();
      return;
    }
    if (pendingStart) return;
    if (setting) {
      pendingSettings.push(setting);
      return;
    }
    pendingStart = button;
    originalContents = Array.from(button.childNodes);
    button.textContent = 'Loading game…';
    button.disabled = true;
    startScene?.();
  }

  document.addEventListener('click', handleEarlyClick, true);
  function cancelPending() {
    if (!pendingStart) return;
    pendingStart.disabled = false;
    pendingStart.replaceChildren(...originalContents);
    pendingStart = null;
    originalContents = null;
  }

  window.Kiddo3D = {
    cancelPending,
    // Only pass fixed mesh dimensions. Many obstacles and karts use the same vertex buffers.
    createGeometryCache() {
      const types = new Map();
      return (Geometry, ...dimensions) => {
        if (!types.has(Geometry)) types.set(Geometry, new Map());
        const shapes = types.get(Geometry);
        const key = dimensions.join(',');
        if (!shapes.has(key)) {
          const geometry = new Geometry(...dimensions);
          geometry.userData.shared = true;
          shapes.set(key, geometry);
        }
        return shapes.get(key);
      };
    },
    // Return control between scene-building stages so input and loading feedback can paint.
    yieldForInput() {
      return window.scheduler?.yield ? window.scheduler.yield() : new Promise(resolve => setTimeout(resolve, 0));
    },
    async load(initialize) {
      try {
        if (deferred) {
          await firstSelection;
          // Present the selected control and its loading label before building the scene.
          await new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));
        }
        const three = await import(new URL('../../vendor/three-0.160/three.module.min.js', SCRIPT_URL).href);
        await initialize(three);
      } catch (error) {
        failed = true;
        const candidates = [...document.querySelectorAll(retry ? retry + ', ' + start : start)];
        const button = pendingStart || candidates.find(el => el.getClientRects().length) || candidates[0];
        button.disabled = false;
        button.textContent = 'Try again';
        const status = document.createElement('p');
        status.setAttribute('role', 'status');
        if (/WebGL/i.test(String(error))) {
          status.textContent = '3D graphics couldn’t start in this browser.';
          const jump = ['leaf-leaper', 'Jump in 2D with Leaf Leaper'];
          const alternatives = new Map([
            ['sky-obby', jump],
            ['cloud-pony', jump],
            ['castle-cup', ['formula-dash', 'Race in 2D with Formula Dash']],
            ['maze', ['berry-muncher', 'Play a 2D maze in Berry Muncher']],
          ]);
          // Avoid sending players straight to another game that needs the same renderer.
          // Try again reloads the page with the original recommendations.
          for (const card of document.querySelectorAll('[data-play-next] a, [data-related-games] a, .kg-related-games a')) {
            if (alternatives.has(card.pathname.split('/')[1])) card.remove();
          }
          for (const menu of document.querySelectorAll('[data-play-next]')) {
            const cards = menu.querySelectorAll('a');
            if (!cards.length) menu.remove();
            else if (cards.length === 1) cards[0].style.gridColumn = '1 / -1';
          }
          const [slug, label] = alternatives.get(location.pathname.split('/')[1]) || jump;
          const link = document.createElement('a');
          link.href = '/' + slug + '/';
          link.textContent = label;
          link.style.cssText = 'display:inline-block;padding:4px 0;color:inherit;text-decoration:underline;font-weight:bold';
          status.append(document.createElement('br'), link);
        } else {
          status.textContent = 'The game couldn’t load. Check your connection and try again.';
        }
        button.after(status);
        console.error(error);
        return;
      }

      document.removeEventListener('click', handleEarlyClick, true);
      for (const setting of pendingSettings) setting.click();
      if (pendingStart) {
        const button = pendingStart;
        cancelPending();
        button.click();
      }
    },
  };
})();
