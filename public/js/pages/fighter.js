/* Single fighter profile */
(function () {
  'use strict';
  const ICF = window.ICF;

  ICF.pages.fighter = async function ({ store, ui, session }) {
    const { html, $, fmt, icon, enc } = ui;
    const root = $('#fighter-root');
    const f = await store.getFighter(ui.param('id'));
    if (!f) {
      root.innerHTML = String(html`<section class="section"><div class="container narrow">${ui.empty({
        icon: 'user',
        title: "This athlete profile isn't available",
        text: 'It may not be verified yet, or the link is incomplete.',
        action: html`<a class="btn btn--red" href="fighters.html">See all athletes</a>`
      })}</div></section>`);
      return;
    }
    const name = ICF.util.fullName(f);
    ui.setTitle(name);

    const [bouts, videos] = await Promise.all([store.listFighterBouts(f.id), store.listVideos({ fighterId: f.id })]);
    const eventIds = Array.from(new Set(bouts.map((b) => b.eventId).concat(videos.map((v) => v.eventId)).filter(Boolean)));
    const events = {};
    (await Promise.all(eventIds.map((id) => store.getEvent(id)))).forEach((e) => e && (events[e.id] = e));
    const rows = bouts
      .filter((b) => events[b.eventId])
      .map((b) => {
        const side = b.red.fighterId === f.id ? 'red' : 'blue';
        const opp = side === 'red' ? b.blue : b.red;
        const ev = events[b.eventId];
        let outcome = 'upcoming';
        if (b.result) {
          if (b.result.winner === side) outcome = 'win';
          else if (b.result.winner === 'draw') outcome = 'draw';
          else if (b.result.winner === 'nc') outcome = 'nc';
          else outcome = 'loss';
        } else if (ui.isPast(ev)) outcome = 'pending';
        return { b, side, opp, ev, outcome };
      })
      .sort((x, y) => String(y.ev.startsAt).localeCompare(String(x.ev.startsAt)) || y.b.order - x.b.order);
    const icf = rows.reduce((acc, r) => {
      if (r.outcome === 'win') acc.w += 1;
      if (r.outcome === 'loss') acc.l += 1;
      if (r.outcome === 'draw') acc.d += 1;
      return acc;
    }, { w: 0, l: 0, d: 0 });
    const upcoming = rows.filter((r) => r.outcome === 'upcoming').reverse();
    const history = rows.filter((r) => r.outcome !== 'upcoming');
    const own = session && (session.uid === f.ownerUid || session.isAdmin);
    const OUT = { win: 'Win', loss: 'Loss', draw: 'Draw', nc: 'No contest', pending: 'Result pending' };
    const names = { [f.id]: name };
    bouts.forEach((b) => [b.red, b.blue].forEach((c) => c && c.fighterId && (names[c.fighterId] = c.name)));
    const vctx = { events, names };
    // like bouts, videos of a hidden event stay off the profile until the event is visible
    const shown = videos.filter((v) => !v.eventId || events[v.eventId]);
    const igUrl = f.instagram ? 'https://www.instagram.com/' + encodeURIComponent(f.instagram) + '/' : '';
    const stat = (k, v) => html`<div class="stat"><dt>${k}</dt><dd>${v || '—'}</dd></div>`;

    root.innerHTML = String(html`
      <section class="profile">
        <div class="profile__glow" aria-hidden="true"></div>
        <div class="container profile__grid">
          <div class="profile__photo" id="profile-photo">${ui.photo(f.thumb, name, 'neutral', 'photo--xl')}</div>
          <div class="profile__info">
            <p class="hero__tags">
              ${f.verified ? html`<span class="tag tag--verified">${icon('shield')}Verified by ICF</span>` : ''}
              ${f.sample ? ui.sampleTag() : ''}
            </p>
            ${f.nickname ? html`<p class="profile__nick">\u201c${f.nickname}\u201d</p>` : ''}
            <h1 class="profile__name"><span>${f.firstName}</span> <span>${f.lastName}</span></h1>
            <p class="profile__club">${f.clubName || 'Independent'}${f.city ? html`, ${f.city}` : ''}${f.state ? html`, ${f.state}` : ''}</p>
            <div class="record" aria-label="Professional and amateur record">
              <div class="record__cell record__cell--w"><span class="record__num num">${f.wins || 0}</span><span class="record__k">Wins</span></div>
              <div class="record__cell record__cell--l"><span class="record__num num">${f.losses || 0}</span><span class="record__k">Losses</span></div>
              <div class="record__cell"><span class="record__num num">${f.draws || 0}</span><span class="record__k">Draws</span></div>
            </div>
            <p class="profile__icf">ICF record <strong class="num">${icf.w}-${icf.l}-${icf.d}</strong></p>
            <dl class="stats">
              ${stat('Weight category', ui.fighterClass(f))}
              ${stat('Weight', fmt.kg(f.weightKg))}
              ${stat('Height', fmt.cm(f.heightCm))}
              ${stat('Reach', fmt.cm(f.reachCm))}
              ${stat('Stance', ui.label('stance', f.stance))}
              ${stat('Level', ui.label('level', f.level))}
              ${stat('Disciplines', (f.disciplines || []).join(', '))}
              ${stat('Division', f.gender === 'female' ? "Women's" : "Men's")}
            </dl>
            <div class="profile__links">
              ${igUrl ? html`<a class="btn btn--ghost btn--sm" href="${igUrl}" target="_blank" rel="noopener">${icon('instagram')}@${f.instagram}</a>` : ''}
              ${own ? html`<a class="btn btn--ghost btn--sm" href="dashboard.html">${icon('edit')}Edit in dashboard</a>` : ''}
            </div>
            ${own && !f.verified ? html`<p class="note">${icon('info')}Only you and ICF can see this profile until ICF verifies it.</p>` : ''}
          </div>
        </div>
      </section>

      ${upcoming.length ? html`<section class="section section--tight" aria-labelledby="next-bout">
        <div class="container">
          <h2 class="h3" id="next-bout">${upcoming.length > 1 ? 'Next bouts' : 'Next bout'}</h2>
          <div class="card-list">${upcoming.map((r) => html`<div class="next-bout"><h3 class="next-bout__title"><a class="link" href="event.html?id=${enc(r.ev.id)}#bouts">${r.ev.title}</a>, ${fmt.date(r.b.startsAt || r.ev.startsAt)}</h3>${ui.boutRow(r.b)}</div>`)}</div>
        </div>
      </section>` : ''}

      <section class="section section--tight" aria-labelledby="history">
        <div class="container">
          <h2 class="h3" id="history">ICF fight history</h2>
          ${history.length
            ? ui.table([
                { label: 'Date', cell: (r) => fmt.plain(r.b.startsAt || r.ev.startsAt) },
                { label: 'Event', cell: (r) => html`<a class="link" href="event.html?id=${enc(r.ev.id)}">${r.ev.title}</a>` },
                { label: 'Opponent', cell: (r) => (r.opp.fighterId ? html`<a class="link" href="fighter.html?id=${enc(r.opp.fighterId)}">${r.opp.name}</a>` : r.opp.name) },
                { label: 'Result', cell: (r) => html`<span class="outcome outcome--${r.outcome}">${OUT[r.outcome]}</span>` },
                { label: 'Method', cell: (r) => ui.resultText(r.b.result) || '—' }
              ], history)
            : html`<p class="muted">No ICF bouts yet.</p>`}
        </div>
      </section>

      ${shown.length ? html`<section class="section section--tight" aria-labelledby="videos">
        <div class="container">
          <h2 class="h3" id="videos">Videos</h2>
          <div class="video-grid">${shown.map((v) => ui.videoCard(v, vctx))}</div>
        </div>
      </section>` : ''}

      ${f.bio ? html`<section class="section section--tight" aria-labelledby="bio">
        <div class="container narrow prose"><h2 class="h3" id="bio">About ${f.firstName}</h2><p>${f.bio}</p></div>
      </section>` : ''}`);

    ui.bindVideos(root, shown, vctx);
    if (f.photoId) {
      const full = await store.getMedia(f.photoId);
      if (full) $('#profile-photo').innerHTML = String(ui.photo(full, name, 'neutral', 'photo--xl'));
    }
  };
})();
