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
2. **Package name:** `com.questlog.app`
3. **Debug signing certificate SHA-1** (this PC's, used by the Run button):
   `DC:2A:52:B6:22:55:A3:53:F0:1F:AB:58:C2:27:1C:F2:79:48:84:C7`
4. **Register app** → **Download google-services.json**.
5. Put that file in `quest-log-android\android\app\` (next to `build.gradle`).
6. Skip the remaining "add Firebase SDK" steps; they're already done.
7. Tell Claude, who will run `npx cap sync android` to switch on the native
   Google sign-in, then press **Run** in Android Studio.

## Later: publishing on Google Play
- If you change the app ID (e.g. to `com.taskcrawler.app`), add another
  Android app in Firebase with the new package name and download a new
  `google-services.json`.
- Add the **Play App Signing SHA-1** too (Play Console → your app →
  Test and release → App integrity), or Google sign-in will fail for
  people who install from the Play Store.
- Your store listing's Data safety form must now say you collect the
  user's **email address** (for accounts), and the privacy policy must say so.

## Where to look
- **Authentication → Users**: everyone who has an account.
- **Firestore Database → Data → users**: one document per player
  (`hero`, `level`, `updatedAt`, and the whole save in `save`).
