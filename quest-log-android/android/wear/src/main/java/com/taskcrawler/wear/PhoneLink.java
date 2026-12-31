package com.taskcrawler.wear;

import android.content.Context;
import android.net.Uri;
import com.google.android.gms.tasks.Tasks;
import com.google.android.gms.wearable.DataItem;
import com.google.android.gms.wearable.DataItemBuffer;
import com.google.android.gms.wearable.DataMapItem;
import com.google.android.gms.wearable.Node;
import com.google.android.gms.wearable.Wearable;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONObject;

/** Talking to the phone over the Wear Data Layer. All work runs off the main thread. */
final class PhoneLink {
    static final String STATE_PATH = "/taskcrawler/state";
    static final String ACTION_PATH = "/taskcrawler/action";
    private static final ExecutorService BG = Executors.newSingleThreadExecutor();

    private PhoneLink() {}

    /** Queue an action ({"type":"complete","id":…} or {"type":"add","title":…}) and try to deliver it. */
    static void send(Context ctx, JSONObject action) {
        Store.queue(ctx, action);
        flush(ctx);
    }

    /** Deliver everything in the outbox to the phone. Anything undelivered stays for next time. */
    static void flush(Context ctx) {
        Context app = ctx.getApplicationContext();
        BG.execute(() -> {
            try {
                JSONArray box = Store.outbox(app);
                if (box.length() == 0) return;
                List<Node> nodes = Tasks.await(Wearable.getNodeClient(app).getConnectedNodes());
                if (nodes.isEmpty()) return;
                int sent = 0;
                for (int i = 0; i < box.length(); i++) {
                    byte[] data = box.optJSONObject(i).toString().getBytes(StandardCharsets.UTF_8);
                    boolean ok = false;
                    for (Node n : nodes) {
                        try { Tasks.await(Wearable.getMessageClient(app).sendMessage(n.getId(), ACTION_PATH, data)); ok = true; }
                        catch (Exception e) { /* try the next node */ }
                    }
                    if (!ok) break;
                    sent++;
                }
                if (sent > 0) Store.dropSent(app, sent);
            } catch (Exception e) { /* phone not reachable: retry later */ }
        });
    }

    /** Fetch the latest hero + quests the phone has published, then run done on the main thread. */
    static void pull(Context ctx, Runnable done) {
        Context app = ctx.getApplicationContext();
        BG.execute(() -> {
            try {
                Uri uri = new Uri.Builder().scheme("wear").path(STATE_PATH).build();
                DataItemBuffer items = Tasks.await(Wearable.getDataClient(app).getDataItems(uri));
                String best = null; long bestAt = -1;
                for (DataItem item : items) {
                    var map = DataMapItem.fromDataItem(item).getDataMap();
                    if (map.getLong("at") > bestAt) { bestAt = map.getLong("at"); best = map.getString("json"); }
                }
                items.release();
                if (best != null) Store.setState(app, best);
            } catch (Exception e) { /* keep what we have */ }
            if (done != null) new android.os.Handler(android.os.Looper.getMainLooper()).post(done);
        });
    }
}
