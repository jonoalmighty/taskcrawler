package com.questlog.app;

import android.content.Context;
import android.content.SharedPreferences;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.wearable.PutDataMapRequest;
import com.google.android.gms.wearable.PutDataRequest;
import com.google.android.gms.wearable.Wearable;
import org.json.JSONArray;

/**
 * The bridge between the web app and the TaskCrawler watch app (the "wear" module).
 *
 * watch.js calls:
 *   WatchBridge.sync({ json })   after saves: sends hero + quests to the watch (Wear Data Layer)
 *   WatchBridge.takePending()    returns (and clears) quests completed or added on the watch
 * and listens for the "watchAction" event, fired when the watch sends something
 * while the app is running.
 *
 * WatchMessageService.java receives the watch's messages even when the app is
 * closed and stores them in a queue, so nothing is lost.
 */
@CapacitorPlugin(name = "WatchBridge")
public class WatchBridgePlugin extends Plugin {

    static final String PREFS = "taskcrawler_watch";
    static final String QUEUE = "queue";
    static final String STATE_PATH = "/taskcrawler/state";

    private static WatchBridgePlugin live;

    @Override
    public void load() { live = this; }

    @Override
    protected void handleOnDestroy() { if (live == this) live = null; }

    /** Called by WatchMessageService after queueing an action. */
    static void poke() {
        WatchBridgePlugin p = live;
        if (p != null) p.notifyListeners("watchAction", new JSObject());
    }

    @PluginMethod
    public void sync(PluginCall call) {
        String json = call.getString("json");
        if (json == null) { call.reject("missing json"); return; }
        try {
            PutDataMapRequest req = PutDataMapRequest.create(STATE_PATH);
            req.getDataMap().putString("json", json);
            req.getDataMap().putLong("at", System.currentTimeMillis());
            PutDataRequest put = req.asPutDataRequest().setUrgent();
            Wearable.getDataClient(getContext()).putDataItem(put)
                .addOnFailureListener((e) -> { /* no watch paired: nothing to do */ });
        } catch (Exception e) { /* Wear API missing on this phone */ }
        call.resolve();
    }

    @PluginMethod
    public void takePending(PluginCall call) {
        JSArray out = new JSArray();
        synchronized (WatchBridgePlugin.class) {
            SharedPreferences prefs = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            try {
                JSONArray q = new JSONArray(prefs.getString(QUEUE, "[]"));
                for (int i = 0; i < q.length(); i++) out.put(q.get(i));
            } catch (Exception e) { /* broken queue: drop it */ }
            prefs.edit().remove(QUEUE).apply();
        }
        JSObject result = new JSObject();
        result.put("actions", out);
        call.resolve(result);
    }

    /** Adds one action from the watch to the queue (WatchMessageService). */
    static void enqueue(Context ctx, String actionJson) {
        synchronized (WatchBridgePlugin.class) {
            SharedPreferences prefs = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            try {
                JSONArray q = new JSONArray(prefs.getString(QUEUE, "[]"));
                if (q.length() >= 200) return; // something is wrong; don't grow forever
                q.put(new org.json.JSONObject(actionJson));
                prefs.edit().putString(QUEUE, q.toString()).apply();
            } catch (Exception e) { /* not JSON: ignore */ }
        }
    }
}
