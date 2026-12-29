/* =========================================================================
   Real ICF content that comes with the website files (not samples).

   Preview mode shows these videos straight away. The live site starts with
   an empty database, so Admin > Videos offers to add them there with one
   click. After that, add and edit videos in Admin > Videos, not here.
   ========================================================================= */
(function () {
  'use strict';
  const ICF = (window.ICF = window.ICF || {});

  ICF.siteContent = {
  // Events that come with the website. Preview mode adds them by itself; on the live site the admin adds them
  // from Admin, Events. Details are from ICF's event poster.
  // ICF confirmed the championship is free to attend: people still book a free entry pass.
  events: [
    {
      id: 'icf-open-kickboxing-2027',
      title: 'ICF Open National Amateur Kickboxing Championship 2027',
      tagline: 'Saturday 6 and Sunday 7 February 2027. Open to martial arts clubs, coaches and athletes from across India.',
      startsAt: '2027-02-06',
      endsOn: '2027-02-07',
      venue: 'Chinmaya School',
      address: 'Pottammal, Kozhikode, Kerala',
      city: 'Kozhikode',
      description: 'ICF invites all martial arts clubs, coaches and athletes from across India to take part in the ICF Open National Amateur Kickboxing Championship 2027, on Saturday 6 and Sunday 7 February 2027 at Chinmaya School, Pottammal, Kozhikode.\n\nAge groups: Kiddies 1 (6 to 7 years), Kiddies 2 (8 to 9 years), Children (10 to 11 years), Sub junior (12 to 13 years), Junior (14 to 16 years), Youth (17 to 19 years), Seniors (20 years and above), Masters I (41 to 50 years) and Masters II (51 to 60 years). The weight categories for each group are on the event poster.\n\nQuestions: call ICF on 93497 47455.',
      cover: 'assets/events/icf-open-kickboxing-2027-small.jpg',
      dates: 'Saturday 6 and Sunday 7 February 2027',
      phone: '93497 47455',
      disciplines: ['Kickboxing'],
      weightClasses: [],
      // Age groups and weight categories, exactly as on the poster. A fighter's age is their age in ageYear,
      // counted by birth year (the poster gives Kiddies 1 as "6-7 years (2020)": born 2020 is 7 in 2027).
      // A number is an upper limit ("57" = up to 57 kg); "45+" is the open class above the last limit.
      ageYear: 2027,
      categories: [
        { id: 'kiddies-1', name: 'Kiddies 1', minAge: 6, maxAge: 7, weights: [18, 21, 24, 27, 30, 33, 36, 39, 42, 45, '45+'] },
        { id: 'kiddies-2', name: 'Kiddies 2', minAge: 8, maxAge: 9, weights: [18, 21, 24, 27, 30, 33, 36, 39, 42, 45, '45+'] },
        { id: 'children', name: 'Children', minAge: 10, maxAge: 11, weights: [21, 24, 27, 30, 33, 36, 39, 42, 45, 48, 51, 54, 57, 60, 63, 66, '66+'] },
        { id: 'sub-junior', name: 'Sub junior', minAge: 12, maxAge: 13, weights: [30, 33, 36, 39, 42, 45, 48, 51, 54, 57, 60, 63, 66, 69, 72, '72+'] },
        { id: 'junior', name: 'Junior', minAge: 14, maxAge: 16, weights: [36, 39, 42, 45, 48, 51, 54, 57, 60, 63, 66, 69, 72, 75, '75+'] },
        { id: 'youth', name: 'Youth', minAge: 17, maxAge: 19, weights: [42, 45, 48, 51, 54, 57, 60, 63, 66, 69, 72, 75, 80, 85, 90, '91+', '100+'] },
        { id: 'seniors', name: 'Seniors', minAge: 20, maxAge: null, weights: [42, 45, 48, 51, 54, 57, 60, 63, 66, 69, 72, 75, 80, 85, 90, '91+', '100+'] },
        { id: 'masters-1', name: 'Masters I', minAge: 41, maxAge: 50, weights: [42, 45, 48, 51, 54, 57, 60, 63, 66, 69, 72, 75, 80, 85, 90, '91+', '100+'] },
        { id: 'masters-2', name: 'Masters II', minAge: 51, maxAge: 60, weights: [42, 45, 48, 51, 54, 57, 60, 63, 66, 69, 72, 75, 80, 85, 90, '91+', '100+'] }
      ],
      registrationOpen: true,
      ticketsOpen: true,
      tiers: [{ name: 'Free entry', price: 0, note: 'No charge' }],
      published: true,
      status: 'upcoming'
    }
  ],
    // Newest first, by the date YouTube shows. Titles are the YouTube titles, tidied.
    // All three are full broadcasts on the LockerRoom India YouTube channel.
    videos: [
      { id: 'yt-Tge-9-omrQI', youtubeId: 'Tge-9-omrQI', kind: 'event', title: 'ICF Pro Fight Series 3, Day 2: Pro boxing, kickboxing and championship bouts' },
      { id: 'yt-5z_0e5IPFxk', youtubeId: '5z_0e5IPFxk', kind: 'event', title: 'ICF Pro Fight Series 2: Boxing card' },
      { id: 'yt-v2HuFRCIhx4', youtubeId: 'v2HuFRCIhx4', kind: 'event', title: 'ICF Pro Fight Series 2: Semi-pro fights' }
    ]
  };
})();
