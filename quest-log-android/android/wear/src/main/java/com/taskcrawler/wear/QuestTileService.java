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
 * The TaskCrawler Tile (swipe left from the watch face): an XP ring around
 * your level, gold and streak, the weekly boss, and your next two quests.
 * Tap it to open the quest list.
 */
public class QuestTileService extends TileService {
    private static final String RES_VERSION = "1";

    @NonNull
    @Override
    protected ListenableFuture<TileBuilders.Tile> onTileRequest(@NonNull RequestBuilders.TileRequest req) {
        LayoutElementBuilders.LayoutElement root = layout();
        TileBuilders.Tile tile = new TileBuilders.Tile.Builder()
            .setResourcesVersion(RES_VERSION)
            .setFreshnessIntervalMillis(30 * 60 * 1000) // also refreshed whenever the phone sends new data
            .setTileTimeline(TimelineBuilders.Timeline.fromLayoutElement(root))
            .build();
        return Futures.immediateFuture(tile);
    }

    @NonNull
    @Override
    protected ListenableFuture<ResourceBuilders.Resources> onTileResourcesRequest(@NonNull RequestBuilders.ResourcesRequest req) {
        return Futures.immediateFuture(new ResourceBuilders.Resources.Builder().setVersion(RES_VERSION).build());
    }

    private LayoutElementBuilders.LayoutElement layout() {
        JSONObject s = Store.state(this);
        JSONObject hero = s == null ? null : s.optJSONObject("hero");
        LayoutElementBuilders.Column.Builder col = new LayoutElementBuilders.Column.Builder()
            .setWidth(dp(150))
            .setHorizontalAlignment(LayoutElementBuilders.HORIZONTAL_ALIGN_CENTER);
        float progress = 0f;
        if (hero == null) {
            col.addContent(text("TaskCrawler", 16, MainActivity.GOLD, true));
            col.addContent(gap(4));
            col.addContent(text("Open the app on your phone", 12, MainActivity.MUTED, false));
        } else {
            progress = Math.min(1f, hero.optInt("xp") / (float) Math.max(1, hero.optInt("need", 1)));
            col.addContent(text("LV " + hero.optInt("level"), 22, MainActivity.GOLD, true));
            col.addContent(text(hero.optString("name"), 13, MainActivity.TEXT, true));
            col.addContent(text("🪙 " + hero.optInt("gold") + (hero.optInt("streak") > 0 ? "  🔥 " + hero.optInt("streak") : ""), 12, MainActivity.TEXT, false));
            JSONObject boss = s.optJSONObject("boss");
            if (boss != null && "active".equals(boss.optString("status"))) {
                col.addContent(text(boss.optString("icon") + " Boss " + boss.optInt("hp") + "% HP", 12, MainActivity.RED, false));
            }
            col.addContent(gap(5));
            JSONArray qs = s.optJSONArray("quests");
            int shown = 0;
            if (qs != null) for (int i = 0; i < qs.length() && shown < 2; i++) {
                JSONObject q = qs.optJSONObject(i);
                if (q == null || Store.isDone(this, q.optString("id"))) continue;
                col.addContent(text("• " + q.optString("title"), 12, MainActivity.TEXT, false));
                shown++;
            }
            if (shown == 0) col.addContent(text("No open quests 🎉", 12, MainActivity.MUTED, false));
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
                .setStrokeWidth(dp(6))
                .setCircularProgressIndicatorColors(new ProgressIndicatorColors(argb(0xFF6BB8FF), argb(0xFF3A2E20)))
                .build())
            .addContent(col.build())
            .build();
    }

    private static LayoutElementBuilders.LayoutElement text(String s, int size, int color, boolean bold) {
        return new LayoutElementBuilders.Text.Builder()
            .setText(s)
            .setMaxLines(1)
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
