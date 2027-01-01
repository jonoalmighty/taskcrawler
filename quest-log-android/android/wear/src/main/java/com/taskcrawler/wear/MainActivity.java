package com.taskcrawler.wear;

import android.app.Activity;
import android.app.RemoteInput;
import android.content.Intent;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.text.TextUtils;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import androidx.recyclerview.widget.LinearLayoutManager;
import androidx.recyclerview.widget.RecyclerView;
import androidx.wear.input.RemoteInputIntentHelper;
import androidx.wear.tiles.TileService;
import androidx.wear.widget.WearableRecyclerView;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * The watch app's one screen: your hero at the top, then your open quests.
 * Tap a quest to open a "Strike it?" prompt with big ✓ / ✕ buttons, so a brush
 * of the sleeve doesn't complete anything. The phone app rolls the dice and hands
 * out the rewards the next time it is open. The round + button at the bottom
 * adds a quest by voice or keyboard. Step-by-step quests tick one chunk at a
 * time, and brand-new quests show a lock until the app's fair-play wait is over.
 */
public class MainActivity extends Activity {
    static final int GOLD = 0xFFF2C14E, TEXT = 0xFFF1E7D3, MUTED = 0xFFA8977E, PANEL = 0xFF241A12, EDGE = 0xFF5A4A36,
                     BG = 0xFF0B0806, CYAN = 0xFF5FF2FF, RED = 0xFFFF6B5B;
    private static final int REQ_ADD = 7;

    private WearableRecyclerView list;
    private TextView burst;
    private LinearLayout confirm;
    private TextView confirmTitle, confirmAsk;
    private final Adapter adapter = new Adapter();
    private final Handler main = new Handler(Looper.getMainLooper());
    private JSONObject pending; // quest shown in the "Strike it?" prompt

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(BG);
        list = new WearableRecyclerView(this);
        list.setEdgeItemsCenteringEnabled(true);
        // A straight list: the curved one slid cards sideways under your finger
        list.setLayoutManager(new LinearLayoutManager(this));
        list.setAdapter(adapter);
        int side = (int) (getResources().getDisplayMetrics().widthPixels * 0.12);
        list.setPadding(side, 0, side, 0);
        list.setClipToPadding(false);
        root.addView(list, new FrameLayout.LayoutParams(-1, -1));

        burst = new TextView(this);
        burst.setGravity(Gravity.CENTER);
        burst.setTextColor(GOLD);
        burst.setTypeface(Typeface.DEFAULT_BOLD);
        burst.setTextSize(TypedValue.COMPLEX_UNIT_SP, 22);
        burst.setShadowLayer(12, 0, 0, 0xFFFF9F43);
        burst.setBackgroundColor(0xCC0B0806);
        burst.setVisibility(View.GONE);
        // Round "+" button, always in reach at the bottom of the screen
        TextView plus = new TextView(this);
        plus.setText("+");
        plus.setGravity(Gravity.CENTER);
        plus.setTextColor(0xFF2A1A05);
        plus.setTypeface(Typeface.DEFAULT_BOLD);
        plus.setTextSize(TypedValue.COMPLEX_UNIT_SP, 26);
        plus.setIncludeFontPadding(false);
        GradientDrawable pbg = new GradientDrawable();
        pbg.setShape(GradientDrawable.OVAL);
        pbg.setColor(GOLD);
        pbg.setStroke(dp(2), 0xFF0B0806);
        plus.setBackground(pbg);
        plus.setElevation(dp(4));
        plus.setContentDescription("Add quest");
        plus.setOnClickListener(v -> addQuest());
        FrameLayout.LayoutParams plp = new FrameLayout.LayoutParams(dp(44), dp(44), Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL);
        plp.bottomMargin = dp(6);
        root.addView(plus, plp);

        buildConfirm(root);
        root.addView(burst, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
    }

    @Override
    protected void onResume() {
        super.onResume();
        PhoneDataService.onUpdate = this::refresh;
        refresh();
        PhoneLink.pull(this, this::refresh); // in case an update arrived while we were closed
        PhoneLink.flush(this);
        list.requestFocus(); // lets the crown / bezel scroll the list
        main.postDelayed(ticker, 30_000);
    }

    // Every 30 s: "Ready in…" locks count down and open up
    private final Runnable ticker = new Runnable() {
        @Override public void run() { refresh(); main.postDelayed(this, 30_000); }
    };

    @Override
    protected void onPause() {
        super.onPause();
        PhoneDataService.onUpdate = null;
        main.removeCallbacks(ticker);
    }

    private void refresh() { adapter.load(); }

