package hu.nolagspace.unofficial;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import org.json.JSONObject;

/**
 * Ongoing notification while a flight is active: drone name and flight code, a progress bar, a live
 * countdown (also in the status bar chip on Android 16 Live Updates), tap to open the app, and
 * "Befejezés", which opens the app's finish confirmation (finishing itself happens in the page).
 * It refreshes itself every 30 s (the page pauses in the background) and alerts once 2 min before the end.
 */
final class FlightNotifier {
    static final String CHANNEL = "flight";
    static final String CHANNEL_END = "flight_end";
    static final int ID = 1;
    static final int ID_END = 2;
    static final String ACTION_FINISH = "hu.nolagspace.unofficial.FINISH";
    static final long WARN_BEFORE_MS = 2 * 60_000;
    static final long TICK_MS = 30_000;
    static final int ACCENT = Color.rgb(0x1b, 0x5e, 0x20);

    private final Context ctx;
    private final NotificationManager nm;
    private final Handler h = new Handler(Looper.getMainLooper());
    private JSONObject flight;      // the active flight, or null
    private String warnedFor = "";  // flight id that already got the 2-minute alert

    private final Runnable tick = this::render;
    private final Runnable warn = this::warnEnd;

    private static FlightNotifier instance;

    /** One per process: a recreated activity must not start a second ticking notifier. */
    static synchronized FlightNotifier get(Context ctx) {
        if (instance == null) instance = new FlightNotifier(ctx);
        return instance;
    }

