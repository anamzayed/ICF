/* =========================================================================
   Shared form definitions and save helpers (dashboard and admin panel)
   Fields marked priv: true are stored privately: only the owner and ICF
   admins can read them.
   ========================================================================= */
(function () {
  'use strict';
  const ICF = window.ICF;
  const ui = ICF.ui;

  const PHONE = { pattern: '^\\+?[0-9 ]{10,15}$', msg: 'Enter a 10-digit mobile number.', inputmode: 'tel', type: 'tel', placeholder: '98765 43210' };

  /* The one fighter form: individual fighters, clubs and the admin panel all use it.
     Saving keeps the details it leaves out (record, height and so on), so nothing is lost. */
  function fighterFields(opts) {
    opts = opts || {};
    return [
      { name: 'photo', type: 'image', label: 'Photo', optional: true, help: 'A clear photo from the chest up, facing the camera.' },
      { name: 'firstName', label: 'First name', required: true, maxlength: 40, autocomplete: opts.self ? 'given-name' : 'off' },
      { name: 'lastName', label: 'Last name', required: true, maxlength: 40, autocomplete: opts.self ? 'family-name' : 'off' },
      { name: 'gender', label: 'Division', type: 'radios', required: true, options: [['male', "Men's"], ['female', "Women's"]], span: 'half' },
      { name: 'dob', label: 'Date of birth', type: 'date', required: true, priv: true, max: ui.todayIST(), help: 'Sets the age group. Private.' },
      { name: 'weightKg', label: 'Weight', type: 'number', required: true, min: 10, max: 250, step: 0.1, suffix: 'kg', inputmode: 'decimal' },
      Object.assign({ name: 'phone', label: 'Mobile number', required: true, priv: true, help: 'Private.' }, PHONE),
      { name: 'city', label: 'District', required: true, maxlength: 60 },
      { name: 'state', label: 'State', maxlength: 60, value: 'Kerala' },
      opts.club ? null : { name: 'clubName', label: 'Club or team', optional: true, maxlength: 80 },
      opts.club ? null : { name: 'coach', label: 'Coach', optional: true, maxlength: 60 },
      { name: 'guardianName', label: 'Parent name', priv: true, optional: true, maxlength: 60, help: 'For fighters under 18.' },
      Object.assign({}, PHONE, { name: 'guardianPhone', label: 'Parent number', priv: true, optional: true })
    ].filter(Boolean);
  }

  function clubFields() {
    return [
      { name: 'logo', type: 'image', shape: 'square', label: 'Club logo', optional: true, help: 'Square images work best.' },
      { name: 'name', label: 'Club name', required: true, maxlength: 80, autocomplete: 'organization' },
      { name: 'headCoach', label: 'Head coach', required: true, maxlength: 60 },
      { name: 'city', label: 'District', required: true, maxlength: 60 },
      { name: 'state', label: 'State', maxlength: 60, value: 'Kerala' },
      Object.assign({ name: 'phone', label: 'Phone number', required: true, priv: true, help: 'Private. Only you and ICF can see it.' }, PHONE),
      { name: 'disciplines', label: 'Disciplines taught', type: 'checks', options: ui.disciplines() }
    ];
  }

  /* Split a form into public and private parts */
  function split(form, list) {
    const data = ui.readForm(form, list);
    const pub = {};
    const priv = {};
    list.forEach((f) => {
      if (!f.name || ['legend', 'note', 'image'].includes(f.type)) return;
      (f.priv ? priv : pub)[f.name] = data[f.name];
    });
    return { pub, priv };
  }

  /* Store a newly picked photo, then the record; clean up on failure */
  async function withPhoto(store, form, fieldName, existing, save) {
    const picked = ui.pickedImage(form, fieldName);
    const media = { thumb: existing ? existing.thumb || '' : '', photoId: existing ? existing.photoId || '' : '' };
    let newId = null;
    if (picked) {
      newId = await store.saveMedia(picked.full || picked.thumb);
      media.thumb = picked.thumb;
      media.photoId = newId;
    }
    let result;
    try {
      result = await save(media);
    } catch (e) {
      if (newId) store.deleteMedia(newId).catch(() => {});
      throw e;
    }
    if (picked && existing && existing.photoId) store.deleteMedia(existing.photoId).catch(() => {});
    return result;
  }

  async function saveFighter(store, form, list, existing) {
    let { pub, priv } = split(form, list);
    if (existing) {
      // Keep what this form doesn't show: saving replaces the whole record
      let oldPriv = {};
      try { oldPriv = (await store.getFighterPrivate(existing.id)) || {}; } catch (e) { /* not readable: keep the form's values */ }
      pub = Object.assign({}, existing, pub);
      priv = Object.assign({}, oldPriv, priv);
    } else if (!list.some((f) => f.name === 'disciplines')) {
      pub.disciplines = ['Kickboxing'];
      pub.level = 'amateur';
      pub.country = 'Indian';
    }
    if (existing && existing.clubId) pub.clubName = existing.clubName;
    return withPhoto(store, form, 'photo', existing, async (media) => {
      Object.assign(pub, media);
      if (existing) {
        await store.updateFighter(existing.id, pub, priv);
        return existing.id;
      }
      return store.createFighter(pub, priv);
    });
  }

  async function saveClub(store, form, list, existing) {
    let { pub, priv } = split(form, list);
    if (existing) {
      // Keep what this form no longer asks (year founded, Instagram, email, address): saving replaces the record
      let oldPriv = {};
      try { oldPriv = (await store.getClubPrivate(existing.id)) || {}; } catch (e) { /* keep the form's values */ }
      pub = Object.assign({}, existing, pub);
      priv = Object.assign({}, oldPriv, priv);
    }
    return withPhoto(store, form, 'logo', existing, async (media) => {
      Object.assign(pub, media);
      // An admin editing someone else's club
      if (existing && existing.id !== store.session.uid) return store.updateClub(existing.id, pub, priv);
      return store.saveClub(pub, priv);
    });
  }

  const PRESETS = {
    photo: { thumb: [240, 300], full: [720, 900], aspect: 0.8 },
    logo: { thumb: [240, 240], full: [512, 512], aspect: 1 },
    poster: { thumb: [480, 600], full: [1080, 1350], aspect: 0.8 }
  };

  /* Fill a form's values from public + private records */
  function values(list, pub, priv) {
    const out = {};
    list.forEach((f) => {
      if (!f.name) return;
      const src = f.priv ? priv : pub;
      if (f.type === 'image') out[f.name] = (pub && pub.thumb) || '';
      else if (src && src[f.name] != null) out[f.name] = src[f.name];
    });
    return out;
  }

  ICF.forms = { fighterFields, clubFields, split, saveFighter, saveClub, withPhoto, values, PRESETS, PHONE };
})();
