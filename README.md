# ⚔️ TaskCrawler

A to-do list and goal tracker dressed up as a dungeon-crawling RPG. Finish quests for XP and gold,
watch deadline threat meters climb, fight a weekly boss for your big goal, and spend your loot on
gear for your hero.

## Folders

| Folder | What it is |
|---|---|
| `quest-log/` | **The app itself**: plain HTML, CSS and JavaScript, no build step. This folder is what gets uploaded to Netlify. |
| `quest-log-android/` | The Android wrapper (Capacitor). It copies `quest-log/` into a native app and adds the home-screen widget, Google sign-in and deadline notifications. |

## Run it

- **Web:** open `quest-log/index.html` through any local web server, or drag the `quest-log` folder onto Netlify.
- **Android:** see [quest-log-android/README.md](quest-log-android/README.md). In short: `npm ci` inside
  `quest-log-android`, then open `quest-log-android/android` in Android Studio and press ▶ Run.

## Features

- Quests with stats, difficulty, daily repeats and deadline threat meters
- Weekly boss battles with unique art, visible battle damage and victory/flee cinematics
- Customizable layered-SVG avatar and a gear shop (155 items, including boss-only relics)
- Achievements with unlock animations
- Accounts with cloud save (Firebase Auth + Firestore), email/password or Google
- Deadline reminders (Android notifications; "Add to calendar" for iPhone)
- Android home-screen widget showing the next 3 quests and the boss
- Drop-in custom art: put your own images in `quest-log/bosses/` and `quest-log/avatar/`

The Firebase settings in `quest-log/firebase-config.js` and `google-services.json` are public by
design. Access to saved data is controlled by the Firestore security rules in
[quest-log-android/FIREBASE-SETUP.md](quest-log-android/FIREBASE-SETUP.md).