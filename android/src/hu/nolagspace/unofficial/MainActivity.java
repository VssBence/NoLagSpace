package hu.nolagspace.unofficial;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.location.Location;
import android.location.LocationManager;
import android.os.CancellationSignal;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

/**
 * Loads the official MyDroneSpace site in a WebView and injects the NoLagSpace core into it.
 * Unofficial; not affiliated with HungaroControl or R-SYS.
 */
public class MainActivity extends Activity {
    static final String TAG = "MdsLite";
    static final String START_URL = "https://app.mydronespace.hu/";
    static final String APP_HOST = "app.mydronespace.hu";

    // Hosts that stay inside the app: the official app and the login. Everything else on http(s) opens in the
    // normal browser, also the public website (mydronespace.hu), which would take the place of the map.
    static boolean isInAppHost(String host) {
        if (host == null) return false;
        return host.equals(APP_HOST)
            || (host.endsWith(".mydronespace.hu") && !host.equals("www.mydronespace.hu"))
            || host.equals("goodid.net")
            || host.endsWith(".goodid.net");
    }

    private WebView web;
    private View offline;
    private View splash;
    private TextView splashText;
    private volatile String pageHost = "";
    private String pendingGeoOrigin;
    private final java.util.List<GeolocationPermissions.Callback> pendingGeo = new java.util.ArrayList<>();
    private FlightNotifier notifier;
    private Updater updater;
    private ConnectivityManager.NetworkCallback netCallback;
    private boolean askedNotifications;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (Flags.DEBUG) WebView.setWebContentsDebuggingEnabled(true); // test builds only

        notifier = FlightNotifier.get(this);
        updater = new Updater(this);

        FrameLayout root = new FrameLayout(this);
        web = new WebView(this);
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        offline = buildOfflineView();
        offline.setVisibility(View.GONE);
        root.addView(offline, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        splash = buildSplash();
        root.addView(splash, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);
        bg.postDelayed(splashSlow, SPLASH_SLOW_MS);
        bg.postDelayed(this::hideSplash, SPLASH_HARD_LIMIT_MS); // never cover the app for longer than this

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setGeolocationEnabled(true);
        s.setSupportMultipleWindows(false); // target=_blank stays in this view
        // The map zooms itself; a page zoom (pinch outside the map's grip) pushed the buttons off screen.
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        // GoodID login on the same phone: the page opens the GoodID app, the user approves there and
        // picks NoLagSpace in GoodID's browser picker, and the return link comes back here (see
        // updateLoginEntry). The mobile user agent is needed: with a desktop one GoodID shows a QR code.

        CookieManager cm = CookieManager.getInstance();
        cm.setAcceptCookie(true);
        cm.setAcceptThirdPartyCookies(web, true); // GoodID flow crosses sites

        web.addJavascriptInterface(new Bridge(), "MdsAndroid");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                return handleUrl(req.getUrl(), req.isForMainFrame());
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                return interceptBundle(req.getUrl());
            }

