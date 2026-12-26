/* Book tickets: three short steps (tickets, your details, then pay and get the ticket on the ticket page) */
(function () {
  'use strict';
  const ICF = window.ICF;

  ICF.pages.tickets = async function ({ store, ui, settings, session }) {
    const { html, $, $$, fmt, icon, enc } = ui;
    const root = $('#book-root');
    const site = window.ICF_CONFIG.site || {};

    $('#find-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const code = e.target.elements.code.value.trim();
      if (!code) return ui.showFieldError($('.field', e.target), 'Enter your booking code.');
      location.href = 'ticket.html?id=' + enc(ICF.util.normCode(code));
    });

    // A free event that came with the site files shows even before the admin adds it.
    // Sample events (preview only, never on the live site) go last, so a real event is picked first.
    const all = await store.listEvents();
    const sellable = (e) => ui.ticketsOpenNow(e) && ICF.util.tierList(e.tiers).length;
    const extra = ICF.util.missingSiteEvents(all).filter((c) => sellable(c) && ui.isFreeEntry(c));
    const events = all.filter((e) => sellable(e) && !e.sample).concat(extra, all.filter((e) => sellable(e) && e.sample));
    // Booking help is only for events that are booked and paid for.
    if (!events.some((e) => !ui.isFreeEntry(e))) $('#tix-help').hidden = true;
    if (!events.length) {
      root.innerHTML = String(ui.empty({
        icon: 'ticket',
        title: 'No tickets on sale right now',
        text: 'Tickets go on sale here when ICF announces the next fight night.',
        action: html`<a class="btn btn--red" href="events.html">See events</a>
          <a class="btn btn--ghost" href="${site.instagram}" target="_blank" rel="noopener">${icon('instagram')}Follow @${site.instagramHandle}</a>`
      }));
      return;
    }

    const upi = !!settings.upiId;
    const state = {
      eventId: (events.find((e) => e.id === ui.param('event')) || events[0]).id,
      tierId: ui.param('tier') || '',
      qty: 1,
      step: 1
    };
    const current = () => events.find((e) => e.id === state.eventId);
    const tiersOf = (ev) => ICF.util.tierList(ev.tiers);
    // An event whose every ticket costs nothing is free entry: no payment step.
    const isFree = (ev) => tiersOf(ev).every((t) => !Number(t.price));
    const price = (n) => (Number(n) ? fmt.money(n) : 'Free');
    function pickTier() {
      const tiers = tiersOf(current());
      if (!tiers.some((t) => t.id === state.tierId && !t.soldOut)) {
        const first = tiers.find((t) => !t.soldOut);
        state.tierId = first ? first.id : '';
      }
    }
    pickTier();

    const lastStep = () => (upi && !isFree(current()) ? 'Pay and get ticket' : 'Get your ticket');
    const STEPS = ['Tickets', 'Your details', lastStep()];
    root.innerHTML = String(html`<div class="wiz">
      <ol class="wiz__progress" id="wiz-progress">
        ${STEPS.map((s, i) => html`<li class="wiz__p" data-p="${i + 1}"><span class="wiz__n num" aria-hidden="true">${i + 1}</span><span>${s}</span></li>`)}
      </ol>
      <form class="wiz__layout" id="book-form" novalidate>
       <div class="wiz__card">
        <div class="wiz__body" data-panel="1">
          <h2 class="sr-only">Step 1 of 3: tickets</h2>
          <div class="wiz__group">
            <label class="wiz__label" for="event-select">Event</label>
            <select id="event-select" name="eventId">
              ${events.map((e) => html`<option value="${e.id}" ${e.id === state.eventId ? ui.raw('selected') : ''}>${e.title}${isFree(e) ? ' (free entry)' : ''}</option>`)}
            </select>
          </div>
          <div id="free-panel" hidden></div>
          <div id="paid-part">
          <fieldset class="wiz__group">
            <legend class="wiz__label">Ticket type</legend>
            <div class="wiz-rows" id="tier-choices"></div>
          </fieldset>
          <fieldset class="wiz__group">
            <legend class="wiz__label">How many tickets?</legend>
            <div class="stepper">
              <button type="button" class="stepper__btn" data-step="-1" aria-label="One less ticket">\u2212</button>
              <input class="stepper__val num" id="qty" name="qty" type="number" min="1" max="10" value="1" inputmode="numeric" aria-label="Number of tickets">
              <button type="button" class="stepper__btn" data-step="1" aria-label="One more ticket">+</button>
              <span class="muted">Up to 10 per booking</span>
            </div>
          </fieldset>
          </div>
        </div>
        <div class="wiz__body" data-panel="2" hidden>
          <h2 class="sr-only">Step 2 of 3: your details</h2>
          <div class="form-grid">
            ${ui.fields([
              { name: 'name', label: 'Full name', required: true, autocomplete: 'name', maxlength: 80, value: (session && session.name) || '' },
              { name: 'phone', label: 'Mobile number', type: 'tel', required: true, autocomplete: 'tel', inputmode: 'tel', pattern: '^\\+?[0-9 ]{10,15}$', msg: 'Enter a 10-digit mobile number.', placeholder: '98765 43210', help: upi ? 'Use your WhatsApp number. Your ticket is sent there.' : '' },
              { name: 'email', label: 'Email', type: 'email', autocomplete: 'email', optional: true, value: (session && session.email) || '', span: 'full', help: 'Optional. Useful if ICF needs to reach you about your booking.' }
            ])}
          </div>
          <div class="wiz__pay">
            <div id="pay-note"></div>
            ${ui.field({ name: 'agree', type: 'toggle', required: true, label: ui.raw('I agree to the <a class="link" href="legal.html#tickets" target="_blank">ticket terms</a>') })}
          </div>
          <div class="wiz__foot">
            <div class="wiz__total" data-total aria-live="polite"></div>
            <div class="wiz__btns">
              <button class="btn btn--ghost btn--lg" type="button" data-back>Back</button>
              <button class="btn btn--red btn--lg" type="submit" id="book-submit"></button>
            </div>
          </div>
        </div>
       </div>
        <aside class="wiz__aside" id="wiz-aside" aria-live="polite">
          <div class="osum" id="osum-paid">
            <p class="osum__h">Your order</p>
            <p class="osum__ev" data-o="title"></p>
            <p class="osum__tag" data-o="tag"></p>
            <dl class="osum__facts">
              <div><dt>Date</dt><dd data-o="date"></dd></div>
              <div><dt>Venue</dt><dd data-o="venue"></dd></div>
            </dl>
            <div class="osum__tot" data-o="total"></div>
            <button class="btn btn--red btn--lg btn--block" type="button" data-next>Next</button>
          </div>
          <div class="osum osum--free" id="osum-free" hidden>
            <p class="osum__h">Entry</p>
            <p class="osum__big">Free</p>
            <p class="osum__ev">No ticket needed</p>
            <p>Just come to the venue on the day.</p>
            <p class="osum__phone" data-o="phone"></p>
          </div>
        </aside>
      </form>
    </div>`);

    const form = $('#book-form');
    // The parts that change between a free and a paid event
    // A free event: no tickets, no steps. Just the entry details.
    const extraOf = (ev) => ((ICF.siteContent && ICF.siteContent.events) || []).find((c) => c.id === ev.id) || {};
    const placeOf = (ev) => [ev.venue, ev.address || ev.city].filter(Boolean).join(', ');
    function freeCard(ev) {
      const extra = extraOf(ev);
      const time = fmt.time(ev.startsAt);
      const place = placeOf(ev);
      const maps = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([ev.venue, ev.address, ev.city].filter(Boolean).join(' '));
      return html`<div class="wfree">
        <p class="wfree__lead">This event is free for everyone. There is nothing to book: just come to the venue on the day.</p>
        <dl class="wfree__facts">
          <div><dt>${icon('calendar')}Dates</dt><dd>${extra.dates || fmt.date(ev.startsAt)}</dd></div>
          <div><dt>${icon('clock')}Time</dt><dd>${time ? time + ' IST' : 'To be announced'}</dd></div>
          <div><dt>${icon('pin')}Venue</dt><dd>${place || 'To be announced'}</dd></div>
        </dl>
        <div class="wfree__actions">
          ${place ? html`<a class="btn btn--red btn--lg" href="${maps}" target="_blank" rel="noopener">${icon('pin')}Get directions</a>` : ''}
          <a class="btn btn--ghost btn--lg" href="register.html">Register a fighter</a>
        </div>
      </div>`;
    }
    function renderAside() {
      const ev = current();
      const free = isFree(ev);
      $('#osum-free').hidden = !free;
      $('#osum-paid').hidden = free;
      if (free) {
        const phone = extraOf(ev).phone;
        $('[data-o="phone"]', root).innerHTML = phone ? String(html`Questions? Call <a href="${'tel:+91' + phone.replace(/\D/g, '')}">${phone}</a>`) : '';
        return;
      }
      $('[data-o="title"]', root).textContent = ev.title;
      $('[data-o="tag"]', root).textContent = ev.tagline || '';
      $('[data-o="tag"]', root).hidden = !ev.tagline;
      $('[data-o="date"]', root).textContent = fmt.dateTime(ev.startsAt) || 'To be announced';
      $('[data-o="venue"]', root).textContent = placeOf(ev) || 'To be announced';
      $('[data-next]', root).hidden = state.step !== 1;
    }
    function renderMode() {
      const free = isFree(current());
      $('#free-panel').hidden = !free;
      $('#free-panel').innerHTML = free ? String(freeCard(current())) : '';
      $('#paid-part').hidden = free;
      $('#wiz-progress').hidden = free;
      form.classList.toggle('is-free', free);
      renderAside();
      $('.wiz__p[data-p="3"] span:last-child', root).textContent = lastStep();
      $('#pay-note').innerHTML = String(free
        ? html`<p class="note">${icon('ticket')}<span>This event is free. Your entry pass with its QR code appears on the next screen.</span></p>`
        : upi
          ? html`<p class="note">${icon('qr')}<span>You pay by UPI on the next screen. Your booking is confirmed after ICF checks the payment.</span></p>`
          : html`<p class="note">${icon('ticket')}<span>Reserve now and pay at the entrance on the day.</span></p>`);
      $('#book-submit').textContent = free ? 'Get free pass' : upi ? 'Continue to payment' : 'Reserve tickets';
    }
    function renderTiers() {
      $('#tier-choices').innerHTML = String(html`${tiersOf(current()).map((t) => html`<label class="wiz-row ${t.soldOut ? 'is-disabled' : ''}">
        <input type="radio" name="tierId" value="${t.id}" ${t.id === state.tierId ? ui.raw('checked') : ''} ${t.soldOut ? ui.raw('disabled') : ''}>
        <span class="wiz-row__body">
          <span class="wiz-row__radio" aria-hidden="true"></span>
          <span class="wiz-row__name">${t.name}<small>${t.note || 'per ticket'}</small></span>
          <span class="wiz-row__price num">${t.soldOut ? 'Sold out' : price(t.price)}</span>
        </span>
      </label>`)}`);
    }
    function renderTotal() {
      const tier = tiersOf(current()).find((t) => t.id === state.tierId);
      const out = String(tier
        ? html`<span class="muted">${state.qty} \u00d7 ${tier.name}</span><span class="wiz__sum num">${price(tier.price * state.qty)}</span>`
        : html`<span class="muted">Choose a ticket type</span>`);
      $$('[data-total], [data-o="total"]', form).forEach((el) => (el.innerHTML = out));
    }
    function go(stepNo, focus) {
      state.step = stepNo;
      $$('[data-panel]', form).forEach((p) => (p.hidden = Number(p.dataset.panel) !== stepNo));
      $$('.wiz__p', root).forEach((p) => {
        const k = Number(p.dataset.p);
        p.classList.toggle('is-on', k === stepNo);
        p.classList.toggle('is-done', k < stepNo);
        if (k === stepNo) p.setAttribute('aria-current', 'step'); else p.removeAttribute('aria-current');
      });
      $('[data-next]', root).hidden = stepNo !== 1;
      if (focus) {
        const first = stepNo === 2 ? form.elements.name : $('#tier-choices input:checked');
        if (first) first.focus({ preventScroll: true });
        $('#wiz-progress').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }
    renderTiers();
    renderTotal();
    renderMode();
    go(1);

    form.addEventListener('change', (e) => {
      if (e.target.name === 'eventId') {
        state.eventId = e.target.value;
        pickTier();
        renderTiers();
        renderMode();
      }
      if (e.target.name === 'tierId') state.tierId = e.target.value;
      renderTotal();
    });
    const qty = $('#qty');
    const setQty = (v) => {
      state.qty = Math.min(10, Math.max(1, Math.round(Number(v) || 1)));
      qty.value = state.qty;
      renderTotal();
    };
    qty.addEventListener('change', () => setQty(qty.value));
    $$('[data-step]', form).forEach((b) => b.addEventListener('click', () => setQty(state.qty + Number(b.dataset.step))));
    $('[data-next]', form).addEventListener('click', () => {
      if (!state.tierId) return ui.toast('Choose a ticket type.', 'error');
      go(2, true);
    });
    $('[data-back]', form).addEventListener('click', () => go(1, true));
    // Enter in step 1 moves on instead of trying to book
    form.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && state.step === 1 && e.target.tagName === 'INPUT') {
        e.preventDefault();
        $('[data-next]', form).click();
      }
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (state.step !== 2) return;
      if (!state.tierId) return ui.toast('Choose a ticket type.', 'error');
      if (!ui.validate(form)) return;
      const btn = $('#book-submit');
      ui.setBusy(btn, true);
      try {
        const code = await store.createBooking({
          eventId: state.eventId,
          tierId: state.tierId,
          qty: state.qty,
          name: form.elements.name.value,
          phone: form.elements.phone.value,
          email: form.elements.email.value,
          paymentMethod: upi && !isFree(current()) ? 'upi' : 'venue'
        });
        location.href = 'ticket.html?id=' + enc(code) + '&new=1';
      } catch (err) {
        ui.toast(ui.errorText(err), 'error');
        ui.setBusy(btn, false);
      }
    });
  };
})();
