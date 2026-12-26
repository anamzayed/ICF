/* A booking: payment step and e-ticket */
(function () {
  'use strict';
  const ICF = window.ICF;

  ICF.pages.ticket = async function ({ store, ui, settings }) {
    const { html, $, fmt, icon, enc } = ui;
    const root = $('#ticket-root');
    const code = ICF.util.normCode(ui.param('id'));

    async function load() {
      const t = code ? await store.getBooking(code) : null;
      if (!t) {
        root.innerHTML = String(html`<div class="container narrow">${ui.empty({
          icon: 'ticket',
          title: "We couldn't find that booking",
          text: 'Check the booking code. It looks like ICF-XXXX-XXXX.',
          action: html`<a class="btn btn--red" href="tickets.html#find">Find a booking</a>`
        })}</div>`);
        return;
      }
      render(t);
    }

    function render(t) {
      ui.setTitle('Booking ' + t.id);
      const isNew = ui.param('new') === '1';
      const needsPay = t.status === 'pending' && t.paymentMethod === 'upi' && !t.utr && settings.upiId;
      const http = /^https?:/.test(location.protocol);
      const link = http ? location.origin + location.pathname + '?id=' + enc(t.id) : t.id;
      const helpPhone = window.ICF_CONFIG.site.ticketHelpPhone;
      const helpLink = html`<a class="link" href="tel:${helpPhone}">${helpPhone}</a>`;
      let state;
      if (t.status === 'cancelled') state = { cls: 'bad', icon: 'alert', title: 'This booking was cancelled', text: html`Contact ICF at <a class="link" href="mailto:${window.ICF_CONFIG.site.email}">${window.ICF_CONFIG.site.email}</a> if you think this is a mistake.` };
      else if (t.status === 'confirmed') state = { cls: 'ok', icon: 'check', title: 'Booking confirmed', text: 'Show the QR code below at the entrance. A screenshot works.' };
      else if (!Number(t.total)) state = { cls: 'ok', icon: 'ticket', title: 'Free entry pass', text: 'This event is free. Show the QR code below at the entrance. A screenshot works.' };
      else if (t.paymentMethod === 'venue') state = { cls: 'info', icon: 'ticket', title: 'Tickets reserved', text: 'Pay at the entrance on the day and show the QR code below.' };
      else if (needsPay) state = { cls: 'warn', icon: 'qr', title: 'Pay to confirm your booking', text: 'Your seats are held. Pay by UPI, then enter the payment reference below.' };
      else state = { cls: 'info', icon: 'clock', title: 'Checking your payment', text: html`Your ticket will be sent through WhatsApp after ICF checks the payment.${helpPhone ? html` If there are any issues, contact ${helpLink}.` : ''}` };

      const upiUri = 'upi://pay?pa=' + enc(settings.upiId || '') + '&pn=' + enc(settings.upiName || 'ICF') + '&am=' + t.total + '&cu=INR&tn=' + enc(t.id);
      root.innerHTML = String(html`<div class="container ticket-page">
        ${isNew ? html`<p class="hero__tags"><span class="tag tag--live">Booking saved</span></p>` : ''}
        <div class="status status--${state.cls}">
          <span class="status__icon">${icon(state.icon)}</span>
          <div><h1 class="status__title">${state.title}</h1><p>${state.text}</p></div>
        </div>

        ${needsPay ? html`<section class="panel pay" aria-labelledby="pay-title">
          <div class="pay__qr">${ui.qrSVG(upiUri, { label: 'UPI payment QR code' })}</div>
          <div class="pay__info">
            <h2 class="h3" id="pay-title">Pay ${fmt.money(t.total)} by UPI</h2>
            <ol class="pay__steps">
              <li>Scan the QR code with any UPI app (Google Pay, PhonePe, Paytm).</li>
              <li>Enter the 12-digit UPI reference number (UTR) from the payment receipt below.</li>
            </ol>
            <p>Your ticket will be sent through WhatsApp after ICF checks the payment.${helpPhone ? html` If there are any issues, contact ${helpLink}.` : ''}</p>
            <a class="btn btn--blue btn--block pay__app" href="${upiUri}">Open a UPI app</a>
            ${settings.ticketNote ? html`<p class="note">${icon('info')}${settings.ticketNote}</p>` : ''}
            <form class="pay__form" id="utr-form" novalidate>
              ${ui.field({ name: 'utr', label: 'UPI reference number (UTR)', required: true, inputmode: 'numeric', pattern: '^[0-9]{12}$', msg: 'The UTR is the 12-digit number on your payment receipt.', maxlength: 12, span: 'full', autocomplete: 'off' })}
              <button class="btn btn--red" type="submit">Send payment reference</button>
            </form>
          </div>
        </section>` : ''}

        <article class="eticket" aria-label="Ticket">
          <div class="eticket__main">
            <p class="eticket__brand">${ui.mark()}<span>International Combat Federation</span></p>
            <h2 class="eticket__event">${t.eventTitle}</h2>
            <dl class="eticket__facts">
              <div><dt>Date</dt><dd>${fmt.date(t.eventStartsAt)}</dd></div>
              <div><dt>Time</dt><dd>${fmt.time(t.eventStartsAt) || 'To be announced'}</dd></div>
              <div class="eticket__wide"><dt>Venue</dt><dd>${t.venue || 'To be announced'}</dd></div>
              <div><dt>Ticket</dt><dd>${t.tierName} \u00d7 ${t.qty}</dd></div>
              <div><dt>Total</dt><dd class="num">${Number(t.total) ? fmt.money(t.total) : 'Free'}</dd></div>
              <div class="eticket__wide"><dt>Name</dt><dd>${t.name}</dd></div>
            </dl>
          </div>
          <div class="eticket__stub">
            ${ui.qrSVG(link, { label: 'Ticket QR code for ' + t.id })}
            <p class="eticket__code num">${t.id}</p>
            <p class="eticket__state">${ui.label('ticket', t.status)}</p>
          </div>
        </article>

        <div class="ticket-actions">
          <button class="btn btn--ghost" type="button" data-print>${icon('print')}Print or save as PDF</button>
          ${http ? html`<a class="btn btn--ghost" href="https://wa.me/?text=${enc('My ICF ticket: ' + link)}" target="_blank" rel="noopener">${icon('whatsapp')}Send to WhatsApp</a>` : ''}
          <button class="btn btn--ghost" type="button" data-refresh>${icon('refresh')}Check status</button>
        </div>
        <p class="muted ticket-help">Keep your booking code <strong>${t.id}</strong>. You can open this ticket again from the <a class="link" href="tickets.html#find">Book tickets</a> page.</p>
      </div>`);

      $('[data-print]', root).addEventListener('click', () => window.print());
      $('[data-refresh]', root).addEventListener('click', load);
      const form = $('#utr-form', root);
      if (form) {
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          if (!ui.validate(form)) return;
          const btn = $('button[type=submit]', form);
          ui.setBusy(btn, true);
          try {
            await store.updateBooking(t.id, { utr: form.elements.utr.value });
            ui.toast('Payment reference sent. ICF will confirm your booking after checking it.');
            await load();
          } catch (err) {
            ui.toast(ui.errorText(err), 'error');
            ui.setBusy(btn, false);
          }
        });
      }
    }

    await load();
  };
})();
