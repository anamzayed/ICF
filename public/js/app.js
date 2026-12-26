/* =========================================================================
   ICF page bootstrap: draws the header and footer, connects to the data
   store, then runs the script for the current page (body[data-page]).
   ========================================================================= */
(function () {
  'use strict';
  const ICF = window.ICF;
  ICF.pages = ICF.pages || {};

  async function boot() {
    if (window.ICF_COVERED) return; // js/cover.js: "website under construction"
    // Some YouTube channels block their videos on number addresses like 127.0.0.1 (VS Code Live Server's default).
    // localhost is the same computer, and the videos play there.
    if (location.hostname === '127.0.0.1') {
      location.replace(location.href.replace('//127.0.0.1', '//localhost'));
      return;
    }
    const ui = ICF.ui;
    // "Add to home screen" support. Browsers only read the manifest from a web address, not from a file opened on disk.
    if (/^https?:$/.test(location.protocol)) {
      const link = document.createElement('link');
      link.rel = 'manifest';
      link.href = 'manifest.webmanifest';
      document.head.appendChild(link);
    }
    ui.injectFilters();
    ui.renderHeader();
    ui.renderFooter({});

    const store = (ICF.store = ICF.createStore());
    try {
      await store.init();
    } catch (e) {
      console.error(e);
      ui.fatal("The site couldn't connect to its database. Check your internet connection, then reload the page.");
      return;
    }

    let settings;
    try {
      settings = await store.getSettings();
    } catch (e) {
      console.warn('Settings unavailable', e);
      settings = { weightClasses: (window.ICF_CONFIG || {}).weightClasses || [], disciplines: (window.ICF_CONFIG || {}).disciplines || [] };
    }
    ICF.settings = settings;

    store.onAuth((session) => ui.renderAuth(session));
    ui.renderBanners(store, settings);
    ui.renderFooter(settings);

    const page = ICF.pages[document.body.dataset.page];
    if (page) {
      try {
        await page({ store, ui, settings, session: store.session });
      } catch (e) {
        console.error(e);
        ui.toast(ui.errorText(e), 'error');
      }
    }
    document.documentElement.classList.add('is-ready');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
