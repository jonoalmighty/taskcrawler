/* ==========================================================
   UPDATER: live updates for the Android app
   ----------------------------------------------------------
   Website players always get the newest version from Netlify.
   The Android app carries its own copy of these files, so it asks
   LiveUpdatePlugin.java to compare it with update.json on the website:

     "ready"   → new files were downloaded and checked: offer a reload
     "native"  → the new files need a newer app: offer the download
     "current" → nothing to do

   It checks when the app opens and when you come back to it (at most
   every 30 minutes). Does nothing in a normal browser.
   ========================================================== */

const LiveUpdate = (() => {
  const cap = window.Capacitor;
  if (!cap || !cap.isNativePlatform || !cap.isNativePlatform()) return null;
  return (cap.Plugins && cap.Plugins.LiveUpdate) || null;
})();

const UPDATE = {
  lastCheck: 0,
  snoozed: '',      // a build the player said "Later" to (don't ask again this session)
  checking: false,
};

async function checkForUpdate({ manual = false } = {}) {
  if (!LiveUpdate || UPDATE.checking) return;
  if (!manual && Date.now() - UPDATE.lastCheck < 30 * 60 * 1000) return;
  UPDATE.checking = true;
  UPDATE.lastCheck = Date.now();
  if (manual) toast('🔎 Checking for updates…');
  try {
    const r = await LiveUpdate.check();
    if (r.status === 'ready' && (manual || r.build !== UPDATE.snoozed)) offerReload(r);
    else if (r.status === 'native' && (manual || r.build !== UPDATE.snoozed)) offerNewApp(r);
    else if (manual && r.status === 'current') toast(`✅ You have the newest version (v${APP_VERSION}).`);
    else if (manual && r.status === 'error') toast('Couldn\'t check for updates. Are you online?');
  } catch (err) {
    if (manual) toast('Couldn\'t check for updates.');
  } finally {
    UPDATE.checking = false;
  }
}

function offerReload(r) {
  showUpdateDialog({
    title: '✨ Update Ready',
    text: `TaskCrawler v${esc(r.version)} has been downloaded. Reload now to start using it? Your hero and quests stay exactly as they are.`,
    yes: '🔄 Reload now',
    onYes: async () => {
      save(); // make sure nothing is lost
      try { await LiveUpdate.apply(); } catch (err) { toast('The update will start next time you open the app.'); }
    },
    onLater: () => { UPDATE.snoozed = r.build; toast('👍 The update starts next time you open TaskCrawler.'); },
  });
}

function offerNewApp(r) {
  showUpdateDialog({
    title: '⚔️ New App Version',
    text: `TaskCrawler v${esc(r.version)} needs a newer version of the app itself. Download and install it, then open TaskCrawler as usual. Your hero is kept.`,
    yes: '⬇️ Download',
    onYes: () => { if (r.apk) window.location.href = r.apk; }, // outside links open in the phone's browser
    onLater: () => { UPDATE.snoozed = r.build; },
  });
}

function showUpdateDialog({ title, text, yes, onYes, onLater }) {
  const dlg = $('#update-dialog');
  $('#update-title').textContent = title;
  $('#update-text').innerHTML = text;
  $('#update-yes').textContent = yes;
  $('#update-yes').onclick = () => { dlg.close(); onYes(); };
  $('#update-later').onclick = () => { dlg.close(); onLater(); };
  if (!dlg.open) dlg.showModal();
}

/* ----- Wiring ---------------------------------------------- */
if (LiveUpdate) {
  $('#update-setting').hidden = false;
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-action="check-update"]')) checkForUpdate({ manual: true });
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checkForUpdate();
  });
  setTimeout(() => checkForUpdate(), 3000); // let the app finish starting first
}

/* ---------- Android phones visiting the WEBSITE: offer the real app ----------
   The Chrome "Install app" shortcut is only a website, so it has no widget or
   custom alert sound. On Android browsers, show "Get the Android app" (a
   direct download from GitHub Releases) and skip Chrome's own install pop-up. */
(() => {
  const cap = window.Capacitor;
  const isNativeApp = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
  const androidBrowser = /Android/i.test(navigator.userAgent) && !isNativeApp;
  if (!androidBrowser) return;
  document.querySelectorAll('[data-get-app]').forEach((a) => { a.hidden = false; });
  addEventListener('beforeinstallprompt', (e) => e.preventDefault()); // no "Add TaskCrawler to Home screen" banner
})();
