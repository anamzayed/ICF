/* Events list: upcoming events only */
(function () {
  'use strict';
  const ICF = window.ICF;

  ICF.pages.events = async function ({ store, ui }) {
    const { html, $ } = ui;
    const events = await store.listEvents();

    // The championship at the top comes with the site files; it hides itself once it is over.
    const feature = $('#feature-event');
    const featureOn = !!feature && Date.now() < Date.parse(feature.dataset.ends);
    if (feature) feature.hidden = !featureOn;
    // the same championship saved as an event: book it online, and don't list it twice
    const same = (e) => e.id === feature.dataset.event || ICF.util.lower(e.title) === ICF.util.lower(feature.dataset.title);
    const featured = featureOn ? events.find(same) : null;
    if (featured && featured.boutsOn) {
      $('#feature-bouts').href = 'event.html?id=' + ui.enc(featured.id) + '#bouts';
      $('#feature-bouts').hidden = false;
    }
    // Sample events stay out of this list; the preview still uses them elsewhere for trying things out.
    const upcoming = events.filter((e) => !e.sample && !ui.isPast(e) && e.status !== 'cancelled' && e !== featured);
    const list = $('#upcoming-list');
    if (upcoming.length) {
      list.innerHTML = String(html`<div class="event-list">${upcoming.map((e) => ui.eventCard(e))}</div>`);
    } else if (featureOn) {
      list.closest('section').hidden = true;
    } else {
      list.innerHTML = String(ui.empty({
        icon: 'calendar',
        title: 'No events announced yet',
        text: 'Follow ICF on Instagram to hear about the next fight night first.',
        action: html`<a class="btn btn--ghost" href="${(window.ICF_CONFIG.site || {}).instagram}" target="_blank" rel="noopener">${ui.icon('instagram')}Follow @${(window.ICF_CONFIG.site || {}).instagramHandle}</a>`
      }));
    }
  };
})();
