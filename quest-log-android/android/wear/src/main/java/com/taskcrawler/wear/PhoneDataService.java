package com.taskcrawler.wear;

import com.google.android.gms.wearable.DataEvent;
import com.google.android.gms.wearable.DataEventBuffer;
import com.google.android.gms.wearable.DataMapItem;
import com.google.android.gms.wearable.WearableListenerService;
import androidx.wear.tiles.TileService;

/** Android wakes this up whenever the phone app publishes new hero + quest data. */
public class PhoneDataService extends WearableListenerService {
    static Runnable onUpdate; // set by MainActivity while it is on screen

    @Override
    public void onDataChanged(DataEventBuffer events) {
        boolean changed = false;
        for (DataEvent e : events) {
            if (e.getType() == DataEvent.TYPE_CHANGED && PhoneLink.STATE_PATH.equals(e.getDataItem().getUri().getPath())) {
                Store.setState(this, DataMapItem.fromDataItem(e.getDataItem()).getDataMap().getString("json"));
                changed = true;
            }
        }
        if (!changed) return;
        TileService.getUpdater(this).requestUpdate(QuestTileService.class);
        PhoneLink.flush(this); // the phone is clearly reachable: deliver anything waiting
        Runnable r = onUpdate;
        if (r != null) new android.os.Handler(android.os.Looper.getMainLooper()).post(r);
    }
}
