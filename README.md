# ICF website

The website of the International Combat Federation (ICF), Kozhikode.

Fans see upcoming events, bout lists with times and winners, fighter profiles and fight videos, and book tickets. Fighters and clubs create an account, build profiles and register for events in each weight category. ICF runs everything from an admin panel: events, registrations and entry numbers, bout lists, referees, ticket payments and shop orders.

It uses only free services: Firebase Hosting, Firebase Authentication and Cloud Firestore on the free Spark plan. There is nothing to install or build to run the site itself.

---

## 1. Try it now (preview mode)

Open the `public` folder and double-click `index.html`. It opens in your browser (Chrome or Edge work best).

Until you connect Firebase (section 2), the site runs in **preview mode**:

- Everything you do is saved only in that browser on that computer. Nobody else sees it.
- Sample fighters, clubs, events and bookings are filled in so every page has something to show. They are tagged **Sample** and none of them are real.
- A banner at the top of each page says it is a preview.

Demo log-ins (Log in page, or the buttons under "Demo log-ins"). The password for all three is `demo1234`:

| Account | Email | What to try |
| --- | --- | --- |
| Fighter | `fighter@icf.demo` | Edit the profile, register for an event, see bouts |
| Club | `club@icf.demo` | Add fighters to the roster, register them |
| ICF admin | `admin@icf.demo` | Approve registrations, build the bout list, set winners, confirm tickets |

You can also create new accounts in preview mode. To start the preview again from scratch: log in as the admin, open **Settings** and press **Reset preview data**.

---

## 2. Put it online for free

You need a Google account and about 30 minutes. Do these steps once.

### Step 1: Create the Firebase project

1. Go to <https://console.firebase.google.com> and sign in with the Google account ICF will own the site with.
2. Click **Create a project** (or **Add project**). Give it a name, for example `icf-kerala`. The project ID you get becomes part of the free web address: `https://<project-id>.web.app`.
3. Google Analytics is not needed. You can turn it off.
4. Stay on the free **Spark** plan. Do not add a billing account.

### Step 2: Turn on log-in by email and password

1. In the left menu open **Build → Authentication**, then **Get started**.
2. Under **Sign-in method**, choose **Email/Password**, switch it on (the first switch only) and save.
3. Optional: under **Templates**, change the sender name to `ICF` so confirmation emails are easy to recognise.

### Step 3: Create the database

1. Open **Build → Firestore Database**, then **Create database**.
2. Choose the location **asia-south1 (Mumbai)**, the closest to Kerala. It cannot be changed later.
3. Choose **Start in production mode**. The security rules in this folder replace the default ones in step 5.

### Step 4: Connect the website to the project

1. Open **Project settings** (the gear icon) → **General** → **Your apps**, and click the web icon `</>`.
2. Give the app a nickname (for example `ICF website`). You do not need to tick Firebase Hosting here. Click **Register app**.
3. Firebase shows a block of code with `const firebaseConfig = { ... }`. Copy only the part in curly brackets.
4. Open `public/js/config.js` in a text editor (Notepad works) and replace `firebase: null,` with what you copied, like this:

   ```js
   firebase: {
     apiKey: '...',
     authDomain: 'your-project-id.firebaseapp.com',
     projectId: 'your-project-id',
     storageBucket: 'your-project-id.firebasestorage.app',
     messagingSenderId: '...',
     appId: '...'
   },
   ```

   These values are safe to publish: they only say which project to use. The security rules decide what anyone can read or change.

### Step 5: Upload the site

1. Install **Node.js** (the LTS version) from <https://nodejs.org>.
2. Open a terminal (on Windows: Start menu → "Command Prompt") and run:

   ```
   npm install -g firebase-tools
   firebase login
   ```

3. Go to this folder and link it to your project (pick the project you created and accept `default` as the alias):

   ```
   cd "C:\Users\HP\OneDrive\Desktop\ICF WEB"
   firebase use --add
   ```

4. Upload the website, the security rules and the database settings:

   ```
   firebase deploy
   ```

When it finishes it prints the address of the site, for example `https://icf-kerala.web.app`.

### Step 6: Set the site's address for link previews

So that links shared on WhatsApp, Instagram and Facebook show the ICF image, run this with your address, then upload again:

```
node tools/set-site-url.mjs https://icf-kerala.web.app
firebase deploy --only hosting
```

### Step 7: Create the admin account

1. Open the live site, click **Log in**, then **Create account**.
2. Use `icfofficialindia@gmail.com` (the admin email in `public/js/config.js` and `firestore.rules`). You land on your dashboard.
3. Open the confirmation email Firebase sends to that inbox and click the link. Check the spam folder if it does not arrive.
4. Back on the dashboard, press **I've confirmed it**. The **Admin panel** button appears, and **Admin** shows in the top menu from then on.

### Step 8: Fill in the settings

In **Admin → Settings**:

- **UPI ID** and name for ticket payments (see section 4). Without a UPI ID, bookings are "pay at the entrance".
- Phone and WhatsApp numbers, if you want them shown on the site.
- The announcement bar, for news such as weigh-in times.
- **Weight classes** and **disciplines**. The site starts with common MMA weight limits and MMA, Kickboxing, Muay Thai, Boxing and Grappling. Change them to match ICF's rules. Fighter profiles use these weight classes, and so do events you add yourself, such as a fight night. The championship uses the weight categories on its poster.

### Step 9: Create your first event

**Admin → Events → New event.** Add the date and venue, ticket types and prices, open registration and ticket sales when you are ready, and switch on **Show this event on the website**.

The live site starts empty: the sample data exists only in preview mode.

### Step 10: Add the videos that came with the site

The site files include three ICF Pro Fight Series broadcasts from YouTube. Open **Admin → Videos** and press **Add 3 videos** so they show on the live **Fight videos** page.

---

**"Website under construction" cover:** every page shows it until someone signs in with the preview username and password. The sign-in ends when the website's tab is closed, or after 30 minutes without use. To open the site to everyone, change `ON` to `false` in `public/js/cover.js` and deploy again.

---

## 3. Running events

1. **Fighter profiles:** new profiles stay hidden until an admin presses **Verify** in **Admin → Fighters**. Featured fighters appear on the home page. Every fighter picks a **weight category** in the profile. The choices are the weight classes in **Admin → Settings** (Flyweight, Lightweight and so on), and the form suggests the one the weight fits. **Admin → Fighters** and the Athletes page can show one category at a time.
2. **Registrations:** fighters and clubs register for an event and a weight category. The championship uses the age groups and kg categories on its poster. Approve or decline them in **Admin → Event registrations**. Fighters see their status in their dashboard.
3. **Entry numbers:** pressing **Approve** gives the fighter the next number, like `ICFNAC000501`. ICF and the fighter see it; it is not on the public bout list. A deleted registration's number isn't given to someone else. To use other letters or another first number for an event, open **Admin → Events → Edit → Entry numbers**. The count goes back to the first number only when every registration with those letters has been deleted, for example after trying things out.
4. **Coach and manager:** clubs and individual fighters fill in the coach's name and number and the manager's name and number in their dashboard. Press the eye button in **Admin → Clubs** or **Admin → Fighters** to see them. Only ICF and the account's owner can see the numbers and the manager's name.
5. **Referees:** add each referee once in **Admin → Referees** (name, phone, licence number). Visitors see only the name, on the bouts you choose them for.
6. **Bout list:** open **Admin → Bout list** and choose the event. Approved fighters without a bout are listed at the bottom by weight category: press **Make a bout** next to a category, or **Add bout** to choose any two. Set the bout number, start time and referee. The arrows move a bout earlier or later; the number and time stay with the place, so the two bouts swap them. The event page shows the list as soon as it has a bout. To prepare it in private, switch off **Show this bout list on the website**.
7. **Winners:** press **Set winner** next to the bout and choose who won. The result shows on the event page straight away (visitors who already have the page open need to reload it). **Change** corrects a mistake.
8. **Events of more than one day:** set **Last day** in **Admin → Events → Edit**, so the event stays "On now" until that day ends and each bout can have its own day.
9. **Tickets:** see section 4.
10. **At the door:** scan the ticket's QR code with a phone camera. It opens the ticket on the site: let people in only if it says **Booking confirmed**. Or search the booking code in **Admin → Tickets**.
11. **Fight videos:** the video must be on YouTube as **Public** or **Unlisted**, on ICF's channel or any channel that allows embedding (such as a broadcaster's). On YouTube, press **Share** and copy the link. In **Admin → Videos**, press **Add video**, paste the link, and choose the type (full fight, full event, highlights, weigh-in, interview or promo). Link it to an event, and to a bout for a full fight. The video then shows on the **Fight videos** page, on the event page (with a **Watch the fight** button on that bout) and on the athletes' profiles. A video linked to a hidden event (for example a promo for a fight night you haven't announced) stays off the site until you show that event. Deleting an event also removes its videos from the site. The videos stay on YouTube, so they use none of the free plan's storage.
12. **Messages:** the contact form on the About page sends messages to **Admin → Messages**.

---

## 4. How ticket payments work

The site does not take card payments: payment gateways need a registered business account and a paid server. Instead:

1. The buyer chooses tickets and gets a booking code (like `ICF-7KQ2-M9XA`) and a UPI QR code for the exact amount.
2. They pay with any UPI app, then type the 12-digit UPI reference number (UTR) on their booking page.
3. In **Admin → Tickets**, check the payment in ICF's UPI or bank app and press **Confirm**. The buyer's ticket then shows **Confirmed** with a QR code to show at the door.
4. Press **Send ticket** on that booking. The site makes the ticket as a PDF. On a computer it is saved to Downloads: open the buyer's chat, attach it and press send. On a phone, **Share PDF** hands it to WhatsApp. WhatsApp doesn't let a website attach the file by itself.

The help number on the payment page is `ticketHelpPhone` in `public/js/config.js`.

Bookings with no UPI ID set are "pay at the entrance": collect the money at the door, then press **Confirm** in **Admin → Tickets**.

