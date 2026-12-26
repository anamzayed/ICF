/* Shop: products ICF adds in Admin > Shop. A buyer sends an order; ICF calls to confirm it and takes payment by UPI. */
(function () {
  'use strict';
  const ICF = window.ICF;

  ICF.pages.shop = async function ({ store, ui, session }) {
    const { html, $, fmt, icon } = ui;
    const SITE = (window.ICF_CONFIG || {}).site || {};
    const root = $('#shop-results');
    const products = await store.listProducts();
    const MAX = ICF.MAX_ORDER_QTY || 10;
    const PHONE = { pattern: '^\\+?[0-9 ]{10,15}$', msg: 'Enter a 10-digit mobile number.', inputmode: 'tel', type: 'tel', placeholder: '98765 43210' };

    if (!products.length) {
      root.innerHTML = String(ui.empty({ icon: 'bag', title: 'The shop opens soon', text: 'Official ICF gear will be listed here.' }));
      return;
    }

    const card = (p) => html`<article class="pcard${p.inStock ? '' : ' is-out'}">
      <span class="pcard__img">${ui.productImage(p)}${p.sample ? ui.sampleTag() : ''}${p.inStock ? '' : html`<span class="pcard__out">Out of stock</span>`}</span>
      <div class="pcard__body">
        <h2 class="pcard__name">${p.name}</h2>
        <p class="pcard__price num">${fmt.money(p.price)}</p>
        ${p.sizes && p.sizes.length ? html`<p class="pcard__sizes"><span class="sr-only">Sizes: </span>${p.sizes.map((x) => html`<span class="psize">${x}</span>`)}</p>` : ''}
        ${p.description ? html`<p class="pcard__text">${p.description}</p>` : ''}
        <button class="btn ${p.inStock ? 'btn--red' : 'btn--ghost'} pcard__btn" type="button" data-order="${p.id}" ${p.inStock ? '' : ui.raw('disabled')}>${p.inStock ? html`${icon('bag')}Order` : 'Out of stock'}</button>
      </div>
    </article>`;
    root.innerHTML = String(html`<div class="shop-grid">${products.map(card)}</div>
      <p class="center-note">Questions about an order? Write to <a class="link" href="mailto:${SITE.email}">${SITE.email}</a>.</p>`);

    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-order]');
      if (b) orderDialog(products.find((p) => p.id === b.dataset.order));
    });

    function orderDialog(p) {
      const hasSizes = p.sizes && p.sizes.length;
      const list = [
        hasSizes ? { name: 'size', label: 'Size', type: 'select', required: true, placeholder: 'Choose a size', options: p.sizes } : null,
        { name: 'qty', label: 'Quantity', type: 'number', required: true, min: 1, max: MAX, step: 1, inputmode: 'numeric', span: hasSizes ? '' : 'full' },
        { name: 'name', label: 'Your name', required: true, maxlength: 80, autocomplete: 'name' },
        Object.assign({ name: 'phone', label: 'Mobile number', required: true, autocomplete: 'tel', help: 'ICF calls this number to confirm the order.' }, PHONE),
        { name: 'email', label: 'Email', type: 'email', optional: true, maxlength: 120, autocomplete: 'email', span: 'full' },
        { name: 'delivery', label: 'How do you want it?', type: 'radios', required: true, span: 'full',
          options: [['pickup', ui.label('delivery', 'pickup')], ['courier', 'Send it by courier']] },
        { name: 'address', label: 'Delivery address', type: 'textarea', rows: 3, maxlength: 300, span: 'full', required: true, help: 'With PIN code. ICF tells you the courier charge when it calls.' },
        { name: 'note', label: 'Note for ICF', type: 'textarea', rows: 2, maxlength: 600, optional: true, span: 'full' }
      ].filter(Boolean);
      const vals = { qty: 1, delivery: 'pickup', name: session ? session.name || '' : '', email: session ? session.email || '' : '' };
      const dlg = ui.dialog({
        title: 'Order: ' + p.name,
        body: html`<div class="order-item">
            <span class="order-item__img">${ui.productImage(p)}</span>
            <div><strong>${p.name}${p.sample ? ui.sampleTag() : ''}</strong><span class="muted">${fmt.money(p.price)} each</span></div>
          </div>
          <form class="form-grid" id="order-form" novalidate>
            ${ui.fields(list, vals)}
            <div class="order-total field--full"><span>Total</span><strong class="num" id="order-total"></strong></div>
            <p class="form-note field--full">You don\u2019t pay now. ICF calls you to confirm the order and shares the UPI payment details.</p>
            <div class="form-actions field--full"><button class="btn btn--ghost" type="button" data-close>Cancel</button><button class="btn btn--red" type="submit">Send order</button></div>
          </form>`
      });
      const form = $('#order-form', dlg);
      const addrField = form.elements.address.closest('.field');
      const sync = () => {
        const qty = Math.min(MAX, Math.max(1, Math.round(Number(form.elements.qty.value) || 1)));
        $('#order-total', form).textContent = fmt.money(p.price * qty);
        const courier = (($('input[name=delivery]:checked', form) || {}).value) === 'courier';
        addrField.hidden = !courier;
        form.elements.address.required = courier;
      };
      sync();
      form.addEventListener('input', sync);
      form.addEventListener('change', sync);
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!ui.validate(form)) return;
        const data = ui.readForm(form, list);
        const btn = $('button[type=submit]', form);
        ui.setBusy(btn, true);
        try {
          const res = await store.placeOrder(Object.assign(data, { productId: p.id }));
          const qty = Math.min(MAX, Math.max(1, Math.round(Number(data.qty) || 1)));
          $('.modal__body', dlg).innerHTML = String(html`<div class="status status--ok"><span class="status__icon">${icon('check')}</span><div>
              <h3 class="status__title">Order sent</h3>
              <p>Your order reference is <strong class="num">${res.ref}</strong>. ICF will call you on <strong>${data.phone}</strong> to confirm it and share the UPI payment details.</p>
            </div></div>
            <dl class="facts facts--compact">
              <div class="facts__row"><dt>Item</dt><dd>${p.name}${data.size ? ', size ' + data.size : ''}</dd></div>
              <div class="facts__row"><dt>Quantity</dt><dd>${qty}</dd></div>
              <div class="facts__row"><dt>Total</dt><dd>${fmt.money(p.price * qty)}${data.delivery === 'courier' ? ' plus courier' : ''}</dd></div>
              <div class="facts__row"><dt>${data.delivery === 'courier' ? 'Deliver to' : 'Collect from'}</dt><dd>${data.delivery === 'courier' ? data.address : (SITE.address || []).join(', ')}</dd></div>
            </dl>
            <div class="form-actions"><button class="btn btn--red" type="button" data-close>Done</button></div>`);
        } catch (err) {
          ui.toast(ui.errorText(err), 'error');
          ui.setBusy(btn, false);
        }
      });
    }
  };
})();
