/* =========================================================================
   ICFFC.COM "Coming Soon" cover, shown on every page until someone
   signs in with the preview username and password.

   The sign-in ends when the website's tab is closed, and after IDLE
   minutes without use. Then the cover asks again.

   To open the website to everyone: change ON to false and deploy again.

   This keeps visitors out, but it is not a security lock: the page files are
   public, and someone technical can get past it. Keep secrets out of the site.
   The password is not written here, only a code (hash) made from it.
   ========================================================================= */
(function () {
  'use strict';
  const ON = true;
  const PASS = '336d14230544305f5eb51ceab243447147f80f01489ae8d98efe7333966ec9d3';
  const SALT = 'icf-cover-v1';
  const ROUNDS = 300000;
  const KEY = 'icf.cover'; // this tab's sign-in: when it was last used
  const IDLE = 30; // minutes
  const NEWTAB = 'icf.cover.tab'; // lets a tab opened from a signed-in one start signed in

  const store = (name) => { try { return window[name]; } catch (e) { return null; } }; // null: storage blocked
  const tab = store('sessionStorage');
  const shared = store('localStorage');
  const put = (box, k, v) => { try { box.setItem(k, v); } catch (e) { /* not kept */ } };
  const recent = (box, k, ms) => {
    const age = Date.now() - Number((box && box.getItem(k)) || 0);
    return age >= 0 && age < ms;
  };
  const signedIn = () => recent(tab, KEY, IDLE * 60000);

  if (!ON) return;
  if (shared) shared.removeItem(KEY); // sign-ins used to be kept for good
  if (!signedIn() && recent(shared, NEWTAB, 15000)) put(tab, KEY, Date.now());
  if (shared) shared.removeItem(NEWTAB);
  if (signedIn()) {
    const used = () => { if (signedIn()) put(tab, KEY, Date.now()); };
    used();
    ['pointerdown', 'keydown', 'scroll'].forEach((t) => addEventListener(t, used, { capture: true, passive: true }));
    const link = (e) => {
      const a = e.target.closest && e.target.closest('a[href]');
      if (a && a.origin === location.origin && (a.target === '_blank' || e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1)) put(shared, NEWTAB, Date.now());
    };
    addEventListener('click', link, true);
    addEventListener('auxclick', link, true);
    const check = () => { if (!signedIn()) location.reload(); };
    setInterval(check, 20000);
    document.addEventListener('visibilitychange', check);
    return;
  }

  window.ICF_COVERED = true; // js/app.js doesn't start the page behind the cover
  document.documentElement.classList.add('is-covered');

  async function codeFor(user, pass) {
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey('raw', enc.encode(user.trim().toLowerCase() + '\n' + pass), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(SALT), iterations: ROUNDS }, key, 256);
    return Array.from(new Uint8Array(bits)).map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  function show() {
    document.title = 'ICFFC.COM — Coming Soon';
    const box = document.createElement('main');
    box.className = 'cover';
    box.innerHTML = `<div class="cover__stripes" aria-hidden="true"></div>
    <div class="cover__in">
      <img class="cover__logo" src="assets/icffc-logo.jpeg" alt="ICFFC.COM" width="1086" height="362">
      <h1 class="cover__title">Coming <span>Soon</span></h1>
      <div class="cover__bar" aria-hidden="true"></div>
      <p class="cover__text">We're working hard on something new. Our website will be launching shortly — stay tuned.</p>
      <form class="cover__form" novalidate>
        <div class="field"><label class="field__label" for="cover-user">Username</label>
          <input id="cover-user" name="username" autocomplete="username" autocapitalize="none" spellcheck="false"></div>
        <div class="field"><label class="field__label" for="cover-pass">Password</label>
          <input id="cover-pass" name="password" type="password" autocomplete="current-password"></div>
        <p class="cover__error" role="alert"></p>
        <button class="btn btn--red btn--lg btn--block" type="submit">Enter website</button>
      </form>
    </div>
    <footer class="cover__foot">&copy; ${new Date().getFullYear()} ICFFC.COM. All rights reserved.</footer>
    <div class="cover__stripes" aria-hidden="true"></div>`;
    document.body.prepend(box);
    const form = box.querySelector('form');
    const error = box.querySelector('.cover__error');
    const btn = box.querySelector('button');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      error.textContent = '';
      const { username, password } = form.elements;
      if (!username.value.trim() || !password.value) {
        error.textContent = 'Enter the username and password.';
        return;
      }
      if (!window.crypto || !crypto.subtle) {
        error.textContent = 'Open the website with https:// (or localhost) to sign in.';
        return;
      }
      btn.disabled = true;
      try {
        if ((await codeFor(username.value, password.value)) === PASS) {
          put(tab, KEY, Date.now());
          if (signedIn()) return location.reload();
          error.textContent = 'This browser blocks storage for this website. Allow it, then try again.';
          btn.disabled = false;
          return;
        }
        error.textContent = 'Wrong username or password.';
        password.value = '';
        password.focus();
      } catch (err) {
        error.textContent = 'That didn\u2019t work. Please try again.';
      }
      btn.disabled = false;
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', show);
  else show();
})();
