// ---------------------------------------------------------------------------------------------------------
// iPhone loader (runs as a Safari content script of the Userscripts app)
//
// Why a launcher: Safari's Userscripts app starts scripts only after the page has been parsed. By then the
// official app (a "defer" script) is already queued or running, so it cannot be patched in place as on
// Android. Instead, NoLagSpace is opened from a plain-text file of the same site (LAUNCH_PATH), where no app
// code runs. There the loader fetches the official start page, puts the patched app in place of the
// original app script and shows the page. Everything stays on app.mydronespace.hu; nothing is sent anywhere else.
//
// Addresses used on app.mydronespace.hu:
//   LAUNCH_PATH#nolagspace   the launcher
//   any other page           the original app runs; a yellow bar offers to reopen it with NoLagSpace
// The Home Screen icon opens https://vssbence.github.io/NoLagSpace/ios/ (docs/ios/index.html), which goes on
// to the launcher in Safari, or hands it to Safari with one tap if another browser is the default.
// ---------------------------------------------------------------------------------------------------------
(function nolagspaceIphoneLoader() {
    'use strict';
    if (window.top !== window) return; // never in frames

    const LAUNCH_PATH = '/assets/uav.bundle.js.LICENSE.txt'; // the official app's public licence notes (plain text)
    const LAUNCH_URL = LAUNCH_PATH + '#nolagspace';
    const onLaunchFile = location.pathname === LAUNCH_PATH;

    if (onLaunchFile && location.hash === '#nolagspace') launch();
    else if (onLaunchFile && location.hash === '#nolagspace-inactive') showInactivePage();
    else if (!onLaunchFile) originalAppRunning();

    // --- Launcher ------------------------------------------------------------------------------------------
    async function launch() {
        // Only one launcher per page, even if a second copy of the script is installed (two copies writing
        // the page over each other made the start fail on a test phone).
        // A mark on the page (seen by copies in other script worlds) and on the window (when the page has no
        // element yet).
        const root = document.documentElement;
        if (window.__nolagspaceLaunch || (root && root.hasAttribute('data-nolagspace'))) return;
        window.__nolagspaceLaunch = true;
        if (root) root.setAttribute('data-nolagspace', 'launching');
        try {
            // The official start page, as the browser would load it.
            const res = await fetch('/', { credentials: 'same-origin', cache: 'no-store' });
            if (!res.ok) throw new Error('start page HTTP ' + res.status);
            let html = await res.text();

            // The official app script: <script src="/assets/uav.bundle.js?v=..." defer></script>
            const appScript = /<script[^>]*\ssrc="([^"]*\/assets\/uav\.bundle\.js[^"]*)"[^>]*>\s*<\/script>/;
            const found = html.match(appScript);
            if (!found) throw new Error('app script not found on the start page');
            const appUrl = new URL(found[1].replace(/&amp;/g, '&'), location.origin).href;

            // In its place, in one script (as on Android, where the app request returns the core + boot):
            // the NoLagSpace core, then its loader, which downloads the official app from the same address,
            // patches it and runs it (or runs it unchanged if the patches do not fit; see the core).
            // The last statement marks the page, so the watchdog below knows the script ran.
            const close = '</' + 'script>';
            html = html.replace(appScript, () => '<script>(' + nolagspacePage + ')();\n' +
                'window.__mdsBoot(' + JSON.stringify(appUrl) + ');\n' +
                // Extras after the boot, each on its own: a failure in one must never stop the app.
                'try { (' + lockPageZoom + ')(); } catch (e) { console.error(e); }\n' +
                'try { (' + retireOnNewerTab + ')(' + JSON.stringify(LAUNCH_PATH + '#nolagspace-inactive') + '); } catch (e) { console.error(e); }\n' +
                'document.documentElement.setAttribute("data-nolagspace", "started");' + close);

            history.replaceState(null, '', '/'); // the app expects to run at the site root
            document.open();
            document.write(html);
            document.close();

            // Watchdog: if our script was blocked or broken (a changed page, a stricter browser rule), do not
            // leave a blank page: open the original app and say so in the bar.
            // It waits while the page is still loading: the official page loads two stylesheets before our
            // script, and on a weak mobile signal they can take longer than a few seconds. Only once the page
            // has finished parsing without our mark (or after 30 s at most) does it give up.
            const startedAt = Date.now();
            const watch = setInterval(() => {
                const started = document.documentElement.getAttribute('data-nolagspace') === 'started';
                const parsed = document.readyState !== 'loading';
                if (started) clearInterval(watch);
                else if ((parsed && Date.now() - startedAt > 2000) || Date.now() - startedAt > 30000) {
                    clearInterval(watch);
                    fail('the page script did not run');
                }
            }, 500);
        } catch (e) {
            fail(e);
        }
    }

    // Runs in the page. A pinch that the map did not catch zoomed the whole page, pushing menus and buttons
    // off screen (the Android app has the same lock). Safari ignores "user-scalable=no", so its own page-zoom
    // gestures are cancelled instead; the map still zooms, it handles touches itself. "touch-action:
    // manipulation" also turns off double-tap zoom, so buttons react at once.
    function lockPageZoom() {
        const stop = (e) => e.preventDefault();
        document.addEventListener('gesturestart', stop, { passive: false });
        document.addEventListener('gesturechange', stop, { passive: false });
        const style = document.createElement('style');
        style.textContent = 'html, body { touch-action: manipulation; }';
        (document.head || document.documentElement).appendChild(style);
    }

    // Runs in the page. Every tap on the Home Screen icon opens a new Safari tab, and a web page cannot close
    // tabs it did not open. So when a newer NoLagSpace starts, older NoLagSpace tabs stop their copy of the app
    // and show a light "this tab is no longer active" page: no outdated app keeps running in the background
    // (an old tab once made a flight request fail), and less battery and memory are used.
    // Each start stores its start time; an older tab retires only when it is shown again, never while it is
    // in the background, so a request it already sent (Start, Finish) can complete undisturbed. It also waits
    // while such a request is still running. Only a strictly newer start retires a tab, so two quick taps
    // cannot retire each other.
    function retireOnNewerTab(inactiveUrl) {
        const KEY = 'nolagspace-latest-tab';
        const me = { t: Date.now(), r: Math.random() };
        const newer = (a, b) => a.t > b.t || (a.t === b.t && a.r > b.r);
        const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; } };
        const latest = read();
        if (!latest || !latest.t || newer(me, latest)) {
            try { localStorage.setItem(KEY, JSON.stringify(me)); } catch (e) { /* storage off: tabs do not retire */ }
        }
        const busy = () => typeof window.__mdsPendingRequests === 'function' && window.__mdsPendingRequests() > 0;
        const check = () => {
            if (document.visibilityState !== 'visible') return;
            const l = read();
            if (!l || !l.t || !newer(l, me)) return;
            if (busy()) { setTimeout(check, 1000); return; }
            location.replace(inactiveUrl); // a new page: the old app stops completely
        };
        document.addEventListener('visibilitychange', check);
        window.addEventListener('pageshow', check); // a tab restored from the back/forward cache
    }

    function fail(reason) {
        console.error('[NoLagSpace]', 'launcher failed, opening the original app:', reason);
        try { sessionStorage.setItem('nolagspace-failed', String(Date.now())); } catch (e) { /* private mode */ }
        location.replace('/');
    }

    // --- An older tab after a newer start (see retireOnNewerTab) ---------------------------------------------
    function showInactivePage() {
        document.open();
        document.write(`<!DOCTYPE html>
<html lang="hu">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>NoLagSpace (nem aktív lap)</title>
<style>
  body { font: 17px/1.5 -apple-system, system-ui, sans-serif; margin: 32px 24px; color: #222; }
  .unofficial { color: #a00; font-weight: 600; }
  .button { display: inline-block; text-decoration: none; margin-top: 20px; font: 600 17px -apple-system, system-ui, sans-serif; padding: 12px 18px; border: 0;
           border-radius: 12px; background: #1b5e20; color: #fff; }
</style>
</head>
<body>
<h1 style="font-size:22px;margin:0">NoLagSpace</h1>
<div class="unofficial">nem hivatalos alkalmazás</div>
<p>Ez a lap már nem aktív: a NoLagSpace egy újabb lapon fut. Ezt a lapot nyugodtan bezárhatod.</p>
<a class="button" href="${LAUNCH_PATH}?folytatas#nolagspace">Folytatás ezen a lapon</a>
</body>
</html>`);
        document.close();
    }

    // --- Any other page: the original app runs ----------------------------------------------------------
    function originalAppRunning() {
        // After a GoodID login the site returns to /login-callback, where the original app finishes the login.
        // When it moves on to the main page, reopen it with NoLagSpace (the browser keeps the login).
        // At most once a minute, so a failing login can never turn into a reload loop.
        if (location.pathname === '/login-callback') {
            let last = 0;
            try { last = Number(sessionStorage.getItem('nolagspace-login-return') || 0); } catch (e) { /* private mode */ }
            if (Date.now() - last < 60000) return;
            const started = Date.now();
            const timer = setInterval(() => {
                if (location.pathname === '/') {
                    clearInterval(timer);
                    try { sessionStorage.setItem('nolagspace-login-return', String(Date.now())); } catch (e) { /* private mode */ }
                    setTimeout(() => location.replace(LAUNCH_URL), 3000); // let the app save the login first
                } else if (location.pathname !== '/login-callback' || Date.now() - started > 120000) clearInterval(timer);
            }, 500);
            return;
        }
        // No bar on files (images, PDF) or during the login itself.
        if (document.contentType !== 'text/html' || /^\/login/.test(location.pathname)) return;
        whenBody(showBar);
    }

    // The yellow bar: says that this page runs without NoLagSpace (for example after a reload, which loads
    // the plain address) and offers to reopen it. After a failed start it only says so, without a retry loop.
    function showBar() {
        if (document.getElementById('nolagspace-bar')) return;
        let failed = false;
        try { failed = Date.now() - Number(sessionStorage.getItem('nolagspace-failed') || 0) < 60000; } catch (e) { /* private mode */ }
        const bar = document.createElement('div');
        bar.id = 'nolagspace-bar';
        bar.setAttribute('role', 'status');
        bar.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:2147483647;display:flex;align-items:center;gap:8px;' +
            'padding:calc(env(safe-area-inset-top) + 6px) 10px 6px;background:#ffd54f;color:#222;font:600 14px -apple-system,system-ui,sans-serif;' +
            'box-shadow:0 1px 4px rgba(0,0,0,.3)';
        const text = document.createElement('span');
        text.style.flex = '1';
        text.textContent = failed ? 'A NoLagSpace most nem tudott elindulni, az eredeti oldal fut.'
            : 'A NoLagSpace nem fut ezen az oldalon (például újratöltés után).';
        bar.append(text);
        if (!failed) {
            const open = document.createElement('button');
            open.textContent = 'Megnyitás NoLagSpace-szel';
            open.style.cssText = 'font:600 14px -apple-system,system-ui,sans-serif;padding:6px 10px;border:0;border-radius:8px;background:#1b5e20;color:#fff';
            open.onclick = () => location.replace(LAUNCH_URL);
            bar.append(open);
        }
        const hide = document.createElement('button');
        hide.textContent = '×';
        hide.setAttribute('aria-label', 'Bezárás');
        hide.style.cssText = 'font:600 20px system-ui;padding:0 6px;border:0;background:none;color:#222';
        hide.onclick = () => bar.remove();
        bar.append(hide);
        document.body.append(bar);
    }

    function whenBody(fn) {
        if (document.body) fn();
        else document.addEventListener('DOMContentLoaded', fn, { once: true });
    }
})();