            @Override
            public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
                keyGiven = false;
                pageHost = Uri.parse(url).getHost() == null ? "" : Uri.parse(url).getHost();
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError err) {
                if (req.isForMainFrame()) { hideSplash(); showOffline(true); }
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                pageHost = Uri.parse(url).getHost() == null ? "" : Uri.parse(url).getHost();
                // Other pages (GoodID login) have no ready signal; the app page gets a safety limit.
                if (!APP_HOST.equals(pageHost)) hideSplash();
                else bg.postDelayed(hideSplashLater, SPLASH_MAX_AFTER_LOAD_MS);
                if (APP_HOST.equals(pageHost)) {
                    bg.removeCallbacks(bootCheck);
                    bg.postDelayed(bootCheck, BOOT_CHECK_MS);
                }
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback cb) {
                // Only the official app page gets the position; other pages and iframes never do.
                Uri o = Uri.parse(origin);
                if (Flags.DEBUG) Log.i(TAG, "location asked by " + origin);
                if (!"https".equals(o.getScheme()) || !APP_HOST.equals(o.getHost())) { cb.invoke(origin, false, false); return; }
                if (hasLocationPermission()) {
                    cb.invoke(origin, true, false); // not retained: Android's own permission decides each time
                } else {
                    boolean asking = !pendingGeo.isEmpty();
                    pendingGeo.add(cb);
                    pendingGeoOrigin = origin;
                    if (!asking) requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, 1);
                }
            }
        });

        watchNetwork();
        // A grant retained by an earlier test build would bypass Android's permission: always start clean.
        GeolocationPermissions.getInstance().clearAll();

        if (savedInstanceState != null) {
            if (web.restoreState(savedInstanceState) == null) web.loadUrl(START_URL);
        } else {
            web.loadUrl(START_URL);
        }
        // Only a fresh launch acts on its intent. After a restart, or when reopened from the recent apps,
        // Android hands back the old intent: an already used login link or a "Befejezés" tap.
        boolean fromHistory = (getIntent().getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0;
        if (savedInstanceState == null && !fromHistory) handleIntent(getIntent());
        setIntent(new Intent());
        updateLoginEntry(); // the app may have been closed during a login
        updater.onAvailableChanged = () -> {
            if (APP_HOST.equals(pageHost)) web.evaluateJavascript("window.__mdsUpdateChanged&&window.__mdsUpdateChanged()", null);
        };
        updater.autoCheck();
    }

    /**
     * Random per app start. Android puts the bridge into every frame of the page, iframes included, so
     * each call must carry this key, which only our loader (injected into the official app) receives.
     */
    private final String bridgeKey = java.util.UUID.randomUUID().toString();
    /** The key goes only to the first loader request of a page load: the official page's own. */
    private volatile boolean keyGiven;

    /** Called from the page (mds-core.js). Only acts while the official app page is loaded. */
    final class Bridge {
        private boolean ok(String key) { return APP_HOST.equals(pageHost) && bridgeKey.equals(key); }

        @JavascriptInterface
        public String appVersion() {
            try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName + (Flags.DEBUG ? " (teszt)" : ""); }
            catch (Exception e) { return "?"; }
        }

        @JavascriptInterface
        public void flight(final String key, final String json) {
            if (!ok(key)) return;
            runOnUiThread(() -> {
                if (json != null && !json.isEmpty()) askNotificationPermission();
                notifier.update(json);
            });
        }

        /**
         * The WebView's own geolocation needs a fresh GPS fix after every start (measured: ~30 s).
         * Android already knows a recent position: return it if it is at most 2 minutes old, and ask
         * Android's location service for a fresh one, delivered to window.__mdsNativePosition.
         */
        @JavascriptInterface
        public String lastLocation(String key) {
            if (!ok(key) || !hasLocationPermission()) return "";
            Location best = null;
            LocationManager lm = (LocationManager) getSystemService(Context.LOCATION_SERVICE);
            for (String prov : new String[]{"fused", LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER}) {
                try {
                    Location l = lm.getLastKnownLocation(prov);
                    if (l != null && (best == null || l.getTime() > best.getTime())) best = l;
                } catch (Exception ignored) { }
            }
            if (best == null || System.currentTimeMillis() - best.getTime() > 120_000) return "";
            return locJson(best);
        }

        @JavascriptInterface
        public void requestFreshLocation(String key) {
            if (!ok(key) || !hasLocationPermission()) return;
            runOnUiThread(MainActivity.this::freshLocation);
        }

        @JavascriptInterface
        public void pageReady(String key) { if (ok(key)) runOnUiThread(MainActivity.this::hideSplash); }

        @JavascriptInterface
        public String updateAvailable(String key) { return ok(key) ? updater.available() : ""; }

        @JavascriptInterface
        public void checkUpdate(String key) {
            if (!ok(key)) return;
            runOnUiThread(() -> updater.check(true));
        }
    }

    private static String locJson(Location l) {
        return "{\"lat\":" + l.getLatitude() + ",\"lon\":" + l.getLongitude() + ",\"acc\":" + l.getAccuracy()
            + ",\"time\":" + l.getTime() + "}";
    }

    private void freshLocation() {
        LocationManager lm = (LocationManager) getSystemService(Context.LOCATION_SERVICE);
        String prov = Build.VERSION.SDK_INT >= 31 && lm.getAllProviders().contains("fused") ? "fused"
            : lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER) ? LocationManager.NETWORK_PROVIDER : LocationManager.GPS_PROVIDER;
        try {
            if (Build.VERSION.SDK_INT >= 30) {
                lm.getCurrentLocation(prov, new CancellationSignal(), getMainExecutor(), l -> { if (l != null) sendLocation(l); });
            } else {
                lm.requestSingleUpdate(prov, new android.location.LocationListener() {
                    @Override public void onLocationChanged(Location l) { sendLocation(l); }
                    @Override public void onStatusChanged(String p, int s, Bundle b) { }
                    @Override public void onProviderEnabled(String p) { }
                    @Override public void onProviderDisabled(String p) { }
                }, getMainLooper());
            }
        } catch (Exception e) {
            // No permission, or no such location provider on this device (e.g. no GPS).
            Log.w(TAG, "fresh location unavailable", e);
        }
    }

    private void sendLocation(Location l) {
        if (APP_HOST.equals(pageHost)) web.evaluateJavascript("window.__mdsNativePosition&&window.__mdsNativePosition(" + locJson(l) + ")", null);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        handleIntent(intent);
    }

    /**
     * Shows the page's finish confirmation. After a cold start the page and the flight are not loaded
     * yet, so this retries every second for up to 30 s until the official Finish button exists.
     */
    private void askFinish(int attempt) {
        if (attempt > 30 || web == null) return;
        web.evaluateJavascript(
            "(window.__mdsFinishReady&&window.__mdsFinishReady())?(window.__mdsAskFinish(),'1'):'0'",
            r -> { if (!"\"1\"".equals(r)) web.postDelayed(() -> askFinish(attempt + 1), 1000); });
    }

    private void handleIntent(Intent intent) {
        if (intent == null || intent.getAction() == null) return;
        if (FlightNotifier.ACTION_FINISH.equals(intent.getAction())) {
            // Opened from the notification's "Befejezés": show the page's confirmation dialog.
            askFinish(0);
        } else if (Intent.ACTION_VIEW.equals(intent.getAction()) && intent.getData() != null) {
            Uri u = intent.getData();
            if ("https".equals(u.getScheme()) && "idp.goodid.net".equals(u.getHost())) {
                // Other apps can send us a link at any time: only a login started here may bring one back.
                if (loginTimeLeft() == 0) { Log.w(TAG, "GoodID link ignored: no login is running"); return; }
                // GoodID's return link: finish the login in this WebView, where the login session is.
                if (Flags.DEBUG) Log.i(TAG, "GoodID return link received");
                setLoginDeadline(0);
                web.loadUrl(u.toString());
            } else {
                // We are only listed as a browser for GoodID: pass anything else on.
                if (Flags.DEBUG) Log.i(TAG, "foreign link passed on: " + u.getHost());
                openInBrowser(u);
            }
        }
    }

    private void askNotificationPermission() {
        if (askedNotifications || Build.VERSION.SDK_INT < 33) return;
        askedNotifications = true;
        if (checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 2);
        }
    }

    // ------------------------------------------------------------------ offline screen
    private View buildOfflineView() {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        box.setBackgroundColor(Color.WHITE);
        int pad = dp(32);
        box.setPadding(pad, pad, pad, pad);
        box.setClickable(true);

        TextView title = new TextView(this);
        title.setText("Nincs internetkapcsolat");
        title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 22);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        title.setTextColor(0xFF1D1D1D);
        title.setGravity(Gravity.CENTER);

        TextView text = new TextView(this);
        text.setText("A MyDroneSpace nem érhető el. Ellenőrizd a mobilnetet vagy a Wi-Fit.\nAmint visszajön a kapcsolat, automatikusan újratöltöm.");
        text.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        text.setTextColor(0xFF555555);
        text.setGravity(Gravity.CENTER);
        text.setPadding(0, dp(12), 0, dp(24));

        Button retry = new Button(this);
        retry.setText("Újrapróbálás");
        retry.setOnClickListener(v -> retry());

        box.addView(title);
        box.addView(text);
        box.addView(retry);
        return box;
    }

    // ------------------------------------------------------------------ loading screen
    // Until the official page has drawn something the WebView is empty (black). When the server is slow
    // that can take many seconds, so a plain loading screen says that the app itself is working.
    private static final long SPLASH_SLOW_MS = 2000;
    private static final long SPLASH_MAX_AFTER_LOAD_MS = 8000;
    private static final long SPLASH_HARD_LIMIT_MS = 30_000;
    private final Runnable splashSlow = () -> {
        if (splashText != null) splashText.setText("Az alkalmazás működik, csak a szerver lassú…");
    };

    private View buildSplash() {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        box.setBackgroundColor(Color.WHITE);
        box.setClickable(true);

        android.widget.ImageView icon = new android.widget.ImageView(this);
        icon.setImageDrawable(getApplicationInfo().loadIcon(getPackageManager()));
        box.addView(icon, new LinearLayout.LayoutParams(dp(88), dp(88)));

        TextView name = new TextView(this);
        name.setText("NoLagSpace");
        name.setTextSize(TypedValue.COMPLEX_UNIT_SP, 22);
        name.setTypeface(Typeface.DEFAULT_BOLD);
        name.setTextColor(0xFF1D1D1D);
        name.setGravity(Gravity.CENTER);
        name.setPadding(0, dp(14), 0, 0);
        box.addView(name);

        TextView sub = new TextView(this);
        sub.setText("nem hivatalos");
        sub.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        sub.setTextColor(0xFF777777);
        sub.setGravity(Gravity.CENTER);
        box.addView(sub);

        android.widget.ProgressBar spin = new android.widget.ProgressBar(this);
        spin.setIndeterminate(true);
        LinearLayout.LayoutParams sp = new LinearLayout.LayoutParams(dp(28), dp(28));
        sp.topMargin = dp(32);
        box.addView(spin, sp);

        splashText = new TextView(this);
        splashText.setText("Betöltés…");
        splashText.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        splashText.setTextColor(0xFF555555);
        splashText.setGravity(Gravity.CENTER);
        splashText.setPadding(dp(32), dp(12), dp(32), 0);
        box.addView(splashText);
        return box;
    }

    private final Runnable hideSplashLater = this::hideSplash;

    private void hideSplash() {
        bg.removeCallbacks(splashSlow);
        if (splash == null || splash.getVisibility() == View.GONE) return;
        splash.animate().alpha(0f).setDuration(200).withEndAction(() -> splash.setVisibility(View.GONE)).start();
    }

    private void showOffline(boolean show) {
        offline.setVisibility(show ? View.VISIBLE : View.GONE);
    }

    private void retry() {
        showOffline(false);
        String url = web.getUrl();
        if (url == null || url.startsWith("data:") || url.startsWith("about:")) web.loadUrl(START_URL);
        else web.reload();
    }

    private void watchNetwork() {
        if (Build.VERSION.SDK_INT < 24) return;
        ConnectivityManager cmgr = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
        netCallback = new ConnectivityManager.NetworkCallback() {
            @Override
            public void onAvailable(Network network) {
                runOnUiThread(() -> { if (offline.getVisibility() == View.VISIBLE) retry(); });
            }
        };
        try { cmgr.registerDefaultNetworkCallback(netCallback); } catch (Exception e) { netCallback = null; }
    }

    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    // ------------------------------------------------------------------ bundle interception
    /**
     * The official page loads its whole app from /assets/uav.bundle.js. We answer that request with
     * our loader (core + boot call); the loader fetches the real bundle (marked with mdsraw=1 so it
     * passes through here untouched), patches it, and runs it. Every other request is untouched.
     */
    private WebResourceResponse interceptBundle(Uri uri) {
        if (!APP_HOST.equals(uri.getHost())) return null;
        if (!"/assets/uav.bundle.js".equals(uri.getPath())) return null;
        if (uri.getQueryParameter("mdsraw") != null) return null;
        try {
            String raw = uri.buildUpon().appendQueryParameter("mdsraw", "1").build().toString();
            String core = readAsset("mds-core.js");
            String key;
            synchronized (this) { key = keyGiven ? "" : bridgeKey; keyGiven = true; }
            String js = core + "\n;window.__mdsBoot(" + jsString(raw) + "," + jsString(key) + ");\n";
            Map<String, String> headers = new HashMap<>();
            headers.put("Cache-Control", "no-store");
            return new WebResourceResponse("application/javascript", "utf-8", 200, "OK", headers,
                new ByteArrayInputStream(js.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            Log.e(TAG, "loader failed, letting the original bundle load", e);
            return null; // fail safe: original app
        }
    }

    private String readAsset(String name) throws java.io.IOException {
        try (InputStream in = getAssets().open(name); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[16384];
            for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        }
    }

    private static String jsString(String s) {
        return "\"" + s.replace("\\", "\\\\").replace("\"", "\\\"").replace("<", "\\u003c") + "\"";
    }

    // ------------------------------------------------------------------ navigation
    /** @return true if we handled it (the WebView must not load it). */
    private boolean handleUrl(Uri uri, boolean mainFrame) {
        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase();
        if (Flags.DEBUG) Log.i(TAG, "navigate " + (mainFrame ? "main" : "sub") + ": " + scheme + "://" + uri.getHost());

        if (scheme.equals("http") || scheme.equals("https")) {
            if (isInAppHost(uri.getHost())) return false; // stay in the WebView
            openInBrowser(uri);
            return true;
        }

        if (scheme.equals("intent")) {
            try {
                Intent intent = Intent.parseUri(uri.toString(), Intent.URI_INTENT_SCHEME);
                intent.addCategory(Intent.CATEGORY_BROWSABLE);
                intent.setComponent(null);
                intent.setSelector(null);
                try {
                    startActivity(intent);
                    if (isGoodIdApp(intent)) setLoginDeadline(System.currentTimeMillis() + LOGIN_MS); // so GoodID can offer us for its return link
                } catch (ActivityNotFoundException e) {
                    String fallback = intent.getStringExtra("browser_fallback_url");
                    if (fallback != null) {
                        // No GoodID app on this phone: its web page (QR code) opens here instead.
                        if (!handleUrl(Uri.parse(fallback), mainFrame)) web.loadUrl(fallback);
                    } else if (intent.getPackage() != null) {
                        openExternal(new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + intent.getPackage())));
                    }
                }
            } catch (Exception e) {
                Log.w(TAG, "bad intent url", e);
            }
            return true;
        }

        // goodid://, market://, mailto:, tel: ... hand to the system
        Intent other = new Intent(Intent.ACTION_VIEW, uri);
        if (openExternal(other) && isGoodIdApp(other)) setLoginDeadline(System.currentTimeMillis() + LOGIN_MS);
        return true;
    }

    static final long LOGIN_MS = 5 * 60_000;
    private final Runnable loginExpired = this::updateLoginEntry;

    /** An intent that opens the GoodID app (goodid:// or goodidapp:// links, or its package). */
    private static boolean isGoodIdApp(Intent intent) {
        Uri d = intent.getData();
        String scheme = d == null || d.getScheme() == null ? "" : d.getScheme().toLowerCase();
        String pkg = intent.getPackage();
        return scheme.startsWith("goodid") || (pkg != null && pkg.contains("goodid"));
    }

    /**
     * A GoodID login may bring a link back until this time (0 = no login). It is saved, so the answer is
     * the same after Android closes or restarts the app during the login.
     */
    private void setLoginDeadline(long time) {
        getSharedPreferences("login", MODE_PRIVATE).edit().putLong("deadline", time).commit();
        updateLoginEntry();
    }

    /** Milliseconds left of the running login, 0 if there is none. */
    private long loginTimeLeft() {
        long left = getSharedPreferences("login", MODE_PRIVATE).getLong("deadline", 0) - System.currentTimeMillis();
        return left > 0 && left <= LOGIN_MS ? left : 0; // more than LOGIN_MS: the phone's clock was set back
    }

    /**
     * Lists this app as a browser (".LoginReturn") while a login runs, so GoodID can offer it for the return
     * link. This is only for that list; whether a link is accepted is decided by loginTimeLeft.
     */
    private void updateLoginEntry() {
        long left = loginTimeLeft();
        bg.removeCallbacks(loginExpired);
        try {
            getPackageManager().setComponentEnabledSetting(
                new android.content.ComponentName(this, getPackageName() + ".LoginReturn"),
                left > 0 ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED : PackageManager.COMPONENT_ENABLED_STATE_DEFAULT,
                PackageManager.DONT_KILL_APP);
        } catch (Exception e) {
            Log.w(TAG, "could not switch the login return entry", e);
        }
        if (left > 0) bg.postDelayed(loginExpired, left);
        if (Flags.DEBUG) Log.i(TAG, "login return entry " + (left > 0 ? "on" : "off"));
    }

    /** Opens a web link in a real browser, never in this app (which is also listed as a browser). */
    private void openInBrowser(Uri uri) {
        Intent view = new Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE);
        android.content.pm.ResolveInfo def = getPackageManager().resolveActivity(view, PackageManager.MATCH_DEFAULT_ONLY);
        String pkg = def == null || def.activityInfo == null ? null : def.activityInfo.packageName;
        if (pkg != null && !pkg.equals(getPackageName()) && !pkg.equals("android")) {
            view.setPackage(pkg); // the user's default browser
            openExternal(view);
            return;
        }
        // No default browser (or we are it): let the user pick, without this app in the list.
        Intent chooser = Intent.createChooser(view, null);
        chooser.putExtra(Intent.EXTRA_EXCLUDE_COMPONENTS,
            new android.content.ComponentName[]{new android.content.ComponentName(this, MainActivity.class),
                new android.content.ComponentName(this, getPackageName() + ".LoginReturn")});
        openExternal(chooser);
    }

    private boolean openExternal(Intent intent) {
        try {
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(intent);
            return true;
        } catch (ActivityNotFoundException e) {
            Log.w(TAG, "no app for " + intent.getData());
            return false;
        }
    }

    private boolean hasLocationPermission() {
        return Build.VERSION.SDK_INT < 23
            || checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
            || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        if (requestCode == 1 && !pendingGeo.isEmpty()) {
            boolean granted = hasLocationPermission();
            for (GeolocationPermissions.Callback cb : pendingGeo) cb.invoke(pendingGeoOrigin, granted, false);
            pendingGeo.clear();
        }
        if (requestCode == 2) {
            // Notification permission answered: post the current flight state again.
            web.evaluateJavascript("window.__mdsFlightResend&&window.__mdsFlightResend()", null);
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        web.saveState(outState);
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onPause() {
        super.onPause();
        CookieManager.getInstance().flush();
        // Without pausing, the page keeps running in the background: GPS in high-accuracy mode and the
        // 1-minute zone refresh drain the battery. Wait a minute first, so a Start pressed just before
        // leaving still gets confirmed and posts the flight notification (which then counts down on its own).
        bg.postDelayed(pauseWeb, PAUSE_DELAY_MS);
    }

    private static final long PAUSE_DELAY_MS = 60_000;

    // If MyDroneSpace renames its app file, our code is never injected and nothing could warn the pilot.
    // So some seconds after the page has loaded, check that NoLagSpace started; if not, show a red banner.
    private static final long BOOT_CHECK_MS = 10_000;
    private static final String BOOT_CHECK_JS =
        "(function(){if(window.__mdsBooted||document.getElementById('mds-boot-missing')||!document.body)return;"
        + "var d=document.createElement('div');d.id='mds-boot-missing';"
        + "d.style.cssText='position:fixed;left:8px;right:8px;top:8px;z-index:2147483647;background:#fde2e1;color:#8c1d18;"
        + "border:1px solid #e3a19d;border-radius:10px;padding:10px 12px;font:14px/1.4 system-ui,sans-serif';"
        + "d.textContent='NoLagSpace: a javítások nem töltődtek be (a MyDroneSpace megváltozott). Az eredeti alkalmazás fut. Koppints a bezáráshoz.';"
        + "d.onclick=function(){d.remove()};document.body.appendChild(d);})()";
    private final Runnable bootCheck = () -> {
        if (APP_HOST.equals(pageHost) && !isFinishing()) web.evaluateJavascript(BOOT_CHECK_JS, null);
    };
    private final Handler bg = new Handler(Looper.getMainLooper());
    private boolean webPaused;
    private final Runnable pauseWeb = () -> {
        if (isFinishing() || webPaused) return;
        webPaused = true;
        web.onPause();
        web.pauseTimers();
    };

    @Override
    protected void onResume() {
        super.onResume();
        bg.removeCallbacks(pauseWeb);
        if (webPaused) {
            webPaused = false;
            web.resumeTimers();
            web.onResume();
        }
    }

    @Override
    protected void onDestroy() {
        bg.removeCallbacksAndMessages(null); // pause, boot check, login-return timeout
        // A closed window's WebView otherwise keeps running hidden (zone sync, timers, flight updates),
        // e.g. when Android recreates the activity in the same process.
        if (web != null) {
            web.stopLoading();
            if (web.getParent() instanceof ViewGroup) ((ViewGroup) web.getParent()).removeView(web);
            web.removeJavascriptInterface("MdsAndroid");
            web.destroy(); // later calls on it (a late location fix, ...) are ignored, not a crash
        }
        if (netCallback != null && Build.VERSION.SDK_INT >= 24) {
            try { ((ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE)).unregisterNetworkCallback(netCallback); } catch (Exception ignored) { }
        }
        super.onDestroy();
    }
}
