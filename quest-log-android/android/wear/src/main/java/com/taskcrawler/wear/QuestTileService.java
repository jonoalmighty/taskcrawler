package com.taskcrawler.wear;

import static androidx.wear.protolayout.ColorBuilders.argb;
import static androidx.wear.protolayout.DimensionBuilders.dp;
import static androidx.wear.protolayout.DimensionBuilders.expand;
import static androidx.wear.protolayout.DimensionBuilders.sp;

import androidx.annotation.NonNull;
import androidx.wear.protolayout.ActionBuilders;
import androidx.wear.protolayout.LayoutElementBuilders;
import androidx.wear.protolayout.ModifiersBuilders;
import androidx.wear.protolayout.ResourceBuilders;
import androidx.wear.protolayout.TimelineBuilders;
import androidx.wear.protolayout.material.CircularProgressIndicator;
import androidx.wear.protolayout.material.ProgressIndicatorColors;
import androidx.wear.tiles.RequestBuilders;
import androidx.wear.tiles.TileBuilders;
import androidx.wear.tiles.TileService;
import com.google.common.util.concurrent.Futures;
import com.google.common.util.concurrent.ListenableFuture;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * The TaskCrawler Tile (swipe left from the watch face): your next quest in the
 * middle, with its threat meter as the ring around the edge. The ring fills and
 * changes colour as the deadline nears (the same curve and tiers as the app).
 * Tiles can't tick on their own, so we hand the watch a timeline of frames: one a
 * minute in the last hour, less often further out. Tap it to open the quest list.
 */
public class QuestTileService extends TileService {
    private static final String RES_VERSION = "1";
    private static final int MAX_FRAMES = 90;

    @NonNull
    @Override
    protected ListenableFuture<TileBuilders.Tile> onTileRequest(@NonNull RequestBuilders.TileRequest req) {
        JSONObject s = Store.state(this);
        JSONObject q = nextQuest(s);
        TimelineBuilders.Timeline.Builder tl = new TimelineBuilders.Timeline.Builder();
        long now = System.currentTimeMillis();
        long due = q == null ? 0 : q.optLong("due");
        if (due <= 0) {
            tl.addTimelineEntry(entry(layout(s, q, now), 0, 0));
        } else {
            // A frame for each step until the deadline, then an OVERDUE frame that never ends
            long t = now;
            int frames = 0;
            while (t < due && frames < MAX_FRAMES - 1) {
                long next = Math.min(due, t + step(due - t));
                tl.addTimelineEntry(entry(layout(s, q, t), t, next));
                t = next;
                frames++;
            }
            tl.addTimelineEntry(entry(layout(s, q, Math.max(t, due)), t, 0));
        }
        TileBuilders.Tile tile = new TileBuilders.Tile.Builder()
            .setResourcesVersion(RES_VERSION)
            .setFreshnessIntervalMillis(30 * 60 * 1000) // also refreshed whenever the phone sends new data
            .setTileTimeline(tl.build())
            .build();
        return Futures.immediateFuture(tile);
    }

    @NonNull
    @Override
    protected ListenableFuture<ResourceBuilders.Resources> onTileResourcesRequest(@NonNull RequestBuilders.ResourcesRequest req) {
        return Futures.immediateFuture(new ResourceBuilders.Resources.Builder().setVersion(RES_VERSION).build());
    }

    /** How long each frame lasts, given the time left: finer as the deadline nears. */
    private static long step(long left) {
        long min = 60_000L;
        if (left <= 3_600_000L) return min;            // last hour: every minute
        if (left <= 6 * 3_600_000L) return 5 * min;    // last 6 hours: every 5 minutes
        if (left <= 48 * 3_600_000L) return 15 * min;  // last 2 days: every 15 minutes
        return 60 * min;
    }

    private static TimelineBuilders.TimelineEntry entry(LayoutElementBuilders.LayoutElement root, long start, long end) {
        TimelineBuilders.TimelineEntry.Builder e = new TimelineBuilders.TimelineEntry.Builder()
            .setLayout(LayoutElementBuilders.Layout.fromLayoutElement(root));
        if (start > 0) {
            TimelineBuilders.TimeInterval.Builder iv = new TimelineBuilders.TimeInterval.Builder().setStartMillis(start);
            if (end > 0) iv.setEndMillis(end);
            e.setValidity(iv.build());
        }
        return e.build();
    }

    /** The first open quest, in the same order as the Quests tab (nearest deadline first). */
    private JSONObject nextQuest(JSONObject s) {
        JSONArray qs = s == null ? null : s.optJSONArray("quests");
        if (qs != null) for (int i = 0; i < qs.length(); i++) {
            JSONObject q = qs.optJSONObject(i);
            if (q != null && !Store.isDone(this, q.optString("id"))) return q;
        }
        return null;
    }

    /* ---------- threat levels: same as the app (app.js threatOf) ---------- */
    private static final double[] TIER_MAX = {0.25, 0.45, 0.65, 0.85, 1.01};
    private static final String[] TIER_LABEL = {"CALM", "WARY", "DANGEROUS", "DEADLY", "CRITICAL"};
    private static final String[] TIER_ICON = {"🟢", "👀", "⚠️", "🔥", "💀"};
    private static final int[] TIER_COLOR = {0xFF5CBF60, 0xFFC6D64A, 0xFFFFB02E, 0xFFFF6B3D, 0xFFFF3B3B};

