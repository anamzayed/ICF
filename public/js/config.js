/*
  ICF website settings
  ====================

  PREVIEW MODE vs LIVE MODE
  While `firebase` below is null, the site runs in preview mode: everything
  (accounts, registrations, bookings) is saved only in the browser you are
  using, and sample entries are shown so you can try every page.

  To go live, create a free Firebase project and paste its web app config
  in place of null. README.md walks you through it step by step.

  ADMINS
  People in `adminEmails` can open the admin panel after they create an
  account on the site with that email and confirm it from the email Firebase
  sends. Keep this list the same as the list at the top of firestore.rules.
*/
window.ICF_CONFIG = {
  firebase: null,
  /* Example of what to paste (your values will be different):
  firebase: {
    apiKey: 'AIza...',
    authDomain: 'your-project-id.firebaseapp.com',
    projectId: 'your-project-id',
    storageBucket: 'your-project-id.firebasestorage.app',
    messagingSenderId: '1234567890',
    appId: '1:1234567890:web:abc123'
  },
  */

  adminEmails: ['icfofficialindia@gmail.com'],

  // Only for testing with the Firebase Emulator Suite on your own computer.
  useEmulators: false,

  site: {
    name: 'International Combat Federation',
    shortName: 'ICF',
    email: 'icfofficialindia@gmail.com',
    instagram: 'https://www.instagram.com/icf_international/',
    instagramHandle: 'icf_international',
    address: ['Room No. 23, Block PM Complex', 'Nadakkavu, Kozhikode', '673011, Kerala, India'],
    mapUrl: 'https://www.google.com/maps/search/?api=1&query=PM%20Complex%2C%20Nadakkavu%2C%20Kozhikode%2C%20Kerala',
    // Shown on the ticket payment page: who to call if something goes wrong
    ticketHelpPhone: '29292929911',
    timeZone: 'Asia/Kolkata'
  },

  // Entry numbers: a fighter gets these letters and the next number when ICF approves the registration,
  // like ICFNAC000501. Each event can have its own, in Admin > Events > Edit.
  entryNumbers: { letters: 'ICFNAC', first: 501 },

  // Starting values. Admins can change both lists in Admin > Settings.
  weightClasses: [
    { id: 'atomweight', name: 'Atomweight', limitKg: 47.6 },
    { id: 'strawweight', name: 'Strawweight', limitKg: 52.2 },
    { id: 'flyweight', name: 'Flyweight', limitKg: 56.7 },
    { id: 'bantamweight', name: 'Bantamweight', limitKg: 61.2 },
    { id: 'featherweight', name: 'Featherweight', limitKg: 65.8 },
    { id: 'lightweight', name: 'Lightweight', limitKg: 70.3 },
    { id: 'welterweight', name: 'Welterweight', limitKg: 77.1 },
    { id: 'middleweight', name: 'Middleweight', limitKg: 83.9 },
    { id: 'light-heavyweight', name: 'Light heavyweight', limitKg: 93 },
    { id: 'heavyweight', name: 'Heavyweight', limitKg: 120.2 }
  ],
  disciplines: ['MMA', 'Kickboxing', 'Muay Thai', 'Boxing', 'Grappling'],
  // The events within kickboxing. A fighter picks one when registering.
  kickboxingEvents: ['Kick light', 'Full contact', 'Low kick', 'K1']
};
