package com.questlog.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.view.View;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * The home-screen widget: next 3 quests + this week's boss.
 *
 * Widgets don't run JavaScript. Android draws them from a layout
 * (res/layout/quest_widget.xml) that we fill in with "RemoteViews".
 * The data comes from the JSON the web app last saved (see QuestWidgetPlugin).
 *
 * Due times are worked out HERE from the saved timestamps, so they stay
 * correct when Android refreshes the widget (about every 30 minutes),
 * even if you haven't opened the app.
 */
public class QuestWidgetProvider extends AppWidgetProvider {

    static final String PREFS = "questlog_widget";
    static final String KEY = "data";

    // Same threat tiers as app.js (THREAT_TIERS), so the colors match the app
    private static final double[] TIER_MAX = { 0.25, 0.45, 0.65, 0.85, 1.01 };
    private static final String[] TIER_COLOR = { "#5cbf60", "#c6d64a", "#ffb02e", "#ff6b3d", "#ff3b3b" };
    private static final double WEEK_HOURS = 168;

    private static final int[] ROWS   = { R.id.w_row1, R.id.w_row2, R.id.w_row3 };
    private static final int[] DOTS   = { R.id.w_dot1, R.id.w_dot2, R.id.w_dot3 };
    private static final int[] TITLES = { R.id.w_q1, R.id.w_q2, R.id.w_q3 };
    private static final int[] DUES   = { R.id.w_due1, R.id.w_due2, R.id.w_due3 };

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) mgr.updateAppWidget(id, build(ctx));
    }

    /** Redraw every TaskCrawler widget on the home screen. */
    static void refreshAll(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, QuestWidgetProvider.class));
        for (int id : ids) mgr.updateAppWidget(id, build(ctx));
    }

    static RemoteViews build(Context ctx) {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.quest_widget);

        // Tapping anywhere on the widget opens the app
        Intent open = new Intent(ctx, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(ctx, 0, open,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        v.setOnClickPendingIntent(R.id.widget_root, pi);

        String raw = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, null);
        if (raw == null) {
            showEmpty(v, "Open TaskCrawler once to summon your quests here.");
            v.setViewVisibility(R.id.w_boss, View.GONE);
            v.setViewVisibility(R.id.w_noboss, View.GONE);
            v.setTextViewText(R.id.w_count, "");
            return v;
        }

        try {
            JSONObject d = new JSONObject(raw);
            long now = System.currentTimeMillis();

            v.setTextViewText(R.id.w_count, "Lv " + d.optInt("level", 1) + " · " + d.optInt("active", 0) + " active");

            // ----- Next 3 quests -----
            JSONArray qs = d.optJSONArray("quests");
            int n = qs == null ? 0 : qs.length();
            for (int i = 0; i < 3; i++) {
                if (i >= n) { v.setViewVisibility(ROWS[i], View.GONE); continue; }
                JSONObject q = qs.getJSONObject(i);
                v.setViewVisibility(ROWS[i], View.VISIBLE);
                v.setTextViewText(TITLES[i], q.optString("title", "?"));
                long due = q.optLong("due", 0);
                String color;
                String text;
                if (q.optBoolean("daily", false)) {
                    color = "#5ec8ff"; text = q.optString("repeat", "daily"); // daily / weekly / monthly
                    if (text.isEmpty()) text = "daily";
                } else if (due <= 0) {
                    color = "#7d7466"; text = "";
                } else {
                    long ms = due - now;
                    color = threatColor(ms);
                    text = ms <= 0 ? "LATE " + fmt(-ms) : fmt(ms);
                }
                v.setTextColor(DOTS[i], Color.parseColor(color));
                v.setTextColor(DUES[i], Color.parseColor(color));
                v.setTextViewText(DUES[i], text);
            }
            if (n == 0) showEmpty(v, "No active quests. Suspiciously peaceful.");
            else v.setViewVisibility(R.id.w_empty, View.GONE);

            // ----- Weekly boss -----
            JSONObject b = d.optJSONObject("boss");
            String status = b == null ? "" : b.optString("status", "");
            if (b == null || status.equals("escaped") || status.equals("fled")) {
                v.setViewVisibility(R.id.w_boss, View.GONE);
                v.setViewVisibility(R.id.w_noboss, View.VISIBLE);
            } else {
                v.setViewVisibility(R.id.w_boss, View.VISIBLE);
                v.setViewVisibility(R.id.w_noboss, View.GONE);
                String name = b.optString("icon", "") + " " + b.optString("name", "Boss");
                int hp = b.optInt("hp", 0);
                int left = b.optInt("left", 0), total = b.optInt("total", 0);
                long ends = b.optLong("ends", 0);
                String sub;
                if (status.equals("defeated")) {
                    name = "👑 DEFEATED: " + b.optString("name", "Boss");
                    sub = b.optString("title", "") + " · loot collected";
                    hp = 0;
                } else if (ends > 0 && ends < now) {
                    sub = "The week is over! Open the app.";
                } else {
                    sub = b.optString("title", "") + " · " + left + "/" + total + " steps left"
                        + (ends > 0 ? " · flees in " + fmt(ends - now) : "");
                }
                v.setTextViewText(R.id.w_boss_name, name);
                v.setTextViewText(R.id.w_boss_hp, hp + "% HP");
                v.setProgressBar(R.id.w_boss_bar, 100, hp, false);
                v.setTextViewText(R.id.w_boss_sub, sub);
            }
        } catch (Exception e) {
            showEmpty(v, "Open TaskCrawler to refresh.");
        }
        return v;
    }

    private static void showEmpty(RemoteViews v, String msg) {
        for (int row : ROWS) v.setViewVisibility(row, View.GONE);
        v.setViewVisibility(R.id.w_empty, View.VISIBLE);
        v.setTextViewText(R.id.w_empty, msg);
    }

    /** Same formula as threatOf() in app.js. */
    private static String threatColor(long ms) {
        if (ms <= 0) return "#d50000";
        double hours = ms / 3.6e6;
        double value = Math.min(1, Math.max(0, 1 - Math.log1p(hours) / Math.log1p(WEEK_HOURS)));
        for (int i = 0; i < TIER_MAX.length; i++) if (value < TIER_MAX[i]) return TIER_COLOR[i];
        return TIER_COLOR[TIER_COLOR.length - 1];
    }

    /** 45m · 5h 10m · 3d 4h · 12d */
    private static String fmt(long ms) {
        long min = Math.max(0, ms / 60000);
        if (min < 60) return min + "m";
        long h = min / 60;
        if (h < 24) return h + "h " + (min % 60) + "m";
        long days = h / 24;
        if (days < 7) return days + "d " + (h % 24) + "h";
        return days + "d";
    }
}
