/* Dashboard for fighter and club accounts */
(function () {
  'use strict';
  const ICF = window.ICF;

  ICF.pages.dashboard = async function ({ store, ui, session }) {
    if (!ui.requireLogin(session, 'dashboard.html')) return;
    const { html, $, $$, fmt, icon, enc } = ui;
    const forms = ICF.forms;
    const root = $('#dash-root');
    const role = session.role;
    const TABS = {
      fighter: [['profile', 'My profile', 'user'], ['registrations', 'Event registrations', 'calendar'], ['bouts', 'Bouts', 'list'], ['tickets', 'Tickets', 'ticket'], ['account', 'Account', 'settings']],
      club: [['club', 'Club', 'shield'], ['fighters', 'Fighters', 'users'], ['registrations', 'Event registrations', 'calendar'], ['bouts', 'Bouts', 'list'], ['tickets', 'Tickets', 'ticket'], ['account', 'Account', 'settings']],
      other: [['tickets', 'Tickets', 'ticket'], ['account', 'Account', 'settings']]
    };
    const tabs = TABS[role] || TABS.other;
    let active = tabs.some((t) => t[0] === location.hash.slice(1)) ? location.hash.slice(1) : tabs[0][0];
    const firstName = role === 'club' ? (session.name || '') : (session.name || '').split(' ')[0];

    root.innerHTML = String(html`
      <header class="dash-head">
        <div>
          <p class="dash-head__role">${role === 'club' ? 'Club account' : role === 'fighter' ? 'Fighter account' : 'ICF account'}</p>
          <h1 class="h2">${firstName ? 'Hello, ' + firstName : 'Your dashboard'}</h1>
        </div>
        <div class="dash-head__actions">
          ${session.isAdmin ? html`<a class="btn btn--blue" href="admin.html">${icon('settings')}Admin panel</a>` : ''}
        </div>
      </header>
      <div id="dash-notices"></div>
      <div class="dash">
        <nav class="dash__nav" aria-label="Dashboard sections">
          ${tabs.map(([id, text, ic]) => html`<a class="dash__tab" href="#${id}" data-tab="${id}" ${id === active ? ui.raw('aria-current="page"') : ''}>${icon(ic)}<span>${text}</span></a>`)}
        </nav>
        <div class="dash__panel" id="dash-panel" tabindex="-1"></div>
      </div>`);

    /* Notices: welcome and email confirmation */
    const notices = [];
    if (ui.param('welcome') === '1') {
      notices.push(html`<div class="status status--ok"><span class="status__icon">${icon('check')}</span><div><h2 class="status__title">Account created</h2>
        <p>${role === 'club' ? 'Next, add your club details, then add your fighters.' : 'Next, create your fighter profile so you can register for events.'}</p></div></div>`);
    }
    if (store.mode === 'live' && !session.emailVerified) {
      notices.push(html`<div class="status status--warn"><span class="status__icon">${icon('mail')}</span><div><h2 class="status__title">Confirm your email</h2>
        <p>We sent a link to <strong>${session.email}</strong>. ${role === 'admin' ? 'Confirm it to open the admin panel.' : 'Confirming helps you reset your password later.'}</p>
        <div class="status__actions"><button class="btn btn--ghost btn--sm" type="button" data-resend>Send the link again</button><button class="btn btn--ghost btn--sm" type="button" data-verified>I've confirmed it</button></div></div></div>`);
    }
    $('#dash-notices').innerHTML = String(html`${notices}`);
    const resend = $('[data-resend]');
    if (resend) resend.addEventListener('click', async () => {
      ui.setBusy(resend, true);
      try {
        await store.sendVerification();
        ui.toast('Confirmation email sent. Check your inbox and spam folder.');
      } catch (e) {
        ui.toast(ui.errorText(e), 'error');
      }
      ui.setBusy(resend, false);
    });
    const verified = $('[data-verified]');
    if (verified) verified.addEventListener('click', async () => {
      const s = await store.reloadUser();
      if (s && s.emailVerified) location.reload();
      else ui.toast("Your email isn't confirmed yet. Open the link in the email, then try again.", 'error');
    });

    const panel = $('#dash-panel');
    $$('.dash__tab', root).forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault();
      show(a.dataset.tab, true);
    }));
    window.addEventListener('hashchange', () => {
      const id = location.hash.slice(1);
      if (tabs.some((t) => t[0] === id)) show(id, false);
    });

    async function show(id, push) {
      active = id;
      $$('.dash__tab', root).forEach((a) => (a.dataset.tab === id ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
      ui.tabStrip($('.dash__nav', root));
      if (push) history.replaceState(null, '', '#' + id);
      panel.onclick = null;
      panel.innerHTML = String(ui.skeleton(3, 'skeleton--row'));
      try {
        await PANELS[id]();
      } catch (e) {
        console.error(e);
        panel.innerHTML = String(ui.empty({ icon: 'alert', title: "This section couldn't load", text: ui.errorText(e) }));
      }
    }

    /* ---------- panels ---------- */
    const PANELS = {
      async profile() {
        const me = await store.getFighter(session.uid);
        const priv = me ? await store.getFighterPrivate(session.uid) : {};
        const list = forms.fighterFields({ self: true });
        const vals = me ? forms.values(list, me, priv) : { firstName: (session.name || '').split(' ')[0], lastName: (session.name || '').split(' ').slice(1).join(' '), state: 'Kerala', country: 'Indian', level: 'amateur', gender: 'male' };
        if (!me) vals.email = session.email;
        panel.innerHTML = String(html`
          <div class="panel-head">
            <div>
              <h2 class="h3">${me ? 'Your fighter profile' : 'Create your fighter profile'}</h2>
              <p class="muted">${me ? 'Your details for registering in ICF events. Keep your weight up to date.' : 'Fill this in once to register for ICF events.'}</p>
            </div>
            ${me ? html`<div class="panel-head__side">${me.verified ? html`<span class="tag tag--verified">${icon('shield')}Verified</span>` : ''}
              <a class="btn btn--ghost btn--sm" href="fighter.html?id=${enc(me.id)}">${icon('eye')}View profile</a></div>` : ''}
          </div>
          <form class="form-grid" id="profile-form" novalidate>
            ${ui.fields(list, vals)}
            <div class="form-actions form-actions--start field--full">
              <button class="btn btn--red btn--lg" type="submit">${me ? 'Save changes' : 'Create profile'}</button>
            </div>
          </form>`);
        const form = $('#profile-form');
        forms.bindFighter(form, me);
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          if (!ui.validate(form)) return;
          const btn = $('button[type=submit]', form);
          ui.setBusy(btn, true);
          try {
            await forms.saveFighter(store, form, list, me);
            ui.toast(me ? 'Profile saved.' : 'Profile created. ICF will verify it soon.');
            await PANELS.profile();
          } catch (err) {
            ui.toast(ui.errorText(err), 'error');
            ui.setBusy(btn, false);
          }
        });
      },

      async club() {
        const club = await store.getClub(session.uid);
        const priv = club ? await store.getClubPrivate(session.uid) : {};
        const list = forms.clubFields();
        const vals = club ? forms.values(list, club, priv) : { name: session.name, state: 'Kerala', email: session.email };
        if (club) vals.logo = club.thumb;
        panel.innerHTML = String(html`
          <div class="panel-head">
            <div>
              <h2 class="h3">${club ? 'Club profile' : 'Set up your club'}</h2>
              <p class="muted">${club ? 'Your club name appears on every fighter you add.' : 'Add your club details. Then add your fighters in the Fighters tab.'}</p>
            </div>
          </div>
          <form class="form-grid" id="club-form" novalidate>
            ${ui.fields(list, vals)}
            <div class="form-actions form-actions--start field--full"><button class="btn btn--red btn--lg" type="submit">${club ? 'Save changes' : 'Save club'}</button></div>
          </form>`);
        const form = $('#club-form');
        ui.bindImagePickers(form, forms.PRESETS);
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          if (!ui.validate(form)) return;
          const btn = $('button[type=submit]', form);
          ui.setBusy(btn, true);
          try {
            await forms.saveClub(store, form, list, club);
            ui.toast(club ? 'Club saved.' : 'Club saved. Next, add your fighters.');
            if (!club) return show('fighters', true);
            await PANELS.club();
          } catch (err) {
            ui.toast(ui.errorText(err), 'error');
            ui.setBusy(btn, false);
          }
        });
      },

      async fighters() {
        const club = await store.getClub(session.uid);
        if (!club) {
          panel.innerHTML = String(ui.empty({ icon: 'shield', title: 'Set up your club first', text: 'Add your club details, then come back to add fighters.', action: html`<a class="btn btn--red" href="#club" data-go="club">Set up your club</a>` }));
          $('[data-go]', panel).addEventListener('click', (e) => { e.preventDefault(); show('club', true); });
          return;
        }
        const [mine, regs] = await Promise.all([store.listFighters({ scope: 'mine' }), store.listRegistrations({ scope: 'mine' })]);
        const codes = ui.entryNumbers(regs);
        const roster = mine.sort((a, b) => ICF.util.fullName(a).localeCompare(ICF.util.fullName(b)));
        panel.innerHTML = String(html`
          <div class="panel-head">
            <div><h2 class="h3">Your fighters</h2><p class="muted">${roster.length} ${roster.length === 1 ? 'fighter' : 'fighters'} in ${club.name}. New profiles go public after ICF verifies them.</p></div>
            <div class="panel-head__side"><button class="btn btn--red" type="button" data-add>${icon('plus')}Add a fighter</button></div>
          </div>
          ${roster.length
            ? ui.table([
                { label: 'Fighter', cell: (f) => html`<span class="cell-person">${ui.photo(f.thumb, ICF.util.fullName(f), 'neutral', 'photo--xs')}<span><strong>${ICF.util.fullName(f)}</strong>${f.nickname ? html`<span class="muted"> \u201c${f.nickname}\u201d</span>` : ''}</span></span>` },
                { label: 'Entry no.', cell: (f) => ui.entryCell(codes[f.id]) },
                { label: 'Weight category', cell: (f) => ui.fighterClass(f) || '—' },
                { label: 'Record', cell: (f) => html`<span class="num">${ICF.util.recordText(f)}</span>` },
                { label: 'Status', cell: (f) => (f.verified ? html`<span class="tag tag--verified">${icon('shield')}Verified</span>` : '') },
                { label: '', cls: 'cell-actions', cell: (f) => html`<a class="btn btn--ghost btn--sm" href="register.html?fighter=${enc(f.id)}">Register</a>
                    <button class="icon-btn" type="button" data-edit="${f.id}" aria-label="Edit ${ICF.util.fullName(f)}">${icon('edit')}</button>
                    <button class="icon-btn icon-btn--danger" type="button" data-del="${f.id}" aria-label="Remove ${ICF.util.fullName(f)}">${icon('trash')}</button>` }
              ], roster)
            : ui.empty({ icon: 'users', title: 'No fighters yet', text: 'Add each fighter with their date of birth and weight. You can then register them for events.' })}`);
        const open = async (f) => {
          const list = forms.fighterFields({ club: true });
          const priv = f ? await store.getFighterPrivate(f.id) : {};
          const vals = f ? forms.values(list, f, priv) : { state: 'Kerala', country: 'Indian', level: 'amateur', gender: 'male' };
          const dlg = ui.dialog({
            title: f ? 'Edit ' + ICF.util.fullName(f) : 'Add a fighter',
            wide: true,
            body: html`<form class="form-grid" id="fighter-form" novalidate>${ui.fields(list, vals)}
              <div class="form-actions field--full"><button class="btn btn--ghost" type="button" data-close>Cancel</button><button class="btn btn--red" type="submit">${f ? 'Save changes' : 'Add fighter'}</button></div></form>`
          });
          const form = $('#fighter-form', dlg);
          forms.bindFighter(form, f);
          form.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (!ui.validate(form)) return;
            const btn = $('button[type=submit]', form);
            ui.setBusy(btn, true);
            try {
              await forms.saveFighter(store, form, list, f);
              dlg.close();
              ui.toast(f ? 'Fighter saved.' : 'Fighter added. ICF will verify the profile soon.');
              await PANELS.fighters();
            } catch (err) {
              ui.toast(ui.errorText(err), 'error');
              ui.setBusy(btn, false);
            }
          });
        };
        $('[data-add]', panel).addEventListener('click', () => open(null));
        panel.onclick = async (e) => {
          const ed = e.target.closest('[data-edit]');
          const del = e.target.closest('[data-del]');
          if (ed) open(roster.find((f) => f.id === ed.dataset.edit));
          if (del) {
            const f = roster.find((x) => x.id === del.dataset.del);
            const ok = await ui.confirmBox('Remove ' + ICF.util.fullName(f) + ' from your club? Their profile and photo are deleted. Past registrations stay on record.', { title: 'Remove fighter', confirmText: 'Remove', danger: true });
            if (!ok) return;
            try {
              await store.deleteFighter(f.id);
              ui.toast('Fighter removed.');
              await PANELS.fighters();
            } catch (err) {
              ui.toast(ui.errorText(err), 'error');
            }
          }
        };
      },

      async registrations() {
        const regs = await store.listRegistrations({ scope: 'mine' });
        panel.innerHTML = String(html`
          <div class="panel-head">
            <div><h2 class="h3">Event registrations</h2><p class="muted">Every event registration and its status. ICF gives an entry number when it approves one.</p></div>
          </div>
          ${regs.length
            ? ui.table([
                { label: 'Event', cell: (r) => html`<a class="link" href="event.html?id=${enc(r.eventId)}">${r.eventTitle}</a>` },
                { label: 'Fighter', cell: (r) => r.fighterName },
                { label: 'Entry no.', cell: (r) => (['approved', 'matched'].includes(r.status) && r.entryNo ? html`<strong class="num">${r.entryNo}</strong>` : html`<span class="muted">\u2014</span>`) },
                { label: 'Category', cell: (r) => html`${ui.className(r.weightClass)}<span class="muted"> ${ui.disciplineText(r)}</span>` },
                { label: 'Sent', cell: (r) => fmt.stamp(r.createdAt) },
                { label: 'Status', cell: (r) => html`${ui.pill('reg', r.status)}${r.adminNote ? html`<span class="cell-note">${r.adminNote}</span>` : ''}` }
              ], regs)
            : ui.empty({ icon: 'calendar', title: 'No event registrations yet', text: 'Register for an open event and follow its status here.', action: html`<a class="btn btn--red" href="register.html">Register a fighter</a>` })}`);
      },

      async bouts() {
        const mine = role === 'club' ? await store.listFighters({ scope: 'mine' }) : [await store.getFighter(session.uid)].filter(Boolean);
        // by id, so a bout between two fighters of one club shows once
        const all = Object.values(Object.fromEntries((await Promise.all(mine.map((f) => store.listFighterBouts(f.id)))).flat().map((b) => [b.id, b])));
        const evIds = Array.from(new Set(all.map((b) => b.eventId)));
        const evs = {};
        (await Promise.all(evIds.map((id) => store.getEvent(id)))).forEach((e) => e && (evs[e.id] = e));
        // newest event first, its bouts in running order
        const groups = Object.values(evs).sort((x, y) => String(y.startsAt).localeCompare(String(x.startsAt)))
          .map((ev) => ({ ev, bouts: all.filter((b) => b.eventId === ev.id).sort((x, y) => x.order - y.order) }));
        panel.innerHTML = String(html`
          <div class="panel-head"><div><h2 class="h3">Bouts</h2><p class="muted">${role === 'club' ? 'Your fighters\u2019' : 'Your'} bouts in ICF events, with their times and results.</p></div></div>
          ${groups.length
            ? html`<div class="card-list">${groups.map(({ ev, bouts }) => html`<section class="next-bout"><h3 class="next-bout__title"><a class="link" href="event.html?id=${enc(ev.id)}#bouts">${ev.title}</a>, ${fmt.date(ev.startsAt)}</h3>${bouts.map((b) => ui.boutRow(b, { day: !!ev.endsOn }))}</section>`)}</div>`
            : ui.empty({ icon: 'list', title: 'No bouts yet', text: 'When ICF puts ' + (role === 'club' ? 'one of your fighters' : 'you') + ' in a bout, it shows here and in the bout list on the event page.' })}`);
      },

      async tickets() {
        const list = await store.listBookings({ scope: 'mine' });
        panel.innerHTML = String(html`
          <div class="panel-head">
            <div><h2 class="h3">Tickets</h2><p class="muted">Tickets booked while logged in to this account.</p></div>
          </div>
          ${list.length
            ? ui.table([
                { label: 'Booking', cell: (t) => html`<a class="link num" href="ticket.html?id=${enc(t.id)}">${t.id}</a>` },
                { label: 'Event', cell: (t) => t.eventTitle },
                { label: 'Tickets', cell: (t) => t.tierName + ' \u00d7 ' + t.qty },
                { label: 'Total', cell: (t) => html`<span class="num">${fmt.money(t.total)}</span>` },
                { label: 'Status', cell: (t) => ui.pill('ticket', t.status) }
              ], list)
            : ui.empty({ icon: 'ticket', title: 'No tickets yet', text: 'Tickets you book while logged in show here.', action: html`<a class="btn btn--red" href="tickets.html">${icon('ticket')}Book tickets</a>` })}`);
      },

      async account() {
        panel.innerHTML = String(html`
          <div class="panel-head"><div><h2 class="h3">Account</h2></div></div>
          <dl class="facts">
            <div class="facts__row"><dt>${icon('mail')}Email</dt><dd>${session.email}${store.mode === 'live' ? html` ${session.emailVerified ? html`<span class="tag tag--verified">${icon('check')}Confirmed</span>` : html`<span class="pill pill--pending">Not confirmed</span>`}` : ''}</dd></div>
            <div class="facts__row"><dt>${icon('user')}Account type</dt><dd>${role === 'club' ? 'Club' : role === 'fighter' ? 'Fighter' : 'ICF staff'}${session.isAdmin ? ', admin' : ''}</dd></div>
          </dl>
          ${role !== 'club' ? html`<form class="form-grid account-form" id="name-form" novalidate>
            ${ui.field({ name: 'name', label: 'Display name', required: true, maxlength: 80 }, session.name)}
            <div class="form-actions form-actions--start field--half"><button class="btn btn--ghost" type="submit">Save name</button></div>
          </form>` : ''}
          <div class="account-actions">
            <button class="btn btn--ghost" type="button" data-reset>${icon('refresh')}Email me a password reset link</button>
            <button class="btn btn--ghost" type="button" data-logout>${icon('logout')}Log out</button>
          </div>`);
        const nameForm = $('#name-form', panel);
        if (nameForm) nameForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          if (!ui.validate(nameForm)) return;
          try {
            await store.updateName(nameForm.elements.name.value);
            ui.toast('Name saved.');
          } catch (err) {
            ui.toast(ui.errorText(err), 'error');
          }
        });
        $('[data-reset]', panel).addEventListener('click', async (e) => {
          const b = e.currentTarget;
          ui.setBusy(b, true);
          await store.resetPassword(session.email).catch(() => {});
          ui.toast(store.mode === 'demo' ? 'Preview mode does not send emails.' : 'Reset link sent to ' + session.email + '.');
          ui.setBusy(b, false);
        });
        $('[data-logout]', panel).addEventListener('click', async () => {
          await store.signOut();
          location.href = 'index.html';
        });
      }
    };

    store.onAuth((s) => {
      if (!s) location.replace('login.html');
    });
    await show(active, false);
  };
})();