    /* ---------- actions ---------- */
    private void tapQuest(JSONObject q) {
        long wait = Store.readyAt(this, q) - System.currentTimeMillis();
        if (wait > 0) {
            buzz(30);
            showBurst("⏳\nStill forming\nReady in " + left(wait));
            return;
        }
        pending = q;
        int steps = q.optInt("steps"), done = Store.stepsDone(this, q);
        confirmAsk.setText(steps > 1 ? (done + 1 < steps ? "Finish chunk " + (done + 1) + " of " + steps + "?" : "Finish the last chunk?") : "Strike this quest?");
        confirmTitle.setText(q.optString("title"));
        confirm.setAlpha(0f);
        confirm.setVisibility(View.VISIBLE);
        confirm.animate().alpha(1f).setDuration(120).start();
        buzz(15);
    }

    private void closeConfirm() {
        pending = null;
        confirm.setVisibility(View.GONE);
        list.requestFocus();
    }

    private void strike() {
        JSONObject q = pending;
        closeConfirm();
        if (q == null) return;
        String id = q.optString("id");
        int steps = q.optInt("steps"), done = Store.stepsDone(this, q);
        boolean chunk = steps > 1 && done + 1 < steps;
        if (chunk) Store.markStep(this, id, done + 1); else Store.markDone(this, id);
        try { PhoneLink.send(this, new JSONObject().put("type", "complete").put("id", id).put("at", System.currentTimeMillis())); }
        catch (Exception ignored) { }
        buzz(chunk ? 40 : 70);
        showBurst(chunk ? "🧩\nChunk " + (done + 1) + " of " + steps + "\ndone!" : "⚔️\n+" + q.optInt("xp") + " XP\nQuest complete!");
        refresh();
        TileService.getUpdater(this).requestUpdate(QuestTileService.class);
    }

    @Override
    public void onBackPressed() {
        if (confirm.getVisibility() == View.VISIBLE) closeConfirm();
        else super.onBackPressed();
    }

