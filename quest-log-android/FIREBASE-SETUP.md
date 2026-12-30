# TaskCrawler accounts: Firebase setup

TaskCrawler accounts (sign in with email/password or Google, hero synced across
devices) run on Firebase. Firebase's free "Spark" plan is plenty for this.
Until these steps are done, the app works exactly as before and the Account
box in Hero → Settings stays hidden.

## 1. Create the project
1. Go to **console.firebase.google.com** and sign in with your Google account.
2. **Create a project** → name it `TaskCrawler`. Google Analytics: **off** (not needed).

## 2. Turn on sign-in
1. Left menu: **Build → Authentication → Get started**.
2. **Sign-in method** tab:
   - **Email/Password** → Enable → Save.
   - **Google** → Enable → pick your support email → Save.
3. **Settings** tab → **Authorized domains** → **Add domain** → your Netlify
   address, e.g. `your-site.netlify.app` (without `https://`).
   (`localhost` is already there.)

## 3. Create the database
1. Left menu: **Build → Firestore Database → Create database**.
2. Pick a location close to you (you can't change it later), then
   **Start in production mode**.
3. Open the **Rules** tab, replace everything with the rules below, and **Publish**:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Each player can only read and write their OWN hero: users/<their user id>
    match /users/{uid} {
      allow read, delete: if request.auth != null && request.auth.uid == uid;
      allow create, update: if request.auth != null && request.auth.uid == uid
        && request.resource.data.save is string
        && request.resource.data.save.size() < 500000
        && request.resource.data.updatedAt is number;
    }

    // Settings → Report a Bug. Anyone may ADD a report (no account needed),
    // nobody can read, change or delete them from the app. Read them in the
    // Firebase console: Firestore Database → Data → bugReports.
    match /bugReports/{id} {
      allow create: if request.resource.data.keys().hasOnly(
            ['type', 'message', 'contact', 'version', 'platform', 'device', 'hero', 'errors', 'uid', 'createdAt'])
        && request.resource.data.type in ['bug', 'idea', 'other']
        && request.resource.data.message is string
        && request.resource.data.message.size() > 0 && request.resource.data.message.size() <= 2000
        && request.resource.data.contact is string && request.resource.data.contact.size() <= 200
        && request.resource.data.version is string && request.resource.data.version.size() <= 20
        && request.resource.data.platform is string && request.resource.data.platform.size() <= 40
        && request.resource.data.device is string && request.resource.data.device.size() <= 500
        && request.resource.data.hero is string && request.resource.data.hero.size() <= 200
        && request.resource.data.errors is string && request.resource.data.errors.size() <= 4000
        && (request.resource.data.uid == ''
            || (request.auth != null && request.resource.data.uid == request.auth.uid))
        && request.resource.data.createdAt == request.time;
      allow read, update, delete: if false;
    }

    // Trophies → Leaderboard. Any signed-in player can READ the rankings.
    // Each player can only write their OWN public card, and only with
    // sensible values (no level 9999, no updates more than every 10 s).
    match /leaderboard/{uid} {
      allow read: if request.auth != null;
      allow delete: if request.auth != null && request.auth.uid == uid;
      allow create, update: if request.auth != null && request.auth.uid == uid
        && request.resource.data.keys().hasOnly(
            ['name', 'race', 'cls', 'level', 'xp', 'lvlScore', 'trophies', 'bosses', 'look', 'gear', 'updatedAt'])
        && request.resource.data.name is string
        && request.resource.data.name.size() >= 2 && request.resource.data.name.size() <= 20
        && !request.resource.data.name.matches('.*[<>].*')
        && !request.resource.data.name.lower().matches('.*(fuck|shit|cunt|bitch|whore|slut|nigg|fagg|retard|porn|penis|vagina|dildo|hitler|nazi).*')
        && request.resource.data.race in ['human', 'elf', 'dwarf', 'halfling', 'gnome', 'orc', 'goblin', 'demonkin', 'dragonkin', 'catfolk']
        && request.resource.data.cls in ['Fighter', 'Wizard', 'Rogue', 'Cleric', 'Ranger', 'Paladin',
                                         'Bard', 'Barbarian', 'Druid', 'Monk', 'Sorcerer', 'Warlock']
        && request.resource.data.level is int
        && request.resource.data.level >= 1 && request.resource.data.level <= 500
        && request.resource.data.xp is int
        && request.resource.data.xp >= 0 && request.resource.data.xp < 1000000
        && request.resource.data.lvlScore == request.resource.data.level * 1000000 + request.resource.data.xp
        && request.resource.data.trophies is int
        && request.resource.data.trophies >= 0 && request.resource.data.trophies <= 100
        && request.resource.data.bosses is int
        && request.resource.data.bosses >= 0 && request.resource.data.bosses <= 500
        && request.resource.data.look is string && request.resource.data.look.size() <= 600
        && request.resource.data.gear is string && request.resource.data.gear.size() <= 600
        && request.resource.data.updatedAt == request.time
        && (resource == null
            || (request.time > resource.data.updatedAt + duration.value(10, 's')
                && request.resource.data.level <= resource.data.level + 5));
    }
  }
}
```

## 4. Connect the web app (website + Android app both use this)
1. Click the ⚙️ gear next to **Project Overview** → **Project settings**.
2. Under **Your apps**, click the **Web** icon `</>` → nickname `TaskCrawler web`
   → **Register app** (no Hosting needed).
3. It shows a `firebaseConfig = { apiKey: ..., authDomain: ..., ... }` block.
   Copy those six values into `..\quest-log\firebase-config.js`
   (or paste the block to Claude).

## 5. Connect the Android app (for "Continue with Google" in the app)
1. Same **Project settings** page → **Add app** → **Android**.
2. **Package name:** `com.taskcrawler.app`
3. **Debug signing certificate SHA-1** (this PC's, used by the Run button):
   `DC:2A:52:B6:22:55:A3:53:F0:1F:AB:58:C2:27:1C:F2:79:48:84:C7`
   **Release signing certificate SHA-1** (the TaskCrawler.apk testers download,
   key kept in `C:\Users\<you>\taskcrawler-signing`; add it with **Add fingerprint**):
   `F5:91:0D:2D:98:1C:D7:39:BE:D0:C7:15:DF:31:6D:B1:50:9F:39:A2`
4. **Register app** → **Download google-services.json**.
5. Put that file in `quest-log-android\android\app\` (next to `build.gradle`).
6. Skip the remaining "add Firebase SDK" steps; they're already done.
7. Tell Claude, who will run `npx cap sync android` to switch on the native
   Google sign-in, then press **Run** in Android Studio.

## Later: publishing on Google Play
- The app ID is `com.taskcrawler.app` (it was `com.questlog.app` before
  v1.4.0). If it ever changes again, add another Android app in Firebase
  with the new package name and download a new `google-services.json`.
- Add the **Play App Signing SHA-1** too (Play Console → your app →
  Test and release → App integrity), or Google sign-in will fail for
  people who install from the Play Store.
- Your store listing's Data safety form must now say you collect the
  user's **email address** (for accounts), and the privacy policy must say so.

## Where to look
- **Authentication → Users**: everyone who has an account.
- **Firestore Database → Data → users**: one document per player
  (`hero`, `level`, `updatedAt`, and the whole save in `save`).
