/* About page: contact form */
(function () {
  'use strict';
  const ICF = window.ICF;

  ICF.pages.about = async function ({ store, ui, session, settings }) {
    const { html, $, icon } = ui;
    const list = [
      { name: 'name', label: 'Your name', required: true, maxlength: 80, autocomplete: 'name' },
      Object.assign({}, ICF.forms ? ICF.forms.PHONE : {}, { name: 'phone', label: 'Mobile number', optional: true, type: 'tel', pattern: '^\\+?[0-9 ]{10,15}$', msg: 'Enter a 10-digit mobile number.', autocomplete: 'tel' }),
      { name: 'email', label: 'Email', type: 'email', required: true, autocomplete: 'email', span: 'full' },
      { name: 'subject', label: 'Subject', type: 'select', required: true, span: 'full', placeholder: 'Choose a subject', options: ['Fighter registration', 'Club partnership', 'Tickets', 'Sponsorship', 'Media', 'Something else'] },
      { name: 'message', label: 'Message', type: 'textarea', required: true, rows: 5, maxlength: 2000, span: 'full' }
    ];
    const form = $('#contact-form');
    form.innerHTML = String(html`${ui.fields(list, { name: session ? session.name : '', email: session ? session.email : '' })}
      <div class="form-actions form-actions--start field--full"><button class="btn btn--red btn--lg" type="submit">Send message</button></div>`);

    const direct = $('#contact-direct');
    if (direct && (settings.phone || settings.whatsapp)) {
      direct.insertAdjacentHTML('beforeend', String(html`
        ${settings.phone ? html`<a class="contact-line" href="tel:${settings.phone.replace(/[^\d+]/g, '')}">${icon('phone')}<span>${settings.phone}</span></a>` : ''}
        ${settings.whatsapp ? html`<a class="contact-line" href="https://wa.me/${settings.whatsapp.replace(/\D/g, '')}" target="_blank" rel="noopener">${icon('whatsapp')}<span>Message on WhatsApp</span></a>` : ''}`));
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!ui.validate(form)) return;
      const btn = $('button[type=submit]', form);
      ui.setBusy(btn, true);
      try {
        await store.sendMessage(ui.readForm(form, list));
        form.innerHTML = String(html`<div class="status status--ok field--full"><span class="status__icon">${icon('check')}</span>
          <div><h3 class="status__title">Message sent</h3><p>ICF will reply to your email. For anything urgent, message @${window.ICF_CONFIG.site.instagramHandle} on Instagram.</p></div></div>`);
      } catch (err) {
        ui.toast(ui.errorText(err), 'error');
        ui.setBusy(btn, false);
      }
    });
  };
})();