    private FlightNotifier(Context ctx) {
        this.ctx = ctx.getApplicationContext();
        this.nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Aktív repülés", NotificationManager.IMPORTANCE_DEFAULT);
            ch.setDescription("Visszaszámlálás és haladás az aktív repülés végéig");
            ch.setSound(null, null);
            ch.enableVibration(false);
            nm.createNotificationChannel(ch);
            NotificationChannel end = new NotificationChannel(CHANNEL_END, "Repülés vége közeleg", NotificationManager.IMPORTANCE_HIGH);
            end.setDescription("Egyszeri figyelmeztetés 2 perccel a repülési idő vége előtt");
            end.enableVibration(true);
            nm.createNotificationChannel(end);
        }
    }

    /** json: {"id","startedAt","endsAt","code","drone","heightM"} (times in ms), or empty to clear. */
    void update(String json) {
        if (json == null || json.isEmpty()) { clear(); return; }
        try {
            flight = new JSONObject(json);
        } catch (Exception e) {
            android.util.Log.w(MainActivity.TAG, "bad flight json", e);
            return;
        }
        render();
        scheduleWarning();
    }

    private void render() {
        h.removeCallbacks(tick);
        if (flight == null) return;
        try {
            long now = System.currentTimeMillis();
            long endsAt = flight.getLong("endsAt");
            long startedAt = flight.optLong("startedAt", now);
            long left = endsAt - now;
            if (left <= 0) { clear(); return; }
            long total = Math.max(1, endsAt - startedAt);
            int pct = (int) Math.max(0, Math.min(100, (now - startedAt) * 100 / total));
            String end = new SimpleDateFormat("HH:mm", Locale.getDefault()).format(new Date(endsAt));

            String drone = flight.optString("drone", "");
            String code = flight.optString("code", "");
            String title = join(" · ", drone.isEmpty() ? "Aktív repülés" : drone, code);
            String details = join(" · ",
                "Hátra " + minutes(left),
                "vége " + end,
                flight.isNull("heightM") ? "" : flight.optInt("heightM") + " m");

            Intent open = new Intent(ctx, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
            Intent finish = new Intent(ctx, MainActivity.class).setAction(ACTION_FINISH).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);

            Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(ctx, CHANNEL) : new Notification.Builder(ctx);
            b.setSmallIcon(R.drawable.ic_stat_drone)
                .setColor(ACCENT)
                .setContentTitle(title)
                .setContentText(details)
                .setSubText("Aktív repülés")
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setShowWhen(true)
                .setWhen(endsAt)
                .setUsesChronometer(true)
                .setCategory(Notification.CATEGORY_STATUS)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setContentIntent(PendingIntent.getActivity(ctx, 0, open, flags))
                .addAction(new Notification.Action.Builder(null, "Befejezés", PendingIntent.getActivity(ctx, 1, finish, flags)).build());
            if (Build.VERSION.SDK_INT >= 24) b.setChronometerCountDown(true);
            if (Build.VERSION.SDK_INT >= 26) b.setTimeoutAfter(left); // gone at the end time even if the app is asleep
            if (Build.VERSION.SDK_INT >= 36) {
                // Live Update: progress bar in the notification, live countdown in the status bar chip.
                b.setStyle(new Notification.ProgressStyle()
                    .setStyledByProgress(true)
                    .addProgressSegment(new Notification.ProgressStyle.Segment(100).setColor(ACCENT))
                    .setProgress(pct));
                try { b.getClass().getMethod("setRequestPromotedOngoing", boolean.class).invoke(b, true); } catch (Exception ignored) { }
            } else {
                b.setProgress(100, pct, false);
            }
            nm.notify(ID, b.build());
            h.postDelayed(tick, Math.min(TICK_MS, left));
        } catch (Exception e) {
            android.util.Log.w(MainActivity.TAG, "flight notification failed", e);
        }
    }

    private void scheduleWarning() {
        h.removeCallbacks(warn);
        if (flight == null) return;
        String id = flight.optString("id", "");
        if (id.equals(warnedFor)) return;
        long untilWarn = flight.optLong("endsAt") - WARN_BEFORE_MS - System.currentTimeMillis();
        if (untilWarn <= 0) { warnedFor = id; return; } // started with less than 2 min left: no alert
        h.postDelayed(warn, untilWarn);
    }

    private void warnEnd() {
        if (flight == null) return;
        warnedFor = flight.optString("id", "");
        long left = flight.optLong("endsAt") - System.currentTimeMillis();
        if (left <= 0) return;
        Intent finish = new Intent(ctx, MainActivity.class).setAction(ACTION_FINISH).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(ctx, CHANNEL_END) : new Notification.Builder(ctx);
        b.setSmallIcon(R.drawable.ic_stat_drone)
            .setColor(ACCENT)
            .setContentTitle("2 perc múlva lejár a repülésed")
            .setContentText(join(" · ", flight.optString("drone", ""), flight.optString("code", ""), "fejezd be időben"))
            .setAutoCancel(true)
            .setCategory(Notification.CATEGORY_REMINDER)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setContentIntent(PendingIntent.getActivity(ctx, 2, finish, flags))
            .addAction(new Notification.Action.Builder(null, "Befejezés", PendingIntent.getActivity(ctx, 3, finish, flags)).build());
        if (Build.VERSION.SDK_INT < 26) b.setPriority(Notification.PRIORITY_HIGH).setDefaults(Notification.DEFAULT_ALL);
        if (Build.VERSION.SDK_INT >= 26) b.setTimeoutAfter(left);
        nm.notify(ID_END, b.build());
    }

    void clear() {
        flight = null;
        h.removeCallbacks(tick);
        h.removeCallbacks(warn);
        nm.cancel(ID);
        nm.cancel(ID_END);
    }

    private static String minutes(long ms) {
        long m = (ms + 59_999) / 60_000;
        return m >= 60 ? (m / 60) + " ó " + (m % 60) + " perc" : m + " perc";
    }

    private static String join(String sep, String... parts) {
        StringBuilder sb = new StringBuilder();
        for (String p : parts) {
            if (p == null || p.isEmpty()) continue;
            if (sb.length() > 0) sb.append(sep);
            sb.append(p);
        }
        return sb.toString();
    }
}
