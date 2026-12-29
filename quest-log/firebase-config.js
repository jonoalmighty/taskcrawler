'use strict';
/* ==========================================================
   FIREBASE SETTINGS for TaskCrawler accounts.

   Paste the "firebaseConfig" values from your Firebase project here:
   Firebase console → ⚙️ Project settings → General → Your apps → Web app → Config.

   These values are NOT secret: every web app that uses Firebase ships
   them to the browser. Your players' data is protected by the
   Firestore security rules instead (see quest-log-android/FIREBASE-SETUP.md).

   While apiKey still says PASTE_..., accounts are switched off and
   TaskCrawler works exactly as before (saves stay on the device).
   ========================================================== */
window.FIREBASE_CONFIG = {
  apiKey: 'AIzaSyAcDgg9sMGIZVpHv9RnclDgcHHTwjd8igw',
  authDomain: 'taskcrawler.firebaseapp.com',
  databaseURL: 'https://taskcrawler-default-rtdb.firebaseio.com',
  projectId: 'taskcrawler',
  storageBucket: 'taskcrawler.firebasestorage.app',
  messagingSenderId: '490525241065',
  appId: '1:490525241065:web:180c2a9a8c208332354a78',
  measurementId: 'G-60MW6DYPJB',
};
