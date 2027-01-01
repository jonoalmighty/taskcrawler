package com.taskcrawler.wear;

import android.content.Context;
import android.content.SharedPreferences;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Everything the watch remembers:
 *  - "state":   the latest hero + quests the phone sent (see watch.js, watchData())
 *  - "done":    quests ticked on the watch that the phone hasn't applied yet
 *  - "steps":   chunks ticked on the watch that the phone hasn't applied yet ({id: {n, at}})
 *  - "adds":    quests spoken on the watch that the phone hasn't added yet
 *  - "outbox":  actions waiting to be delivered to the phone (no phone nearby)
 */
final class Store {
    private static final String PREFS = "taskcrawler";
    private static final long KEEP_MS = 3L * 24 * 3600 * 1000; // forget stale pending items after 3 days

    private Store() {}

    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    static JSONObject state(Context c) {
        try { return new JSONObject(prefs(c).getString("state", "")); } catch (Exception e) { return null; }
    }

    /** New data from the phone. Drops pending items the phone has now caught up with. */
    static synchronized void setState(Context c, String json) {
        JSONObject s;
        try { s = new JSONObject(json); } catch (Exception e) { return; }
        prefs(c).edit().putString("state", json).apply();
        long now = System.currentTimeMillis();
        JSONArray quests = s.optJSONArray("quests");
        // done: keep only ids the phone still lists as open (it hasn't run the queue yet)
        JSONObject done = obj(c, "done"), keepDone = new JSONObject();
        for (java.util.Iterator<String> it = done.keys(); it.hasNext(); ) {
            String id = it.next();
            long at = done.optLong(id);
            if (now - at < KEEP_MS && hasQuest(quests, id, null)) put(keepDone, id, at);
        }
        // adds: keep only titles the phone doesn't list yet
        JSONArray adds = arr(c, "adds"), keepAdds = new JSONArray();
        for (int i = 0; i < adds.length(); i++) {
            JSONObject a = adds.optJSONObject(i);
            if (a != null && now - a.optLong("at") < KEEP_MS && !hasQuest(quests, null, a.optString("title"))) keepAdds.put(a);
        }
        // steps: keep only chunks the phone hasn't counted yet
        JSONObject steps = obj(c, "steps"), keepSteps = new JSONObject();
        for (java.util.Iterator<String> it = steps.keys(); it.hasNext(); ) {
            String id = it.next();
            JSONObject st = steps.optJSONObject(id);
            JSONObject q = quest(quests, id);
            if (st != null && q != null && now - st.optLong("at") < KEEP_MS && q.optInt("stepsDone") < st.optInt("n")) {
                try { keepSteps.put(id, st); } catch (Exception ignored) { }
            }
        }
        prefs(c).edit().putString("done", keepDone.toString()).putString("adds", keepAdds.toString())
            .putString("steps", keepSteps.toString()).apply();
    }

    private static JSONObject quest(JSONArray quests, String id) {
        if (quests == null) return null;
        for (int i = 0; i < quests.length(); i++) {
            JSONObject q = quests.optJSONObject(i);
            if (q != null && id.equals(q.optString("id"))) return q;
        }
        return null;
    }

    /** A chunk of a step-by-step quest ticked here: n = chunks done now. */
    static synchronized void markStep(Context c, String id, int n) {
        JSONObject steps = obj(c, "steps");
        try { steps.put(id, new JSONObject().put("n", n).put("at", System.currentTimeMillis())); } catch (Exception ignored) { }
        prefs(c).edit().putString("steps", steps.toString()).apply();
    }

    /** Chunks done, counting ones ticked here that the phone hasn't seen yet. */
    static int stepsDone(Context c, JSONObject q) {
        JSONObject st = obj(c, "steps").optJSONObject(q.optString("id"));
        return Math.max(q.optInt("stepsDone"), st == null ? 0 : st.optInt("n"));
    }

    /** When the quest (or its next chunk) can be struck: the phone's time, or our own chunk wait. */
    static long readyAt(Context c, JSONObject q) {
        long at = q.optLong("ready");
        JSONObject st = obj(c, "steps").optJSONObject(q.optString("id"));
        if (st != null) at = Math.max(at, st.optLong("at") + Math.max(1, chunkMinutes(q.optString("chunk"))) * 60_000L);
        return at;
    }

    /** Same as chunkMinutes() in the app: "15 min" → 15, "1 hour" → 60. */
    static long chunkMinutes(String label) {
        java.util.regex.Matcher m = java.util.regex.Pattern
            .compile("(\\d+(?:\\.\\d+)?)\\s*(h|hr|hrs|hour|hours|m|min|mins|minute|minutes)\\b", java.util.regex.Pattern.CASE_INSENSITIVE)
            .matcher(label == null ? "" : label);
        if (!m.find()) return 0;
        double n = Double.parseDouble(m.group(1));
        return (long) Math.min(240, m.group(2).toLowerCase(Locale.ROOT).startsWith("h") ? n * 60 : n);
    }

    private static boolean hasQuest(JSONArray quests, String id, String title) {
        if (quests == null) return false;
        for (int i = 0; i < quests.length(); i++) {
            JSONObject q = quests.optJSONObject(i);
            if (q == null) continue;
            if (id != null && id.equals(q.optString("id"))) return true;
            if (title != null && title.trim().toLowerCase(Locale.ROOT).equals(q.optString("title").trim().toLowerCase(Locale.ROOT))) return true;
        }
        return false;
    }

    static synchronized void markDone(Context c, String id) {
        JSONObject done = obj(c, "done");
        put(done, id, System.currentTimeMillis());
        prefs(c).edit().putString("done", done.toString()).apply();
    }

    static boolean isDone(Context c, String id) { return obj(c, "done").has(id); }

    static synchronized void addPending(Context c, String title) {
        JSONArray adds = arr(c, "adds");
        try { adds.put(new JSONObject().put("title", title).put("at", System.currentTimeMillis())); } catch (Exception ignored) { }
        prefs(c).edit().putString("adds", adds.toString()).apply();
    }

    static List<String> pendingAdds(Context c) {
        JSONArray adds = arr(c, "adds");
        List<String> out = new ArrayList<>();
        for (int i = 0; i < adds.length(); i++) {
            JSONObject a = adds.optJSONObject(i);
            if (a != null) out.add(a.optString("title"));
        }
        return out;
    }

    /* ----- outbox: actions not yet delivered ----- */
    static synchronized void queue(Context c, JSONObject action) {
        JSONArray box = arr(c, "outbox");
        box.put(action);
        prefs(c).edit().putString("outbox", box.toString()).apply();
    }

    static synchronized JSONArray outbox(Context c) { return arr(c, "outbox"); }

    /** Removes the first n actions (the ones just delivered). */
    static synchronized void dropSent(Context c, int n) {
        JSONArray box = arr(c, "outbox"), rest = new JSONArray();
        for (int i = n; i < box.length(); i++) rest.put(box.opt(i));
        prefs(c).edit().putString("outbox", rest.toString()).apply();
    }

    /* ----- helpers ----- */
    private static JSONObject obj(Context c, String key) {
        try { return new JSONObject(prefs(c).getString(key, "{}")); } catch (Exception e) { return new JSONObject(); }
    }
    private static JSONArray arr(Context c, String key) {
        try { return new JSONArray(prefs(c).getString(key, "[]")); } catch (Exception e) { return new JSONArray(); }
    }
    private static void put(JSONObject o, String k, long v) { try { o.put(k, v); } catch (Exception ignored) { } }
}
