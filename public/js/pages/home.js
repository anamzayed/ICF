/* Home page */
(function () {
  'use strict';
  const ICF = window.ICF;

  ICF.pages.home = async function ({ store, ui }) {
    const { html, $, $$, fmt, icon, enc } = ui;

    const [events, fighters] = await Promise.all([store.listEvents(), store.listFighters()]);

    /* ----- hero: latest broadcast, with a muted clip of the fights behind it ----- */
    const hero = $('.hero--bcast');
    const siteVideos = ((ICF.siteContent && ICF.siteContent.videos) || []).filter((v) => v.youtubeId);
    ui.bindVideos(hero, siteVideos, {});
    heroClip($('#hero-video'), { id: 'Tge-9-omrQI', from: 24262, to: 24345 });

    /* ----- upcoming event: countdown, and hide once it is over ----- */
    const up = $('#upcoming');
    if (up) {
      const now = Date.now();
      const starts = Date.parse(up.dataset.starts);
      if (now >= Date.parse(up.dataset.ends)) up.hidden = true;
      else {
        $('#upcoming-bouts').hidden = !events.some((e) => e.id === up.dataset.event && e.boutsOn);
        // days, hours, minutes and seconds to the start; "On now" during the event
        const clock = $('[data-clock]', up);
        const put = (u, v) => ($('[data-u="' + u + '"]', clock).textContent = String(v).padStart(2, '0'));
        const tick = () => {
          const ms = starts - Date.now();
          if (ms <= 0) {
            clock.innerHTML = '<p class="upcd__live">On now</p>';
            return clearInterval(timer);
          }
          put('d', Math.floor(ms / 864e5));
          put('h', Math.floor(ms / 36e5) % 24);
          put('m', Math.floor(ms / 6e4) % 60);
          put('s', Math.floor(ms / 1e3) % 60);
        };
        const timer = setInterval(tick, 1000);
        tick();
      }
    }

    /* ----- fighters ----- */
    const fgrid = $('#home-fighters');
    const picks = fighters
      .slice()
      .sort((a, b) => (b.featured === true) - (a.featured === true) || (b.wins || 0) - (a.wins || 0))
      .slice(0, 4);
    fgrid.innerHTML = picks.length
      ? String(html`<div class="fighter-grid">${picks.map((f) => ui.fighterCard(f))}</div>`)
      : String(ui.empty({
          icon: 'users',
          title: 'Athlete profiles appear here soon',
          text: 'Athletes show up once ICF verifies their profile. Create yours to be one of the first.',
          action: html`<a class="btn btn--red" href="login.html?mode=signup&role=fighter">Create a fighter account</a>`
        }));

    /* ----- past events: their full broadcasts play on the page ----- */
    ui.bindVideos($('#past-events'), siteVideos, {});
  };

  // Plays one stretch of a YouTube broadcast, muted and on repeat, behind the hero.
  // The still image stays in place until the clip is actually playing, and is all
  // that shows when motion is turned down, data saver is on, or the page is opened from disk.
  function heroClip(box, clip) {
    if (!box || !/^https?:$/.test(location.protocol)) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (navigator.connection && navigator.connection.saveData) return;
    const ORIGIN = 'https://www.youtube-nocookie.com';
    const q = 'autoplay=1&mute=1&controls=0&disablekb=1&fs=0&iv_load_policy=3&playsinline=1&rel=0&enablejsapi=1' +
      '&start=' + clip.from + '&origin=' + encodeURIComponent(location.origin);
    const frame = document.createElement('iframe');
    frame.src = ORIGIN + '/embed/' + clip.id + '?' + q;
    frame.title = 'Fight footage';
    frame.tabIndex = -1;
    frame.allow = 'autoplay; encrypted-media';
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    const send = (func, args) => frame.contentWindow && frame.contentWindow.postMessage(JSON.stringify({ event: 'command', func, args: args || [] }), ORIGIN);
    const restart = () => send('seekTo', [clip.from, true]);
    let shown = false;
    window.addEventListener('message', (e) => {
      if (e.origin !== ORIGIN || e.source !== frame.contentWindow) return;
      let d; try { d = JSON.parse(e.data); } catch (_) { return; }
      const info = (d && d.info) || {};
      if (typeof info.currentTime === 'number' && (info.currentTime >= clip.to || info.currentTime < clip.from - 5)) restart();
      if (info.playerState === 0) { restart(); send('playVideo'); }
      if (info.playerState === 1 && !shown) { shown = true; setTimeout(() => box.classList.add('is-playing'), 600); }
    });
    frame.addEventListener('load', () => {
      frame.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), ORIGIN);
      send('mute');
    });
    // Pause while the hero is scrolled out of view, to save data.
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([en]) => send(en.isIntersecting ? 'playVideo' : 'pauseVideo')).observe(box);
    }
    box.appendChild(frame);
  }
})();
