package com.questlog.app;

import android.app.Activity;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.net.Uri;
import androidx.core.content.pm.PackageInfoCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * LIVE UPDATES: new web files without reinstalling the app.
 *
 * The app's screens are web files (quest-log folder). They ship inside the
 * app, but newer ones can be downloaded from the website:
 *
 *   1. check() reads SITE + "update.json": the list of every web file with
 *      its size and SHA-256 fingerprint, a "build" id, and "minNative", the
 *      oldest app build (versionCode) those files work with.
 *   2. If the build differs from the files we're running, every file is
 *      downloaded into the app's private storage and its fingerprint
 *      checked. One bad file = the whole update is thrown away.
 *   3. The folder is saved as Capacitor's "serverBasePath", so the app
 *      starts from it from now on. apply() switches right away.
 *
 * Capacitor itself forgets the downloaded files whenever a new app build is
 * installed (new versionCode), so an old download can never override a
 * newer install.
 *
 * If update.json needs a newer app than this one (minNative), nothing is
 * downloaded: check() answers "native" and the web code offers the new app.
 */
@CapacitorPlugin(name = "LiveUpdate")
public class LiveUpdatePlugin extends Plugin {

    // Where updates come from. Only this site is ever trusted.
    private static final String SITE = "https://dungeon-quest-log.netlify.app/";
    private static final String MANIFEST = "update.json";
    private static final String PREFS = "CapWebViewSettings"; // Capacitor's own WebView settings
    private static final String SERVER_PATH = "serverBasePath";

    private volatile boolean busy = false;
    private String readyPath = null; // downloaded and verified, waiting for apply()

    @PluginMethod
    public void check(PluginCall call) {
        if (busy) {
            JSObject r = new JSObject();
            r.put("status", "busy");
            call.resolve(r);
            return;
        }
        busy = true;
        new Thread(() -> {
            try {
                call.resolve(runCheck());
            } catch (Exception e) {
                JSObject r = new JSObject();
                r.put("status", "error");
                r.put("message", String.valueOf(e.getMessage()));
                call.resolve(r); // offline etc.: not worth an error, just try again next time
            } finally {
                busy = false;
            }
        }).start();
    }

    @PluginMethod
    public void apply(PluginCall call) {
        if (readyPath == null || !new File(readyPath).exists()) {
            call.reject("No update is ready");
            return;
        }
        call.resolve();
        bridge.setServerBasePath(readyPath); // reloads the app from the new files
        readyPath = null;
    }

    @PluginMethod
    public void info(PluginCall call) {
        JSObject r = new JSObject();
        r.put("nativeVersion", nativeVersion());
        r.put("build", currentBuild());
        r.put("live", !activeLivePath().isEmpty());
        r.put("sounds", true); // has res/raw/dungeon_alert.mp3 (notification sound)
        r.put("store", BuildConfig.STORE); // store build: updates only through the store, no outside payments
        call.resolve(r);
    }

    /* ------------------------------------------------------------ */

    private JSObject runCheck() throws Exception {
        JSONObject remote = new JSONObject(new String(fetch(SITE + MANIFEST + "?t=" + System.currentTimeMillis()), StandardCharsets.UTF_8));
        String build = remote.getString("build");
        String version = remote.optString("version", "");
        JSObject r = new JSObject();
        r.put("version", version);
        r.put("build", build);

        if (build.equals(currentBuild())) {
            r.put("status", "current");
            return r;
        }
        // Never go back to files OLDER than the ones built into this app
        // (e.g. a new app was installed before the website was updated).
        if (remote.optLong("builtAt", 0) < bundledBuiltAt(getContext())) {
            r.put("status", "current");
            return r;
        }
        if (remote.optInt("minNative", 0) > nativeVersion()) {
            r.put("status", "native"); // these files need a newer app: offer the download instead
            r.put("store", BuildConfig.STORE);
            if (!BuildConfig.STORE) r.put("apk", remote.optString("apk", "")); // store builds never download an app themselves
            return r;
        }

        File root = new File(getContext().getFilesDir(), "live");
        File target = new File(root, safeName(build));
        if (!(target.exists() && new File(target, MANIFEST).exists())) {
            File tmp = new File(root, safeName(build) + ".tmp");
            deleteTree(tmp);
            JSONArray files = remote.getJSONArray("files");
            for (int i = 0; i < files.length(); i++) {
                JSONObject f = files.getJSONObject(i);
                String path = f.getString("path");
                if (path.startsWith("/") || path.contains("..") || path.contains("\\")) throw new Exception("Bad path " + path);
                byte[] data = fetch(SITE + encodePath(path));
                if (data.length != f.getLong("size") || !sha256(data).equals(f.getString("sha256"))) {
                    throw new Exception("Download check failed for " + path);
                }
                write(new File(tmp, path), data);
            }
            write(new File(tmp, MANIFEST), remote.toString().getBytes(StandardCharsets.UTF_8));
            deleteTree(target);
            if (!tmp.renameTo(target)) throw new Exception("Could not finish the update");
        }

        // Start from these files next time the app opens...
        prefs().edit().putString(SERVER_PATH, target.getAbsolutePath()).apply();
        readyPath = target.getAbsolutePath();
        cleanOld(root, target);
        // ...or right now, if the player taps "Reload" (apply()).
        r.put("status", "ready");
        return r;
    }