Refunds are made by ICF directly through UPI. The site only records the cancellation.

---

## 5. Changing text and details

| What | Where |
| --- | --- |
| Email, Instagram, address on every page | `public/js/config.js` (`site`) |
| Admin email addresses | `public/js/config.js` (`adminEmails`) **and** the list at the top of `firestore.rules` |
| Entry number letters and first number for new events | `public/js/config.js` (`entryNumbers`). For one event: Admin → Events → Edit |
| Home page text | `public/index.html` |
| About page and mission | `public/about.html` |
| Privacy policy, participation terms, ticket terms | `public/legal.html` |
| Colours, fonts, layout | `public/css/styles.css` |

After any change, upload again with `firebase deploy --only hosting` (or `firebase deploy` if you changed `firestore.rules`).

**Adding another admin:** add their email to `adminEmails` in `public/js/config.js` and to the list at the top of `firestore.rules`, run `firebase deploy`, then they create an account with that email and confirm it. Alternatively, in the Firebase console open Firestore, create a collection called `admins` and add a document whose ID is that person's user ID (from **Authentication → Users**).

---

## 6. Before you launch, please check

- **PIN code:** confirmed as **673011**, Kerala, India.
- **Kickboxing Championship 2027 tickets:** free entry (confirmed by ICF). Nobody books: the Book tickets page shows a "Free entry, no ticket needed" pass with dates, venue and directions. A paid event added later still gets the booking form. The start time shows as "To be announced" until a time is added in Admin → Events → Edit. On the live site, add the event once from Admin → Events (**Add the event**).
- **Entry numbers** start at `ICFNAC000501`, taken from ICF's own example. Confirm the letters and the first number before you approve real registrations.
- **Public bout list:** it shows every fighter's name and club, including children (the championship's age groups start at 6). If ICF or the parents don't want that, switch off **Show this bout list on the website**.
- **Weight classes and disciplines** are suggestions. Set ICF's own in Admin → Settings.
- **Legal pages** (`public/legal.html`) are a plain-language starting point, not legal advice. Have them reviewed, especially the refund policy and the rules for fighters under 18.
- **"Kerala's best fight promotion"** appears on the home and About pages as ICF's own description. Keep it or soften it as you prefer.

---

## 7. Free plan notes

- Hosting, Authentication with email and password, and Firestore are free on the Spark plan within daily limits (for example, on database reads). A promotion's site normally stays well inside them. An event's whole bout list is one database record, so opening it counts as one read however many bouts it has. Current limits: <https://firebase.google.com/pricing>.
- Photos and posters are shrunk in the browser before upload and kept in the database, so no paid file storage is needed. Upload clear photos; very large files are reduced automatically.
- A custom domain such as `icf.in` costs money to buy from a domain seller. Connecting it is free: Firebase console → **Hosting → Add custom domain**. Then run `node tools/set-site-url.mjs https://your-domain` and deploy again, and add the domain under **Authentication → Settings → Authorized domains**.

---

## 8. Troubleshooting

| You see | Do this |
| --- | --- |
| "This site is not connected to its database yet" on the live site | `firebase` in `public/js/config.js` is still `null` or incomplete. Paste the config (step 4) and deploy again. |
| "Missing or insufficient permissions" | The security rules were not uploaded. Run `firebase deploy --only firestore`. |
| No **Admin** link after logging in with the admin email | Click the link in the confirmation email, then press **I've confirmed it** on your dashboard. The email must be in both admin lists (section 5). |
| Changes don't appear | Reload the page with Ctrl + F5. |
| A fight video says it plays once the site is online | Videos play inside the site only when it is online (or opened through a local web server). When you open the files straight from your computer, use **Watch on YouTube**. |
| A video I added isn't on the Fight videos page | Check **Admin → Videos**. If its event says **Hidden**, the video appears when you turn on "Show this event on the website" for that event. |
| A fight video shows "Video unavailable" | On YouTube, set the video to Public or Unlisted (not Private), and under the video's settings allow embedding. When you test the site through a web server on your own computer, use an address that starts with `http://localhost`, not `http://127.0.0.1`: some channels, such as the one with ICF's Pro Fight Series broadcasts, block number addresses. |
| Confirmation or reset emails don't arrive | Check spam. They come from `noreply@<project-id>.firebaseapp.com`. |

---

## Folder contents

```
public/                  the website (this folder is what gets uploaded)
  index.html …           one file per page
  css/styles.css         design
  js/config.js           settings: Firebase connection, admin emails, contact details
  js/content.js          real videos that come with the site (Admin → Videos adds them to the live site)
  js/store.js            data: preview mode (browser) and live mode (Firebase)
  js/ui.js, js/forms.js  shared building blocks
  js/pages/              one script per page
  assets/                logo, icons, link-preview image
  vendor/qrcode.js       QR code generator (MIT licence)
firestore.rules          who can read and change what in the database
firestore.indexes.json   database settings
firebase.json            hosting settings
tools/set-site-url.mjs   sets the site address for link previews and search engines
```
