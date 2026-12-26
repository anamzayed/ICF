/* Fight videos page: YouTube videos that ICF adds in Admin > Videos */
(function () {
  'use strict';
  const ICF = window.ICF;

  ICF.pages.videos = async function ({ store, ui, session }) {
    const { html, $ } = ui;
    const [all, events, fighters] = await Promise.all([store.listVideos(), store.listEvents(), store.listFighters()]);
    const ctx = {
      events: Object.fromEntries(events.map((e) => [e.id, e])),
      names: Object.fromEntries(fighters.map((f) => [f.id, ICF.util.fullName(f)]))
    };
    // listEvents() gives only the events visible on the site: a video of a hidden event waits until the event is shown
    const videos = all.filter((v) => !v.eventId || ctx.events[v.eventId]);
    const form = $('#filters');
    const params = new URLSearchParams(location.search);

    // Offer only the types and events that have videos. Values are set after the options are built,
    // so "Clear filters" (form.reset) goes back to "All", not to the filters in the link.
    const kinds = (ICF.VIDEO_KINDS || []).filter((k) => videos.some((v) => v.kind === k));
    const withVideos = events
      .filter((e) => videos.some((v) => v.eventId === e.id))
      .sort((a, b) => String(b.startsAt).localeCompare(String(a.startsAt)));
    form.elements.kind.innerHTML = String(html`<option value="">All types</option>${kinds.map((k) => html`<option value="${k}">${ui.label('video', k)}</option>`)}`);
    form.elements.event.innerHTML = String(html`<option value="">All events</option>${withVideos.map((e) => html`<option value="${e.id}">${e.title}</option>`)}`);
    form.elements.kind.value = kinds.includes(params.get('type')) ? params.get('type') : '';
    form.elements.event.value = withVideos.some((e) => e.id === params.get('event')) ? params.get('event') : '';
    // no search box; the type and event filters show only when there is something to choose between
    form.hidden = kinds.length < 2 && withVideos.length < 2;

    let playing = '';

    function syncUrl() {
      const next = new URLSearchParams();
      [['type', form.elements.kind.value], ['event', form.elements.event.value], ['v', playing]]
        .forEach(([k, v]) => v && next.set(k, v));
      history.replaceState(null, '', location.pathname + (next.toString() ? '?' + next : ''));
    }
    function apply() {
      const kind = form.elements.kind.value;
      const ev = form.elements.event.value;
      const rows = videos.filter((v) => (!kind || v.kind === kind) && (!ev || v.eventId === ev));
      $('#video-count').textContent = !videos.length ? '' : rows.length === 1 ? '1 video' : rows.length + ' videos';
      $('#video-results').innerHTML = String(rows.length
        ? html`<div class="video-grid">${rows.map((v) => ui.videoCard(v, ctx))}</div>`
        : videos.length
          ? ui.empty({ icon: 'search', title: 'No videos match these filters', text: 'Clear a filter or try a different name.', action: html`<button class="btn btn--ghost" type="button" data-clear>Clear filters</button>` })
          : ui.empty({
              icon: 'video',
              title: 'No fight videos yet',
              text: 'ICF adds full fights, highlights and interviews here after each event.',
              action: session && session.isAdmin
                ? html`<a class="btn btn--red" href="admin.html#videos">Add a video</a>`
                : html`<a class="btn btn--red" href="events.html">See upcoming events</a>`
            }));
      syncUrl();
    }
    function play(id) {
      const v = videos.find((x) => x.id === id);
      if (!v) return;
      playing = v.id;
      syncUrl();
      ui.playVideo(v, ctx, { onClose: () => { playing = ''; syncUrl(); } });
    }

    form.addEventListener('input', apply);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      apply();
    });
    $('#video-results').addEventListener('click', (e) => {
      if (e.target.closest('[data-clear]')) {
        form.reset();
        apply();
        return;
      }
      const card = e.target.closest('[data-video]');
      if (!card || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      play(card.dataset.video);
    });
    apply();
    if (params.get('v')) play(params.get('v'));
  };
})();
