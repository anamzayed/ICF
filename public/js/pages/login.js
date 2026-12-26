/* Log in, create an account, reset a password */
(function () {
  'use strict';
  const ICF = window.ICF;

  function safeNext(v) {
    return v && /^[a-z0-9-]+\.html(\?[^#\s]*)?(#[\w-]*)?$/i.test(v) ? v : '';
  }

  ICF.pages.login = async function ({ store, ui, session }) {
    const { html, $, $$, icon } = ui;
    const root = $('#auth-root');
    const next = safeNext(ui.param('next'));
    const cfg = window.ICF_CONFIG || {};
    const admins = (cfg.adminEmails || []).map((e) => e.toLowerCase());
    let mode = ui.param('mode') === 'signup' ? 'signup' : ui.param('mode') === 'reset' ? 'reset' : 'login';
    let role = ui.param('role') === 'club' ? 'club' : 'fighter';

    if (session) {
      root.innerHTML = String(html`<div class="auth-card">
        <h1 class="auth-card__title">You're logged in</h1>
        <p class="muted">Logged in as <strong>${session.email}</strong>.</p>
        <div class="form-actions form-actions--stack">
          <a class="btn btn--red btn--block" href="${next || 'dashboard.html'}">Continue</a>
          <button class="btn btn--ghost btn--block" type="button" data-logout>${icon('logout')}Log out</button>
        </div>
      </div>`);
      $('[data-logout]', root).addEventListener('click', async () => {
        await store.signOut();
        location.reload();
      });
      return;
    }

    function go(s) {
      if (next) return location.replace(next);
      location.replace(s && s.isAdmin && s.role === 'admin' ? 'admin.html' : 'dashboard.html');
    }

    function render() {
      root.innerHTML = String(html`<div class="auth-card">
        ${mode !== 'reset' ? html`<div class="seg-tabs" role="tablist" aria-label="Log in or create an account">
          <button type="button" role="tab" class="seg-tabs__tab" aria-selected="${mode === 'login'}" data-mode="login">Log in</button>
          <button type="button" role="tab" class="seg-tabs__tab" aria-selected="${mode === 'signup'}" data-mode="signup">Create account</button>
        </div>` : ''}

        ${mode === 'login' ? html`<form id="login-form" novalidate>
          <h1 class="auth-card__title">Log in</h1>
          <p class="muted">For fighters, clubs and ICF staff.</p>
          ${ui.field({ name: 'email', label: 'Email', type: 'email', required: true, autocomplete: 'email', span: 'full' })}
          ${ui.field({ name: 'password', label: 'Password', type: 'password', required: true, autocomplete: 'current-password', span: 'full' })}
          <p class="auth-card__row"><button type="button" class="link link--btn" data-mode="reset">Forgot your password?</button></p>
          <button class="btn btn--red btn--block btn--lg" type="submit">Log in</button>
        </form>` : ''}

        ${mode === 'signup' ? html`<form id="signup-form" novalidate>
          <h1 class="auth-card__title">Create an account</h1>
          <fieldset class="role-pick">
            <legend class="field__label">Account type</legend>
            <label class="role-pick__opt role-pick__opt--red"><input type="radio" name="role" value="fighter" ${role === 'fighter' ? ui.raw('checked') : ''}><span>${icon('user')}<strong>Fighter</strong><small>Register yourself for events</small></span></label>
            <label class="role-pick__opt role-pick__opt--blue"><input type="radio" name="role" value="club" ${role === 'club' ? ui.raw('checked') : ''}><span>${icon('users')}<strong>Club</strong><small>Manage and register your team</small></span></label>
          </fieldset>
          ${ui.field({ name: 'name', label: role === 'club' ? 'Club name' : 'Your full name', required: true, autocomplete: role === 'club' ? 'organization' : 'name', span: 'full', maxlength: 80 })}
          ${ui.field({ name: 'email', label: 'Email', type: 'email', required: true, autocomplete: 'email', span: 'full' })}
          ${ui.field({ name: 'password', label: 'Password', type: 'password', required: true, autocomplete: 'new-password', span: 'full', attrs: { minlength: 6 }, help: 'At least 6 characters.' })}
          <p class="note" id="admin-note" hidden>${icon('shield')}This is an ICF admin email. After you create the account, confirm the email from your inbox to open the admin panel.</p>
          ${ui.field({ name: 'agree', type: 'toggle', required: true, label: ui.raw('I agree to the <a class="link" href="legal.html" target="_blank">terms and privacy policy</a>') })}
          <button class="btn btn--red btn--block btn--lg" type="submit">Create account</button>
        </form>` : ''}

        ${mode === 'reset' ? html`<form id="reset-form" novalidate>
          <h1 class="auth-card__title">Reset your password</h1>
          <p class="muted">Enter the email you use for ICF. We'll send a link to set a new password.</p>
          ${ui.field({ name: 'email', label: 'Email', type: 'email', required: true, autocomplete: 'email', span: 'full' })}
          <button class="btn btn--red btn--block btn--lg" type="submit">Send reset link</button>
          <p class="auth-card__row"><button type="button" class="link link--btn" data-mode="login">Back to log in</button></p>
        </form>` : ''}
      </div>`);
      bind();
    }

    function bind() {
      $$('[data-mode]', root).forEach((b) => b.addEventListener('click', () => {
        mode = b.dataset.mode;
        render();
        const first = $('form input:not([type=radio])', root);
        if (first) first.focus();
      }));

      const login = $('#login-form', root);
      if (login) login.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!ui.validate(login)) return;
        const btn = $('button[type=submit]', login);
        ui.setBusy(btn, true);
        try {
          go(await store.signIn(login.elements.email.value, login.elements.password.value));
        } catch (err) {
          ui.toast(ui.errorText(err), 'error');
          ui.setBusy(btn, false);
        }
      });

      const signup = $('#signup-form', root);
      if (signup) {
        const nameLabel = $('label[for^="f-name"]', signup);
        const syncRole = () => {
          role = ($('input[name=role]:checked', signup) || {}).value || 'fighter';
          if (nameLabel) nameLabel.firstChild.textContent = role === 'club' ? 'Club name' : 'Your full name';
        };
        signup.addEventListener('change', (e) => {
          if (e.target.name === 'role') syncRole();
        });
        signup.elements.email.addEventListener('input', () => {
          $('#admin-note', signup).hidden = !admins.includes(signup.elements.email.value.trim().toLowerCase());
        });
        signup.addEventListener('submit', async (e) => {
          e.preventDefault();
          if (!ui.validate(signup)) return;
          const btn = $('button[type=submit]', signup);
          ui.setBusy(btn, true);
          try {
            const s = await store.signUp({
              email: signup.elements.email.value,
              password: signup.elements.password.value,
              name: signup.elements.name.value,
              role
            });
            if (next) return location.replace(next);
            location.replace(s.role === 'admin' ? 'dashboard.html' : 'dashboard.html?welcome=1');
          } catch (err) {
            ui.toast(ui.errorText(err), 'error');
            ui.setBusy(btn, false);
          }
        });
      }

      const reset = $('#reset-form', root);
      if (reset) reset.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!ui.validate(reset)) return;
        const btn = $('button[type=submit]', reset);
        ui.setBusy(btn, true);
        try {
          await store.resetPassword(reset.elements.email.value);
          reset.innerHTML = String(html`<h1 class="auth-card__title">Check your email</h1>
            <p class="muted">${store.mode === 'demo'
              ? 'Preview mode does not send emails. On the live site, a reset link goes to this address if it has an account.'
              : 'If an account exists for this email, a link to reset your password is on its way. Check your spam folder too.'}</p>
            <button type="button" class="btn btn--ghost btn--block" data-mode="login">Back to log in</button>`);
          bind();
        } catch (err) {
          ui.toast(ui.errorText(err), 'error');
          ui.setBusy(btn, false);
        }
      });
    }

    render();
  };
})();