    // The build id of the files the app is running right now
    private String currentBuild() {
        try {
            String live = activeLivePath();
            byte[] json;
            if (!live.isEmpty() && new File(live, MANIFEST).exists()) {
                json = readAll(new java.io.FileInputStream(new File(live, MANIFEST)));
            } else {
                json = readAll(getContext().getAssets().open("public/" + MANIFEST)); // the copy built into the app
            }
            return new JSONObject(new String(json, StandardCharsets.UTF_8)).optString("build", "");
        } catch (Exception e) {
            return "";
        }
    }

    // When the web files built into the app were made (assets/public/update.json).
    // Compared by time, not version number, so renumbering (e.g. 1.4.0 -> 0.415 beta) is safe.
    static long bundledBuiltAt(android.content.Context ctx) {
        try {
            byte[] json = readAll(ctx.getAssets().open("public/" + MANIFEST));
            return new JSONObject(new String(json, StandardCharsets.UTF_8)).optLong("builtAt", 0);
        } catch (Exception e) {
            return 0;
        }
    }

    /**
     * Called at app start, before the WebView loads. If the downloaded files
     * are damaged (a file missing or the wrong size, e.g. after a power cut
     * mid-update) or older than the files built into the app, forget them
     * and start from the built-in files instead of showing a blank screen.
     */
    static void dropBadDownload(android.content.Context ctx) {
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS, Activity.MODE_PRIVATE);
        String path = prefs.getString(SERVER_PATH, "");
        if (path == null || path.isEmpty()) return;
        boolean ok;
        try {
            File dir = new File(path);
            JSONObject live = new JSONObject(new String(readAll(new java.io.FileInputStream(new File(dir, MANIFEST))), StandardCharsets.UTF_8));
            ok = live.optLong("builtAt", 0) >= bundledBuiltAt(ctx);
            JSONArray files = live.getJSONArray("files");
            for (int i = 0; ok && i < files.length(); i++) {
                JSONObject f = files.getJSONObject(i);
                File file = new File(dir, f.getString("path"));
                ok = file.isFile() && file.length() == f.getLong("size");
            }
        } catch (Exception e) {
            ok = false;
        }
        if (!ok) {
            prefs.edit().remove(SERVER_PATH).commit();
            deleteTree(new File(path));
        }
    }

    private String activeLivePath() {
        String p = bridge.getServerBasePath();
        if (p != null && !p.isEmpty() && new File(p).isDirectory()) return p;
        return "";
    }

    private int nativeVersion() {
        try {
            PackageInfo info = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
            return (int) PackageInfoCompat.getLongVersionCode(info);
        } catch (Exception e) {
            return 0;
        }
    }

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences(PREFS, Activity.MODE_PRIVATE);
    }

    // Keep the folder in use now and the new one; delete older downloads
    private void cleanOld(File root, File keep) {
        String inUse = activeLivePath();
        File[] all = root.listFiles();
        if (all == null) return;
        for (File f : all) {
            if (f.equals(keep) || f.getAbsolutePath().equals(inUse)) continue;
            deleteTree(f);
        }
    }

    private static byte[] fetch(String url) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(10000);
        c.setReadTimeout(20000);
        c.setRequestProperty("Cache-Control", "no-cache");
        try {
            if (c.getResponseCode() != 200) throw new Exception("HTTP " + c.getResponseCode() + " for " + url);
            return readAll(c.getInputStream());
        } finally {
            c.disconnect();
        }
    }

    private static byte[] readAll(InputStream in) throws Exception {
        try (InputStream s = in; ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[16384];
            int n;
            while ((n = s.read(buf)) > 0) out.write(buf, 0, n);
            return out.toByteArray();
        }
    }

    private static void write(File file, byte[] data) throws Exception {
        File dir = file.getParentFile();
        if (dir != null && !dir.isDirectory() && !dir.mkdirs()) throw new Exception("Could not create " + dir);
        try (FileOutputStream out = new FileOutputStream(file)) {
            out.write(data);
            out.getFD().sync(); // really on disk, so a power cut can't leave an empty file
        }
    }

    private static String sha256(byte[] data) throws Exception {
        byte[] d = MessageDigest.getInstance("SHA-256").digest(data);
        StringBuilder sb = new StringBuilder();
        for (byte b : d) sb.append(String.format("%02x", b));
        return sb.toString();
    }

    private static String encodePath(String path) {
        StringBuilder sb = new StringBuilder();
        for (String part : path.split("/")) {
            if (sb.length() > 0) sb.append('/');
            sb.append(Uri.encode(part));
        }
        return sb.toString();
    }

    private static String safeName(String s) {
        return s.replaceAll("[^A-Za-z0-9_-]", "");
    }

    private static void deleteTree(File f) {
        if (f == null || !f.exists()) return;
        File[] kids = f.listFiles();
        if (kids != null) for (File k : kids) deleteTree(k);
        //noinspection ResultOfMethodCallIgnored
        f.delete();
    }
}
