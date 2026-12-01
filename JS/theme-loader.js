/**
 * Theme loader compartido (cartelera + promociones).
 * Prioridad: ?theme= > default del admin (theme-public.php) > APP_CONFIG.theme > localStorage > default
 */
(function (global) {
  let defaultThemePromise = null;

  function sanitizeTheme(name) {
    return String(name || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, '');
  }

  function fetchDefaultThemeFromServer() {
    if (defaultThemePromise) return defaultThemePromise;
    defaultThemePromise = fetch('/backend/theme-public.php', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => sanitizeTheme((data && data.defaultTheme) || 'default') || 'default')
      .catch(() => 'default');
    return defaultThemePromise;
  }

  async function resolveTheme() {
    const qs = new URL(global.location.href).searchParams;
    const qsTheme = sanitizeTheme(qs.get('theme') || '');
    if (qsTheme) return qsTheme;

    const backendDefault = await fetchDefaultThemeFromServer();
    if (backendDefault) return backendDefault;

    const cfgTheme = sanitizeTheme(
      global.APP_CONFIG && global.APP_CONFIG.theme ? global.APP_CONFIG.theme : ''
    );
    if (cfgTheme) return cfgTheme;

    try {
      const stored = sanitizeTheme(global.localStorage.getItem('ec_theme') || '');
      if (stored) return stored;
    } catch (_) {}

    return 'default';
  }

  function setThemeStylesheet(theme) {
    const link = document.getElementById('theme-css');
    if (!link) return;
    const bust =
      global.APP_CONFIG && global.APP_CONFIG.version
        ? `?v=${global.APP_CONFIG.version}`
        : `?v=${Date.now()}`;
    const href = `CSS/themes/${theme}.css${bust}`;
    const currentPath = new URL(link.href, location.href).pathname;
    const targetPath = new URL(`CSS/themes/${theme}.css`, location.href).pathname;
    if (currentPath !== targetPath) {
      link.href = href;
      link.onerror = () => {
        if (theme !== 'default') link.href = `CSS/themes/default.css${bust}`;
      };
    }
    try {
      global.localStorage.setItem('ec_theme', theme);
    } catch (_) {}
  }

  function setMundialLayoutCss(enabled) {
    const link = document.getElementById('mundial-layout-css');
    if (!link) return;
    link.disabled = !enabled;
  }

  function setPromosMundialCss(enabled) {
    document.querySelectorAll('link[data-mundial-css]').forEach((link) => {
      link.disabled = !enabled;
    });
  }

  function applyPalette() {
    const qs = new URL(global.location.href).searchParams;
    const paletteRaw = (
      qs.get('palette') ||
      (global.APP_CONFIG && global.APP_CONFIG.palette) ||
      ''
    ).toLowerCase();
    const allowed = new Set(['', 'rojo', 'verde', 'oro', 'plata', 'champagne']);
    const palette = allowed.has(paletteRaw) ? paletteRaw : '';
    document.documentElement.setAttribute('data-palette', palette);
  }

  function applySnow(theme) {
    const qs = new URL(global.location.href).searchParams;
    const forcedOff = qs.get('snow') === '0';
    const forcedOn = qs.get('snow') === '1' || !!(global.APP_CONFIG && global.APP_CONFIG.snow);
    // Navidad siempre trae nieve (salvo ?snow=0)
    const snowOn = !forcedOff && (forcedOn || theme === 'navidad');
    document.documentElement.classList.toggle('snow-enabled', snowOn);
    document.documentElement.setAttribute('data-theme', theme);
    return snowOn;
  }

  function applyMundialChrome(isMundial) {
    document.documentElement.classList.toggle('theme-mundial', isMundial);

    if (document.body) {
      document.body.classList.toggle('index2-mundial', isMundial);
      document.body.classList.toggle('promo-v3', isMundial);
      document.body.classList.toggle('theme-classic', !isMundial);
    }

    const hideSel = [
      '.stadium-lights',
      '.arg-papel-picado',
      '.mundial-fixtures',
      '.arg-cheer',
      '.bottom-strip',
      '.arg-bunting',
      '#match-panel',
      '.fixtures-bar',
      '#promo-mundial-header',
    ];
    hideSel.forEach((sel) => {
      document.querySelectorAll(sel).forEach((el) => {
        el.hidden = !isMundial;
        if (isMundial) el.style.removeProperty('display');
        else el.style.display = 'none';
      });
    });
  }

  function startSnow(n) {
    if (typeof global.startSnow === 'function') {
      global.startSnow(n || 180);
      return;
    }
    let layer = document.querySelector('.snow');
    if (!layer) {
      layer = document.createElement('div');
      layer.className = 'snow';
      document.body.appendChild(layer);
    }
    layer.innerHTML = '';
    const count = n || 180;
    for (let i = 0; i < count; i++) {
      const f = document.createElement('i');
      f.style.setProperty('--x', Math.random() * 100 + '%');
      f.style.setProperty('--d', 6 + Math.random() * 8 + 's');
      f.style.setProperty('--o', (0.35 + Math.random() * 0.65).toFixed(2));
      f.style.setProperty('--tx', Math.random() * 40 - 20 + 'px');
      f.style.setProperty('--sz', 2 + Math.random() * 5 + 'px');
      layer.appendChild(f);
    }
  }

  async function apply(options) {
    const opts = options || {};
    const theme = await resolveTheme();
    const isMundial = theme === 'mundialista';

    document.documentElement.setAttribute('data-theme', theme);
    setThemeStylesheet(theme);
    setMundialLayoutCss(isMundial);
    setPromosMundialCss(isMundial);
    applyMundialChrome(isMundial);
    applyPalette();

    const snowOn = applySnow(theme);
    if (snowOn && opts.snow !== false) {
      // Esperar a que exista body/.snow
      if (document.body) startSnow(180);
      else document.addEventListener('DOMContentLoaded', () => startSnow(180), { once: true });
    } else {
      const layer = document.querySelector('.snow');
      if (layer) layer.innerHTML = '';
    }

    return theme;
  }

  global.TvTheme = {
    fetchDefaultThemeFromServer,
    resolveTheme,
    apply,
    startSnow,
  };
})(window);