    private static double threat(long left) {
        if (left <= 0) return 1;
        double hours = left / 3.6e6;
        return Math.min(1, Math.max(0, 1 - Math.log1p(hours) / Math.log1p(168)));
    }

    private static int tier(double v) {
        for (int i = 0; i < TIER_MAX.length; i++) if (v < TIER_MAX[i]) return i;
        return TIER_MAX.length - 1;
    }

    private static String countdown(long left) {
        long m = left / 60000, h = m / 60, d = h / 24;
        if (d >= 1) return d + "d " + (h % 24) + "h left";
        if (h >= 1) return h + "h " + (m % 60) + "m left";
        return Math.max(1, m) + "m left";
    }

    private LayoutElementBuilders.LayoutElement layout(JSONObject s, JSONObject q, long at) {
        LayoutElementBuilders.Column.Builder col = new LayoutElementBuilders.Column.Builder()
            .setWidth(dp(150))
            .setHorizontalAlignment(LayoutElementBuilders.HORIZONTAL_ALIGN_CENTER);
        float progress = 0f;
        int ring = 0xFF3A2E20;
        if (s == null) {
            col.addContent(text("TaskCrawler", 16, MainActivity.GOLD, true, 1));
            col.addContent(gap(4));
            col.addContent(text("Open the app on your phone", 12, MainActivity.MUTED, false, 2));
        } else if (q == null) {
            col.addContent(text("🎉", 24, MainActivity.GOLD, false, 1));
            col.addContent(text("No open quests", 15, MainActivity.TEXT, true, 1));
            col.addContent(text("The dungeon is quiet… for now.", 11, MainActivity.MUTED, false, 2));
        } else {
            long due = q.optLong("due");
            int steps = q.optInt("steps");
            String meta = steps > 1
                ? "🧩 " + Store.stepsDone(this, q) + "/" + steps + (q.optString("chunk").isEmpty() ? " chunks" : " · " + q.optString("chunk"))
                : q.optString("icon") + " " + q.optString("stat") + " · +" + q.optInt("xp") + " XP";
            if (due > 0) {
                long left = due - at;
                if (left <= 0) {
                    progress = 1f;
                    ring = 0xFFD50000;
                    col.addContent(text("☠️ OVERDUE", 13, ring, true, 1));
                } else {
                    double v = threat(left);
                    int t = tier(v);
                    progress = (float) Math.max(0.02, v);
                    ring = TIER_COLOR[t];
                    col.addContent(text(TIER_ICON[t] + " " + TIER_LABEL[t], 13, ring, true, 1));
                }
                col.addContent(gap(3));
                col.addContent(text(q.optString("title"), 15, MainActivity.TEXT, true, 3));
                col.addContent(gap(3));
                col.addContent(text(left <= 0 ? "Strike it now!" : "⏳ " + countdown(left), 12, left <= 0 ? ring : MainActivity.GOLD, true, 1));
            } else {
                col.addContent(text(q.optBoolean("daily") ? "🔁 REPEATING" : "NO DEADLINE", 12, MainActivity.MUTED, true, 1));
                col.addContent(gap(3));
                col.addContent(text(q.optString("title"), 15, MainActivity.TEXT, true, 3));
            }
            col.addContent(gap(2));
            col.addContent(text(meta, 11, MainActivity.MUTED, false, 1));
        }

        ModifiersBuilders.Clickable open = new ModifiersBuilders.Clickable.Builder()
            .setId("open")
            .setOnClick(new ActionBuilders.LaunchAction.Builder()
                .setAndroidActivity(new ActionBuilders.AndroidActivity.Builder()
                    .setPackageName(getPackageName())
                    .setClassName(MainActivity.class.getName())
                    .build())
                .build())
            .build();

        return new LayoutElementBuilders.Box.Builder()
            .setWidth(expand()).setHeight(expand())
            .setModifiers(new ModifiersBuilders.Modifiers.Builder().setClickable(open).build())
            .addContent(new CircularProgressIndicator.Builder()
                .setProgress(progress)
                .setStrokeWidth(dp(8))
                .setCircularProgressIndicatorColors(new ProgressIndicatorColors(argb(ring), argb(0xFF2A2018)))
                .build())
            .addContent(col.build())
            .build();
    }

    private static LayoutElementBuilders.LayoutElement text(String s, int size, int color, boolean bold, int lines) {
        return new LayoutElementBuilders.Text.Builder()
            .setText(s)
            .setMaxLines(lines)
            .setOverflow(LayoutElementBuilders.TEXT_OVERFLOW_ELLIPSIZE_END)
            .setFontStyle(new LayoutElementBuilders.FontStyle.Builder()
                .setSize(sp(size))
                .setColor(argb(color))
                .setWeight(bold ? LayoutElementBuilders.FONT_WEIGHT_BOLD : LayoutElementBuilders.FONT_WEIGHT_NORMAL)
                .build())
            .build();
    }

    private static LayoutElementBuilders.LayoutElement gap(int h) {
        return new LayoutElementBuilders.Spacer.Builder().setHeight(dp(h)).build();
    }
}
