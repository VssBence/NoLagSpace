package hu.nolagspace.unofficial;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.PendingIntent;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInstaller;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.widget.Toast;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import org.json.JSONObject;

/**
 * Update check against a small public JSON file (Flags.UPDATE_URL):
 *   {"versionCode": 5, "versionName": "0.3.1", "apk": "https://...apk", "sha256": "...", "notes": "..."}
 * The APK is downloaded, its SHA-256 checked, then handed to Android's installer, which shows its own
 * confirmation. Android also refuses it unless it is signed with the same key as the installed app.
 */
final class Updater {
    static final String ACTION_INSTALL_STATUS = "hu.nolagspace.unofficial.INSTALL_STATUS";
    private static final long AUTO_CHECK_MS = 24L * 3600 * 1000;

    private final Activity act;
    private final SharedPreferences prefs;

    Updater(Activity act) {
        this.act = act;
        this.prefs = act.getSharedPreferences("updater", Activity.MODE_PRIVATE);
    }

    /** Called on the UI thread when the "update available" state may have changed (red dot in the page). */
    Runnable onAvailableChanged;

    /** The newer version found by the last check ("" if none). Survives restarts until it is installed. */
    String available() {
        try { return prefs.getInt("availCode", 0) > currentVersionCode() ? prefs.getString("availName", "") : ""; }
        catch (Exception e) { return ""; }
    }

    static boolean configured() { return Flags.UPDATE_URL != null && !Flags.UPDATE_URL.isEmpty(); }

    void autoCheck() {
        if (!configured()) return;
        if (System.currentTimeMillis() - prefs.getLong("lastCheck", 0) < AUTO_CHECK_MS) return;
        check(false);
    }

    void check(final boolean manual) {
        if (!configured()) {
            if (manual) toast("A frissítések helye még nincs beállítva ebben a verzióban.");
            return;
        }
        new Thread(() -> {
            try {
                JSONObject o = new JSONObject(httpText(Flags.UPDATE_URL));
                final int code = o.getInt("versionCode");
                final int mine = currentVersionCode();
                if (code <= mine) markChecked();
                prefs.edit().putInt("availCode", code).putString("availName", o.optString("versionName", "?")).apply();
                act.runOnUiThread(() -> {
                    if (onAvailableChanged != null) onAvailableChanged.run();
                    if (code > mine) offer(o);
                    else if (manual) toast("Ez a legfrissebb verzió.");
                });
            } catch (java.io.FileNotFoundException e) {
                // 404: no release published yet (or the repo is not public yet)
                if (manual) act.runOnUiThread(() -> toast("Még nincs letölthető kiadás."));
            } catch (Exception e) {
                android.util.Log.w(MainActivity.TAG, "update check failed", e);
                if (manual) act.runOnUiThread(() -> toast("Nem sikerült frissítést keresni. Próbáld újra később."));
            }
        }).start();
    }

    private void markChecked() { prefs.edit().putLong("lastCheck", System.currentTimeMillis()).apply(); }

    /** Dialogs need a live activity; the check may finish after it was closed. */
    private boolean gone() { return act.isFinishing() || act.isDestroyed(); }

    private void offer(final JSONObject o) {
        if (gone()) return;
        String name = o.optString("versionName", "?");
        String notes = o.optString("notes", "");
        new AlertDialog.Builder(act)
            .setTitle("Új verzió: " + name)
            .setMessage((notes.isEmpty() ? "" : notes + "\n\n") + "Letöltöd és telepíted most?")
            .setPositiveButton("Frissítés", (d, w) -> download(o))
            .setNegativeButton("Később", (d, w) -> markChecked())
            .show();
    }

    private void download(final JSONObject o) {
        if (Build.VERSION.SDK_INT >= 26 && !act.getPackageManager().canRequestPackageInstalls()) {
            if (gone()) return;
            new AlertDialog.Builder(act)
                .setTitle("Engedély szükséges")
                .setMessage("A frissítés telepítéséhez egyszer engedélyezd, hogy a NoLagSpace alkalmazásokat telepíthessen. Utána próbáld újra a frissítést.")
                .setPositiveButton("Beállítások", (d, w) -> act.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + act.getPackageName()))))
                .setNegativeButton("Mégsem", null)
                .show();
            return;
        }
        toast("Frissítés letöltése…");
        new Thread(() -> {
            PackageInstaller.Session session = null;
            try {
                String apkUrl = o.getString("apk");
                String want = o.getString("sha256").toLowerCase();
                if (!apkUrl.startsWith("https://")) throw new IllegalStateException("not https");
                PackageInstaller pi = act.getPackageManager().getPackageInstaller();
                PackageInstaller.SessionParams params = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
                params.setAppPackageName(act.getPackageName());
                int sid = pi.createSession(params);
                session = pi.openSession(sid);
                MessageDigest md = MessageDigest.getInstance("SHA-256");
                HttpURLConnection c = open(apkUrl);
                try (InputStream in = c.getInputStream(); OutputStream out = session.openWrite("base.apk", 0, -1)) {
                    byte[] buf = new byte[65536];
                    for (int n; (n = in.read(buf)) > 0; ) { md.update(buf, 0, n); out.write(buf, 0, n); }
                    session.fsync(out);
                }
                String got = hex(md.digest());
                if (!got.equals(want)) {
                    session.abandon();
                    act.runOnUiThread(() -> toast("A letöltött fájl hibás (ellenőrzőösszeg eltér), nem telepítem."));
                    return;
                }
                Intent status = new Intent(act, MainActivity.class).setAction(ACTION_INSTALL_STATUS).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
                int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
                session.commit(PendingIntent.getActivity(act, 2, status, flags).getIntentSender());
                session.close();
            } catch (Exception e) {
                android.util.Log.w(MainActivity.TAG, "update download failed", e);
                if (session != null) try { session.abandon(); } catch (Exception ignored) { /* already closed */ }
                act.runOnUiThread(() -> toast("A frissítés letöltése nem sikerült."));
            }
        }).start();
    }

    /** Result from the installer: it may need the user's confirmation first. */
    void onInstallStatus(Intent intent) {
        int st = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        if (st == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent confirm = (Intent) intent.getParcelableExtra(Intent.EXTRA_INTENT);
            if (confirm != null) act.startActivity(confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } else if (st != PackageInstaller.STATUS_SUCCESS) {
            String msg = intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE);
            toast("A telepítés nem sikerült" + (msg != null ? ": " + msg : "."));
        }
    }

    private int currentVersionCode() throws Exception {
        return act.getPackageManager().getPackageInfo(act.getPackageName(), 0).versionCode;
    }

    private static HttpURLConnection open(String url) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(30000);
        c.setInstanceFollowRedirects(true);
        int rc = c.getResponseCode();
        if (rc == 404) throw new java.io.FileNotFoundException(url);
        if (rc != 200) throw new IllegalStateException("HTTP " + rc);
        return c;
    }

    private static String httpText(String url) throws Exception {
        HttpURLConnection c = open(url);
        try (InputStream in = c.getInputStream(); java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream()) {
            byte[] buf = new byte[8192];
            for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
            return new String(out.toByteArray(), "UTF-8");
        }
    }

    private static String hex(byte[] b) {
        StringBuilder sb = new StringBuilder();
        for (byte x : b) sb.append(String.format("%02x", x));
        return sb.toString();
    }

    private void toast(String s) { Toast.makeText(act, s, Toast.LENGTH_LONG).show(); }
}
