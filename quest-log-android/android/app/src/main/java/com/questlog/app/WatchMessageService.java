package com.questlog.app;

import com.google.android.gms.wearable.MessageEvent;
import com.google.android.gms.wearable.WearableListenerService;
import java.nio.charset.StandardCharsets;

/**
 * Receives "/taskcrawler/action" messages from the watch app, such as
 * { "type": "complete", "id": "…" } or { "type": "add", "title": "…" }.
 * Android starts this service even when TaskCrawler is closed. The action is
 * queued, and watch.js applies it (with the usual dice roll and rewards) the
 * next time the app is open.
 */
public class WatchMessageService extends WearableListenerService {
    static final String ACTION_PATH = "/taskcrawler/action";

    @Override
    public void onMessageReceived(MessageEvent event) {
        if (!ACTION_PATH.equals(event.getPath())) return;
        WatchBridgePlugin.enqueue(this, new String(event.getData(), StandardCharsets.UTF_8));
        WatchBridgePlugin.poke();
    }
}
