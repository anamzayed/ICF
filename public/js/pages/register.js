/* Register a fighter for an event (fighter accounts and club accounts).
   An event with poster categories (js/content.js, like the 2027 kickboxing championship) gets the poster's
   form: age group from the date of birth, then that group's weight categories. Other events use the
   site's weight classes. */
(function () {
  'use strict';
  const ICF = window.ICF;

  /* ---------- poster categories ---------- */
  // The event's extra details from js/content.js, matched by id or by name
  function posterOf(ev) {
    if (!ev) return null;
    const list = (ICF.siteContent && ICF.siteContent.events) || [];
    const c = list.find((x) => x.id === ev.id) || list.find((x) => ICF.util.lower(x.title) === ICF.util.lower(ev.title));
    return c && Array.isArray(c.categories) && c.categories.length ? c : null;
  }
  const W = ICF.util.weights;
  // What is saved with the registration and shown to ICF, e.g. "Junior, 57 kg" or "Youth, 91+ kg"
  const entryText = (g, w) => g.name + ', ' + W.text(w);
  const ageText = (g) => (g.maxAge == null ? g.minAge + ' years and above' : g.minAge + ' to ' + g.maxAge + ' years');

  ICF.pages.register = async function ({ store, ui, session }) {
    const { html, $, fmt, icon, enc } = ui;
    const root = $('#register-root');
    const info = $('#register-info');
    const wanted = ui.param('event') || '';
    // Sample events are for previewing other pages: only real events take registrations here
    const events = (await store.listEvents()).filter((e) => ui.registrationOpenNow(e) && !e.sample);
    const back = 'register.html' + (wanted ? '?event=' + enc(wanted) : '');

    /* The poster: event details and the category table, for everyone */
    const featured = events.find((e) => e.id === wanted && posterOf(e)) || events.find(posterOf);
    if (info && featured) {
      const poster = posterOf(featured);
      const p = Object.assign({}, poster, featured);
      info.innerHTML = String(html`<article class="champ">
        <a class="champ__poster" href="${poster.cover || featured.cover}" target="_blank" rel="noopener"><img src="${poster.cover || featured.cover}" alt="Poster: ${featured.title}" loading="lazy"></a>
        <div class="champ__body">
          <p class="champ__kicker">Registration open</p>
          <h2 class="champ__title">${featured.title}</h2>
          <dl class="champ__facts">
            <div><dt>Dates</dt><dd>${p.dates || fmt.date(featured.startsAt)}</dd></div>
            <div><dt>Venue</dt><dd>${[featured.venue, featured.address].filter(Boolean).join(', ')}</dd></div>
            ${p.phone ? html`<div><dt>Contact</dt><dd><a class="link" href="tel:+91${p.phone.replace(/\D/g, '')}">${p.phone}</a></dd></div>` : ''}
          </dl>
          <p class="muted">Open to martial arts clubs, coaches and athletes from across India. Kickboxing, amateur. Your age group and weight category are picked from your date of birth and weight when you register.</p>
        </div>
      </article>`);
    }

    /* Logged out: explain the two account types */
    if (!session) {
      root.innerHTML = String(html`
        <h2 class="h3 reg-start">${featured ? 'Register for the championship' : 'Start here'}</h2>
        <div class="role-cards">
          <a class="role-card role-card--red" href="login.html?mode=signup&role=fighter&next=${enc(back)}">
            <span class="role-card__icon">${icon('user')}</span>
            <span class="role-card__title">I'm a fighter</span>
            <span class="role-card__text">Create your fighter profile and register yourself for events.</span>
            <span class="role-card__cta">Create a fighter account</span>
          </a>
          <a class="role-card role-card--blue" href="login.html?mode=signup&role=club&next=${enc(back)}">
            <span class="role-card__icon">${icon('users')}</span>
            <span class="role-card__title">I run a club or team</span>
            <span class="role-card__text">Add your fighters to one club account and register any of them for events.</span>
            <span class="role-card__cta">Create a club account</span>
          </a>
        </div>
        <p class="center-note">Already have an account? <a class="link" href="login.html?next=${enc(back)}">Log in</a></p>`);
      return;
    }

    if (session.role !== 'fighter' && session.role !== 'club') {
      root.innerHTML = String(ui.empty({
        icon: 'shield',
        title: 'This account is for running ICF',
        text: 'To register a fighter, log in with a fighter or club account.',
        action: session.isAdmin ? html`<a class="btn btn--red" href="admin.html">Open the admin panel</a>` : ''
      }));
      return;
    }
    if (!events.length) {
      root.innerHTML = String(ui.empty({
        icon: 'calendar',
        title: 'Registration is closed for now',
        text: 'No event is taking registrations at the moment. ICF opens registration when a new fight night is announced.',
        action: html`<a class="btn btn--ghost" href="events.html">See events</a><a class="btn btn--ghost" href="dashboard.html">Go to your dashboard</a>`
      }));
      return;
    }

    const isClub = session.role === 'club';
    let roster;
    if (isClub) {
      const club = await store.getClub(session.uid);
      if (!club) {
        root.innerHTML = String(ui.empty({ icon: 'users', title: 'Set up your club first', text: 'Add your club details, then add fighters to your team.', action: html`<a class="btn btn--red" href="dashboard.html#club">Set up your club</a>` }));
        return;
      }
      roster = await store.listFighters({ scope: 'mine' });
      if (!roster.length) {
        root.innerHTML = String(ui.empty({ icon: 'users', title: 'Add fighters to your team first', text: 'Each fighter needs a profile with their date of birth and weight before you can register them.', action: html`<a class="btn btn--red" href="dashboard.html#fighters">Add a fighter</a>` }));
        return;
      }
    } else {
      const me = await store.getFighter(session.uid);
      if (!me) {
        root.innerHTML = String(ui.empty({ icon: 'user', title: 'Create your fighter profile first', text: 'ICF needs your date of birth and weight to place you in the right age group and weight category.', action: html`<a class="btn btn--red" href="dashboard.html#profile">Create your fighter profile</a>` }));
        return;
      }
      roster = [me];
    }

    let mine = await store.listRegistrations({ scope: 'mine' });
    const settingsClasses = ui.classes();
    const state = {
      eventId: (events.find((e) => e.id === wanted) || featured || events[0]).id,
      fighterId: (roster.find((f) => f.id === ui.param('fighter')) || roster[0]).id,
      dob: '',
      group: '',
      ruleset: '', // the kickboxing event, like "K1"
      weight: '', // the weight category, like "57 kg", once picked
      follow: true // it still goes with the current weight, because nobody picked another one
    };
    const ev = () => events.find((e) => e.id === state.eventId);
    const fighter = () => roster.find((f) => f.id === state.fighterId);
    const existing = () => mine.find((r) => r.eventId === state.eventId && r.fighterId === state.fighterId && r.status !== 'withdrawn');
    const classOptions = (e) => {
      const allowed = e.weightClasses && e.weightClasses.length ? settingsClasses.filter((c) => e.weightClasses.includes(c.id)) : settingsClasses;
      return allowed.map((c) => [c.id, c.name + ' (up to ' + c.limitKg + ' kg)']);
    };
    const discOptions = (e) => (e.disciplines && e.disciplines.length ? e.disciplines : ui.disciplines());

    // Kickboxing has its own events (K1, Low kick...). Other disciplines don't ask.
    const kickEvents = (window.ICF_CONFIG || {}).kickboxingEvents || [];
    const kickField = (disc) => (disc === 'Kickboxing' && kickEvents.length
      ? ui.field({ name: 'ruleset', label: 'Kickboxing event', type: 'select', required: true, span: 'full', options: kickEvents.map((k) => [k, k]), placeholder: 'Choose an event' }, state.ruleset)
      : '');

    await loadFighter(); // before the form is drawn, so its button works from the moment it shows
    root.innerHTML = String(html`<div class="reg-grid">
      <form class="panel" id="reg-form" novalidate>
        <h2 class="h3">Registration details</h2>
        <div class="form-grid" id="reg-fields"></div>
        <div class="consents">
          ${ui.field({ name: 'fit', type: 'toggle', required: true, label: 'The fighter is medically fit to compete and will bring a medical certificate if ICF asks for one.' })}
          ${ui.field({ name: 'rules', type: 'toggle', required: true, label: ui.raw('The fighter agrees to the ICF rules and the <a class="link" href="legal.html#terms" target="_blank">participation terms</a>.') })}
          <div id="minor-consent"></div>
        </div>
        <p class="note" id="dup-note" hidden></p>
        <div class="form-actions form-actions--start">
          <button class="btn btn--red btn--lg" type="submit" id="reg-submit">Send registration</button>
        </div>
      </form>
      <aside class="panel panel--quiet reg-aside">
        <h2 class="h3">What happens next</h2>
        <ol class="steps-mini">
          <li>ICF reviews the registration.</li>
          <li>The status changes to <strong>Approved</strong> or <strong>Declined</strong>. Approved fighters get an entry number. You can see both below and in your dashboard.</li>
          <li>ICF matches approved fighters in the same age group and weight category. The bout and its time show in your dashboard.</li>
        </ol>
      </aside>
    </div>
    <section class="reg-list" aria-labelledby="mine-title">
      <h2 class="h3" id="mine-title">Your event registrations</h2>
      <div id="mine-list"></div>
    </section>`);

    const form = $('#reg-form');

    /* The fields of a poster event: age group and weight category */
    function posterFields(e, f, poster) {
      const age = W.ageIn(state.dob, poster.ageYear);
      const fits = W.groupsFor(poster, age);
      if (age != null && !fits.length) {
        return html`<div class="field field--full"><p class="note note--warn">${icon('info')}By date of birth this fighter is ${age} in ${poster.ageYear}. The championship's age groups start at ${poster.categories[0].minAge}.</p></div>`;
      }
      if (!fits.some((g) => g.id === state.group)) state.group = (W.bestGroup(fits) || {}).id || '';
      const g = poster.categories.find((x) => x.id === state.group);
      const kg = form.elements.weightKg ? form.elements.weightKg.value : f.weightKg;
      const { pick, follow } = W.start(g, state.weight, kg);
      state.follow = follow;
      const why = !g ? 'Choose the age group first.'
        : pick == null ? 'Enter the current weight to get a suggestion.'
          : follow ? 'Suggested from the current weight.' : '';
      return html`
        ${ui.field({ name: 'ageGroup', label: 'Age group', type: 'select', required: true, options: fits.map((x) => [x.id, x.name + ' (' + ageText(x) + ')']), placeholder: fits.length > 1 && age == null ? 'Choose an age group' : '',
          help: age != null ? 'From the date of birth: ' + age + ' in ' + poster.ageYear + '.' + (fits.length > 1 ? ' Fits more than one group: choose one.' : '') : 'Add a date of birth to the fighter profile to pick this for you.' }, state.group)}
        ${ui.field({ name: 'weightKg', label: 'Current weight', type: 'number', required: true, min: 10, max: 250, step: 0.1, suffix: 'kg', inputmode: 'decimal' }, kg || '')}
        ${ui.field({ name: 'weightClass', label: 'Weight category', type: 'select', required: true, span: 'full', placeholder: 'Choose a weight category',
          options: g ? g.weights.map((w) => [entryText(g, w), W.label(w)]) : [],
          help: why + (g ? ' The fighter must make the weight at the weigh-in.' : '') }, g && pick != null ? entryText(g, pick) : '')}
        <div class="field field--full"><span class="field__label">Discipline</span><p class="field__static">Kickboxing</p></div>
        ${kickField('Kickboxing')}
        <div class="field field--half"><span class="field__label">Level</span><p class="field__static">Amateur</p></div>`;
    }

    async function loadFighter() {
      state.weight = '';
      state.follow = true;
      state.dob = '';
      try {
        const p = await store.getFighterPrivate(state.fighterId);
        state.dob = (p && p.dob) || '';
      } catch (e) { /* private details unavailable */ }
    }
    function minorCheck() {
      const box = $('#minor-consent');
      const age = ui.ageFrom(state.dob);
      box.innerHTML = age != null && age < 18
        ? String(ui.field({ name: 'guardian', type: 'toggle', required: true, label: 'The fighter is under 18. A parent or guardian has agreed to this registration and their details are in the fighter profile.' }))
        : '';
    }
    function renderFields() {
      const e = ev();
      const f = fighter();
      const poster = posterOf(e);
      let body;
      if (poster) {
        body = posterFields(e, f, poster);
      } else {
        const suggested = ui.classOfFighter(f);
        const classOpts = classOptions(e);
        const pick = suggested && classOpts.some((o) => o[0] === suggested.id) ? suggested.id : '';
        const disc = (f.disciplines || []).find((d) => discOptions(e).includes(d)) || '';
        body = html`
          ${ui.field({ name: 'discipline', label: 'Discipline', type: 'select', required: true, span: 'full', options: discOptions(e), placeholder: 'Choose a discipline' }, disc)}
          <div id="kick-event" class="field--full" ${disc === 'Kickboxing' ? '' : ui.raw('hidden')}>${kickField(disc)}</div>
          ${ui.field({ name: 'weightClass', label: 'Weight class', type: 'select', required: true, options: classOpts, placeholder: 'Choose a weight class', help: suggested ? 'From the fighter profile.' : 'Add a weight to the fighter profile to get a suggestion.' }, pick)}
          ${ui.field({ name: 'weightKg', label: 'Current weight', type: 'number', required: true, min: 30, max: 250, step: 0.1, suffix: 'kg', inputmode: 'decimal' }, f.weightKg || '')}
          ${ui.field({ name: 'level', label: 'Level', type: 'radios', required: true, options: [['amateur', 'Amateur'], ['semi-pro', 'Semi-pro'], ['pro', 'Professional']] }, f.level || 'amateur')}`;
      }
      $('#reg-fields').innerHTML = String(html`
        ${ui.field({ name: 'eventId', label: 'Event', type: 'select', required: true, span: 'full', options: events.map((x) => [x.id, x.title + ', ' + fmt.date(x.startsAt)]) }, state.eventId)}
        ${isClub
          ? ui.field({ name: 'fighterId', label: 'Fighter', type: 'select', required: true, span: poster ? 'full' : '', options: roster.map((x) => [x.id, ICF.util.fullName(x) + (x.weightKg ? ', ' + x.weightKg + ' kg' : '')]) }, state.fighterId)
          : html`<div class="field ${poster ? 'field--full' : 'field--half'}"><span class="field__label">Fighter</span><p class="field__static">${ICF.util.fullName(f)}</p></div>`}
        ${body}
        ${ui.field({ name: 'notes', label: 'Notes for ICF', type: 'textarea', rows: 3, maxlength: 600, optional: true, span: 'full', placeholder: poster ? 'Anything else ICF should know.' : 'Preferred opponent, dates you can\u2019t make, or anything else ICF should know.' })}`);
      const dup = existing();
      const note = $('#dup-note');
      note.hidden = !dup;
      if (dup) note.innerHTML = String(html`${icon('info')}This fighter is already registered for this event. Status: <strong>${ui.label('reg', dup.status)}</strong>.`);
      $('#reg-submit').disabled = !!dup;
      minorCheck();
    }
    async function changeFighter() {
      state.group = '';
      state.ruleset = '';
      await loadFighter();
      if (form.elements.weightKg) form.elements.weightKg.value = fighter().weightKg || '';
      renderFields();
    }
    function renderMine() {
      const rows = mine.filter((r) => r.status !== 'withdrawn' || r.updatedAt > Date.now() - 864e5 * 30);
      $('#mine-list').innerHTML = String(rows.length
        ? ui.table([
            { label: 'Event', cell: (r) => html`<a class="link" href="event.html?id=${enc(r.eventId)}">${r.eventTitle}</a>` },
            { label: 'Fighter', cell: (r) => r.fighterName },
            { label: 'Entry no.', cell: (r) => (['approved', 'matched'].includes(r.status) && r.entryNo ? html`<strong class="num">${r.entryNo}</strong>` : html`<span class="muted">\u2014</span>`) },
            { label: 'Category', cell: (r) => html`${ui.className(r.weightClass)}<span class="muted"> ${ui.disciplineText(r)}</span>` },
            { label: 'Status', cell: (r) => html`${ui.pill('reg', r.status)}${r.adminNote ? html`<span class="cell-note">${r.adminNote}</span>` : ''}` },
            { label: '', cls: 'cell-actions', cell: (r) => (['pending', 'approved'].includes(r.status) ? html`<button class="btn btn--ghost btn--sm" type="button" data-withdraw="${r.id}">Withdraw</button>` : '') }
          ], rows)
        : html`<p class="muted">No event registrations yet. They appear here with their status.</p>`);
    }
    renderFields();
    renderMine();

    function checkWeight() {
      const kg = Number(form.elements.weightKg.value);
      const wrap = form.elements.weightKg.closest('.field');
      const poster = posterOf(ev());
      if (poster) {
        const m = /, (\d+(?:\.\d+)?) kg$/.exec(form.elements.weightClass.value || '');
        const limit = m ? Number(m[1]) : null;
        ui.showFieldError(wrap, kg && limit && kg > limit ? 'Over the ' + limit + ' kg limit of this category. Choose a heavier category, or the fighter must make ' + limit + ' kg at the weigh-in.' : '');
        return;
      }
      const limit = ui.classLimit(form.elements.weightClass.value);
      ui.showFieldError(wrap, kg && limit && kg > limit + 3 ? 'This is more than 3 kg over the ' + ui.className(form.elements.weightClass.value).toLowerCase() + ' limit. Check the weight class.' : '');
    }
    form.addEventListener('change', async (e) => {
      const name = e.target.name;
      if (name === 'eventId') {
        state.eventId = e.target.value;
        state.group = '';
        renderFields();
        return;
      }
      if (name === 'fighterId') {
        state.fighterId = e.target.value;
        await changeFighter();
        return;
      }
      if (name === 'ageGroup') {
        state.group = e.target.value;
        renderFields();
        return;
      }
      if (name === 'ruleset') state.ruleset = e.target.value;
      if (name === 'discipline') {
        const box = $('#kick-event');
        box.innerHTML = String(kickField(e.target.value));
        box.hidden = !box.innerHTML;
      }
      const poster = posterOf(ev());
      const g = poster && poster.categories.find((x) => x.id === state.group);
      if (g && (name === 'weightClass' || name === 'weightKg')) {
        // The category goes with the weight until another one is picked by hand
        const fits = W.fit(g, form.elements.weightKg.value);
        if (name === 'weightClass') {
          state.weight = ICF.util.classParts(e.target.value).weight;
          state.follow = fits != null && W.text(fits) === state.weight;
        } else if (state.follow && fits != null) {
          state.weight = W.text(fits);
          form.elements.weightClass.value = entryText(g, fits);
        }
      }
      if (name === 'weightKg' || name === 'weightClass') checkWeight();
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!ui.validate(form)) return;
      const btn = $('#reg-submit');
      const poster = posterOf(ev());
      ui.setBusy(btn, true);
      try {
        await store.registerFighter({
          eventId: state.eventId,
          fighterId: state.fighterId,
          discipline: poster ? 'Kickboxing' : form.elements.discipline.value,
          ruleset: form.elements.ruleset ? form.elements.ruleset.value : '',
          weightClass: form.elements.weightClass.value,
          weightKg: form.elements.weightKg.value,
          level: poster ? 'amateur' : ($('input[name=level]:checked', form) || {}).value,
          notes: form.elements.notes.value
        });
        ui.toast('Registration sent. ICF will review it and update the status.');
        mine = await store.listRegistrations({ scope: 'mine' });
        renderMine();
        renderFields();
        $('#mine-title').scrollIntoView({ behavior: 'smooth', block: 'start' });
      } catch (err) {
        ui.toast(ui.errorText(err), 'error');
      } finally {
        ui.setBusy(btn, false);
        if (existing()) btn.disabled = true;
      }
    });
    $('#mine-list').addEventListener('click', async (e) => {
      const b = e.target.closest('[data-withdraw]');
      if (!b) return;
      const ok = await ui.confirmBox('Withdraw this registration? You can register again later while registration is open.', { title: 'Withdraw registration', confirmText: 'Withdraw', danger: true });
      if (!ok) return;
      try {
        await store.withdrawRegistration(b.dataset.withdraw);
        ui.toast('Registration withdrawn.');
        mine = await store.listRegistrations({ scope: 'mine' });
        renderMine();
        renderFields();
      } catch (err) {
        ui.toast(ui.errorText(err), 'error');
      }
    });
  };
})();