    /** Full-screen "Strike this quest?" prompt with two big round buttons. */
    private void buildConfirm(FrameLayout root) {
        confirm = new LinearLayout(this);
        confirm.setOrientation(LinearLayout.VERTICAL);
        confirm.setGravity(Gravity.CENTER);
        confirm.setBackgroundColor(0xF20B0806);
        int pad = (int) (getResources().getDisplayMetrics().widthPixels * 0.14);
        confirm.setPadding(pad, 0, pad, 0);
        confirm.setClickable(true); // swallow taps so the list behind can't be hit
        confirm.setVisibility(View.GONE);

        confirmAsk = text("Strike this quest?", 13, MUTED, false, 1);
        confirmAsk.setGravity(Gravity.CENTER);
        confirm.addView(confirmAsk, new LinearLayout.LayoutParams(-1, -2));
        confirmTitle = text("", 16, TEXT, true, 3);
        confirmTitle.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams tlp = new LinearLayout.LayoutParams(-1, -2);
        tlp.setMargins(0, dp(4), 0, dp(14));
        confirm.addView(confirmTitle, tlp);

        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER);
        row.addView(roundButton("✕", 0xFF3A2E20, TEXT, v -> closeConfirm()));
        View gap = new View(this);
        row.addView(gap, new LinearLayout.LayoutParams(dp(18), 1));
        row.addView(roundButton("✓", 0xFF3E7D3A, 0xFFFFFFFF, v -> strike()));
        confirm.addView(row, new LinearLayout.LayoutParams(-2, -2));
        root.addView(confirm, new FrameLayout.LayoutParams(-1, -1));
    }

    private TextView roundButton(String label, int fill, int color, View.OnClickListener click) {
        TextView b = new TextView(this);
        b.setText(label);
        b.setGravity(Gravity.CENTER);
        b.setTextColor(color);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 24);
        GradientDrawable bg = new GradientDrawable();
        bg.setShape(GradientDrawable.OVAL);
        bg.setColor(fill);
        b.setBackground(bg);
        b.setOnClickListener(click);
        b.setLayoutParams(new LinearLayout.LayoutParams(dp(56), dp(56)));
        return b;
    }

    private void addQuest() {
        Intent i = RemoteInputIntentHelper.createActionRemoteInputIntent();
        RemoteInput input = new RemoteInput.Builder("title").setLabel("New quest").build();
        RemoteInputIntentHelper.putRemoteInputsExtra(i, Collections.singletonList(input));
        try { startActivityForResult(i, REQ_ADD); } catch (Exception e) { showBurst("Voice input\nisn't available"); }
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req != REQ_ADD || res != RESULT_OK || data == null) return;
        Bundle results = RemoteInput.getResultsFromIntent(data);
        CharSequence said = results == null ? null : results.getCharSequence("title");
        String title = said == null ? "" : said.toString().trim();
        if (title.isEmpty()) return;
        if (title.length() > 80) title = title.substring(0, 80);
        title = Character.toUpperCase(title.charAt(0)) + title.substring(1);
        Store.addPending(this, title);
        try { PhoneLink.send(this, new JSONObject().put("type", "add").put("title", title).put("at", System.currentTimeMillis())); }
        catch (Exception ignored) { }
        buzz(40);
        showBurst("📜\nQuest added!");
        refresh();
    }

    private void buzz(int ms) {
        Vibrator v = getSystemService(Vibrator.class);
        if (v != null) v.vibrate(VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE));
    }

    private void showBurst(String text) {
        burst.setText(text);
        burst.setAlpha(0f);
        burst.setScaleX(0.7f); burst.setScaleY(0.7f);
        burst.setVisibility(View.VISIBLE);
        burst.animate().alpha(1f).scaleX(1f).scaleY(1f).setDuration(180).withEndAction(() ->
            burst.animate().alpha(0f).setStartDelay(1100).setDuration(300).withEndAction(() -> burst.setVisibility(View.GONE)).start()
        ).start();
    }

    /* ---------- the list ---------- */
    private static final int HEADER = 0, QUEST = 1, PENDING = 2, ADD = 3, NOTE = 4;

    private class Adapter extends RecyclerView.Adapter<RecyclerView.ViewHolder> {
        final List<Object[]> rows = new ArrayList<>(); // {type, data}
        JSONObject state;

        void load() {
            rows.clear();
            state = Store.state(MainActivity.this);
            rows.add(new Object[]{HEADER, null});
            JSONArray qs = state == null ? null : state.optJSONArray("quests");
            int shown = 0;
            for (String t : Store.pendingAdds(MainActivity.this)) rows.add(new Object[]{PENDING, t});
            if (qs != null) for (int i = 0; i < qs.length(); i++) {
                JSONObject q = qs.optJSONObject(i);
                if (q == null || Store.isDone(MainActivity.this, q.optString("id"))) continue;
                rows.add(new Object[]{QUEST, q});
                shown++;
            }
            String note;
            if (state == null) note = "Open TaskCrawler on your phone to send your quests here.";
            else if (shown == 0) note = "No open quests. The dungeon is quiet… for now.";
            else note = "Tap a quest to strike it. Tap + to add one. Rewards land on your phone.";
            rows.add(new Object[]{NOTE, note});
            notifyDataSetChanged();
        }

        @Override public int getItemCount() { return rows.size(); }
        @Override public int getItemViewType(int p) { return (int) rows.get(p)[0]; }

        @Override
        public RecyclerView.ViewHolder onCreateViewHolder(ViewGroup parent, int type) {
            LinearLayout box = new LinearLayout(MainActivity.this);
            box.setOrientation(LinearLayout.VERTICAL);
            RecyclerView.LayoutParams lp = new RecyclerView.LayoutParams(-1, -2);
            lp.bottomMargin = dp(6);
            box.setLayoutParams(lp);
            return new RecyclerView.ViewHolder(box) { };
        }

        @Override
        public void onBindViewHolder(RecyclerView.ViewHolder h, int pos) {
            LinearLayout box = (LinearLayout) h.itemView;
            box.removeAllViews();
            box.setOnClickListener(null);
            box.setClickable(false);
            box.setBackground(null);
            box.setPadding(0, 0, 0, 0);
            box.setGravity(Gravity.START);
            Object[] row = rows.get(pos);
            switch ((int) row[0]) {
                case HEADER: bindHeader(box); break;
                case QUEST: bindQuest(box, (JSONObject) row[1]); break;
                case PENDING: {
                    card(box, EDGE, PANEL);
                    box.addView(text((String) row[1], 14, TEXT, true, 2));
                    box.addView(text("⏳ Sending to your phone…", 11, MUTED, false, 1));
                    break;
                }
                case ADD: {
                    card(box, GOLD, 0xFF3A2A12);
                    box.setGravity(Gravity.CENTER);
                    TextView t = text("🎤  Add quest", 15, GOLD, true, 1);
                    t.setGravity(Gravity.CENTER);
                    box.addView(t, new LinearLayout.LayoutParams(-1, -2));
                    box.setOnClickListener(v -> addQuest());
                    break;
                }
                default: {
                    TextView t = text((String) row[1], 11, MUTED, false, 4);
                    t.setGravity(Gravity.CENTER);
                    box.setPadding(dp(8), dp(4), dp(8), dp(64)); // room to scroll past the + button
                    box.addView(t, new LinearLayout.LayoutParams(-1, -2));
                }
            }
        }

        private void bindHeader(LinearLayout box) {
            box.setGravity(Gravity.CENTER_HORIZONTAL);
            box.setPadding(0, dp(26), 0, dp(4));
            JSONObject hero = state == null ? null : state.optJSONObject("hero");
            if (hero == null) {
                TextView t = text("⚔️ TaskCrawler", 16, GOLD, true, 1);
                t.setGravity(Gravity.CENTER);
                box.addView(t, new LinearLayout.LayoutParams(-1, -2));
                return;
            }
            TextView name = text(hero.optString("name"), 16, GOLD, true, 1);
            name.setGravity(Gravity.CENTER);
            box.addView(name, new LinearLayout.LayoutParams(-1, -2));
            TextView cls = text("Lv " + hero.optInt("level") + " " + hero.optString("cls"), 12, MUTED, false, 1);
            cls.setGravity(Gravity.CENTER);
            box.addView(cls, new LinearLayout.LayoutParams(-1, -2));

            ProgressBar bar = new ProgressBar(MainActivity.this, null, android.R.attr.progressBarStyleHorizontal);
            bar.setMax(Math.max(1, hero.optInt("need", 1)));
            bar.setProgress(hero.optInt("xp"));
            bar.setProgressTintList(android.content.res.ColorStateList.valueOf(0xFF6BB8FF));
            bar.setProgressBackgroundTintList(android.content.res.ColorStateList.valueOf(0xFF3A2E20));
            LinearLayout.LayoutParams blp = new LinearLayout.LayoutParams(-1, dp(6));
            blp.setMargins(dp(14), dp(4), dp(14), dp(2));
            box.addView(bar, blp);

            String line = hero.optInt("xp") + "/" + hero.optInt("need") + " XP · 🪙 " + hero.optInt("gold")
                + (hero.optInt("streak") > 0 ? " · 🔥 " + hero.optInt("streak") : "");
            TextView stats = text(line, 11, TEXT, false, 1);
            stats.setGravity(Gravity.CENTER);
            box.addView(stats, new LinearLayout.LayoutParams(-1, -2));

            JSONObject boss = state.optJSONObject("boss");
            if (boss != null && "active".equals(boss.optString("status"))) {
                TextView b = text(boss.optString("icon") + " " + boss.optString("name") + " · " + boss.optInt("hp") + "% HP", 11, RED, false, 2);
                b.setGravity(Gravity.CENTER);
                box.addView(b, new LinearLayout.LayoutParams(-1, -2));
            }
        }

        private void bindQuest(LinearLayout box, JSONObject q) {
            long wait = Store.readyAt(MainActivity.this, q) - System.currentTimeMillis();
            card(box, wait > 0 ? 0xFF3A3024 : EDGE, PANEL);
            box.setAlpha(wait > 0 ? 0.7f : 1f);
            box.addView(text(q.optString("title"), 14, TEXT, true, 2));
            {
                String meta = q.optString("icon") + " " + q.optString("stat") + " · " + q.optString("diff") + " · +" + q.optInt("xp") + " XP";
                box.addView(text(meta, 11, MUTED, false, 1));
                int steps = q.optInt("steps");
                if (steps > 1) {
                    String c = q.optString("chunk");
                    box.addView(text("🧩 " + Store.stepsDone(MainActivity.this, q) + "/" + steps + " chunks" + (c.isEmpty() ? "" : " · " + c), 11, CYAN, false, 1));
                }
                if (wait > 0) box.addView(text("⏳ Ready in " + left(wait), 11, CYAN, false, 1));
                long due = q.optLong("due");
                if (due > 0) {
                    long ms = due - System.currentTimeMillis();
                    box.addView(text(ms < 0 ? "💀 Overdue" : "⏳ " + left(ms) + " left", 11, ms < 3 * 3600_000L ? RED : MUTED, false, 1));
                } else if (q.optBoolean("daily")) {
                    box.addView(text("🔁 Repeating", 11, MUTED, false, 1));
                }
            }
            box.setOnClickListener(v -> tapQuest(q));
        }
    }

    /* ---------- small view helpers ---------- */
    private void card(LinearLayout box, int edge, int fill) {
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(fill);
        bg.setCornerRadius(dp(18));
        bg.setStroke(dp(1), edge);
        box.setBackground(bg);
        box.setPadding(dp(14), dp(8), dp(14), dp(9));
        box.setClickable(true);
    }

    private TextView text(String s, int sp, int color, boolean bold, int lines) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        t.setTextColor(color);
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
        t.setMaxLines(lines);
        t.setEllipsize(TextUtils.TruncateAt.END);
        return t;
    }

    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    static String left(long ms) {
        long m = ms / 60000, h = m / 60, d = h / 24;
        if (d >= 1) return d + "d " + (h % 24) + "h";
        if (h >= 1) return h + "h " + (m % 60) + "m";
        return Math.max(1, m) + "m";
    }

}
