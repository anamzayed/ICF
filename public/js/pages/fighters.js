/* Athletes page (fighters.html): verified roster with filters */
(function () {
  'use strict';
  const ICF = window.ICF;

  ICF.pages.fighters = async function ({ store, ui }) {
    const { html, $ } = ui;
    const all = await store.listFighters();
    const form = $('#filters');
    const params = new URLSearchParams(location.search);

    const disciplines = Array.from(new Set(ui.disciplines().concat(...all.map((f) => f.disciplines || [])))).filter(Boolean);
    const opt = (v, l) => html`<option value="${v}">${l}</option>`;
    form.elements.wc.innerHTML = String(html`<option value="">All weight classes</option>${ui.classes().map((c) => opt(c.id, c.name))}`);
    form.elements.disc.innerHTML = String(html`<option value="">All disciplines</option>${disciplines.map((d) => opt(d, d))}`);
    form.elements.q.value = params.get('q') || '';
    // Set values rather than the selected attribute, so "Clear filters" (form.reset) goes back to "All".
    ['wc', 'disc', 'level', 'gender', 'sort'].forEach((k) => {
      const v = params.get(k);
      if (v && Array.from(form.elements[k].options).some((o) => o.value === v)) form.elements[k].value = v;
    });

    function apply() {
      const q = form.elements.q.value.trim().toLowerCase();
      const wc = form.elements.wc.value;
      const disc = form.elements.disc.value;
      const level = form.elements.level.value;
      const gender = form.elements.gender.value;
      const sort = form.elements.sort.value;
      let rows = all.filter((f) => {
        if (q && ![ICF.util.fullName(f), f.nickname, f.clubName, f.city].join(' ').toLowerCase().includes(q)) return false;
        if (wc && (ui.classFor(f.weightKg) || {}).id !== wc) return false;
        if (disc && !(f.disciplines || []).includes(disc)) return false;
        if (level && f.level !== level) return false;
        if (gender && f.gender !== gender) return false;
        return true;
      });
      rows.sort((a, b) => {
        if (sort === 'name') return ICF.util.fullName(a).localeCompare(ICF.util.fullName(b));
        if (sort === 'weight') return (a.weightKg || 0) - (b.weightKg || 0);
        return (b.wins || 0) - (a.wins || 0) || (a.losses || 0) - (b.losses || 0);
      });
      $('#fighter-count').textContent = rows.length === 1 ? '1 athlete' : rows.length + ' athletes';
      $('#fighter-results').innerHTML = String(rows.length
        ? html`<div class="fighter-grid">${rows.map((f) => ui.fighterCard(f))}</div>`
        : all.length
          ? ui.empty({ icon: 'search', title: 'No athletes match these filters', text: 'Clear a filter or try a different name.', action: html`<button class="btn btn--ghost" type="button" data-clear>Clear filters</button>` })
          : ui.empty({
              icon: 'users',
              title: 'No verified athletes yet',
              text: 'Athlete profiles appear here after ICF verifies them.',
              action: html`<a class="btn btn--red" href="login.html?mode=signup&role=fighter">Create a fighter account</a>`
            }));
      const next = new URLSearchParams();
      [['q', form.elements.q.value.trim()], ['wc', wc], ['disc', disc], ['level', level], ['gender', gender], ['sort', sort === 'wins' ? '' : sort]]
        .forEach(([k, v]) => v && next.set(k, v));
      history.replaceState(null, '', location.pathname + (next.toString() ? '?' + next : ''));
    }

    form.addEventListener('input', apply);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      apply();
    });
    $('#fighter-results').addEventListener('click', (e) => {
      if (e.target.closest('[data-clear]')) {
        form.reset();
        apply();
      }
    });
    apply();
  };
})();
