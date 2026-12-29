/* Single event: poster, details, bout list or results, tickets, registration */
(function () {
  'use strict';
  const ICF = window.ICF;

  ICF.pages.event = async function ({ store, ui }) {
    const { html, $, $$, fmt, icon, enc } = ui;
    const root = $('#event-root');
    const ev = await store.getEvent(ui.param('id'));
    if (!ev) {
      root.innerHTML = String(html`<section class="section"><div class="container narrow">${ui.empty({
        icon: 'calendar',
        title: "This event isn't available",
        text: 'It may have been removed, or the link is incomplete.',
        action: html`<a class="btn btn--red" href="events.html">See all events</a>`
      })}</div></section>`);
      return;
    }
    ui.setTitle(ev.title);

    const [bouts, videos] = await Promise.all([ev.boutsOn ? store.listBouts(ev.id) : [], store.listVideos({ eventId: ev.id })]);
    // One "Watch" button per bout: a full fight beats highlights; otherwise the newest video wins.
    const boutVideo = {};
    videos.forEach((v) => {
      const cur = v.boutId && boutVideo[v.boutId];
      if (v.boutId && (!cur || (cur.kind !== 'fight' && v.kind === 'fight'))) boutVideo[v.boutId] = v;
    });
    const names = {};
    bouts.forEach((b) => [b.red, b.blue].forEach((c) => c && c.fighterId && (names[c.fighterId] = c.name)));
    const vctx = { events: { [ev.id]: ev }, names };
    const WATCH = { fight: 'Watch the fight', highlights: 'Watch highlights' };
    const watch = (b) => {
      const v = boutVideo[b.id];
      return v ? html`<a class="btn btn--ghost btn--sm bout__watch" href="videos.html?v=${enc(v.id)}" data-video="${v.id}">${icon('play')}${WATCH[v.kind] || 'Watch the video'}</a>` : '';
    };
    const past = ui.isPast(ev);
    const free = ui.isFreeEntry(ev) && !past;
    const lastDay = ev.endsOn > ui.toISTInput(ev.startsAt).slice(0, 10) ? ev.endsOn : '';
    const tickets = ui.ticketsOpenNow(ev) && !free;
    const reg = ui.registrationOpenNow(ev);
    const tiers = ICF.util.tierList(ev.tiers);
    const place = [ev.venue, ev.address, ev.city].filter(Boolean)
      .filter((p, i, all) => !all.some((q, j) => j !== i && q.toLowerCase().includes(p.toLowerCase()) && (q.length > p.length || j < i)));
    const statusTag = ev.status === 'cancelled'
      ? html`<span class="pill pill--rejected">Cancelled</span>`
      : past ? html`<span class="pill pill--muted">Completed</span>` : html`<span class="tag tag--live">${ui.isOn(ev) ? 'On now' : 'Upcoming'}</span>`;
    const paragraphs = (t) => String(t || '').split(/\n\s*\n/).filter(Boolean).map((p) => html`<p>${p}</p>`);

    root.innerHTML = String(html`
      <section class="event-hero">
        <div class="event-hero__glow" aria-hidden="true"></div>
        <div class="container event-hero__grid">
          <div class="event-hero__poster" id="poster">${ui.eventCover(ev, true)}</div>
          <div class="event-hero__info">
            <p class="hero__tags">${statusTag}${ev.sample ? ui.sampleTag() : ''}</p>
            <h1 class="event-hero__title">${ev.title}</h1>
            ${ev.tagline ? html`<p class="lead">${ev.tagline}</p>` : ''}
            <dl class="facts">
              <div class="facts__row"><dt>${icon('calendar')}Date</dt><dd>${fmt.dateLong(ev.startsAt)}${lastDay ? html` to ${fmt.dateLong(lastDay)}` : ''}</dd></div>
              <div class="facts__row"><dt>${icon('clock')}Starts</dt><dd>${fmt.time(ev.startsAt) ? fmt.time(ev.startsAt) + ' IST' : 'To be announced'}</dd></div>
              <div class="facts__row"><dt>${icon('pin')}Venue</dt><dd>${place.length ? place.join(', ') : 'To be announced'}
                ${ev.mapUrl ? html`<a class="link" href="${ev.mapUrl}" target="_blank" rel="noopener">Directions</a>` : ''}</dd></div>
            </dl>
            ${!past && ev.status === 'upcoming' && !ui.isOn(ev) ? html`<div class="countdown countdown--left" data-countdown></div>` : ''}
            <div class="hero__actions hero__actions--left">
              ${tickets ? html`<a class="btn btn--red btn--lg" href="tickets.html?event=${enc(ev.id)}">${icon('ticket')}Book tickets</a>` : ''}
              ${free ? html`<span class="free-badge">${icon('ticket')}Free entry, no ticket needed</span>` : ''}
              ${reg ? html`<a class="btn btn--ghost btn--lg" href="register.html?event=${enc(ev.id)}">Register a fighter</a>` : ''}
            </div>
          </div>
        </div>
      </section>

      ${past || bouts.length ? html`<section class="section section--tight" id="bouts" aria-labelledby="bouts-title">
        <div class="container">
          <div class="section-head section-head--split">
            <div>
              <h2 class="h2" id="bouts-title">${past ? 'Results' : 'Bout list'}</h2>
              ${past ? '' : html`<p class="lead">Times are India time and can change on the day. Winners appear here after each bout.</p>`}
            </div>
            ${bouts.length > 8 ? html`<label class="mini-field bouts-find"><span>Find a fighter, club or category</span><input type="search" id="bouts-find" autocomplete="off"></label>` : ''}
          </div>
          ${bouts.length
            ? html`${ui.boutList(bouts, { actions: watch })}<p class="muted" id="bouts-none" role="status" hidden>No bout matches that.</p>`
            : ui.empty({ icon: 'list', title: 'No results were posted for this event' })}
        </div>
      </section>` : ''}

      ${videos.length ? html`<section class="section section--tight" aria-labelledby="videos-title">
        <div class="container">
          <div class="section-head section-head--split">
            <h2 class="h2" id="videos-title">Videos</h2>
            <a class="btn btn--ghost" href="videos.html">All fight videos</a>
          </div>
          <div class="video-grid">${videos.map((v) => ui.videoCard(v, vctx))}</div>
        </div>
      </section>` : ''}

      ${free ? html`<section class="section section--tight" aria-labelledby="tickets-title">
        <div class="container">
          <div class="section-head">
            <h2 class="h2" id="tickets-title">Entry</h2>
            <p class="lead">Entry is free for everyone. There is nothing to book: just come to the venue on the day.</p>
          </div>
        </div>
      </section>` : ''}

      ${tiers.length && !past && !free ? html`<section class="section section--tight" aria-labelledby="tickets-title">
        <div class="container">
          <div class="section-head">
            <h2 class="h2" id="tickets-title">Tickets</h2>
            <p class="lead">${tickets ? 'Book online and show the QR code on your ticket at the entrance.' : 'Tickets are not on sale yet. Check back soon.'}</p>
          </div>
          <div class="tiers">
            ${tiers.map((t) => html`<article class="tier ${t.soldOut ? 'is-soldout' : ''}">
              <h3 class="tier__name">${t.name}</h3>
              <p class="tier__price num">${fmt.money(t.price)}</p>
              ${t.note ? html`<p class="tier__note">${t.note}</p>` : ''}
              ${t.soldOut
                ? html`<span class="pill pill--rejected">Sold out</span>`
                : tickets ? html`<a class="btn btn--red btn--block" href="tickets.html?event=${enc(ev.id)}&tier=${enc(t.id)}">Book ${t.name}</a>` : ''}
            </article>`)}
          </div>
        </div>
      </section>` : ''}

      ${reg ? html`<section class="section section--tight" aria-labelledby="reg-title">
        <div class="container">
          <div class="panel panel--split">
            <div>
              <h2 class="h3" id="reg-title">Registration is open</h2>
              <p class="muted">${ev.registrationDeadline ? html`Register by ${fmt.plain(ev.registrationDeadline)}. ` : ''}ICF reviews every registration and builds the bout list from them.</p>
            </div>
            <dl class="facts facts--compact">
              ${ev.disciplines && ev.disciplines.length ? html`<div class="facts__row"><dt>Disciplines</dt><dd>${ev.disciplines.join(', ')}</dd></div>` : ''}
              ${ev.weightClasses && ev.weightClasses.length ? html`<div class="facts__row"><dt>Weight classes</dt><dd>${ev.weightClasses.map((c) => ui.className(c)).join(', ')}</dd></div>` : ''}
            </dl>
            <a class="btn btn--red" href="register.html?event=${enc(ev.id)}">Register a fighter</a>
          </div>
        </div>
      </section>` : ''}

      ${ev.description ? html`<section class="section section--tight" aria-labelledby="about-title">
        <div class="container narrow prose">
          <h2 class="h3" id="about-title">About this event</h2>
          ${paragraphs(ev.description)}
        </div>
      </section>` : ''}`);

    ui.bindVideos(root, videos, vctx);
    // Search the bout list: every word has to be in the row or its heading
    const find = $('#bouts-find', root);
    if (find) find.addEventListener('input', () => {
      const words = find.value.toLowerCase().split(/\s+/).filter(Boolean);
      let shown = 0;
      $$('#bouts .seg', root).forEach((seg) => {
        const title = $('.seg__title', seg);
        let inSeg = 0;
        $$('.bout', seg).forEach((row) => {
          const text = ((title ? title.firstChild.textContent : '') + ' ' + row.textContent).toLowerCase();
          row.hidden = !words.every((w) => text.includes(w));
          if (!row.hidden) inSeg += 1;
        });
        seg.hidden = !inSeg;
        shown += inSeg;
      });
      $('#bouts-none', root).hidden = shown > 0;
    });
    const cd = $('[data-countdown]', root);
    if (cd) ui.countdown(cd, ev.startsAt);
    // Links from other pages end in #bouts, which exists only now. After the countdown: that makes the page longer.
    if (location.hash === '#bouts' && $('#bouts', root)) $('#bouts', root).scrollIntoView();

    if (ev.posterId) {
      const full = await store.getMedia(ev.posterId);
      if (full) $('#poster').innerHTML = String(html`<img class="cover__img" src="${ui.safeSrc(full)}" alt="Poster for ${ev.title}">`);
    }
  };
})();
