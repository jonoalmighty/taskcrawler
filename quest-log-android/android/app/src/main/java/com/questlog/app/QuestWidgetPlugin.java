package com.questlog.app;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * The bridge between the web app and the home-screen widget.
 *
 * app.js calls:
 *   QuestWidget.update({ json: "..." })  every time it saves
 *   QuestWidget.pin()                    from Hero → Settings → "Add widget to home screen"
 */
@CapacitorPlugin(name = "QuestWidget")
public class QuestWidgetPlugin extends Plugin {

    /** Store the latest quest/boss summary and redraw every widget. */
    @PluginMethod
    public void update(PluginCall call) {
        String json = call.getString("json");
        if (json == null) {
            call.reject("missing json");
            return;
        }
        Context ctx = getContext();
        ctx.getSharedPreferences(QuestWidgetProvider.PREFS, Context.MODE_PRIVATE)
            .edit()
            .putString(QuestWidgetProvider.KEY, json)
            .apply();
        QuestWidgetProvider.refreshAll(ctx);
        call.resolve();
    }

    /**
     * Ask the launcher to place the widget on the home screen.
     * The launcher shows its own "Add to home screen" pop-up; the user confirms there.
     * Resolves { ok: false } when the launcher doesn't support this.
     */
    /** How many TaskCrawler widgets are on the home screen(s) right now. */
    @PluginMethod
    public void count(PluginCall call) {
        Context ctx = getContext();
        int[] ids = AppWidgetManager.getInstance(ctx).getAppWidgetIds(new ComponentName(ctx, QuestWidgetProvider.class));
        JSObject result = new JSObject();
        result.put("count", ids == null ? 0 : ids.length);
        call.resolve(result);
    }

    @PluginMethod
    public void pin(PluginCall call) {
        Context ctx = getContext();
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        JSObject result = new JSObject();
        if (!mgr.isRequestPinAppWidgetSupported()) {
            result.put("ok", false);
            call.resolve(result);
            return;
        }
        boolean ok = mgr.requestPinAppWidget(new ComponentName(ctx, QuestWidgetProvider.class), null, null);
        result.put("ok", ok);
        call.resolve(result);
    }
}
