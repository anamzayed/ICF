/* ICF admin panel */
(function () {
  'use strict';
  const ICF = window.ICF;

  ICF.pages.admin = async function ({ store, ui, session }) {
    if (!ui.requireLogin(session, 'admin.html')) return;
    const { html, $, $$, fmt, icon, enc, raw } = ui;
    const CFG = window.ICF_CONFIG || {};
    const root = $('#admin-root');
    const U = ICF.util;

    /* ----- access check ----- */
    if (!session.isAdmin) {
      const listed = (CFG.adminEmails || []).map((e) => e.toLowerCase()).includes(session.email);
      root.innerHTML = String(listed && !session.emailVerified
        ? html`<div class="container narrow">${ui.empty({
            icon: 'mail',
            title: 'Confirm your email to open the admin panel',
            text: html`We sent a confirmation link to <strong>${session.email}</strong>. Open it, then come back here.`,
            action: html`<button class="btn btn--ghost" type="button" data-resend>Send the link again</button><button class="btn btn--red" type="button" data-check>I've confirmed it</button>`
          })}</div>`
        : html`<div class="container narrow">${ui.empty({
            icon: 'shield',
            title: "You don't have access to the admin panel",
            text: 'The admin panel is for ICF staff. If you should have access, ask ICF to add your email as an admin.',
            action: html`<a class="btn btn--red" href="dashboard.html">Go to your dashboard</a>`
          })}</div>`);
      const resend = $('[data-resend]', root);
      if (resend) resend.addEventListener('click', async () => {
        try {
          await store.sendVerification();
          ui.toast('Confirmation email sent.');
        } catch (e) {
          ui.toast(ui.errorText(e), 'error');
        }
      });
      const check = $('[data-check]', root);
      if (check) check.addEventListener('click', async () => {
        const s = await store.reloadUser();
        if (s && s.isAdmin) location.reload();
        else ui.toast("Not confirmed yet. Open the link in the email first.", 'error');
      });
      return;
    }

    /* ----- data cache ----- */
    const cache = {};
    const loaders = {
      events: () => store.listEvents({ scope: 'all' }),
      fighters: () => store.listFighters({ scope: 'all' }),
      clubs: () => store.listClubs({ scope: 'all' }),
      regs: () => store.listRegistrations({ scope: 'all' }),
      tickets: () => store.listBookings({ scope: 'all' }),
      messages: () => store.listMessages(),
      videos: () => store.listVideos(),
      products: () => store.listProducts({ scope: 'all' }),
      orders: () => store.listOrders()
    };
    const get = async (k) => (cache[k] = cache[k] || (await loaders[k]()));
    const drop = (...keys) => keys.forEach((k) => delete cache[k]);
    const evById = (events, id) => events.find((e) => e.id === id);

    const TABS = [
      ['overview', 'Overview', 'grid'], ['events', 'Events', 'calendar'], ['videos', 'Videos', 'video'],
      ['registrations', 'Event registrations', 'users'], ['fighters', 'Fighters', 'user'], ['clubs', 'Clubs', 'shield'],
      ['tickets', 'Tickets', 'ticket'], ['shop', 'Shop', 'bag'], ['orders', 'Shop orders', 'box'],
      ['messages', 'Messages', 'inbox'], ['settings', 'Settings', 'settings']
    ];
    let active = TABS.some((t) => t[0] === location.hash.slice(1)) ? location.hash.slice(1) : 'overview';
    const view = { cardEvent: '', regStatus: '', fStatus: '', fQuery: '', tEvent: '', tStatus: '', tQuery: '', oStatus: 'new' };

    root.innerHTML = String(html`
      <header class="dash-head">
        <div><p class="dash-head__role">ICF admin${store.mode === 'demo' ? ' (preview)' : ''}</p><h1 class="h2">Admin panel</h1></div>
        <div class="dash-head__actions"><a class="btn btn--ghost" href="index.html">${icon('eye')}View site</a></div>
      </header>
      <div class="dash dash--admin">
        <nav class="dash__nav" aria-label="Admin sections">
          ${TABS.map(([id, text, ic]) => html`<a class="dash__tab" href="#${id}" data-tab="${id}" ${id === active ? raw('aria-current="page"') : ''}>${icon(ic)}<span>${text}</span><span class="dash__badge" data-badge="${id}" hidden></span></a>`)}
        </nav>
        <div class="dash__panel" id="admin-panel" tabindex="-1"></div>
      </div>`);
    const panel = $('#admin-panel');
    $$('.dash__tab', root).forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault();
      show(a.dataset.tab);
    }));

    async function show(id) {
      active = id;
      $$('.dash__tab', root).forEach((a) => (a.dataset.tab === id ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
      ui.tabStrip($('.dash__nav', root));
      history.replaceState(null, '', '#' + id);
      panel.onclick = null;
      panel.onchange = null;
      panel.oninput = null;
      panel.innerHTML = String(ui.skeleton(4, 'skeleton--row'));
      try {
        await PANELS[id]();
      } catch (e) {
        console.error(e);
        panel.innerHTML = String(ui.empty({ icon: 'alert', title: "This section couldn't load", text: ui.errorText(e) }));
      }
      badges();
    }
    const rerender = () => show(active);

    async function badges() {
      try {
        const [regs, fighters, tickets, messages, orders] = await Promise.all([get('regs'), get('fighters'), get('tickets'), get('messages'), get('orders')]);
        const counts = {
          registrations: regs.filter((r) => r.status === 'pending').length,
          fighters: fighters.filter((f) => !f.verified).length,
          tickets: tickets.filter((t) => t.status === 'pending' && t.utr).length,
          messages: messages.filter((m) => !m.read).length,
          orders: orders.filter((o) => o.status === 'new').length
        };
        $$('[data-badge]', root).forEach((b) => {
          const n = counts[b.dataset.badge] || 0;
          b.hidden = !n;
          b.textContent = n;
        });
      } catch (e) { /* badges are optional */ }
    }

    /* ----- shared bits ----- */
    const head = (title, text, side) => html`<div class="panel-head"><div><h2 class="h3">${title}</h2>${text ? html`<p class="muted">${text}</p>` : ''}</div>${side ? html`<div class="panel-head__side">${side}</div>` : ''}</div>`;
    const sel = (name, options, value, labelText) => html`<label class="mini-field"><span>${labelText}</span><select name="${name}">${options.map(([v, l]) => html`<option value="${v}" ${String(v) === String(value) ? raw('selected') : ''}>${l}</option>`)}</select></label>`;
    async function act(btn, fn, okText) {
      ui.setBusy(btn, true);
      try {
        await fn();
        if (okText) ui.toast(okText);
        await rerender();
      } catch (e) {
        ui.toast(ui.errorText(e), 'error');
        ui.setBusy(btn, false);
      }
    }
    // The buyer's WhatsApp chat, with no text. Numbers without a country code are Indian.
    function waChat(t) {
      let n = String(t.phone || '').replace(/\D/g, '').replace(/^0+/, '');
      if (n.length === 10) n = '91' + n;
      return n.length < 11 ? '' : 'https://wa.me/' + n;
    }
    // WhatsApp doesn't let a website attach a file to a chat. So: a computer saves the PDF and opens the chat to
    // attach it in; a phone can also hand the PDF straight to WhatsApp from its share menu.
    async function sendTicket(t) {
      const file = await ICF.ticketPdf(t);
      const url = URL.createObjectURL(file);
      const chat = waChat(t);
      const canShare = matchMedia('(pointer: coarse)').matches && !!navigator.canShare && navigator.canShare({ files: [file] });
      const dlg = ui.dialog({
        title: 'Send ticket to ' + t.name,
        body: html`${canShare ? html`<p class="modal__text">Press <strong>Share PDF</strong>, choose WhatsApp, then pick ${t.name} (${t.phone}).</p>
            <div class="form-actions form-actions--start"><button class="btn btn--red" type="button" data-share>${icon('whatsapp')}Share PDF</button></div>
            <p class="modal__text">Not in your contacts? Save the PDF, open the chat, then attach it with the paperclip.</p>`
          : html`<p class="modal__text"><strong>${file.name}</strong> is saved in your Downloads folder.</p>
            <ol class="steps-mini"><li>Open the chat with ${t.name} (${t.phone}).</li><li>Drag the PDF into the chat, or attach it as a document.</li><li>Press send.</li></ol>`}
          <div class="form-actions form-actions--start">
            <a class="btn btn--ghost" href="${url}" download="${file.name}" data-save>${canShare ? 'Save PDF' : 'Save again'}</a>
            ${chat ? html`<a class="btn ${canShare ? 'btn--ghost' : 'btn--red'}" href="${chat}" target="_blank" rel="noopener">${icon('whatsapp')}Open chat</a>` : ''}
          </div>
          ${chat ? '' : html`<p class="note note--warn">${icon('info')}The buyer's phone number isn't complete, so the chat can't be opened from here.</p>`}`,
        onClose: () => setTimeout(() => URL.revokeObjectURL(url), 60000)
      });
      const share = $('[data-share]', dlg);
      if (share) share.addEventListener('click', () => navigator.share({ files: [file] }).catch((e) => { if (e.name !== 'AbortError') ui.toast('Sharing didn\u2019t work. Save the PDF and attach it in the chat.', 'error'); }));
      else $('[data-save]', dlg).click();
    }
    async function privateDetails(f) {
      const p = await store.getFighterPrivate(f.id).catch(() => ({}));
      const age = ui.ageFrom(p.dob);
      const minor = age != null && age < 18;
      const missing = html`<span class="pill pill--rejected">Missing</span>`;
      const row = (k, v) => html`<div class="facts__row"><dt>${k}</dt><dd>${v || '—'}</dd></div>`;
      // The same details, in the same order, as the form fighters and clubs fill in (js/forms.js)
      return html`<div class="detail-grid">
        <div class="detail-grid__photo">${ui.photo(f.thumb, U.fullName(f), 'neutral', 'photo--lg')}</div>
        <dl class="facts facts--compact">
          ${row('Name', U.fullName(f))}
          ${row('Division', f.gender === 'female' ? "Women's" : "Men's")}
          ${row('Date of birth', p.dob ? fmt.plain(p.dob) + (age != null ? ' (age ' + age + ')' : '') : '')}
          ${row('Weight', f.weightKg ? fmt.kg(f.weightKg) : '')}
          ${row('Mobile number', p.phone ? html`<a class="link" href="tel:${p.phone.replace(/[^\d+]/g, '')}">${p.phone}</a>` : '')}
          ${row('District', f.city)}
          ${row('State', f.state)}
          ${row('Club or team', f.clubName || 'Independent')}
          ${f.clubId ? '' : row('Coach', f.coach)}
          ${row('Parent name', p.guardianName || (minor ? missing : ''))}
          ${row('Parent number', p.guardianPhone ? html`<a class="link" href="tel:${p.guardianPhone.replace(/[^\d+]/g, '')}">${p.guardianPhone}</a>` : minor ? missing : '')}
        </dl>
      </div>`;
    }

    /* =================== panels =================== */
    const PANELS = {
      /* ---------- overview ---------- */
      async overview() {
        const [events, regs, fighters, tickets, messages] = await Promise.all([get('events'), get('regs'), get('fighters'), get('tickets'), get('messages')]);
        const upcoming = events.filter((e) => e.status === 'upcoming' && !ui.isPast(e));
        const next = upcoming[0];
        const confirmed = tickets.filter((t) => t.status === 'confirmed');
        const tiles = [
          ['registrations', 'Event registrations to review', regs.filter((r) => r.status === 'pending').length],
          ['fighters', 'Fighter profiles to verify', fighters.filter((f) => !f.verified).length],
          ['tickets', 'Payments to check', tickets.filter((t) => t.status === 'pending' && t.utr).length],
          ['messages', 'Unread messages', messages.filter((m) => !m.read).length]
        ];
        const nextTickets = next ? confirmed.filter((t) => t.eventId === next.id) : [];
        panel.innerHTML = String(html`
          ${head('Overview', 'What needs your attention.')}
          <div class="tiles">
            ${tiles.map(([tab, text, n]) => html`<button class="tile ${n ? 'tile--hot' : ''}" type="button" data-go="${tab}"><span class="tile__num num">${n}</span><span class="tile__label">${text}</span></button>`)}
            <div class="tile tile--static"><span class="tile__num num">${fmt.money(confirmed.reduce((s, t) => s + (t.total || 0), 0))}</span><span class="tile__label">Confirmed ticket sales, all events</span></div>
          </div>
          ${next ? html`<div class="panel panel--quiet overview-next">
            <div><p class="muted">Next event</p><h3 class="h3">${next.title}</h3><p class="muted">${fmt.dateTime(next.startsAt)}</p></div>
            <dl class="facts facts--compact">
              <div class="facts__row"><dt>Event registrations</dt><dd>${regs.filter((r) => r.eventId === next.id && r.status !== 'withdrawn').length}</dd></div>
              <div class="facts__row"><dt>Tickets confirmed</dt><dd>${nextTickets.reduce((s, t) => s + t.qty, 0)} (${fmt.money(nextTickets.reduce((s, t) => s + t.total, 0))})</dd></div>
              <div class="facts__row"><dt>Visible on site</dt><dd>${next.published ? 'Yes' : 'No, hidden'}</dd></div>
            </dl>
            <div class="overview-next__actions"><a class="btn btn--ghost btn--sm" href="event.html?id=${enc(next.id)}">View event page</a></div>
          </div>` : ''}
          ${!events.length ? html`<div class="panel panel--quiet">
            <h3 class="h3">Getting started</h3>
            <ol class="steps-mini">
              <li>In <button class="link link--btn" type="button" data-go="settings">Settings</button>, add the UPI ID that receives ticket payments, and your phone or WhatsApp number.</li>
              <li>In <button class="link link--btn" type="button" data-go="events">Events</button>, create your first event. Turn on registration and tickets when you're ready.</li>
              <li>Share the site link on Instagram so fighters and clubs can create accounts.</li>
              <li>Verify fighter profiles, then review event registrations.</li>
            </ol>
          </div>` : ''}`);
        panel.onclick = (e) => {
          const go = e.target.closest('[data-go]');
          if (go) show(go.dataset.go);
        };
      },

      /* ---------- events ---------- */
      async events() {
        const [events, regs, tickets] = await Promise.all([get('events'), get('regs'), get('tickets')]);
        const rows = events.slice().sort((a, b) => String(b.startsAt).localeCompare(String(a.startsAt)));
        // The live database starts empty: offer the events that come with the website files (js/content.js).
        const HIDE_EV = 'icf.admin.hiddenSiteEvents';
        let hiddenEv = [];
        try { hiddenEv = JSON.parse(localStorage.getItem(HIDE_EV) || '[]'); } catch (err) { hiddenEv = []; }
        const siteEv = store.mode === 'live' ? U.missingSiteEvents(events).filter((c) => !hiddenEv.includes(c.id)) : [];
        panel.innerHTML = String(html`
          ${head('Events', 'Create events, open registration and put tickets on sale.', html`<button class="btn btn--red" type="button" data-new>${icon('plus')}New event</button>`)}
          ${siteEv.length ? html`<div class="status" id="site-events"><span class="status__icon">${icon('calendar')}</span>
            <div><h3 class="status__title">${siteEv.length === 1 ? '1 event came' : siteEv.length + ' events came'} with the website files</h3>
              <p>Not on the live site yet. Check the ticket price after adding it.</p>
              <ul class="status__list">${siteEv.map((c) => html`<li>${c.title}</li>`)}</ul>
              <div class="status__actions"><button class="btn btn--red btn--sm" type="button" data-addsiteev>${siteEv.length === 1 ? 'Add the event' : 'Add ' + siteEv.length + ' events'}</button><button class="btn btn--ghost btn--sm" type="button" data-hidesiteev>Hide</button></div>
            </div></div>` : ''}
          ${rows.length
            ? ui.table([
                { label: 'Event', cell: (e) => html`<strong>${e.title}</strong>${e.sample ? ui.sampleTag() : ''}<span class="cell-note">${fmt.dateTime(e.startsAt)}</span>` },
                { label: 'Status', cell: (e) => html`${ui.pill('event', e.status, e.status === 'upcoming' ? 'pill--blue' : '')}${e.published ? '' : html`<span class="pill pill--muted">Hidden</span>`}` },
                { label: 'Registration', cell: (e) => html`${ui.registrationOpenNow(e) ? html`<span class="pill pill--approved">Open</span>` : html`<span class="pill pill--muted">Closed</span>`}<span class="cell-note">${regs.filter((r) => r.eventId === e.id && r.status !== 'withdrawn').length} registered</span>` },
                { label: 'Tickets', cell: (e) => html`${ui.ticketsOpenNow(e) ? html`<span class="pill pill--approved">On sale</span>` : html`<span class="pill pill--muted">Off</span>`}<span class="cell-note">${tickets.filter((t) => t.eventId === e.id && t.status === 'confirmed').reduce((s, t) => s + t.qty, 0)} confirmed</span>` },
                { label: '', cls: 'cell-actions', cell: (e) => html`<button class="icon-btn" type="button" data-edit="${e.id}" aria-label="Edit ${e.title}">${icon('edit')}</button>
                    <button class="icon-btn icon-btn--danger" type="button" data-del="${e.id}" aria-label="Delete ${e.title}">${icon('trash')}</button>` }
              ], rows)
            : ui.empty({ icon: 'calendar', title: 'No events yet', text: 'Create your first event. You can keep it hidden until it is ready.' })}`);
        panel.onclick = async (e) => {
          const addEv = e.target.closest('[data-addsiteev]');
          if (addEv) return act(addEv, async () => { await store.addSiteEvents(siteEv.map((c) => c.id)); drop('events'); }, siteEv.length === 1 ? 'Event added.' : siteEv.length + ' events added.');
          if (e.target.closest('[data-hidesiteev]')) {
            try { localStorage.setItem(HIDE_EV, JSON.stringify(hiddenEv.concat(siteEv.map((c) => c.id)))); } catch (err) { /* private mode: it shows again next time */ }
            return rerender();
          }
          if (e.target.closest('[data-new]')) return eventDialog(null);
          const ed = e.target.closest('[data-edit]');
          if (ed) return eventDialog(evById(events, ed.dataset.edit));
          const del = e.target.closest('[data-del]');
          if (del) {
            const ev = evById(events, del.dataset.del);
            const ok = await ui.confirmBox('Delete "' + ev.title + '" with its bouts and videos? The videos stay on YouTube. Ticket bookings and registrations stay on record. This cannot be undone.', { title: 'Delete event', confirmText: 'Delete event', danger: true });
            if (!ok) return;
            await act(del, async () => {
              await store.deleteEvent(ev.id);
              drop('events', 'videos');
            }, 'Event deleted.');
          }
        };
      },

      /* ---------- fight cards ----------
         Not in the menu: ICF removed this tab. To bring it back, add ['card', 'Fight cards', 'bolt'] to TABS. */
      async card() {
        const events = await get('events');
        if (!events.length) {
          panel.innerHTML = String(html`${head('Fight cards')}${ui.empty({ icon: 'calendar', title: 'Create an event first', text: 'Fight cards belong to an event.', action: html`<button class="btn btn--red" type="button" data-go="events">Go to events</button>` })}`);
          panel.onclick = (e) => e.target.closest('[data-go]') && show('events');
          return;
        }
        const ordered = events.filter((e) => !ui.isPast(e)).concat(events.filter((e) => ui.isPast(e)).reverse());
        if (!evById(events, view.cardEvent)) view.cardEvent = ordered[0].id;
        const ev = evById(events, view.cardEvent);
        const [bouts, regs] = await Promise.all([store.listBouts(ev.id), get('regs')]);
        const evRegs = regs.filter((r) => r.eventId === ev.id);
        const waiting = evRegs.filter((r) => r.status === 'approved');
        panel.innerHTML = String(html`
          ${head('Fight cards', 'Build the card from approved registrations. Red corner on the left, blue on the right.', html`<button class="btn btn--red" type="button" data-add>${icon('plus')}Add bout</button>`)}
          <div class="filters filters--inline">${sel('cardEvent', ordered.map((e) => [e.id, e.title + ' (' + fmt.plain(e.startsAt) + ')']), ev.id, 'Event')}</div>
          <div class="card-admin">
            <div class="card-admin__main">
              ${bouts.length
                ? html`<div class="card-list">${ui.fightCard(bouts, {
                    showSample: false,
                    actions: (b) => html`<span class="bout__admin">
                      <button class="icon-btn" type="button" data-up="${b.id}" aria-label="Move up">${icon('up')}</button>
                      <button class="icon-btn" type="button" data-down="${b.id}" aria-label="Move down">${icon('down')}</button>
                      <button class="icon-btn" type="button" data-bout="${b.id}" aria-label="Edit bout or add result">${icon('edit')}</button>
                      <button class="icon-btn" type="button" data-boutvideo="${b.id}" aria-label="Add a video of this bout">${icon('video')}</button>
                      <button class="icon-btn icon-btn--danger" type="button" data-unbout="${b.id}" aria-label="Delete bout">${icon('trash')}</button>
                    </span>`
                  })}</div>`
                : ui.empty({ icon: 'bolt', title: 'No bouts on this card yet', text: 'Add a bout and pick a fighter for each corner.' })}
            </div>
            <aside class="panel panel--quiet card-admin__side">
              <h3 class="h3">Approved, waiting for a bout</h3>
              ${waiting.length
                ? html`<ul class="wait-list">${waiting.map((r) => html`<li><strong>${r.fighterName}</strong><span class="muted">${ui.className(r.weightClass)}, ${r.discipline}${r.weightKg ? ', ' + r.weightKg + ' kg' : ''}</span></li>`)}</ul>`
                : html`<p class="muted">Nobody is waiting. Approve them in the Event registrations tab.</p>`}
            </aside>
          </div>`);
        panel.onchange = (e) => {
          if (e.target.name === 'cardEvent') {
            view.cardEvent = e.target.value;
            rerender();
          }
        };
        const sorted = bouts.slice().sort((a, b) => (a.order || 0) - (b.order || 0));
        panel.onclick = async (e) => {
          if (e.target.closest('[data-add]')) return boutDialog(ev, null, bouts.length);
          const ed = e.target.closest('[data-bout]');
          if (ed) return boutDialog(ev, bouts.find((b) => b.id === ed.dataset.bout), bouts.length);
          const bv = e.target.closest('[data-boutvideo]');
          if (bv) return videoDialog(null, { kind: 'fight', eventId: ev.id, boutId: bv.dataset.boutvideo });
          const del = e.target.closest('[data-unbout]');
          if (del) {
            const ok = await ui.confirmBox('Remove this bout from the card? Both fighters\u2019 registrations go back to Approved.', { title: 'Delete bout', confirmText: 'Delete bout', danger: true });
            if (ok) await act(del, async () => {
              await store.deleteBout(del.dataset.unbout);
              drop('regs', 'videos');
            }, 'Bout deleted.');
            return;
          }
          const mv = e.target.closest('[data-up],[data-down]');
          if (mv) {
            const id = mv.dataset.up || mv.dataset.down;
            const i = sorted.findIndex((b) => b.id === id);
            const j = mv.dataset.up ? i - 1 : i + 1;
            if (j < 0 || j >= sorted.length) return;
            const a = sorted[i];
            const b = sorted[j];
            await act(mv, async () => {
              const reorder = sorted.map((x, k) => (x === a ? b : x === b ? a : x));
              for (let k = 0; k < reorder.length; k++) {
                if ((reorder[k].order || 0) !== k + 1) await store.saveBout(reorder[k].id, Object.assign({}, reorder[k], { order: k + 1 }));
              }
            });
          }
        };
      },

      /* ---------- videos ---------- */
      async videos() {
        const [videos, events, fighters] = await Promise.all([get('videos'), get('events'), get('fighters')]);
        const evMap = Object.fromEntries(events.map((e) => [e.id, e]));
        const names = Object.fromEntries(fighters.map((f) => [f.id, U.fullName(f)]));
        // The live database starts empty: offer the videos that come with the website files (js/content.js).
        // Preview mode adds them by itself. "Hide" is remembered in this browser.
        const HIDE = 'icf.admin.hiddenSiteVideos';
        let hidden = [];
        try { hidden = JSON.parse(localStorage.getItem(HIDE) || '[]'); } catch (err) { hidden = []; }
        const siteNew = store.mode === 'live' ? U.missingSiteVideos(videos).filter((c) => !hidden.includes(c.youtubeId)) : [];
        const n = siteNew.length;
        panel.innerHTML = String(html`
          ${head('Videos', 'Fight videos from YouTube. They show on the Fight videos page, on their event page and on the athletes\u2019 profiles.', html`<button class="btn btn--red" type="button" data-new>${icon('plus')}Add video</button>`)}
          ${n ? html`<div class="status" id="site-videos"><span class="status__icon">${icon('video')}</span>
            <div><h3 class="status__title">${n === 1 ? '1 video came' : n + ' videos came'} with the website files</h3>
              <p>${n === 1 ? 'It isn\u2019t' : 'They aren\u2019t'} on the live site yet:</p>
              <ul class="status__list">${siteNew.map((c) => html`<li>${c.title}</li>`)}</ul>
              <div class="status__actions"><button class="btn btn--red btn--sm" type="button" data-addsite>${n === 1 ? 'Add the video' : 'Add ' + n + ' videos'}</button><button class="btn btn--ghost btn--sm" type="button" data-hidesite>Hide</button></div>
            </div></div>` : ''}
          ${videos.length
            ? ui.table([
                { label: 'Video', cell: (v) => html`<span class="vrow"><span class="vthumb">${ui.videoCover(v)}</span><span class="vrow__text"><strong>${v.title}</strong>${v.sample ? ui.sampleTag() : ''}<span class="cell-note">${ui.label('video', v.kind)}</span></span></span>` },
                { label: 'Event', cell: (v) => {
                  const ev = evMap[v.eventId];
                  if (!ev) return html`<span class="muted">Not linked</span>`;
                  return html`${ev.title}${ev.published ? '' : html` <span class="pill pill--muted">Hidden</span>`}<span class="cell-note">${fmt.plain(ev.startsAt)}</span>${ev.published ? '' : html`<span class="cell-note">Shows on the site once the event is visible</span>`}`;
                } },
                { label: 'Athletes', cell: (v) => (v.fighterIds || []).map((id) => names[id]).filter(Boolean).join(' vs ') || html`<span class="muted">None</span>` },
                { label: '', cls: 'cell-actions', cell: (v) => html`<button class="btn btn--ghost btn--sm" type="button" data-play="${v.id}">${icon('play')}Play</button>
                    <button class="icon-btn" type="button" data-edit="${v.id}" aria-label="Edit ${v.title}">${icon('edit')}</button>
                    <button class="icon-btn icon-btn--danger" type="button" data-del="${v.id}" aria-label="Remove ${v.title}">${icon('trash')}</button>` }
              ], videos)
            : ui.empty({ icon: 'video', title: 'No videos yet', text: 'Upload the video to YouTube as Public or Unlisted, then add its link here.' })}`);
        panel.onclick = async (e) => {
          if (e.target.closest('[data-new]')) return videoDialog(null);
          const addSite = e.target.closest('[data-addsite]');
          if (addSite) return act(addSite, async () => { await store.addSiteVideos(siteNew.map((c) => c.youtubeId)); drop('videos'); }, (n === 1 ? 'Video' : n + ' videos') + ' added to the Fight videos page.');
          if (e.target.closest('[data-hidesite]')) {
            try { localStorage.setItem(HIDE, JSON.stringify(hidden.concat(siteNew.map((c) => c.youtubeId)))); } catch (err) { /* private mode: it shows again next time */ }
            return rerender();
          }
          const pl = e.target.closest('[data-play]');
          if (pl) return ui.playVideo(videos.find((v) => v.id === pl.dataset.play), { events: evMap, names });
          const ed = e.target.closest('[data-edit]');
          if (ed) return videoDialog(videos.find((v) => v.id === ed.dataset.edit));
          const del = e.target.closest('[data-del]');
          if (del) {
            const v = videos.find((x) => x.id === del.dataset.del);
            const ok = await ui.confirmBox('Remove "' + v.title + '" from the site? It stays on YouTube.', { title: 'Remove video', confirmText: 'Remove video', danger: true });
            if (ok) await act(del, async () => { await store.deleteVideo(v.id); drop('videos'); }, 'Video removed.');
          }
        };
      },

      /* ---------- registrations ---------- */
      async registrations() {
        const [regs, fighters] = await Promise.all([get('regs'), get('fighters')]);
        // Two statuses only: approved (a fighter with a bout, "matched", counts as approved) and declined.
        // Undecided ones show the Approve and Decline buttons. Ones the fighter withdrew are left out.
        const active = regs.filter((r) => r.status !== 'withdrawn');
        const rows = active.filter((r) => !view.regStatus || (r.status === 'matched' ? 'approved' : r.status) === view.regStatus)
          .sort((a, b) => (b.status === 'pending') - (a.status === 'pending')); // needs review first, then newest
        panel.innerHTML = String(html`
          ${head('Event registrations', 'Approve or decline fighters who registered for an event.')}
          <div class="filters filters--inline">
            ${sel('regStatus', [['', 'All'], ['approved', 'Approved'], ['rejected', 'Declined']], view.regStatus, 'Status')}
          </div>
          ${rows.length
            ? ui.table([
                { label: 'Fighter', cell: (r) => html`<strong>${r.fighterName}</strong>${r.sample ? ui.sampleTag() : ''}<span class="cell-note">${r.clubName || 'Independent'}</span>` },
                { label: 'Event', cell: (r) => r.eventTitle },
                { label: 'Class', cell: (r) => html`${ui.className(r.weightClass)}<span class="cell-note">${r.discipline}, ${ui.label('level', r.level)}</span>` },
                { label: 'Sent', cell: (r) => fmt.stamp(r.createdAt) },
                { label: 'Status', cell: (r) => (r.status === 'pending' ? html`<span class="muted">Not decided</span>` : ui.pill('reg', r.status)) },
                { label: '', cls: 'cell-actions', cell: (r) => html`
                    ${r.status === 'pending' ? html`<button class="btn btn--ghost btn--sm" type="button" data-set="approved" data-id="${r.id}">Approve</button>` : ''}
                    ${r.status === 'pending' ? html`<button class="btn btn--ghost btn--sm" type="button" data-set="rejected" data-id="${r.id}">Decline</button>` : ''}
                    <button class="icon-btn" type="button" data-view="${r.id}" aria-label="Details">${icon('eye')}</button>
                    <button class="icon-btn icon-btn--danger" type="button" data-del="${r.id}" aria-label="Delete">${icon('trash')}</button>` }
              ], rows)
            : ui.empty({ icon: 'users', title: active.length ? 'No registrations match' : 'No registrations yet', text: !active.length ? 'New registrations from fighters and clubs appear here.' : 'Try another status.' })}`);
        panel.onchange = (e) => {
          if (e.target.name in view) {
            view[e.target.name] = e.target.value;
            rerender();
          }
        };
        panel.onclick = async (e) => {
          const set = e.target.closest('[data-set]');
          if (set) {
            let note;
            if (set.dataset.set === 'rejected') {
              note = await askNote('Decline registration', 'Optional: tell the fighter why (they will see this).');
              if (note === null) return;
            }
            return act(set, async () => {
              await store.updateRegistration(set.dataset.id, note ? { status: set.dataset.set, adminNote: note } : { status: set.dataset.set });
              drop('regs');
            }, set.dataset.set === 'approved' ? 'Registration approved.' : 'Registration declined.');
          }
          const del = e.target.closest('[data-del]');
          if (del) {
            const r = regs.find((x) => x.id === del.dataset.del);
            const ok = await ui.confirmBox('Delete the registration of ' + r.fighterName + ' for ' + r.eventTitle + '? The fighter\'s profile stays.' + (r.status === 'matched' ? ' Their bout stays on record.' : '') + ' This cannot be undone.', { title: 'Delete registration', confirmText: 'Delete', danger: true });
            if (ok) await act(del, async () => { await store.deleteRegistration(r.id); drop('regs'); }, 'Registration deleted.');
            return;
          }
          const v = e.target.closest('[data-view]');
          if (v) {
            const r = regs.find((x) => x.id === v.dataset.view);
            const f = fighters.find((x) => x.id === r.fighterId);
            ui.dialog({
              title: r.fighterName,
              wide: true,
              body: html`<p class="muted">${r.eventTitle}: ${ui.className(r.weightClass)}, ${r.discipline}, entered at ${r.weightKg || '?'} kg, ${ui.label('level', r.level)}. Status: ${ui.label('reg', r.status)}.</p>
                ${r.notes ? html`<div class="note">${icon('info')}<span><strong>Fighter's note:</strong> ${r.notes}</span></div>` : ''}
                ${f ? await privateDetails(f) : html`<p class="muted">This fighter profile has been deleted.</p>`}`
            });
          }
        };
      },

      /* ---------- fighters ---------- */
      async fighters() {
        const fighters = await get('fighters');
        const q = view.fQuery.toLowerCase();
        const rows = fighters
          .filter((f) => (view.fStatus === 'unverified' ? !f.verified : view.fStatus === 'verified' ? f.verified : true))
          .filter((f) => !q || [U.fullName(f), f.nickname, f.clubName, f.city].join(' ').toLowerCase().includes(q))
          .sort((a, b) => (a.verified === b.verified ? (b.createdAt || 0) - (a.createdAt || 0) : a.verified ? 1 : -1));
        panel.innerHTML = String(html`
          ${head('Fighters', 'Verify profiles to show them on the public roster. Featured fighters appear on the home page.')}
          <div class="filters filters--inline">
            <label class="mini-field mini-field--grow"><span>Search</span><input type="search" name="fQuery" value="${view.fQuery}" placeholder="Name, club or city"></label>
            ${sel('fStatus', [['', 'All'], ['unverified', 'Awaiting verification'], ['verified', 'Verified']], view.fStatus, 'Status')}
          </div>
          ${rows.length
            ? ui.table([
                { label: 'Fighter', cell: (f) => html`<span class="cell-person">${ui.photo(f.thumb, U.fullName(f), 'neutral', 'photo--xs')}<span><strong>${U.fullName(f)}</strong>${f.sample ? ui.sampleTag() : ''}<span class="cell-note">${f.clubName || 'Independent'}</span></span></span>` },
                { label: 'Class', cell: (f) => html`${(ui.classFor(f.weightKg) || {}).name || '—'}<span class="cell-note">${fmt.kg(f.weightKg)}</span>` },
                { label: 'Record', cell: (f) => html`<span class="num">${U.recordText(f)}</span><span class="cell-note">${ui.label('level', f.level)}</span>` },
                { label: 'Status', cell: (f) => html`${f.verified ? html`<span class="tag tag--verified">${icon('shield')}Verified</span>` : html`<span class="pill pill--pending">Awaiting</span>`}${f.featured ? html`<span class="tag tag--gold">${icon('star')}Featured</span>` : ''}` },
                { label: '', cls: 'cell-actions', cell: (f) => html`
                    <button class="btn btn--ghost btn--sm" type="button" data-verify="${f.id}">${f.verified ? 'Hide' : 'Verify'}</button>
                    <button class="icon-btn" type="button" data-feature="${f.id}" aria-label="${f.featured ? 'Remove from home page' : 'Feature on home page'}" aria-pressed="${f.featured ? 'true' : 'false'}">${icon('star')}</button>
                    <button class="icon-btn" type="button" data-view="${f.id}" aria-label="Details">${icon('eye')}</button>
                    <button class="icon-btn" type="button" data-edit="${f.id}" aria-label="Edit">${icon('edit')}</button>
                    <button class="icon-btn icon-btn--danger" type="button" data-del="${f.id}" aria-label="Delete">${icon('trash')}</button>` }
              ], rows)
            : ui.empty({ icon: 'user', title: 'No fighters match', text: view.fStatus === 'unverified' ? 'Every fighter profile is verified.' : 'Fighters appear here when they create a profile.' })}`);
        let t;
        panel.oninput = (e) => {
          if (e.target.name !== 'fQuery') return;
          clearTimeout(t);
          t = setTimeout(async () => {
            view.fQuery = e.target.value;
            await rerender();
            const s = $('input[name=fQuery]', panel);
            if (s) {
              s.focus();
              s.setSelectionRange(s.value.length, s.value.length);
            }
          }, 300);
        };
        panel.onchange = (e) => {
          if (e.target.name === 'fStatus') {
            view.fStatus = e.target.value;
            rerender();
          }
        };
        panel.onclick = async (e) => {
          const find = (attr) => {
            const b = e.target.closest('[' + attr + ']');
            return b ? [b, fighters.find((f) => f.id === b.getAttribute(attr))] : [null, null];
          };
          let [b, f] = find('data-verify');
          if (b) return act(b, async () => { await store.setFighterFlags(f.id, { verified: !f.verified }); drop('fighters'); }, f.verified ? 'Profile hidden from the public roster.' : 'Verified. The profile is now public.');
          [b, f] = find('data-feature');
          if (b) return act(b, async () => { await store.setFighterFlags(f.id, { featured: !f.featured }); drop('fighters'); }, f.featured ? 'Removed from the home page.' : 'Featured on the home page.');
          [b, f] = find('data-view');
          if (b) return ui.dialog({ title: U.fullName(f), wide: true, body: await privateDetails(f) });
          [b, f] = find('data-edit');
          if (b) return fighterDialog(f);
          [b, f] = find('data-del');
          if (b) {
            const ok = await ui.confirmBox('Delete the profile of ' + U.fullName(f) + '? This removes their photo and private details. Bouts and registrations stay on record.', { title: 'Delete fighter', confirmText: 'Delete', danger: true });
            if (ok) await act(b, async () => { await store.deleteFighter(f.id); drop('fighters'); }, 'Fighter deleted.');
          }
        };
      },

      /* ---------- clubs ---------- */
      async clubs() {
        const [clubs, fighters] = await Promise.all([get('clubs'), get('fighters')]);
        const rows = clubs.slice().sort((a, b) => a.name.localeCompare(b.name));
        panel.innerHTML = String(html`
          ${head('Clubs', 'Every club with an account. Clubs need no approval, but their fighters are still verified in Fighters.')}
          ${rows.length
            ? ui.table([
                { label: 'Club', cell: (c) => html`<span class="cell-person">${ui.photo(c.thumb, c.name, 'neutral', 'photo--xs photo--square')}<span><strong>${c.name}</strong>${c.sample ? ui.sampleTag() : ''}<span class="cell-note">${[c.city, c.state].filter(Boolean).join(', ')}</span></span></span>` },
                { label: 'Head coach', cell: (c) => c.headCoach || '—' },
                { label: 'Fighters', cell: (c) => html`<span class="num">${fighters.filter((f) => f.clubId === c.id).length}</span>` },
                { label: '', cls: 'cell-actions', cell: (c) => html`<button class="icon-btn" type="button" data-view="${c.id}" aria-label="Contact details">${icon('eye')}</button>
                    <button class="icon-btn" type="button" data-edit="${c.id}" aria-label="Edit">${icon('edit')}</button>
                    <button class="icon-btn icon-btn--danger" type="button" data-del="${c.id}" aria-label="Delete">${icon('trash')}</button>` }
              ], rows)
            : ui.empty({ icon: 'shield', title: 'No clubs yet', text: 'Clubs appear here when a club account saves its profile.' })}`);
        panel.onclick = async (e) => {
          const ed = e.target.closest('[data-edit]');
          if (ed) return clubDialog(clubs.find((x) => x.id === ed.dataset.edit));
          const del = e.target.closest('[data-del]');
          if (del) {
            const c = clubs.find((x) => x.id === del.dataset.del);
            const ok = await ui.confirmBox('Delete the club profile of ' + c.name + '? This removes its logo and contact details. Its fighters and registrations stay on record, and the club can still sign in and set up its profile again.', { title: 'Delete club', confirmText: 'Delete', danger: true });
            if (ok) await act(del, async () => { await store.deleteClub(c.id); drop('clubs'); }, 'Club deleted.');
            return;
          }
          const d = e.target.closest('[data-view]');
          if (d) {
            const c = clubs.find((x) => x.id === d.dataset.view);
            const p = await store.getClubPrivate(c.id).catch(() => ({}));
            const row = (k, val) => html`<div class="facts__row"><dt>${k}</dt><dd>${val || '—'}</dd></div>`;
            ui.dialog({
              title: c.name,
              body: html`<dl class="facts facts--compact">
                ${row('Head coach', c.headCoach)}${row('Location', [c.city, c.state].filter(Boolean).join(', '))}${row('Founded', c.founded)}
                ${row('Disciplines', (c.disciplines || []).join(', '))}
                ${row('Phone', p.phone ? html`<a class="link" href="tel:${p.phone.replace(/[^\d+]/g, '')}">${p.phone}</a>` : '')}
                ${row('Email', p.email ? html`<a class="link" href="mailto:${p.email}">${p.email}</a>` : '')}
                ${row('Address', p.address)}
                ${row('Instagram', c.instagram ? html`<a class="link" href="https://www.instagram.com/${enc(c.instagram)}/" target="_blank" rel="noopener">@${c.instagram}</a>` : '')}
                ${row('About', c.about)}
                ${row('Fighters', fighters.filter((f) => f.clubId === c.id).map((f) => U.fullName(f)).join(', '))}
              </dl>`
            });
          }
        };
      },

      /* ---------- tickets ---------- */
      async tickets() {
        const [tickets, events] = await Promise.all([get('tickets'), get('events')]);
        const q = view.tQuery.toLowerCase();
        const inEvent = tickets.filter((t) => !view.tEvent || t.eventId === view.tEvent);
        const rows = inEvent
          .filter((t) => !view.tStatus || t.status === view.tStatus)
          .filter((t) => !q || [t.id, t.name, t.phone, t.utr].join(' ').toLowerCase().includes(q));
        const ok = inEvent.filter((t) => t.status === 'confirmed');
        panel.innerHTML = String(html`
          ${head('Tickets', 'Check each UPI payment in your bank or UPI app, then confirm the booking.')}
          <div class="tiles tiles--small">
            <div class="tile tile--static"><span class="tile__num num">${ok.reduce((s, t) => s + t.qty, 0)}</span><span class="tile__label">Tickets confirmed</span></div>
            <div class="tile tile--static"><span class="tile__num num">${fmt.money(ok.reduce((s, t) => s + t.total, 0))}</span><span class="tile__label">Confirmed sales</span></div>
            <div class="tile tile--static"><span class="tile__num num">${inEvent.filter((t) => t.status === 'pending').length}</span><span class="tile__label">Pending bookings</span></div>
          </div>
          <div class="filters filters--inline">
            ${sel('tEvent', [['', 'All events']].concat(events.map((e) => [e.id, e.title])), view.tEvent, 'Event')}
            ${sel('tStatus', [['', 'All'], ['pending', 'Pending'], ['confirmed', 'Confirmed'], ['cancelled', 'Cancelled']], view.tStatus, 'Status')}
            <label class="mini-field mini-field--grow"><span>Search</span><input type="search" name="tQuery" value="${view.tQuery}" placeholder="Code, name, phone or UTR"></label>
          </div>
          ${rows.length
            ? ui.table([
                { label: 'Booking', cell: (t) => html`<a class="link num" href="ticket.html?id=${enc(t.id)}" target="_blank" rel="noopener">${t.id}</a>${t.sample ? ui.sampleTag() : ''}<span class="cell-note">${fmt.stamp(t.createdAt)}</span>` },
                { label: 'Buyer', cell: (t) => html`<strong>${t.name}</strong><span class="cell-note"><a class="link" href="tel:${String(t.phone).replace(/[^\d+]/g, '')}">${t.phone}</a></span>` },
                { label: 'Tickets', cell: (t) => html`${t.tierName} \u00d7 ${t.qty}<span class="cell-note">${t.eventTitle}</span>` },
                { label: 'Total', cell: (t) => html`<span class="num">${fmt.money(t.total)}</span>` },
                { label: 'Payment', cell: (t) => (!Number(t.total) ? 'Free entry' : t.paymentMethod === 'venue' ? 'At the venue' : t.utr ? html`UPI<span class="cell-note num">UTR ${t.utr}</span>` : html`UPI<span class="cell-note">No reference yet</span>`) },
                { label: 'Status', cell: (t) => ui.pill('ticket', t.status) },
                { label: '', cls: 'cell-actions', cell: (t) => html`
                    ${t.status === 'pending' ? html`<button class="btn btn--ghost btn--sm" type="button" data-tset="confirmed" data-id="${t.id}">Confirm</button>` : ''}
                    ${t.status === 'confirmed' ? html`<button class="btn btn--ghost btn--sm" type="button" data-send="${t.id}">${icon('whatsapp')}Send ticket</button>` : ''}
                    ${t.status !== 'cancelled' ? html`<button class="icon-btn icon-btn--danger" type="button" data-tset="cancelled" data-id="${t.id}" aria-label="Cancel booking">${icon('close')}</button>` : html`<button class="btn btn--ghost btn--sm" type="button" data-tset="pending" data-id="${t.id}">Restore</button>`}` }
              ], rows)
            : ui.empty({ icon: 'ticket', title: 'No bookings match', text: 'Bookings appear here as soon as someone books.' })}`);
        let timer;
        panel.oninput = (e) => {
          if (e.target.name !== 'tQuery') return;
          clearTimeout(timer);
          timer = setTimeout(async () => {
            view.tQuery = e.target.value;
            await rerender();
            const s = $('input[name=tQuery]', panel);
            if (s) {
              s.focus();
              s.setSelectionRange(s.value.length, s.value.length);
            }
          }, 300);
        };
        panel.onchange = (e) => {
          if (e.target.name === 'tEvent' || e.target.name === 'tStatus') {
            view[e.target.name] = e.target.value;
            rerender();
          }
        };
        panel.onclick = async (e) => {
          const snd = e.target.closest('[data-send]');
          if (snd) {
            ui.setBusy(snd, true);
            try {
              await sendTicket(tickets.find((t) => t.id === snd.dataset.send));
            } catch (err) {
              console.error(err);
              ui.toast('The ticket PDF couldn\u2019t be made. Try again.', 'error');
            }
            return ui.setBusy(snd, false);
          }
          const s = e.target.closest('[data-tset]');
          if (s) {
            if (s.dataset.tset === 'cancelled') {
              const sure = await ui.confirmBox('Cancel booking ' + s.dataset.id + '? The buyer sees it as cancelled. Refund any payment yourself through UPI.', { title: 'Cancel booking', confirmText: 'Cancel booking', cancelText: 'Keep booking', danger: true });
              if (!sure) return;
            }
            return act(s, async () => { await store.updateBooking(s.dataset.id, { status: s.dataset.tset }); drop('tickets'); }, s.dataset.tset === 'confirmed' ? 'Booking confirmed.' : 'Booking updated.');
          }
        };
      },

      /* ---------- check-in at the door ----------
         Not in the menu: ICF removed check-in. To bring this tab back, add ['checkin', 'Check-in', 'qr'] to TABS. */
      async checkin() {
        const canScan = 'BarcodeDetector' in window && navigator.mediaDevices && navigator.mediaDevices.getUserMedia;
        panel.innerHTML = String(html`
          ${head('Check-in', 'Scan or type the code on a ticket at the entrance.')}
          <form class="checkin" id="checkin-form" novalidate>
            <label class="mini-field mini-field--grow"><span>Booking code</span><input name="code" autocomplete="off" autocapitalize="characters" placeholder="ICF-XXXX-XXXX" required></label>
            <button class="btn btn--red" type="submit">Find booking</button>
            ${canScan ? html`<button class="btn btn--blue" type="button" data-scan>${icon('camera')}Scan QR code</button>` : ''}
          </form>
          ${canScan ? '' : html`<p class="muted">Camera scanning works in Chrome on Android. On other devices, type the code.</p>`}
          <div class="scanner" id="scanner" hidden><video playsinline muted></video><button class="btn btn--ghost btn--sm" type="button" data-stop>Stop camera</button></div>
          <div id="checkin-result" aria-live="polite"></div>`);
        const form = $('#checkin-form', panel);
        const out = $('#checkin-result', panel);
        let stream = null;
        const stop = () => {
          if (stream) stream.getTracks().forEach((t) => t.stop());
          stream = null;
          const box = $('#scanner', panel);
          if (box) box.hidden = true;
        };
        const codeFrom = (text) => {
          const m = String(text).match(/[?&]id=([^&#]+)/);
          return U.normCode(m ? decodeURIComponent(m[1]) : text);
        };
        async function lookup(code) {
          out.innerHTML = String(ui.skeleton(1, 'skeleton--row'));
          const t = await store.getBooking(code);
          if (!t) {
            out.innerHTML = String(html`<div class="status status--bad"><span class="status__icon">${icon('alert')}</span><div><h3 class="status__title">No booking found</h3><p>Check the code: ${code}</p></div></div>`);
            return;
          }
          let state = 'ok';
          let msg = 'Valid ticket.';
          if (t.status === 'cancelled') { state = 'bad'; msg = 'This booking is cancelled. Do not admit.'; }
          else if (t.checkedIn) { state = 'warn'; msg = 'Already checked in at ' + fmt.stamp(t.checkedInAt) + '.'; }
          else if (t.status === 'pending' && !Number(t.total)) msg = 'Free entry pass.';
          else if (t.status === 'pending') { state = 'warn'; msg = t.paymentMethod === 'venue' ? 'Collect ' + fmt.money(t.total) + ' before admitting.' : 'Payment not confirmed yet' + (t.utr ? ' (UTR ' + t.utr + ')' : '') + '. Check it before admitting.'; }
          out.innerHTML = String(html`<div class="status status--${state}">
            <span class="status__icon">${icon(state === 'ok' ? 'check' : 'alert')}</span>
            <div>
              <h3 class="status__title">${t.name}: ${t.tierName} \u00d7 ${t.qty}</h3>
              <p>${t.eventTitle}. ${msg}</p>
              <div class="status__actions">
                ${t.status !== 'cancelled' && !t.checkedIn ? html`<button class="btn btn--red" type="button" data-admit="${t.id}" data-confirm="${t.status === 'pending' ? '1' : ''}">${t.status === 'pending' && Number(t.total) ? 'Mark paid and check in' : 'Check in ' + t.qty + (t.qty === 1 ? ' person' : ' people')}</button>` : ''}
              </div>
            </div>
          </div>`);
        }
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          const code = form.elements.code.value.trim();
          if (code) lookup(codeFrom(code));
        });
        panel.onclick = async (e) => {
          const admit = e.target.closest('[data-admit]');
          if (admit) {
            ui.setBusy(admit, true);
            try {
              if (admit.dataset.confirm) await store.updateBooking(admit.dataset.admit, { status: 'confirmed' });
              await store.updateBooking(admit.dataset.admit, { checkedIn: true });
              drop('tickets');
              ui.toast('Checked in.');
              await lookup(admit.dataset.admit);
              form.reset();
              form.elements.code.focus();
            } catch (err) {
              ui.toast(ui.errorText(err), 'error');
              ui.setBusy(admit, false);
            }
          }
          if (e.target.closest('[data-stop]')) stop();
          if (e.target.closest('[data-scan]')) {
            try {
              stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
              const box = $('#scanner', panel);
              box.hidden = false;
              const video = $('video', box);
              video.srcObject = stream;
              await video.play();
              const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
              const loop = async () => {
                if (!stream) return;
                try {
                  const found = await detector.detect(video);
                  if (found.length) {
                    stop();
                    form.elements.code.value = codeFrom(found[0].rawValue);
                    return lookup(form.elements.code.value);
                  }
                } catch (err) { /* keep scanning */ }
                setTimeout(loop, 250);
              };
              loop();
            } catch (err) {
              ui.toast('The camera could not start. Allow camera access, or type the code.', 'error');
              stop();
            }
          }
        };
        // Stop the camera when the admin leaves this tab, then drop these listeners.
        const off = new AbortController();
        const leave = () => { stop(); off.abort(); };
        window.addEventListener('hashchange', leave, { signal: off.signal });
        $$('.dash__tab', root).forEach((a) => a.addEventListener('click', leave, { signal: off.signal }));
        form.elements.code.focus();
      },

      /* ---------- shop: products ---------- */
      async shop() {
        const products = await get('products');
        panel.innerHTML = String(html`
          ${head('Shop', 'Products on the Shop page. Buyers send an order, then ICF calls them to confirm and take payment by UPI.', html`<button class="btn btn--red" type="button" data-new>${icon('plus')}Add product</button>`)}
          ${products.length
            ? ui.table([
                { label: 'Product', cell: (p) => html`<span class="vrow"><span class="pthumb">${ui.productImage(p)}</span><span class="vrow__text"><strong>${p.name}</strong>${p.sample ? ui.sampleTag() : ''}<span class="cell-note">${p.sizes && p.sizes.length ? 'Sizes ' + p.sizes.join(', ') : 'No sizes'}</span></span></span>` },
                { label: 'Price', cell: (p) => html`<span class="num">${fmt.money(p.price)}</span>` },
                { label: 'Status', cell: (p) => html`${p.published ? html`<span class="pill pill--confirmed">On the shop</span>` : html`<span class="pill pill--muted">Hidden</span>`}${p.inStock ? '' : html`<span class="pill pill--cancelled">Out of stock</span>`}` },
                { label: '', cls: 'cell-actions', cell: (p) => html`<button class="btn btn--ghost btn--sm" type="button" data-stock="${p.id}">${p.inStock ? 'Mark out of stock' : 'Back in stock'}</button>
                    <button class="icon-btn" type="button" data-edit="${p.id}" aria-label="Edit ${p.name}">${icon('edit')}</button>
                    <button class="icon-btn icon-btn--danger" type="button" data-del="${p.id}" aria-label="Delete ${p.name}">${icon('trash')}</button>` }
              ], products)
            : ui.empty({ icon: 'bag', title: 'No products yet', text: 'Add a product with a photo and price. It shows on the Shop page when you turn on "Show on the Shop page".' })}`);
        panel.onclick = async (e) => {
          if (e.target.closest('[data-new]')) return productDialog(null);
          const ed = e.target.closest('[data-edit]');
          if (ed) return productDialog(products.find((p) => p.id === ed.dataset.edit));
          const st = e.target.closest('[data-stock]');
          if (st) {
            const p = products.find((x) => x.id === st.dataset.stock);
            return act(st, async () => { await store.saveProduct(p.id, Object.assign({}, p, { inStock: !p.inStock })); drop('products'); }, p.inStock ? 'Marked out of stock.' : 'Back in stock.');
          }
          const del = e.target.closest('[data-del]');
          if (del) {
            const p = products.find((x) => x.id === del.dataset.del);
            const ok = await ui.confirmBox('Delete "' + p.name + '" from the shop? Orders already sent for it stay in Shop orders.', { title: 'Delete product', confirmText: 'Delete', danger: true });
            if (ok) await act(del, async () => { await store.deleteProduct(p.id); drop('products'); }, 'Product deleted.');
          }
        };
      },

      /* ---------- shop: orders ---------- */
      async orders() {
        const orders = await get('orders');
        const rows = orders.filter((o) => !view.oStatus || o.status === view.oStatus);
        const tel = (n) => String(n || '').replace(/[^\d+]/g, '');
        panel.innerHTML = String(html`
          ${head('Shop orders', 'Call the buyer to confirm the order and share the UPI payment details. Mark it handed over once they have it.')}
          <div class="filters filters--inline">
            ${sel('oStatus', [['new', 'New'], ['', 'All'], ['confirmed', 'Confirmed'], ['done', 'Handed over'], ['cancelled', 'Cancelled']], view.oStatus, 'Status')}
          </div>
          ${rows.length
            ? ui.table([
                { label: 'Order', cell: (o) => html`<strong class="num">${o.ref}</strong>${o.sample ? ui.sampleTag() : ''}<span class="cell-note">${fmt.stamp(o.createdAt)}</span>` },
                { label: 'Item', cell: (o) => html`${o.productName}<span class="cell-note">${o.size ? 'Size ' + o.size + ', ' : ''}${o.qty} \u00d7 ${fmt.money(o.unitPrice)} = ${fmt.money(o.total)}</span>` },
                { label: 'Buyer', cell: (o) => html`${o.name}<span class="cell-note"><a class="link" href="tel:${tel(o.phone)}">${o.phone}</a>${o.email ? html`, <a class="link" href="mailto:${o.email}">${o.email}</a>` : ''}</span>` },
                { label: 'Delivery', cell: (o) => html`${o.delivery === 'courier' ? 'Courier' : 'Collect'}${o.address ? html`<span class="cell-note">${o.address}</span>` : ''}${o.note ? html`<span class="cell-note">Note: ${o.note}</span>` : ''}` },
                { label: 'Status', cell: (o) => ui.pill('order', o.status) },
                { label: '', cls: 'cell-actions', cell: (o) => html`
                    ${o.status === 'new' ? html`<button class="btn btn--ghost btn--sm" type="button" data-set="confirmed" data-id="${o.id}">Confirm</button>` : ''}
                    ${o.status === 'confirmed' ? html`<button class="btn btn--ghost btn--sm" type="button" data-set="done" data-id="${o.id}">Handed over</button>` : ''}
                    ${['new', 'confirmed'].includes(o.status) ? html`<button class="btn btn--ghost btn--sm" type="button" data-set="cancelled" data-id="${o.id}">Cancel</button>` : ''}
                    <button class="icon-btn icon-btn--danger" type="button" data-del="${o.id}" aria-label="Delete order ${o.ref}">${icon('trash')}</button>` }
              ], rows)
            : ui.empty({ icon: 'box', title: view.oStatus === 'new' ? 'No new orders' : 'No orders match', text: view.oStatus === 'new' ? 'Orders from the Shop page appear here.' : 'Try another status.' })}`);
        panel.onchange = (e) => {
          if (e.target.name in view) {
            view[e.target.name] = e.target.value;
            rerender();
          }
        };
        panel.onclick = async (e) => {
          const set = e.target.closest('[data-set]');
          if (set) {
            if (set.dataset.set === 'cancelled' && !(await ui.confirmBox('Cancel this order? Tell the buyer if you haven\u2019t already.', { title: 'Cancel order', confirmText: 'Cancel order', cancelText: 'Keep it', danger: true }))) return;
            return act(set, async () => { await store.updateOrder(set.dataset.id, { status: set.dataset.set }); drop('orders'); }, 'Order updated.');
          }
          const del = e.target.closest('[data-del]');
          if (del && (await ui.confirmBox('Delete this order for good?', { title: 'Delete order', confirmText: 'Delete', danger: true }))) {
            await act(del, async () => { await store.deleteOrder(del.dataset.del); drop('orders'); }, 'Order deleted.');
          }
        };
      },

      /* ---------- messages ---------- */
      async messages() {
        const messages = await get('messages');
        panel.innerHTML = String(html`
          ${head('Messages', 'Sent from the contact form on the About page.')}
          ${messages.length
            ? html`<div class="messages">${messages.map((m) => html`<article class="message ${m.read ? '' : 'is-unread'}">
                <header class="message__head">
                  <div><strong>${m.name}</strong>${m.subject ? html`<span class="muted"> ${m.subject}</span>` : ''}</div>
                  <span class="muted">${fmt.stamp(m.createdAt)}</span>
                </header>
                <p class="message__body">${m.message}</p>
                <footer class="message__foot">
                  ${m.email ? html`<a class="btn btn--ghost btn--sm" href="mailto:${m.email}?subject=${enc('Re: ' + (m.subject || 'Your message to ICF'))}">${icon('mail')}Reply by email</a>` : ''}
                  ${m.phone ? html`<a class="btn btn--ghost btn--sm" href="tel:${m.phone.replace(/[^\d+]/g, '')}">${icon('phone')}${m.phone}</a>` : ''}
                  <button class="btn btn--ghost btn--sm" type="button" data-read="${m.id}">${m.read ? 'Mark as unread' : 'Mark as read'}</button>
                  <button class="icon-btn icon-btn--danger" type="button" data-del="${m.id}" aria-label="Delete message">${icon('trash')}</button>
                </footer>
              </article>`)}</div>`
            : ui.empty({ icon: 'inbox', title: 'No messages', text: 'Messages from the contact form appear here.' })}`);
        panel.onclick = async (e) => {
          const r = e.target.closest('[data-read]');
          if (r) {
            const m = messages.find((x) => x.id === r.dataset.read);
            return act(r, async () => { await store.updateMessage(m.id, { read: !m.read }); drop('messages'); });
          }
          const d = e.target.closest('[data-del]');
          if (d && (await ui.confirmBox('Delete this message?', { title: 'Delete message', confirmText: 'Delete', danger: true }))) {
            await act(d, async () => { await store.deleteMessage(d.dataset.del); drop('messages'); }, 'Message deleted.');
          }
        };
      },

      /* ---------- settings ---------- */
      async settings() {
        const s = await store.getSettings();
        const contact = [
          { type: 'legend', label: 'Contact' },
          Object.assign({}, ICF.forms.PHONE, { name: 'phone', label: 'Phone number', optional: true, help: 'Shown in the footer.' }),
          { name: 'whatsapp', label: 'WhatsApp number', type: 'tel', optional: true, inputmode: 'tel', placeholder: '919876543210', help: 'Country code first, no spaces. Adds a WhatsApp button to every page.' },
          { type: 'legend', label: 'Ticket payments' },
          { name: 'upiId', label: 'UPI ID that receives ticket payments', optional: true, placeholder: 'name@okaxis', help: 'Leave empty to take payment at the venue instead.' },
          { name: 'upiName', label: 'Name on the UPI account', optional: true, maxlength: 60 },
          { name: 'ticketNote', label: 'Note on the payment screen', type: 'textarea', optional: true, rows: 2, maxlength: 400, span: 'full', placeholder: 'For example: tickets are confirmed within 24 hours of payment.' },
          { type: 'legend', label: 'Announcement bar' },
          { name: 'announcement', label: 'Announcement', optional: true, maxlength: 160, span: 'full', placeholder: 'For example: Weigh-ins are on Friday at 6 pm.' },
          { name: 'announcementOn', type: 'toggle', label: 'Show the announcement at the top of every page' },
          { type: 'legend', label: 'Disciplines', help: 'One per line. Used in profiles and registrations.' },
          { name: 'disciplines', label: 'Disciplines', type: 'textarea', rows: 5, span: 'full', required: true }
        ];
        const vals = Object.assign({}, s, { disciplines: (s.disciplines || []).join('\n') });
        const classRow = (c) => html`<div class="repeater__row">
          <label class="mini-field mini-field--grow"><span>Name</span><input name="wc_name" value="${c.name || ''}" maxlength="40" required></label>
          <label class="mini-field"><span>Limit (kg)</span><input name="wc_limit" type="number" min="20" max="300" step="0.1" value="${c.limitKg || ''}" required></label>
          <input type="hidden" name="wc_id" value="${c.id || ''}">
          <button class="icon-btn icon-btn--danger" type="button" data-remove-row aria-label="Remove weight class">${icon('trash')}</button>
        </div>`;
        panel.innerHTML = String(html`
          ${head('Settings', 'Site-wide details. Changes apply as soon as you save.')}
          <form class="form-grid" id="settings-form" novalidate>
            ${ui.fields(contact, vals)}
            <h3 class="form-legend">Weight classes<span>Each class goes up to its limit. Existing registrations keep the class they chose.</span></h3>
            <div class="repeater field--full" id="wc-rows">${(s.weightClasses || []).map(classRow)}</div>
            <div class="field--full"><button class="btn btn--ghost btn--sm" type="button" data-add-row>${icon('plus')}Add weight class</button></div>
            <div class="form-actions form-actions--start field--full"><button class="btn btn--red btn--lg" type="submit">Save settings</button></div>
          </form>
          ${store.mode === 'demo' ? html`<div class="panel panel--quiet danger-zone">
            <h3 class="h3">Preview data</h3>
            <p class="muted">Clears everything saved in this browser's preview and restores the sample data. The live site is not affected.</p>
            <button class="btn btn--danger" type="button" data-reset-demo>Reset preview data</button>
          </div>` : ''}`);
        const form = $('#settings-form', panel);
        panel.onclick = async (e) => {
          if (e.target.closest('[data-add-row]')) {
            $('#wc-rows', panel).insertAdjacentHTML('beforeend', String(classRow({})));
            $$('#wc-rows input[name=wc_name]', panel).pop().focus();
          }
          const rm = e.target.closest('[data-remove-row]');
          if (rm) rm.closest('.repeater__row').remove();
          const reset = e.target.closest('[data-reset-demo]');
          if (reset && (await ui.confirmBox('Reset all preview data in this browser? Accounts, bookings and changes you made in preview mode are deleted.', { title: 'Reset preview data', confirmText: 'Reset', danger: true }))) {
            await store.resetDemo();
            location.href = 'login.html#demo';
          }
        };
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          if (!ui.validate(form) || !form.reportValidity()) return;
          const data = ui.readForm(form, contact);
          data.disciplines = data.disciplines.split(/\n|,/).map((x) => x.trim()).filter(Boolean);
          data.weightClasses = $$('#wc-rows .repeater__row', panel).map((r) => ({
            id: $('[name=wc_id]', r).value,
            name: $('[name=wc_name]', r).value.trim(),
            limitKg: $('[name=wc_limit]', r).value
          }));
          if (!data.weightClasses.length) return ui.toast('Keep at least one weight class.', 'error');
          const btn = $('button[type=submit]', form);
          ui.setBusy(btn, true);
          try {
            await store.saveSettings(data);
            ICF.settings = await store.getSettings();
            ui.renderBanners(store, ICF.settings);
            ui.renderFooter(ICF.settings);
            ui.toast('Settings saved.');
            await rerender();
          } catch (err) {
            ui.toast(ui.errorText(err), 'error');
            ui.setBusy(btn, false);
          }
        });
      }
    };

    /* =================== dialogs =================== */
    function askNote(title, text) {
      return new Promise((resolve) => {
        let value = null;
        const dlg = ui.dialog({
          title,
          body: html`<form id="note-form"><p class="muted">${text}</p>${ui.field({ name: 'note', label: 'Message to the fighter', type: 'textarea', rows: 3, maxlength: 300, optional: true, span: 'full' })}
            <div class="form-actions"><button class="btn btn--ghost" type="button" data-close>Cancel</button><button class="btn btn--danger" type="submit">Decline registration</button></div></form>`,
          onClose: () => resolve(value)
        });
        $('#note-form', dlg).addEventListener('submit', (e) => {
          e.preventDefault();
          value = e.target.elements.note.value.trim();
          dlg.close();
        });
      });
    }

    function tierRow(t) {
      return html`<div class="repeater__row">
        <input type="hidden" name="tier_id" value="${t.id || ''}">
        <label class="mini-field mini-field--grow"><span>Ticket type</span><input name="tier_name" value="${t.name || ''}" maxlength="40" placeholder="General" required></label>
        <label class="mini-field"><span>Price (\u20b9)</span><input name="tier_price" type="number" min="0" step="1" value="${t.price == null ? '' : t.price}" required></label>
        <label class="mini-field mini-field--grow"><span>Note</span><input name="tier_note" value="${t.note || ''}" maxlength="140" placeholder="Optional"></label>
        <label class="mini-check"><input type="checkbox" name="tier_soldOut" ${t.soldOut ? raw('checked') : ''}><span>Sold out</span></label>
        <button class="icon-btn icon-btn--danger" type="button" data-remove-row aria-label="Remove ticket type">${icon('trash')}</button>
      </div>`;
    }

    function eventDialog(ev) {
      const classes = ui.classes();
      const list = [
        { type: 'legend', label: 'Event' },
        { name: 'title', label: 'Event name', required: true, maxlength: 80, span: 'full', placeholder: 'ICF Fight Night 1' },
        { name: 'tagline', label: 'Short line under the name', optional: true, maxlength: 140, span: 'full' },
        { name: 'startsAt', label: 'Date and start time (IST)', type: 'datetime-local', required: true },
        { name: 'status', label: 'Status', type: 'select', options: [['upcoming', 'Upcoming'], ['completed', 'Completed'], ['cancelled', 'Cancelled']] },
        { name: 'venue', label: 'Venue', maxlength: 80, required: true },
        { name: 'city', label: 'City', maxlength: 60, value: 'Kozhikode' },
        { name: 'address', label: 'Address', maxlength: 160, optional: true, span: 'full' },
        { name: 'mapUrl', label: 'Google Maps link', type: 'url', optional: true, span: 'full', placeholder: 'https://maps.app.goo.gl/...' },
        { name: 'description', label: 'About this event', type: 'textarea', rows: 4, maxlength: 3000, optional: true, span: 'full' },
        { name: 'poster', type: 'image', label: 'Poster', help: 'Portrait (4:5) posters fit best. Shown on the event page and event cards.' },
        { type: 'legend', label: 'Fighter registration' },
        { name: 'registrationOpen', type: 'toggle', label: 'Open for fighter registration' },
        { name: 'registrationDeadline', label: 'Last day to register', type: 'date', optional: true },
        { name: 'disciplines', label: 'Disciplines', type: 'checks', options: ui.disciplines() },
        { name: 'weightClasses', label: 'Weight classes', type: 'checks', options: classes.map((c) => [c.id, c.name]) },
        { type: 'legend', label: 'Tickets' },
        { name: 'ticketsOpen', type: 'toggle', label: 'Tickets on sale' }
      ];
      const vals = ev
        ? Object.assign({}, ev, { startsAt: ui.toISTInput(ev.startsAt), poster: ev.cover })
        : { status: 'upcoming', city: 'Kozhikode', disciplines: ui.disciplines().slice(0, 2), weightClasses: classes.map((c) => c.id) };
      const tiers = ev ? U.tierList(ev.tiers) : [{ name: 'General', price: '' }];
      const dlg = ui.dialog({
        title: ev ? 'Edit event' : 'New event',
        wide: true,
        body: html`<form class="form-grid" id="event-form" novalidate>
          ${ui.fields(list, vals)}
          <div class="repeater field--full" id="tier-rows">${tiers.map(tierRow)}</div>
          <div class="field--full"><button class="btn btn--ghost btn--sm" type="button" data-add-tier>${icon('plus')}Add ticket type</button></div>
          <h3 class="form-legend">Publishing</h3>
          ${ui.field({ name: 'published', type: 'toggle', label: 'Show this event on the website', help: 'Keep it off while you prepare. Only admins see hidden events.' }, ev ? ev.published : false)}
          <div class="form-actions field--full"><button class="btn btn--ghost" type="button" data-close>Cancel</button><button class="btn btn--red" type="submit">${ev ? 'Save event' : 'Create event'}</button></div>
        </form>`
      });
      const form = $('#event-form', dlg);
      ui.bindImagePickers(form, { poster: ICF.forms.PRESETS.poster });
      form.addEventListener('click', (e) => {
        if (e.target.closest('[data-add-tier]')) $('#tier-rows', form).insertAdjacentHTML('beforeend', String(tierRow({})));
        const rm = e.target.closest('[data-remove-row]');
        if (rm) rm.closest('.repeater__row').remove();
      });
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!ui.validate(form) || !form.reportValidity()) return;
        const data = ui.readForm(form, list.concat([{ name: 'published', type: 'toggle' }]));
        data.startsAt = ui.fromISTInput(data.startsAt);
        data.tiers = $$('#tier-rows .repeater__row', form).map((r) => ({
          id: $('[name=tier_id]', r).value,
          name: $('[name=tier_name]', r).value,
          price: $('[name=tier_price]', r).value,
          note: $('[name=tier_note]', r).value,
          soldOut: $('[name=tier_soldOut]', r).checked
        }));
        if (data.ticketsOpen && !data.tiers.length) return ui.toast('Add at least one ticket type before putting tickets on sale.', 'error');
        const btn = $('button[type=submit]', form);
        ui.setBusy(btn, true);
        try {
          await ICF.forms.withPhoto(store, form, 'poster', ev ? { thumb: ev.cover, photoId: ev.posterId } : null, async (media) => {
            data.cover = media.thumb;
            data.posterId = media.photoId;
            return store.saveEvent(ev ? ev.id : null, data);
          });
          dlg.close();
          drop('events');
          ui.toast(ev ? 'Event saved.' : data.published ? 'Event created and visible on the site.' : 'Event created. It stays hidden until you turn on "Show this event on the website".');
          await rerender();
        } catch (err) {
          ui.toast(ui.errorText(err), 'error');
          ui.setBusy(btn, false);
        }
      });
    }

    async function boutDialog(ev, bout, count) {
      const [fighters, regs] = await Promise.all([get('fighters'), get('regs')]);
      const allRegs = regs.filter((r) => r.eventId === ev.id);
      // Only fighters approved for this event can be picked ("matched" = already has a bout on this card).
      const evRegs = allRegs
        .filter((r) => ['approved', 'matched'].includes(r.status) && fighters.some((f) => f.id === r.fighterId))
        .sort((x, y) => x.fighterName.localeCompare(y.fighterName));
      const toReview = allRegs.filter((r) => r.status === 'pending').length;
      const reviewText = toReview ? (toReview === 1 ? '1 registration still needs' : toReview + ' registrations still need') + ' review in Event registrations.' : '';
      if (!bout && evRegs.length < 2) {
        const dlg = ui.dialog({
          title: 'Add bout to ' + ev.title,
          body: ui.empty({
            icon: 'users',
            title: evRegs.length ? 'Only one approved fighter so far' : 'No approved fighters for this event yet',
            text: 'A bout needs two fighters with an approved registration for this event. ' + reviewText,
            action: html`<button class="btn btn--red" type="button" data-toregs>Go to event registrations</button>`
          })
        });
        $('[data-toregs]', dlg).addEventListener('click', () => { dlg.close(); show('registrations'); });
        return;
      }
      const regOf = (id) => evRegs.find((x) => x.fighterId === id);
      const pick = (name, saved, text) => {
        const cur = (saved && saved.fighterId) || '';
        return html`<div class="field field--half">
        <label class="field__label" for="f-${name}">${text}<span class="req" aria-hidden="true">*</span></label>
        <select id="f-${name}" name="${name}" required>
          <option value="">Choose a registered fighter</option>
          ${cur && !regOf(cur) ? html`<option value="${cur}" selected>${saved.name || 'Fighter'} (no approved registration)</option>` : ''}
          ${evRegs.map((r) => html`<option value="${r.fighterId}" ${r.fighterId === cur ? raw('selected') : ''}>${r.fighterName} (${ui.className(r.weightClass)}${r.weightKg ? ', weighs ' + r.weightKg + ' kg' : ''}${r.status === 'matched' ? ', on the fight card' : ''})</option>`)}
        </select>
        <p class="field__error" hidden></p>
      </div>`;
      };
      const b = bout || { segment: count ? 'main-card' : 'main-event', order: count + 1, rounds: 3, roundMinutes: 3, discipline: (ev.disciplines || [])[0] || ui.disciplines()[0] };
      const r = b.result || {};
      const list = [
        { name: 'segment', label: 'Place on the card', type: 'select', options: [['main-event', 'Main event'], ['co-main', 'Co-main event'], ['main-card', 'Main card'], ['prelims', 'Prelims']] },
        { name: 'order', label: 'Order on the card', type: 'number', min: 1, max: 99, step: 1, required: true, help: '1 is the top of the card.' },
        { name: 'discipline', label: 'Discipline', type: 'select', required: true, options: (ev.disciplines && ev.disciplines.length ? ev.disciplines : ui.disciplines()) },
        { name: 'weightClass', label: 'Weight class', type: 'select', required: true, options: [], help: 'From the event registration.' },
        { name: 'catchweightKg', label: 'Catchweight limit', type: 'number', min: 30, max: 250, step: 0.1, suffix: 'kg', optional: true, help: 'The weight both fighters agreed to.' },
        { name: 'rounds', label: 'Rounds', type: 'number', min: 1, max: 12, step: 1, required: true },
        { name: 'roundMinutes', label: 'Minutes per round', type: 'number', min: 0.5, max: 10, step: 0.5, required: true },
        { name: 'titleFight', type: 'toggle', label: 'Title fight', span: 'half' }
      ];
      const resultList = [
        { name: 'winner', label: 'Winner', type: 'select', options: [['', 'Not decided yet'], ['red', 'Red corner'], ['blue', 'Blue corner'], ['draw', 'Draw'], ['nc', 'No contest']] },
        { name: 'method', label: 'Method', type: 'select', options: [['', 'Choose'], 'KO/TKO', 'Submission', 'Decision (unanimous)', 'Decision (split)', 'Decision (majority)', 'Disqualification', 'Doctor stoppage', 'Corner stoppage'] },
        { name: 'round', label: 'Round', type: 'number', min: 1, max: 12, step: 1, optional: true },
        { name: 'time', label: 'Time in round', optional: true, placeholder: '2:31', pattern: '^\\d{1,2}:\\d{2}$', msg: 'Use minutes:seconds, like 2:31.' }
      ];
      const dlg = ui.dialog({
        title: bout ? 'Edit bout' : 'Add bout to ' + ev.title,
        wide: true,
        body: html`<form class="form-grid" id="bout-form" novalidate>
          <div class="corner-pick corner-pick--red field--half">${pick('red', b.red, 'Red corner')}</div>
          <div class="corner-pick corner-pick--blue field--half">${pick('blue', b.blue, 'Blue corner')}</div>
          ${reviewText ? html`<p class="form-note">Only fighters approved for this event are listed. ${reviewText}</p>` : ''}
          ${ui.fields(list, b)}
          <h3 class="form-legend">Result<span>Fill in after the bout. Leave the winner empty until then.</span></h3>
          ${ui.fields(resultList, { winner: r.winner || '', method: r.method || '', round: r.round || '', time: r.time || '' })}
          <div class="form-actions field--full"><button class="btn btn--ghost" type="button" data-close>Cancel</button><button class="btn btn--red" type="submit">${bout ? 'Save bout' : 'Add bout'}</button></div>
        </form>`
      });
      const form = $('#bout-form', dlg);
      // The weight class comes from the two fighters' registrations. Catchweight is offered only when they entered different classes.
      const wcSel = form.elements.weightClass;
      const wcHelp = $('.field__help', wcSel.closest('.field'));
      const catchField = form.elements.catchweightKg.closest('.field');
      const showCatch = () => { catchField.hidden = wcSel.value !== 'catchweight'; };
      const setClasses = (first) => {
        const ids = [form.elements.red.value, form.elements.blue.value];
        const entered = Array.from(new Set(ids.map((id) => (regOf(id) || {}).weightClass).filter(Boolean)));
        const sameFighters = bout && ids[0] === ((b.red || {}).fighterId || '') && ids[1] === ((b.blue || {}).fighterId || '');
        const opts = entered.slice();
        if (entered.length > 1) opts.push('catchweight');
        // a saved bout keeps its class while its fighters stay the same
        if (sameFighters && b.weightClass && !opts.includes(b.weightClass)) opts.push(b.weightClass);
        // neither fighter has a registration to read it from: keep what was saved
        if (!opts.length && b.weightClass) opts.push(b.weightClass);
        const label = (id) => ui.className(id) + (ui.classLimit(id) ? ' (up to ' + ui.classLimit(id) + ' kg)' : '');
        wcSel.innerHTML = String(html`${opts.length === 1 ? '' : html`<option value="">${opts.length ? 'Choose a weight class' : 'Choose the fighters first'}</option>`}${opts.map((id) => html`<option value="${id}">${label(id)}</option>`)}`);
        wcSel.value = first && opts.includes(b.weightClass) ? b.weightClass : opts.length === 1 ? opts[0] : '';
        wcHelp.textContent = entered.length > 1 ? 'These fighters registered in different weight classes. Choose one, or catchweight.' : 'From the event registration.';
        showCatch();
      };
      setClasses(true);
      form.addEventListener('change', (e) => {
        if (['red', 'blue'].includes(e.target.name)) setClasses(false);
        if (e.target.name === 'weightClass') showCatch();
      });
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!ui.validate(form)) return;
        const d = ui.readForm(form, list.concat(resultList));
        if (d.weightClass !== 'catchweight') d.catchweightKg = null;
        const redId = form.elements.red.value;
        const blueId = form.elements.blue.value;
        if (redId === blueId) return ui.showFieldError(form.elements.blue.closest('.field'), 'Choose a different fighter for each corner.');
        if (d.winner && d.winner !== 'nc' && d.winner !== 'draw' && !d.method) return ui.showFieldError(form.elements.method.closest('.field'), 'Choose how the bout was won.');
        const corner = (id, prev) => {
          const f = fighters.find((x) => x.id === id);
          if (!f) return prev && prev.fighterId === id ? prev : { fighterId: id };
          return { fighterId: f.id, name: U.fullName(f), nickname: f.nickname || '', club: f.clubName || '', record: U.recordText(f), thumb: f.thumb || '' };
        };
        const data = Object.assign({}, d, {
          eventId: ev.id,
          red: corner(redId, b.red),
          blue: corner(blueId, b.blue),
          result: d.winner ? { winner: d.winner, method: d.method, round: d.round, time: d.time } : null
        });
        const btn = $('button[type=submit]', form);
        ui.setBusy(btn, true);
        try {
          await store.saveBout(bout ? bout.id : null, data);
          dlg.close();
          drop('regs');
          ui.toast(bout ? 'Bout saved.' : 'Bout added to the card.');
          await rerender();
        } catch (err) {
          ui.toast(ui.errorText(err), 'error');
          ui.setBusy(btn, false);
        }
      });
    }

    // v: the video to edit, or null to add one. preset: starting values for a new video (from a fight card).
    function productDialog(p) {
      const list = [
        { name: 'photo', type: 'image', shape: 'square', label: 'Photo', optional: true, help: 'A square photo works best. Without one, the ICF logo shows.' },
        { name: 'name', label: 'Product name', required: true, maxlength: 80, span: 'full' },
        { name: 'price', label: 'Price (\u20b9)', type: 'number', required: true, min: 1, max: 100000, step: 1, inputmode: 'numeric' },
        { name: 'sizes', label: 'Sizes', optional: true, maxlength: 200, placeholder: 'S, M, L, XL', help: 'Separate with commas. Leave empty if there are no sizes.' },
        { name: 'description', label: 'Description', type: 'textarea', optional: true, rows: 3, maxlength: 600, span: 'full' }
      ];
      const vals = p ? { photo: p.thumb || '', name: p.name, price: p.price, sizes: (p.sizes || []).join(', '), description: p.description } : {};
      const dlg = ui.dialog({
        title: p ? 'Edit product' : 'Add product',
        wide: true,
        body: html`<form class="form-grid" id="product-form" novalidate>
          ${ui.fields(list, vals)}
          ${ui.field({ name: 'inStock', type: 'toggle', label: 'In stock', help: 'When off, the product shows as out of stock and can\u2019t be ordered.' }, p ? p.inStock : true)}
          ${ui.field({ name: 'published', type: 'toggle', label: 'Show on the Shop page' }, p ? p.published : true)}
          <div class="form-actions field--full"><button class="btn btn--ghost" type="button" data-close>Cancel</button><button class="btn btn--red" type="submit">${p ? 'Save product' : 'Add product'}</button></div>
        </form>`
      });
      const form = $('#product-form', dlg);
      ui.bindImagePickers(form, { photo: { thumb: [600, 600], aspect: 1 } });
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!ui.validate(form)) return;
        const data = ui.readForm(form, list.concat([{ name: 'inStock', type: 'toggle' }, { name: 'published', type: 'toggle' }]));
        const picked = ui.pickedImage(form, 'photo');
        data.thumb = picked ? picked.thumb : (p && p.thumb) || '';
        if (p) data.sort = p.sort;
        const btn = $('button[type=submit]', form);
        ui.setBusy(btn, true);
        try {
          await store.saveProduct(p ? p.id : null, data);
          dlg.close();
          drop('products');
          ui.toast(p ? 'Product saved.' : data.published ? 'Product added to the Shop page.' : 'Product added. It stays hidden until you turn on "Show on the Shop page".');
          await rerender();
        } catch (err) {
          ui.toast(ui.errorText(err), 'error');
          ui.setBusy(btn, false);
        }
      });
    }

    async function videoDialog(v, preset) {
      const [events, fighters] = await Promise.all([get('events'), get('fighters')]);
      const cur = v || Object.assign({ kind: 'fight', eventId: '', boutId: '', fighterIds: [] }, preset);
      const byDate = (a, b) => String(b.startsAt).localeCompare(String(a.startsAt));
      const byName = (a, b) => U.fullName(a).localeCompare(U.fullName(b));
      const list = [
        { name: 'url', label: 'YouTube link', required: true, span: 'full', inputmode: 'url', autocomplete: 'off', placeholder: 'https://youtu.be/...', help: 'On YouTube, press Share and copy the link. The video must be Public or Unlisted.' },
        { name: 'title', label: 'Title', required: true, maxlength: 120, span: 'full' },
        { name: 'kind', label: 'Type', type: 'select', required: true, options: ICF.VIDEO_KINDS.map((k) => [k, ui.label('video', k)]) },
        { name: 'eventId', label: 'Event', type: 'select', optional: true, placeholder: 'Not linked to an event', options: events.slice().sort(byDate).map((e) => [e.id, e.title + ' (' + fmt.plain(e.startsAt) + (e.published ? '' : ', hidden') + ')']) },
        { name: 'boutId', label: 'Bout', type: 'select', optional: true, span: 'full', placeholder: 'Not linked to a bout', options: [], help: 'Linking a bout puts a Watch button on that fight on the event page.' },
        { name: 'fighterId', label: 'Athlete', type: 'select', optional: true, span: 'full', placeholder: 'Nobody in particular', options: fighters.slice().sort(byName).map((f) => [f.id, U.fullName(f)]), help: 'For interviews and other videos about one athlete. The video also shows on their profile.' }
      ];
      const vals = {
        url: cur.youtubeId ? 'https://youtu.be/' + cur.youtubeId : '',
        title: cur.title || '',
        kind: cur.kind || 'fight',
        eventId: cur.eventId || '',
        fighterId: (!cur.boutId && cur.fighterIds && cur.fighterIds[0]) || ''
      };
      const dlg = ui.dialog({
        title: v ? 'Edit video' : 'Add video',
        wide: true,
        body: html`<form class="form-grid" id="video-form" novalidate>
          ${ui.fields(list.slice(0, 1), vals)}
          <div class="video-preview field--full" id="video-preview" aria-live="polite"></div>
          ${ui.fields(list.slice(1), vals)}
          <div class="form-actions field--full"><button class="btn btn--ghost" type="button" data-close>Cancel</button><button class="btn btn--red" type="submit">${v ? 'Save video' : 'Add video'}</button></div>
        </form>`
      });
      const form = $('#video-form', dlg);
      const el = form.elements;
      const preview = $('#video-preview', form);
      const athleteField = el.fighterId.closest('.field');
      const boutName = (b) => [b.red, b.blue].map((c) => (c && c.name) || 'To be announced').join(' vs ');
      let bouts = [];
      let autoTitle = '';

      function showPreview() {
        const id = U.youtubeId(el.url.value);
        preview.innerHTML = String(id
          ? html`<span class="vthumb vthumb--lg">${ui.videoCover({ youtubeId: id })}</span><span class="muted">${icon('check')}YouTube video found.</span>`
          : el.url.value.trim() ? html`<span class="muted">${icon('info')}This isn't a YouTube video link yet.</span>` : '');
      }
      // The bout list follows the chosen event. A chosen bout supplies the athletes, and the title while it is empty.
      function boutChanged() {
        const b = bouts.find((x) => x.id === el.boutId.value);
        athleteField.hidden = !!b;
        if (b && (!el.title.value.trim() || el.title.value === autoTitle)) {
          autoTitle = boutName(b);
          el.title.value = autoTitle;
        }
      }
      async function loadBouts(eventId, selected) {
        el.boutId.disabled = true;
        bouts = eventId ? await store.listBouts(eventId).catch(() => []) : [];
        el.boutId.innerHTML = String(html`<option value="">${eventId && !bouts.length ? 'This event has no bouts yet' : 'Not linked to a bout'}</option>${bouts.map((b) => html`<option value="${b.id}">${boutName(b)}${b.result ? ', ' + ui.resultText(b.result) : ''}</option>`)}`);
        el.boutId.value = bouts.some((b) => b.id === selected) ? selected : '';
        el.boutId.disabled = !bouts.length;
        boutChanged();
      }
      el.url.addEventListener('input', showPreview);
      el.eventId.addEventListener('change', () => loadBouts(el.eventId.value, ''));
      el.boutId.addEventListener('change', boutChanged);
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!ui.validate(form)) return;
        const youtubeId = U.youtubeId(el.url.value);
        if (!youtubeId) return ui.showFieldError(el.url.closest('.field'), "This isn't a YouTube video link. On YouTube, press Share and copy the link.");
        const b = bouts.find((x) => x.id === el.boutId.value);
        const data = {
          youtubeId,
          title: el.title.value.trim(),
          kind: el.kind.value,
          eventId: el.eventId.value,
          boutId: b ? b.id : '',
          fighterIds: b ? b.fighterIds || [] : el.fighterId.value ? [el.fighterId.value] : []
        };
        const btn = $('button[type=submit]', form);
        ui.setBusy(btn, true);
        try {
          await store.saveVideo(v ? v.id : null, data);
          dlg.close();
          drop('videos');
          const ev = events.find((x) => x.id === data.eventId);
          ui.toast(ev && !ev.published
            ? 'Video saved. It shows on the site once \u201c' + ev.title + '\u201d is visible.'
            : v ? 'Video saved.' : 'Video added to the Fight videos page.');
          await rerender();
        } catch (err) {
          ui.toast(ui.errorText(err), 'error');
          ui.setBusy(btn, false);
        }
      });
      showPreview();
      await loadBouts(cur.eventId || '', cur.boutId || '');
    }

    function fighterDialog(f) {
      (async () => {
        const list = ICF.forms.fighterFields({ club: !!f.clubId });
        const priv = await store.getFighterPrivate(f.id).catch(() => ({}));
        const dlg = ui.dialog({
          title: 'Edit ' + U.fullName(f),
          wide: true,
          body: html`<form class="form-grid" id="admin-fighter-form" novalidate>${ui.fields(list, ICF.forms.values(list, f, priv))}
            <div class="form-actions field--full"><button class="btn btn--ghost" type="button" data-close>Cancel</button><button class="btn btn--red" type="submit">Save changes</button></div></form>`
        });
        const form = $('#admin-fighter-form', dlg);
        ui.bindImagePickers(form, ICF.forms.PRESETS);
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          if (!ui.validate(form)) return;
          const btn = $('button[type=submit]', form);
          ui.setBusy(btn, true);
          try {
            await ICF.forms.saveFighter(store, form, list, f);
            dlg.close();
            drop('fighters');
            ui.toast('Fighter saved.');
            await rerender();
          } catch (err) {
            ui.toast(ui.errorText(err), 'error');
            ui.setBusy(btn, false);
          }
        });
      })();
    }

    async function clubDialog(c) {
      const list = ICF.forms.clubFields();
      const priv = await store.getClubPrivate(c.id).catch(() => ({}));
      const dlg = ui.dialog({
        title: 'Edit ' + c.name,
        wide: true,
        body: html`<form class="form-grid" id="admin-club-form" novalidate>${ui.fields(list, ICF.forms.values(list, c, priv))}
          <div class="form-actions field--full"><button class="btn btn--ghost" type="button" data-close>Cancel</button><button class="btn btn--red" type="submit">Save changes</button></div></form>`
      });
      const form = $('#admin-club-form', dlg);
      ui.bindImagePickers(form, ICF.forms.PRESETS);
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!ui.validate(form)) return;
        const btn = $('button[type=submit]', form);
        ui.setBusy(btn, true);
        try {
          await ICF.forms.saveClub(store, form, list, c);
          dlg.close();
          drop('clubs', 'fighters');
          ui.toast('Club saved.');
          await rerender();
        } catch (err) {
          ui.toast(ui.errorText(err), 'error');
          ui.setBusy(btn, false);
        }
      });
    }

    window.addEventListener('hashchange', () => {
      const id = location.hash.slice(1);
      if (id !== active && TABS.some((t) => t[0] === id)) show(id);
    });
    await show(active);
  };
})();
