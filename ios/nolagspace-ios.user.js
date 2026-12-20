// ==UserScript==
// @name         NoLagSpace iPhone-ra (nem hivatalos)
// @namespace    nolagspace
// @version      0.3.3.3
// @description  Unofficial speed and reliability fixes for app.mydronespace.hu. Not affiliated with HungaroControl or R-SYS.
// @match        https://app.mydronespace.hu/*
// @run-at       document-start
// @grant        none
// @inject-into  content
// @noframes
// @homepageURL  https://github.com/VssBence/NoLagSpace/tree/ios
// @updateURL    https://raw.githubusercontent.com/VssBence/NoLagSpace/ios/ios/nolagspace-ios.user.js
// @downloadURL  https://raw.githubusercontent.com/VssBence/NoLagSpace/ios/ios/nolagspace-ios.user.js
// ==/UserScript==

/*
 * NoLagSpace iPhone-ra (nem hivatalos)
 *
 * Mit csinál: a MyDroneSpace megszokott oldalát tölti be, és a hivatalos alkalmazást ugyanazokkal a
 * javításokkal futtatja, mint az androidos NoLagSpace (gyors zónabetöltés, kevesebb akadás).
 * Mit nem csinál: nem küld adatot sehova, nem változtat azon, amit egy repülési kérelemmel a hivatalos
 * rendszer kap, és nem dönt a légtérről. Ha a MyDroneSpace megváltozik és a javítások nem illeszkednek,
 * az eredeti alkalmazás fut, változtatás nélkül.
 *
 * Miért szkript és nem App Store-app: egy iPhone-app terjesztéséhez évi 99 dolláros Apple-előfizetés
 * kellene (és egy nem hivatalos app valószínűleg át sem menne az ellenőrzésen). A Safari ingyenes
 * Userscripts bővítményével ugyanaz a kód előfizetés nélkül fut.
 *
 * What it does: loads the usual MyDroneSpace page and runs the official app with the same fixes as the
 * NoLagSpace Android app. It sends no data anywhere and never changes what a flight request sends.
 * Not affiliated with HungaroControl or R-SYS. Source: https://github.com/VssBence/NoLagSpace/tree/ios
 */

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

// ---------------------------------------------------------------------------------------------------------
// The NoLagSpace core, the same code as in the Android app (core/mds-core.js). The loader above puts this
// function into the page; it is not run here, in the content script.
// ---------------------------------------------------------------------------------------------------------
function nolagspacePage() {
/*
 * NoLagSpace core: unofficial client-side fixes for app.mydronespace.hu.
 * Not affiliated with HungaroControl or R-SYS. Shared by the Android app and the userscript.
 *
 * Safety rules:
 *  - Patches are all-or-nothing. If any patch target is missing (the site changed),
 *    NONE are applied, the original app runs unmodified and a banner says so.
 *  - Fast zone loading falls back to the original Firestore loading if anything fails.
 *  - Nothing here changes what is sent to the server when a flight is filed. The finish
 *    confirmation (ours, and the notification's "Befejezés") presses the official Finish button.
 *
 * The patch targets below (PATCHES) are short excerpts of the official app, used only to locate
 * the fixes. The app itself is downloaded from the official server by the user's own device.
 *
 * Entry point: window.__mdsBoot(bundleUrl)
 */
(function () {
    'use strict';
    if (window.__mdsBoot) return;

    const TAG = '[NoLagSpace]';
    const VERSION = '0.3.3';
    // Builds of the official app these patches were tested against (CLIENT_CONFIG.sentry.release).
    const KNOWN_RELEASES = ['5cb887dd49a794d514bfc844e6c40dcd35d82df2'];
    const ZONE_REFRESH_MS = 120000;     // change check while the app is visible
    const ZONE_RETRY_MS = 30000;        // retry after a failed check
    const ZONE_MAX_FAILS = 3;           // then hand over to the original Firestore loading
    const ZONE_STALE_MS = 10 * 60000;   // older than this: red warning
    // Fields a pilot's map needs from a no-drone zone. Everything else (the multi-MB
    // `conflicts` / `messages` histories) is never downloaded.
    const NDZ_FIELDS = ['feature', 'from', 'to', 'duration', 'created', 'name', 'type', 'status',
        'ndzCategory', 'needsPermission', 'permissionDescription', 'liabilityInsurance',
        'droneRegistration', 'userId', 'userDesc'];
    const DURATION_PRESETS_MIN = [15, 30, 60, 120];

    const state = {
        patched: false, release: null, tested: false, missing: [],
        zones: { mode: 'waiting', count: 0, checkedAt: 0, savedAt: 0, error: null, changed: 0 },
    };

    // ------------------------------------------------------------------ patches
    // Each entry: [exact text in the official bundle, replacement]. All must match.
    const PATCHES = [
        {
            name: 'fast zone loading hook',
            count: 2, // the bundle has two copies of this module: both must match
            hu: ['Gyors zónabetöltés', 'A tiltott zónák csak a térképhez szükséges adatokkal töltődnek le (1,7 MB a 45 MB helyett). A telefon elmenti őket, és indításkor csak a változásokat kéri le.'],
            parts: [[
                'static subscribe({query:e,paging:t,onLoad:n,onSubscribe:r,onAdd:l,onChange:c,onDelete:u,onError:h}){',
                'static subscribe(x){return window.__mdsRest?window.__mdsRest.subscribe(this,x,(y=>this.__mdsOrigSubscribe(y))):this.__mdsOrigSubscribe(x)}static __mdsOrigSubscribe({query:e,paging:t,onLoad:n,onSubscribe:r,onAdd:l,onChange:c,onDelete:u,onError:h}){',
            ]],
        },
        {
            name: 'firestore: no double download',
            count: 2, // the bundle has two copies of this module: both must match
            hu: ['Nincs dupla letöltés', 'Az eredeti alkalmazás a zónákat kétszer tölti le. Így csak egyszer.'],
            parts: [
                ['const e=d.onSnapshot((function(e){a(`Collection snapshot: ${o}`),',
                 'const e=d.onSnapshot((function(e){if(p.__mdsFirst){const x=p.__mdsFirst;p.__mdsFirst=null,p.__mdsRej=null;return void x(e)}a(`Collection snapshot: ${o}`),'],
                ['}))}));p.unsubscribes.push(e)}',
                 '}))}),(function(x){p.__mdsRej?(p.__mdsRej(x),p.__mdsRej=p.__mdsFirst=null):console.error("Firebase sync error:",x)}));p.unsubscribes.push(e)}'],
                ['d.get().then((r=>{',
                 'new Promise(((res,rej)=>{p.__mdsFirst=res,p.__mdsRej=rej,e()})).then((r=>{'],
                ['s.push({[i]:n.id,...n.data()}),f.push(n.id),',
                 's.push({[i]:n.id,...n.data()}),'],
                ['p.page+=1),e(),p.isLoading=!1',
                 'p.page+=1),p.isLoading=!1'],
            ],
        },
        {
            name: 'zones: drop conflict/message history from memory',
            count: 2, // the bundle has two copies of this module: both must match
            hu: ['Kevesebb memória', 'A zónákhoz tartozó régi repülések listája (ütközések, üzenetek) nem marad a memóriában.'],
            parts: [
                ['t.setZones=(e,t)=>(n,r)=>({type:s.LOAD_ZONES,meta:{namespace:t,zoneType:e,paging:r},data:n})',
                 't.setZones=(e,t)=>(n,r)=>({type:s.LOAD_ZONES,meta:{namespace:t,zoneType:e,paging:r},data:window.__mdsSlimAll(e,n)})'],
                ['t.setZone=(e,t,n=!0)=>r=>({type:s.SET_ZONE,meta:{namespace:t,zoneType:e,addToList:n},data:r})',
                 't.setZone=(e,t,n=!0)=>r=>({type:s.SET_ZONE,meta:{namespace:t,zoneType:e,addToList:n},data:window.__mdsSlim(e,r)})'],
            ],
        },
        {
            name: 'zones: filter race that can hide all no-drone zones',
            count: 2, // the bundle has two copies of this module: both must match
            hu: ['A tiltott zónák mindig megjelennek', 'Egy időzítési hiba miatt az eredeti alkalmazásban a tiltott zónák a telefonon nem jelentek meg. Biztonsági javítás.'],
            parts: [
                ['Z({[m.ZoneType.DroneZone]:t,[m.ZoneType.NoDroneZone]:e[m.ZoneType.NoDroneZone]})',
                 'Z((q=>({[m.ZoneType.DroneZone]:t,[m.ZoneType.NoDroneZone]:q[m.ZoneType.NoDroneZone]})))'],
                ['Z({[m.ZoneType.DroneZone]:e[m.ZoneType.DroneZone],[m.ZoneType.NoDroneZone]:t})',
                 'Z((q=>({[m.ZoneType.DroneZone]:q[m.ZoneType.DroneZone],[m.ZoneType.NoDroneZone]:t})))'],
            ],
        },
        {
            name: 'start button: countdown timer leak',
            hu: ['Visszaszámláló javítása', 'Időzített repülésnél a Start gomb visszaszámlálója soha nem állt le, és lassította az alkalmazást.'],
            parts: [[
                '_&&setInterval((()=>v({})),1e3),()=>{clearInterval(void 0)}',
                '((t)=>()=>{clearInterval(t)})(_&&setInterval((()=>v({})),1e3))',
            ]],
        },
        {
            // The "find me" button accepted a cached position up to 5 minutes old (one-shot request).
            // Continuous tracking (the blue dot) keeps its original setting: it shows the last known
            // position at once and then updates it, and keeps the GPS warm so the button gets a fresh fix.
            name: 'gps: locate button uses a fresh position (max 5 s old instead of 5 min)',
            hu: ['Gyorsabb GPS', 'A kék pont (a helyzeted) indítás után néhány másodpercen belül megjelenik: a NoLagSpace átadja az Android legutóbbi pozícióját, amíg a GPS pontosabbat nem ad. Ha a helymeghatározás gombnak új pozíciót kell kérnie, legfeljebb 5 másodperceset fogad el, nem 5 percest.'],
            parts: [
                ['{enableHighAccuracy:!0,timeout:1e4,maximumAge:3e5,...t}',
                 '{enableHighAccuracy:!0,timeout:1e4,maximumAge:5e3,...t}'],
            ],
        },
        {
            // A new flight draft (the summary card at the bottom of the map) always started with the first
            // category ("Játék"/TOY) and default purpose, duration and height; the form's values reached it
            // only after "Mentés". Start the draft with the last flight's settings instead (never place or time).
            name: 'new flight: start with the last flight settings',
            hu: ['Előző beállítások', 'Új repülésnél a térkép alján lévő összesítő már az előző repülésed beállításaival indul: drón, kategória, cél, biztosítás, időtartam, magasság, sugár. A helyet és az időt soha nem veszi át. Beküldés előtt ellenőrizd.'],
            parts: [[
                'const r=(0,V.default)(me,j(te),null===(e=null==n?void 0:n[0])||void 0===e?void 0:e.id,J[0])',
                'const r=(window.__mdsNewDraft||(x=>x))((0,V.default)(me,j(te),null===(e=null==n?void 0:n[0])||void 0===e?void 0:e.id,J[0]),n,J)',
            ]],
        },
    ];

    // Every target must occur exactly as often as expected (default once). A target found fewer or more times
    // means the app changed; then nothing is patched, so no half-patched copy can ever run.
    const occurrences = (src, s) => src.split(s).length - 1;
    function applyPatches(src) {
        const missing = [];
        for (const p of PATCHES) for (const [from] of p.parts) if (occurrences(src, from) !== (p.count || 1)) missing.push(p.name);
        if (missing.length) return { ok: false, src, missing: [...new Set(missing)] };
        for (const p of PATCHES) for (const [from, to] of p.parts) src = src.split(from).join(to);
        return { ok: true, src, missing };
    }

    // ------------------------------------------------------------------ small helpers
    // The Android bridge. Every call carries the per-start key the app gave our loader (see __mdsBoot),
    // so iframes in the page cannot use it.
    let bridgeKey = '';
    let bridge = null;
    const android = () => {
        const A = window.MdsAndroid;
        if (!A || typeof A.flight !== 'function' || !bridgeKey) return null;
        return bridge || (bridge = {
            appVersion: () => A.appVersion(),
            flight: (json) => A.flight(bridgeKey, json),
            lastLocation: () => A.lastLocation(bridgeKey),
            requestFreshLocation: () => A.requestFreshLocation(bridgeKey),
            pageReady: () => A.pageReady(bridgeKey),
            updateAvailable: () => A.updateAvailable(bridgeKey),
            checkUpdate: () => A.checkUpdate(bridgeKey),
        });
    };
    const pad = (n) => String(n).padStart(2, '0');
    const hhmm = (ms) => { const d = new Date(ms); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
    // Time, with the date in front when it is not today (e.g. "12.14. 18:05").
    const stamp = (ms) => { const d = new Date(ms); return d.toDateString() === new Date().toDateString() ? hhmm(ms) : `${pad(d.getMonth() + 1)}.${pad(d.getDate())}. ${hhmm(ms)}`; };
    const ago = (ms) => { const s = Math.round(ms / 1000); return s < 60 ? `${s} másodperce` : s < 3600 ? `${Math.floor(s / 60)} perce` : `${Math.floor(s / 3600)} órája`; };
    // Element.replaceChildren needs Chrome 86; the official site itself needs only Chrome 80.
    function setKids(node, ...kids) { node.textContent = ''; node.append(...kids); }
    const el = (tag, attrs, ...kids) => { const e = document.createElement(tag); Object.assign(e, attrs || {}); e.append(...kids); return e; };
    function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }

    // ------------------------------------------------------------------ UI: banner, badge, panel, flight bar
    const ui = {
        el: null, badge: null, panel: null, bar: null,
        ensure() {
            if (this.el || !document.body) return;
            const st = document.createElement('style');
            st.textContent = `
              #mds-lite-banner{position:fixed;left:8px;right:8px;top:calc(8px + env(safe-area-inset-top));z-index:100002;display:none;
                padding:10px 12px;border-radius:10px;font:500 13px/1.35 system-ui,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.25)}
              #mds-lite-banner.warn{display:block;background:#fff3cd;color:#5c4400;border:1px solid #e0c36a}
              #mds-lite-banner.err{display:block;background:#fde2e1;color:#6b1512;border:1px solid #e3a19d}
              #mds-lite-banner button{float:right;margin-left:8px;border:0;background:transparent;font:inherit;cursor:pointer}
              #mds-lite-badge{position:fixed;right:10px;top:calc(12px + env(safe-area-inset-top));z-index:100001;
                display:flex;align-items:center;gap:6px;padding:5px 10px 5px 8px;border-radius:999px;
                font:600 13px/1.2 system-ui,sans-serif;font-variant-numeric:tabular-nums;background:#fff;color:#1d1d1d;
                border:1px solid #d6d6d6;box-shadow:0 1px 4px rgba(0,0,0,.15);cursor:pointer;user-select:none;
                -webkit-tap-highlight-color:transparent;white-space:nowrap}
              #mds-lite-badge .dot{width:10px;height:10px;border-radius:50%;background:#2e7d32;flex:none}
              #mds-lite-badge .menu{display:inline-flex;flex-direction:column;justify-content:space-between;width:16px;height:12px;
                margin-left:4px;flex:none}
              #mds-lite-badge .menu{position:relative}
              #mds-lite-badge .menu .upd{position:absolute;right:-5px;top:-5px}
              #mds-lite-panel .upd,#mds-lite-badge .upd{display:inline-block;width:9px;height:9px;border-radius:50%;background:#d32f2f;box-shadow:0 0 0 2px #fff}
              #mds-lite-panel .mds-btn.has-upd .upd{margin-right:7px;vertical-align:1px}
              #mds-lite-badge .menu i{display:block;height:2px;border-radius:1px;background:currentColor}
              #mds-lite-badge:active{transform:scale(.95);background:#eef2ff}
              #mds-lite-badge.saved .dot{background:#f9a825}
              #mds-lite-badge.stale{background:#fde2e1;border-color:#e3a19d;color:#8c1d18}
              #mds-lite-badge.stale .dot{background:#c62828}
              #mds-lite-badge.wait .dot{background:#9e9e9e}
              #mds-lite-panel{position:fixed;top:0;right:0;bottom:0;left:0;z-index:100003;background:rgba(0,0,0,.45);display:none;align-items:flex-start;
                justify-content:center;padding:calc(48px + env(safe-area-inset-top)) 12px 12px}
              #mds-lite-panel.open{display:flex}
              #mds-lite-panel.bottom{align-items:flex-end;padding:12px 12px calc(16px + env(safe-area-inset-bottom))}
              #mds-lite-panel .card{background:#fff;color:#1d1d1d;border-radius:14px;padding:16px;width:100%;max-width:420px;
                font:14px/1.45 system-ui,sans-serif;box-shadow:0 8px 28px rgba(0,0,0,.3)}
              #mds-lite-panel h3{margin:0 0 4px;font-size:17px}
              #mds-lite-panel .sub{color:#666;font-size:12px;margin-bottom:10px}
              #mds-lite-panel dl{display:grid;grid-template-columns:auto 1fr;gap:4px 12px;margin:0 0 12px}
              #mds-lite-panel dt{color:#666}
              #mds-lite-panel dd{margin:0;font-weight:500}
              #mds-lite-panel .ok{color:#1b6e20}.mds-bad{color:#b3261e}
              #mds-lite-panel .row{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap}
              #mds-lite-panel .legal{display:flex;gap:16px;justify-content:center;margin-top:14px;font-size:12px}
              #mds-lite-panel .legal a{color:#555}
              #mds-lite-panel .doc{max-height:60vh;overflow:auto;margin-bottom:12px}
              #mds-lite-panel .doc p{margin:0 0 10px}
              #mds-lite-panel input.mds-tick{width:20px;height:20px;margin:0;accent-color:#1b5e20;cursor:pointer;vertical-align:middle}
              #mds-lite-panel a.mds-link{text-decoration:underline;text-underline-offset:2px;cursor:pointer}
              #mds-lite-panel .patch{display:flex;gap:10px;margin-bottom:10px}
              #mds-lite-panel .patch .mark{font-weight:700;width:14px;flex:none}
              #mds-lite-panel .patch .sub{margin:2px 0 0}
              #mds-lite-panel .doc a{color:#1d4ed8}
              .mds-btn{border:0;border-radius:9px;padding:10px 14px;font:600 14px system-ui,sans-serif;cursor:pointer;
                background:#e8e8e8;color:#1d1d1d}
              .mds-btn.primary{background:#1d4ed8;color:#fff}
              .mds-btn.danger{background:#c62828;color:#fff}
              .mds-dur{display:flex;gap:6px;margin:6px 0 2px;flex-wrap:wrap}
              .mds-dur button{flex:1;min-width:56px;border:1px solid #c7c7c7;border-radius:8px;background:#fff;padding:8px 0;
                font:600 14px system-ui,sans-serif;color:#1d1d1d}
              .mds-dur button.on{background:#1d4ed8;border-color:#1d4ed8;color:#fff}
              #mds-lite-toast{position:fixed;left:50%;bottom:calc(24px + env(safe-area-inset-bottom));transform:translate(-50%,12px);z-index:100004;
                max-width:calc(100% - 32px);padding:10px 14px;border-radius:12px;background:#1f2937;color:#fff;font:500 13px/1.35 system-ui,sans-serif;
                box-shadow:0 6px 20px rgba(0,0,0,.3);opacity:0;pointer-events:none;transition:opacity .2s,transform .2s}
              #mds-lite-toast.show{opacity:1;transform:translate(-50%,0)}
              #mds-lite-slow{position:fixed;left:50%;top:calc(52px + env(safe-area-inset-top));transform:translateX(-50%);z-index:100004;
                max-width:calc(100% - 32px);padding:8px 14px;border-radius:999px;background:#fff7d6;color:#5c4400;border:1px solid #e0c36a;
                font:500 13px/1.35 system-ui,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.2);display:none;align-items:center;gap:8px}
              #mds-lite-slow.show{display:flex}
              #mds-lite-slow i{width:12px;height:12px;border:2px solid #c9a227;border-top-color:transparent;border-radius:50%;flex:none;
                animation:mds-spin .9s linear infinite}
              @keyframes mds-spin{to{transform:rotate(360deg)}}`;
            document.head.appendChild(st);
            this.el = el('div', { id: 'mds-lite-banner' });
            this.badge = el('div', { id: 'mds-lite-badge', onclick: () => this.openPanel() });
            this.badge.style.display = 'none';
            this.panel = el('div', { id: 'mds-lite-panel', onclick: (e) => { if (e.target === this.panel) this.closePanel(); } });
            document.body.append(this.el, this.badge, this.panel);
        },
        whenBody(fn) { document.body ? fn() : document.addEventListener('DOMContentLoaded', fn, { once: true }); },
        banner(kind, text) {
            this.whenBody(() => {
                this.ensure(); if (!this.el) return;
                this.el.className = kind; this.el.textContent = text;
                this.el.prepend(el('button', { textContent: '✕', onclick: () => { this.el.className = ''; } }));
            });
        },
        renderBadge() {
            this.ensure(); if (!this.badge) return;
            const z = state.zones; const now = Date.now();
            // Dot colour: green = checked recently, amber = showing saved zones while checking, red = out of date.
            let text, cls = '';
            if (z.mode === 'waiting') { text = 'Zónák…'; cls = 'wait'; }
            else if (z.mode === 'original') text = 'Eredeti betöltés';
            else if (z.checkedAt && now - z.checkedAt < ZONE_STALE_MS) text = hhmm(z.checkedAt);
            // Saved zones are amber only while young; an old saved copy is red, like any old data.
            else if (z.savedAt && !z.checkedAt && now - z.savedAt < ZONE_STALE_MS) { text = `Mentett ${hhmm(z.savedAt)}`; cls = 'saved'; }
            else { const t = z.checkedAt || z.savedAt; text = `Nem friss · ${t ? stamp(t) : '–'}`; cls = 'stale'; }
            if (!navigator.onLine && z.mode !== 'waiting') { const t = z.checkedAt || z.savedAt; text = t ? `Offline · ${stamp(t)}` : 'Offline'; cls = 'stale'; }
            this.badge.style.display = 'flex'; this.badge.className = cls;
            setKids(this.badge, el('span', { className: 'dot' }), el('span', { textContent: text }),
                el('span', { className: 'menu' }, el('i'), el('i'), el('i'), updateAvailable() ? el('b', { className: 'upd', title: 'Új verzió érhető el' }) : ''));
            this.badge.title = 'Zónák utolsó frissítése – koppints a részletekért';
        },
        openPanel() {
            this.ensure(); this.panel.classList.remove('bottom'); const z = state.zones; const a = android();
            const appVer = a && a.appVersion ? a.appVersion() : null;
            const fixes = el('a', {
                href: '#', className: 'mds-link ' + (state.patched ? 'ok' : 'mds-bad'),
                textContent: state.patched ? `bekapcsolva (${PATCHES.length}/${PATCHES.length})` : 'KIKAPCSOLVA – az eredeti alkalmazás fut',
                onclick: (e) => { e.preventDefault(); this.openPatches(); },
            });
            const zoneSrc = { fast: 'gyors betöltés', original: 'eredeti betöltés', waiting: 'betöltés…' }[z.mode] || z.mode;
            const rows = [
                ['Javítások', fixes],
                ['MyDroneSpace verzió', `${(state.release || '?').slice(0, 8)} ${state.tested ? '(tesztelt)' : '(nem tesztelt)'}`],
                ['Zónák', `${z.count} db, ${zoneSrc}`],
                ['Utolsó ellenőrzés', z.checkedAt ? `${hhmm(z.checkedAt)} (${ago(Date.now() - z.checkedAt)})` : 'még nem'],
                ['Utolsó változás', z.checkedAt ? `${z.changed} zóna frissült` : '–'],
                ['Mentett adat', z.savedAt ? hhmm(z.savedAt) : 'nincs'],
                ['Internet', navigator.onLine ? 'van' : el('span', { className: 'mds-bad', textContent: 'nincs' })],
            ];
            // On/off settings as tick boxes; the whole row (label included) toggles.
            const tick = (key, on, title) => el('input', { type: 'checkbox', className: 'mds-tick', checked: on, title,
                onchange: (e) => localStorage.setItem(key, e.currentTarget.checked ? '1' : '0') });
            if (state.patched) rows.push(['Befejezés megerősítése', tick(CONFIRM_KEY, confirmFinishOn(),
                'Kérdezzen-e rá, mielőtt a Befejezés gomb lezárja a repülést')]);
            if (state.patched) rows.push(['Előző beállítások betöltése', tick(PREFILL_KEY, prefillOn(),
                'Az új repülés az előző repülésed beállításaival induljon-e (hely és idő nélkül)')]);
            if (z.error) rows.push(['Hiba', el('span', { className: 'mds-bad', textContent: String(z.error).slice(0, 80) })]);
            if (!state.patched && state.missing.length) rows.push(['Eltérés', state.missing.join(', ')]);
            const dl = el('dl');
            for (const [k, v] of rows) {
                const dt = el('dt', { textContent: k });
                // Tapping the label also toggles its tick box (bigger target on a phone).
                if (v instanceof HTMLInputElement && v.type === 'checkbox') dt.onclick = () => v.click();
                dl.append(dt, el('dd', {}, v));
            }
            const buttons = el('div', { className: 'row' });
            if (state.patched && window.__mdsRest) buttons.append(el('button', { className: 'mds-btn', textContent: 'Zónák frissítése', onclick: () => { window.__mdsRest.refreshNow(); this.closePanel(); } }));
            const upd = updateAvailable();
            if (a && a.checkUpdate && upd) buttons.append(el('button', { className: 'mds-btn has-upd', onclick: () => a.checkUpdate() },
                el('b', { className: 'upd' }), `Frissítés: ${upd}`));
            else if (a && a.checkUpdate) buttons.append(el('button', { className: 'mds-btn', textContent: 'Frissítés keresése', onclick: (ev) => {
                // The panel stays open; the result comes as an Android message (or the update dialog).
                const b = ev.currentTarget; if (b.disabled) return;
                b.disabled = true; b.textContent = 'Keresés…'; a.checkUpdate();
                setTimeout(() => { b.disabled = false; b.textContent = 'Frissítés keresése'; }, 3000);
            } }));
            buttons.append(el('button', { className: 'mds-btn primary', textContent: 'Bezárás', onclick: () => this.closePanel() }));
            const legal = el('div', { className: 'legal' });
            for (const title of Object.keys(DOCS)) legal.append(el('a', { href: '#', textContent: title, onclick: (e) => { e.preventDefault(); this.openDoc(title); } }));
            const card = el('div', { className: 'card' },
                el('h3', { textContent: 'NoLagSpace' }),
                el('div', { className: 'sub', textContent: `v${VERSION}${appVer ? ' · app ' + appVer : ''} · nem hivatalos, nincs köze a HungaroControlhoz` }),
                dl, buttons, legal);
            setKids(this.panel, card); this.panel.classList.add('open');
        },
        // List of the patches with a short Hungarian explanation; when off, which ones did not match.
        openPatches() {
            const list = el('div', { className: 'doc' });
            for (const p of PATCHES) {
                const broken = state.missing.includes(p.name);
                const mark = state.patched ? '✓' : broken ? '✗' : '–';
                list.append(el('div', { className: 'patch' },
                    el('span', { className: 'mark ' + (state.patched ? 'ok' : 'mds-bad'), textContent: mark }),
                    el('div', {}, el('b', { textContent: p.hu[0] }), el('div', { className: 'sub', textContent: p.hu[1] }))));
            }
            const note = state.patched
                ? 'Minden javítás be van kapcsolva.'
                : 'A MyDroneSpace megváltozott: az ✗-szel jelölt javítások már nem illeszkednek, ezért egyik sem fut (vagy mind, vagy egyik sem). Az eredeti alkalmazás fut.';
            const card = el('div', { className: 'card' },
                el('h3', { textContent: 'Javítások' }),
                el('div', { className: 'sub', textContent: note }),
                list,
                el('div', { className: 'row' },
                    el('button', { className: 'mds-btn', textContent: 'Vissza', onclick: () => this.openPanel() }),
                    el('button', { className: 'mds-btn primary', textContent: 'Bezárás', onclick: () => this.closePanel() })));
            setKids(this.panel, card); this.panel.classList.add('open');
        },
        openDoc(title) {
            const body = el('div', { className: 'doc' });
            for (const part of DOCS[title]) {
                body.append(Array.isArray(part)
                    ? el('p', {}, el('a', { href: part[1], textContent: part[0], target: '_blank', rel: 'noopener' }))
                    : el('p', { textContent: part }));
            }
            const card = el('div', { className: 'card' },
                el('h3', { textContent: title }),
                el('div', { className: 'sub', textContent: 'NoLagSpace (nem hivatalos)' }),
                body,
                el('div', { className: 'row' },
                    el('button', { className: 'mds-btn', textContent: 'Vissza', onclick: () => this.openPanel() }),
                    el('button', { className: 'mds-btn primary', textContent: 'Bezárás', onclick: () => this.closePanel() })));
            setKids(this.panel, card); this.panel.classList.add('open');
        },
        toast(text, ms = 4000) {
            this.whenBody(() => {
                this.ensure();
                let t = document.getElementById('mds-lite-toast');
                if (!t) { t = el('div', { id: 'mds-lite-toast' }); document.body.append(t); }
                t.textContent = text; t.classList.add('show');
                clearTimeout(this.toastTimer); this.toastTimer = setTimeout(() => t.classList.remove('show'), ms);
            });
        },
        // Shown while a MyDroneSpace server request has been waiting for more than a few seconds.
        slowServer(on) {
            this.whenBody(() => {
                this.ensure();
                let n = document.getElementById('mds-lite-slow');
                if (!n && !on) return;
                if (!n) { n = el('div', { id: 'mds-lite-slow' }, el('i'), el('span', { textContent: 'Az alkalmazás működik, csak a szerver lassú…' })); document.body.append(n); }
                n.classList.toggle('show', on);
            });
        },
        closePanel() { if (this.panel) this.panel.classList.remove('open', 'bottom'); },
    };
    setInterval(() => { if (state.zones.mode !== 'waiting') ui.renderBadge(); }, 30000);
    // Android only: a newer NoLagSpace version was found (red dot on the badge and the panel button).
    function updateAvailable() { try { const a = android(); return a && a.updateAvailable ? a.updateAvailable() : ''; } catch (e) { return ''; } }
    window.__mdsUpdateChanged = () => ui.renderBadge();
    window.addEventListener('online', () => { ui.renderBadge(); if (window.__mdsRest) window.__mdsRest.refreshNow(); });
    window.addEventListener('offline', () => ui.renderBadge());

    // ------------------------------------------------------------------ memory slimming
    window.__mdsSlim = function (type, zone) {
        if (type !== 'NO_DRONE_ZONE' || !zone || (!zone.conflicts && !zone.messages)) return zone;
        const { conflicts, messages, ...rest } = zone; // eslint-disable-line no-unused-vars
        return rest;
    };
    window.__mdsSlimAll = function (type, zones) {
        return (type === 'NO_DRONE_ZONE' && Array.isArray(zones)) ? zones.map((z) => window.__mdsSlim(type, z)) : zones;
    };

    // ------------------------------------------------------------------ zone cache (IndexedDB)
    const cache = {
        db: null,
        open() {
            if (this.db) return this.db;
            this.db = new Promise((res, rej) => {
                const r = indexedDB.open('mds-lite', 1);
                r.onupgradeneeded = () => r.result.createObjectStore('kv');
                r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
            });
            return this.db;
        },
        async get(key) {
            try { const db = await this.open(); return await new Promise((res, rej) => { const q = db.transaction('kv').objectStore('kv').get(key); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); }
            catch (e) { console.warn(TAG, 'cache read failed', e); return undefined; }
        },
        async put(key, value) {
            try { const db = await this.open(); await new Promise((res, rej) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(value, key); t.oncomplete = res; t.onerror = () => rej(t.error); }); }
            catch (e) { console.warn(TAG, 'cache write failed', e); }
        },
    };

    // ------------------------------------------------------------------ fast zone loading (REST)
    const OPS = { '==': 'EQUAL', '!=': 'NOT_EQUAL', '<': 'LESS_THAN', '<=': 'LESS_THAN_OR_EQUAL', '>': 'GREATER_THAN',
        '>=': 'GREATER_THAN_OR_EQUAL', 'in': 'IN', 'not-in': 'NOT_IN', 'array-contains': 'ARRAY_CONTAINS',
        'array-contains-any': 'ARRAY_CONTAINS_ANY' };

    function enc(v) {
        if (v === null || v === undefined) return { nullValue: null };
        if (typeof v === 'string') return { stringValue: v };
        if (typeof v === 'boolean') return { booleanValue: v };
        if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
        if (Array.isArray(v)) return { arrayValue: { values: v.map(enc) } };
        throw new Error('unsupported query value');
    }
    function dec(v) {
        const k = Object.keys(v)[0]; const x = v[k];
        switch (k) {
            case 'stringValue': case 'booleanValue': return x;
            case 'integerValue': case 'doubleValue': return Number(x);
            case 'nullValue': return null;
            case 'arrayValue': return (x.values || []).map(dec);
            case 'mapValue': { const o = {}; for (const f in (x.fields || {})) o[f] = dec(x.fields[f]); return o; }
            default: throw new Error('unexpected Firestore value type ' + k); // timestamps, geopoints, refs: not expected
        }
    }

    function buildWhere(query) {
        const filters = (query || []).map(([path, op, value]) => {
            if (typeof path !== 'string' || !OPS[op]) throw new Error('unsupported filter');
            return { fieldFilter: { field: { fieldPath: path }, op: OPS[op], value: enc(value) } };
        });
        if (filters.length === 1) return filters[0];
        if (filters.length > 1) return { compositeFilter: { op: 'AND', filters } };
        return undefined;
    }
    function buildOrder(paging) {
        return ((paging && paging.orderBy) || []).map((o) => {
            const [path, dir] = Array.isArray(o) ? o : [o];
            if (typeof path !== 'string') throw new Error('unsupported orderBy');
            return { path, desc: dir === 'desc' };
        });
    }
    function fullQuery(collectionId, where, order) {
        const sq = { from: [{ collectionId }], select: { fields: NDZ_FIELDS.map((f) => ({ fieldPath: f })) } };
        if (where) sq.where = where;
        if (order.length) sq.orderBy = order.map((o) => ({ field: { fieldPath: o.path }, direction: o.desc ? 'DESCENDING' : 'ASCENDING' }));
        return { structuredQuery: sq };
    }
    function namesQuery(collectionId, where, order) {
        // Same filter and order as the full query, so it uses the same database index.
        const q = fullQuery(collectionId, where, order);
        q.structuredQuery.select = { fields: [{ fieldPath: '__name__' }] };
        return q;
    }
    function sortZones(zones, order) {
        if (!order.length) return zones;
        return zones.sort((a, b) => {
            for (const o of order) { const x = a[o.path], y = b[o.path]; if (x !== y) return (x < y ? -1 : 1) * (o.desc ? -1 : 1); }
            return 0;
        });
    }

    function validZone(z) {
        return z && typeof z.id === 'string' && typeof z.status === 'string'
            && z.feature && typeof z.feature.type === 'string' && typeof z.from === 'number';
    }
    function docToZone(doc) {
        const z = { id: doc.name.split('/').pop() };
        for (const f in (doc.fields || {})) z[f] = dec(doc.fields[f]);
        if (!validZone(z)) throw new Error('unexpected zone shape');
        return z;
    }

    async function rest(app, method, body) {
        const user = app.auth().currentUser;
        if (!user) throw new Error('not logged in');
        const token = await user.getIdToken();
        const url = `https://firestore.googleapis.com/v1/projects/${app.options.projectId}/databases/(default)/documents:${method}`;
        const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify(body) });
        if (!res.ok) { let m = ''; try { m = ((await res.json())[0] || {}).error?.message || ''; } catch (e) { /* ignore */ } throw new Error('Firestore ' + res.status + (m ? ': ' + m.slice(0, 120) : '')); }
        // runQuery and batchGet stream their answer: a failure partway still gives HTTP 200, with an
        // {error} entry in the list. Such a list is incomplete, so the whole call counts as failed.
        const rows = await res.json();
        if (!Array.isArray(rows)) throw new Error('Firestore: unexpected answer');
        const bad = rows.find((r) => r && r.error);
        if (bad) throw new Error('Firestore stream error: ' + String(bad.error.message || bad.error.status || 'unknown').slice(0, 120));
        return rows;
    }

    window.__mdsRest = {
        active: new Set(),
        refreshNow() { for (const s of this.active) s(); },
        subscribe(Model, args, original) {
            let ref, app;
            try { ref = Model.getCollectionRef(); app = ref.firestore.app; } catch (e) { return original(args); }
            // Only the big no-drone zone list; paged queries and everything else use the original code.
            if (ref.id !== 'noDroneZone' || !args.onLoad || (args.paging && args.paging.itemsPerPage) || typeof app.auth !== 'function') {
                return original(args);
            }
            let where, order;
            try { where = buildWhere(args.query); order = buildOrder(args.paging); } catch (e) { return original(args); }
            const projectId = app.options.projectId;
            // The query contains the current time (`from <= now`), so numbers are left out of the cache key.
            // The change check always runs the real, current query.
            const shape = JSON.stringify({ where, order }).replace(/"(integerValue|doubleValue)":("[^"]*"|[-\d.e+]+)/g, '"$1":0');
            const cacheKey = 'ndz:' + hashStr(JSON.stringify({ shape, f: NDZ_FIELDS, projectId }));

            let cancelled = false, fallback = null, timer = null, busy = false, fails = 0;
            let current = null; // Map id -> { u: updateTime, z: zone }
            const t0 = performance.now();
            const zs = state.zones;

            const emitAll = () => args.onLoad(sortZones([...current.values()].map((e) => e.z), order), { page: 1, last: true });
            const save = () => cache.put(cacheKey, { savedAt: Date.now(), docs: [...current.entries()].map(([id, e]) => [id, e.u, e.z]) });

            async function sync() {
                if (cancelled || fallback || busy) return;
                busy = true;
                try {
                    if (!current) {
                        // No saved data: one full download.
                        const rows = await rest(app, 'runQuery', fullQuery(ref.id, where, order));
                        if (cancelled) return;
                        current = new Map();
                        for (const r of rows) if (r.document) { const z = docToZone(r.document); current.set(z.id, { u: r.document.updateTime, z }); }
                        emitAll();
                        zs.changed = current.size;
                        console.info(TAG, `${current.size} no-drone zones in ${Math.round(performance.now() - t0)} ms (full download)`);
                    } else {
                        // Change check: ids + last-change times only, then fetch what changed.
                        const rows = await rest(app, 'runQuery', namesQuery(ref.id, where, order));
                        if (cancelled) return;
                        const remote = new Map();
                        for (const r of rows) if (r.document) remote.set(r.document.name.split('/').pop(), r.document.updateTime);
                        // Never let a (wrongly) empty list delete all zones: keep the saved ones and retry.
                        if (!remote.size && current.size) throw new Error('empty zone list');
                        const need = [...remote].filter(([id, u]) => !current.has(id) || current.get(id).u !== u).map(([id]) => id);
                        const gone = [...current.keys()].filter((id) => !remote.has(id));
                        const fetched = [];
                        for (let i = 0; i < need.length; i += 100) {
                            const docs = need.slice(i, i + 100).map((id) => `projects/${projectId}/databases/(default)/documents/${ref.id}/${id}`);
                            const res = await rest(app, 'batchGet', { documents: docs, mask: { fieldPaths: NDZ_FIELDS } });
                            if (res.filter((r) => r.found || r.missing).length !== docs.length) throw new Error('incomplete zone answer');
                            for (const r of res) if (r.found) fetched.push({ z: docToZone(r.found), u: r.found.updateTime });
                        }
                        if (cancelled) return;
                        for (const { z, u } of fetched) {
                            const had = current.has(z.id);
                            current.set(z.id, { u, z });
                            if (had) { if (args.onChange) args.onChange(z); } else if (args.onAdd) args.onAdd(z);
                        }
                        for (const id of gone) { const e = current.get(id); current.delete(id); if (args.onDelete) args.onDelete(e.z); }
                        zs.changed = fetched.length + gone.length;
                        console.info(TAG, `zone check: ${remote.size} zones, ${fetched.length} changed/new, ${gone.length} removed`);
                    }
                    zs.mode = 'fast'; zs.count = current.size; zs.checkedAt = Date.now(); zs.error = null; fails = 0;
                    if (zs.changed || !zs.savedAt) { save(); zs.savedAt = Date.now(); }
                } catch (e) {
                    console.warn(TAG, 'zone sync failed', e);
                    zs.error = e.message || String(e);
                    // Offline is not our fault and the original code could not do better: just retry.
                    if (navigator.onLine !== false) fails++;
                    if (!current || fails >= ZONE_MAX_FAILS) {
                        // No data, or the fast check keeps failing while online: never leave the zones
                        // stale. Hand over to the original Firestore loading, which reloads them all.
                        zs.mode = 'original';
                        if (timer) { clearInterval(timer); timer = null; }
                        fallback = original(args);
                    } else {
                        setTimeout(sync, ZONE_RETRY_MS);
                    }
                } finally {
                    busy = false;
                    ui.renderBadge();
                }
            }

            (async () => {
                const saved = await cache.get(cacheKey);
                if (cancelled) return;
                if (saved && Array.isArray(saved.docs) && saved.docs.length) {
                    try {
                        current = new Map(saved.docs.map(([id, u, z]) => [id, { u, z }]));
                        zs.mode = 'fast'; zs.count = current.size; zs.savedAt = saved.savedAt;
                        emitAll();
                        console.info(TAG, `${current.size} saved zones shown in ${Math.round(performance.now() - t0)} ms (from ${new Date(saved.savedAt).toISOString()})`);
                    } catch (e) { current = null; }
                }
                ui.renderBadge();
                await sync();
                if (!cancelled && !fallback) timer = setInterval(() => { if (document.visibilityState === 'visible') sync(); }, ZONE_REFRESH_MS);
            })();

            const onVisible = () => { if (document.visibilityState === 'visible' && Date.now() - zs.checkedAt > ZONE_REFRESH_MS) sync(); };
            document.addEventListener('visibilitychange', onVisible);
            this.active.add(sync);

            return {
                unsubscribe: () => {
                    cancelled = true;
                    if (timer) clearInterval(timer);
                    document.removeEventListener('visibilitychange', onVisible);
                    this.active.delete(sync);
                    if (fallback) fallback.unsubscribe();
                },
                next() { if (fallback) fallback.next(); },
            };
        },
    };

    // ------------------------------------------------------------------ access to the running app
    const app = {
        store: null, map: null,
        rootFiber() {
            const root = document.getElementById('main-app'); if (!root) return null;
            const key = Object.keys(root).find((k) => k.startsWith('__reactContainer'));
            return key ? root[key] : null;
        },
        walk(test, limit = 80000) {
            const r = this.rootFiber(); if (!r) return null;
            const stack = [r]; let n = 0;
            while (stack.length && n++ < limit) { const f = stack.pop(); const hit = test(f); if (hit) return hit; if (f.child) stack.push(f.child); if (f.sibling) stack.push(f.sibling); }
            return null;
        },
        getStore() {
            if (!this.store) this.store = this.walk((f) => { const s = f.memoizedProps && f.memoizedProps.store; return s && s.getState ? s : null; });
            return this.store;
        },
        getMap() {
            if (!this.map) this.map = this.walk((f) => { for (const v of Object.values(f.memoizedProps || {})) if (v && typeof v.getLayers === 'function' && typeof v.getView === 'function') return v; return null; });
            return this.map;
        },
        // The official Start/Finish button component (props: isActive, cancelZone, createZone).
        startButton() { return this.walk((f) => (f.memoizedProps && typeof f.memoizedProps.cancelZone === 'function' && 'isActive' in f.memoizedProps) ? f : null); },
        // The official flight form (Formik), for the duration buttons.
        formik() { return this.walk((f) => { const v = f.memoizedProps && f.memoizedProps.value; return v && typeof v.setFieldValue === 'function' && v.values && v.values.zone ? v : null; }); },
    };

    // ------------------------------------------------------------------ map: draw zones once, centre on GPS
    function fixMap() {
        const map = app.getMap(); if (!map) return false;
        // The no-drone zones are drawn by two identical layers (two copies of the zones module). Hide the extra one.
        const ndz = map.getLayers().getArray().filter((l) => l.get('label') === 'NO_DRONE_ZONE' && l.getSource && l.getSource().getFeatures);
        if (ndz.length >= 2) {
            const ids = (l) => l.getSource().getFeatures().map((f) => f.get('id')).sort().join('|');
            const first = ids(ndz[0]);
            if (first.length) for (const l of ndz.slice(1)) if (l.getVisible() && ids(l) === first) l.setVisible(false);
        }
        return true;
    }

    let centred = false, userMovedMap = false;
    function toMerc(lon, lat) { const R = 6378137, d = Math.PI / 180; return [R * lon * d, R * Math.log(Math.tan(Math.PI / 4 + lat * d / 2))]; }

    // Centre the map once on the first position the app gets (from Android or the browser), within 60 s.
    function centreOnGps() {
        let tries = 0;
        const tick = () => {
            if (centred || userMovedMap || ++tries > 120) return;
            const st = app.getStore() && app.getStore().getState(); const map = app.getMap();
            const p = st && st.geolocation && st.geolocation.position;
            if (!map || !p || !p.coords) { setTimeout(tick, 500); return; }
            const view = map.getView();
            if (view.getProjection().getCode() !== 'EPSG:3857') return;
            centred = true;
            view.animate({ center: toMerc(p.coords.longitude, p.coords.latitude), zoom: Math.max(view.getZoom() || 0, 13), duration: 700 });
        };
        tick();
    }

    // Position from Android: shown at once, replaced by the browser's own GPS updates as they arrive.
    window.__mdsNativePosition = function (loc) {
        const store = app.getStore(); if (!store || !loc || typeof loc.lat !== 'number') return;
        const cur = store.getState().geolocation && store.getState().geolocation.position;
        if (cur && cur.timestamp >= loc.time) return; // the app already has a newer one
        store.dispatch({ type: 'GEOLOCATION.SET_POSITION', data: { position: {
            timestamp: loc.time,
            coords: { latitude: loc.lat, longitude: loc.lon, accuracy: loc.acc, altitude: null, altitudeAccuracy: null, heading: null, speed: null },
        } } });
    };
    function nativePositionAtStart() {
        const a = android(); if (!a || !a.lastLocation) return;
        let tries = 0;
        const tick = () => {
            if (!app.getStore()) { if (++tries < 60) setTimeout(tick, 250); return; }
            try { const j = a.lastLocation(); if (j) window.__mdsNativePosition(JSON.parse(j)); } catch (e) { /* ignore */ }
            try { a.requestFreshLocation(); } catch (e) { /* ignore */ }
        };
        tick();
    }

    // ------------------------------------------------------------------ active flight -> Android notification
    const flight = { id: null, endsAt: 0, lastSent: '' };
    function activeFlight(st) {
        const meta = st.auth && st.auth.userMeta; const ents = st.droneZones && st.droneZones.entities;
        if (!meta || !ents) return null;
        const now = Math.ceil(Date.now() / 1000);
        // Same rule as the official app (useActiveZone).
        const mine = Object.values(ents).filter((z) => z.userId === meta.uid && z.userDesc === meta.pluginId).sort((a, b) => a.from - b.from);
        return mine.find((z) => (z.status === 'ACTIVATED' || z.from <= now + 60) && z.from + z.duration > now) || null;
    }
    function syncFlight() {
        const st = app.getStore() && app.getStore().getState(); if (!st) return;
        const z = activeFlight(st);
        const a = android();
        if (!z) {
            if (flight.id && a) a.flight('');
            flight.id = null; flight.lastSent = '';
            return;
        }
        const endsAt = (z.from + z.duration) * 1000;
        flight.id = z.id; flight.endsAt = endsAt;
        rememberFlight(z);
        // For the Android notification: flight code (z.name, e.g. "8VHAHY"), drone name from the user's
        // drone list (z.droneRegistration is the drone's id there) and height.
        const drones = (st.droneDrones && st.droneDrones.list) || [];
        const drone = drones.find((d) => d && d.id === z.droneRegistration);
        const h = z.feature && z.feature.height;
        const msg = JSON.stringify({
            id: z.id, startedAt: z.from * 1000, endsAt, code: z.name || '',
            drone: (drone && drone.displayName) || '',
            heightM: h && h.toUnit === 'm' && typeof h.to === 'number' ? h.to : null,
        });
        if (a && msg !== flight.lastSent) { a.flight(msg); flight.lastSent = msg; }
    }
    window.__mdsFlightResend = function () { flight.lastSent = ''; syncFlight(); };
    // The official Start/Finish button element, or null. Only while a flight is active (it then finishes it).
    function officialFinishButton() {
        const f = app.startButton();
        if (!f || !f.memoizedProps.isActive) return null;
        let node = f.child; while (node && !(node.stateNode instanceof Element)) node = node.child;
        return { fiber: f, btn: node && node.stateNode.querySelector('button') };
    }
    let finishBypass = false;
    window.__mdsFinishReady = () => !!officialFinishButton();
    window.__mdsAskFinish = function () {
        ui.ensure();
        const finish = () => {
            const o = officialFinishButton();
            if (!o) { ui.banner('warn', 'A Befejezés gomb most nem érhető el. Zárd be a repülési űrlapot, és próbáld újra.'); return; }
            // Press the official button, so exactly the same request goes to MyDroneSpace.
            if (o.btn) { finishBypass = true; try { o.btn.click(); } finally { finishBypass = false; } }
            else o.fiber.memoizedProps.cancelZone();
            ui.closePanel();
        };
        const card = el('div', { className: 'card' },
            el('h3', { textContent: 'Befejezed a repülést?' }),
            el('div', { className: 'sub', textContent: 'A MyDroneSpace-ben lezárul az aktív repülésed.' }),
            el('div', { className: 'row' },
                el('button', { className: 'mds-btn', textContent: 'Mégsem', onclick: () => ui.closePanel() }),
                el('button', { className: 'mds-btn danger', textContent: 'Befejezés', onclick: finish })));
        setKids(ui.panel, card); ui.panel.classList.add('open', 'bottom'); // next to the official button
    };

    // The official finish button ends the flight with no question. Ask first (can be switched off in the panel).
    // Only the timing changes: "Befejezés" in our card presses the same official button.
    const CONFIRM_KEY = 'mdsLite.confirmFinish';
    const confirmFinishOn = () => localStorage.getItem(CONFIRM_KEY) !== '0';
    const PREFILL_KEY = 'mdsLite.prefillLast';
    const prefillOn = () => localStorage.getItem(PREFILL_KEY) !== '0';
    function guardOfficialFinish() {
        window.addEventListener('click', (e) => {
            if (finishBypass || !confirmFinishOn()) return;
            const o = officialFinishButton();
            if (!o || !o.btn || !o.btn.contains(e.target)) return;
            e.preventDefault(); e.stopImmediatePropagation();
            window.__mdsAskFinish();
        }, true); // capture: runs before React sees the click
    }

    // ------------------------------------------------------------------ quick duration buttons
    function addDurationButtons() {
        const input = document.querySelector('input[name="zone.duration"]');
        if (!input || input.__mdsDur) return;
        input.__mdsDur = true;
        const box = el('div', { className: 'mds-dur' });
        for (const m of DURATION_PRESETS_MIN) {
            const b = el('button', { type: 'button', textContent: m >= 60 ? `${m / 60} óra` : `${m} perc`,
                onclick: () => { const fk = app.formik(); if (fk) fk.setFieldValue('zone.duration', m * 60); } });
            b.dataset.m = m;
            box.append(b);
        }
        const holder = input.closest('.MuiFormControl-root') || input.parentElement.parentElement;
        holder.insertAdjacentElement('afterend', box);
    }
    function markDurationButtons() {
        const box = document.querySelector('.mds-dur'); const input = document.querySelector('input[name="zone.duration"]');
        if (!box || !input) return;
        for (const b of box.children) b.classList.toggle('on', String(input.value) === String(b.dataset.m));
    }

    // ------------------------------------------------------------------ remember the last flight's settings
    // Saved from each flight when it becomes active; a new flight draft starts with them (patch "new flight:
    // start with the last flight settings"). Never the time or the area. You still review and submit yourself.
    const LAST_KEY = 'mdsLite.lastFlight';
    const REMEMBER = ['droneRegistration', 'droneCategory', 'purpose.type', 'purpose.description',
        'liabilityInsurance', 'duration', 'feature.type', 'feature.height.to', 'feature.height.toUnit', 'feature.radius'];
    const getPath = (o, p) => p.split('.').reduce((x, k) => (x == null ? undefined : x[k]), o);
    function rememberFlight(z) {
        let saved = null; try { saved = JSON.parse(localStorage.getItem(LAST_KEY) || 'null'); } catch (e) { /* ignore */ }
        if (!z || (saved && saved.id === z.id)) return;
        const snap = { id: z.id };
        for (const p of REMEMBER) { const v = getPath(z, p); if (v !== undefined && v !== null) snap[p] = v; }
        try { localStorage.setItem(LAST_KEY, JSON.stringify(snap)); } catch (e) { /* ignore */ }
    }
    // Called by the patched app with the fresh draft ({zone, ...}), the user's drones and the allowed categories.
    window.__mdsNewDraft = function (draft, drones, categories) {
        if (!prefillOn()) return draft;
        try {
            let saved = null; try { saved = JSON.parse(localStorage.getItem(LAST_KEY) || 'null'); } catch (e) { /* ignore */ }
            const z0 = draft && draft.zone; if (!saved || !z0) return draft;
            const z = JSON.parse(JSON.stringify(z0)); // plain data; the draft must not share objects with the original
            const cats = (categories || []).map((c) => (c && typeof c === 'object' ? c.value : c));
            let n = 0;
            const set = (path, v) => { const ks = path.split('.'); let o = z; for (const k of ks.slice(0, -1)) { if (o[k] == null || typeof o[k] !== 'object') o[k] = {}; o = o[k]; } if (JSON.stringify(o[ks[ks.length - 1]]) !== JSON.stringify(v)) { o[ks[ks.length - 1]] = v; n++; } };
            if (saved.droneRegistration && (drones || []).some((d) => d && d.id === saved.droneRegistration)) set('droneRegistration', saved.droneRegistration);
            if (saved.droneCategory && cats.includes(saved.droneCategory)) set('droneCategory', saved.droneCategory);
            if (saved['purpose.type']) set('purpose.type', saved['purpose.type']);
            if (saved['purpose.description']) set('purpose.description', saved['purpose.description']);
            if (typeof saved.liabilityInsurance === 'boolean') set('liabilityInsurance', saved.liabilityInsurance);
            if (typeof saved.duration === 'number') set('duration', saved.duration);
            const h = z.feature && z.feature.height;
            if (h && typeof saved['feature.height.to'] === 'number' && (saved['feature.height.toUnit'] || 'm') === h.toUnit) set('feature.height.to', saved['feature.height.to']);
            if (z.feature && typeof saved['feature.radius'] === 'number' && saved['feature.type'] === z.feature.type) set('feature.radius', saved['feature.radius']);
            if (!n) return draft;
            console.info(TAG, `new flight draft: ${n} settings from the last flight`);
            ui.toast('Az előző repülésed beállításai betöltve. Beküldés előtt ellenőrizd.');
            return { ...draft, zone: z };
        } catch (e) {
            console.warn(TAG, 'could not apply the last flight settings', e);
            return draft;
        }
    };

    // ------------------------------------------------------------------ official menu: less clutter
    // Only GYIK is hidden. The official legal and privacy links and "Visszajelzés küldése" stay visible:
    // the operator's own notices and feedback channel must remain reachable.
    const OFFICIAL_PRIVACY = 'https://www.netbriefing.hu/HU/mydronespaceadatkezelesi.html';
    const OFFICIAL_LEGAL = 'https://www.netbriefing.hu/HU/mdsjoginyilatkozat.html';
    const DOCS = {
        'Adatkezelés': [
            'A NoLagSpace nem gyűjt rólad adatot. Nincs saját szervere, nincs benne statisztika, reklám vagy követés.',
            'A telefonodon tárol: a zónák mentett másolatát (hogy indításkor azonnal megjelenjenek), az utolsó repülésed beállításait (drón, kategória, cél, biztosítás, időtartam, magasság, sugár), és azt, mikor kereste utoljára a frissítést. Mindez törlődik, ha az alkalmazás adatait törlöd vagy eltávolítod az alkalmazást (iPhone-on: ha a Safariban törlöd a webhely adatait).',
            'A NoLagSpace ugyanazokkal a szerverekkel kommunikál, mint az eredeti alkalmazás, a te bejelentkezéseddel: a MyDroneSpace rendszereivel és a Google Firestore-ral (Google Firebase), ahol a zónák vannak. A zónákat a NoLagSpace is közvetlenül a Google szervereiről kéri le, ugyanúgy, ahogy az eredeti alkalmazás. Frissítés kereséséhez letölt egy kis fájlt a GitHubról (iPhone-on ezt a Userscripts bővítmény teszi); ilyenkor a GitHub az IP-címedet látja, mást nem.',
            'A zónák mentett másolata a hivatalos adatot tartalmazza, ahogy a térkép is mutatja, beleértve a zónákhoz megadott elérhetőségeket és a létrehozók azonosítóit. Az utolsó repülésed beállításait a hivatalos oldal saját tárhelyén (localStorage) tárolja, így ezt az oldal is látja.',
            'Amit a MyDroneSpace-nek elküldesz (bejelentkezés, repülések), arra a MyDroneSpace saját adatkezelési tájékoztatója vonatkozik:',
            ['A MyDroneSpace adatkezelési tájékoztatója', OFFICIAL_PRIVACY],
        ],
        'Jogi nyilatkozat': [
            'A NoLagSpace nem hivatalos, magánszemély által készített alkalmazás. Nincs köze a HungaroControlhoz, az R-SYS-hez vagy a MyDroneSpace üzemeltetőjéhez. A nevek és logók a tulajdonosaikéi.',
            'Az alkalmazás a hivatalos MyDroneSpace oldalt tölti be, és csak a sebességén és a kezelhetőségén javít. A repülés bejelentése továbbra is a hivatalos rendszerben történik, ugyanazokkal az adatokkal.',
            'A NoLagSpace soha nem rejt el és nem szűr ki zónákat, csak gyorsabban tölti be a hivatalos adatokat. Nem mondja meg, hol szabad repülni: a légtér ellenőrzése a pilóta feladata a hivatalos forrásokból.',
            'Ha a MyDroneSpace megváltozik, a NoLagSpace minden javítást kikapcsol, és az eredeti alkalmazás fut. Ezt piros sáv jelzi.',
            'Az alkalmazást „ahogy van” adjuk, garancia nélkül. A repülés szabályosságáért a pilóta felel. Ha bizonytalan vagy, nézd meg az eredeti alkalmazásban vagy a hivatalos forrásokban.',
            ['A MyDroneSpace jogi nyilatkozata', OFFICIAL_LEGAL],
        ],
    };
    function tidyMenu() {
        for (const a of document.querySelectorAll('.MuiDrawer-paper a[href]')) {
            const li = a.closest('li, [role=button], .MuiListItem-root') || a;
            const href = a.getAttribute('href') || '';
            if (/\/gyik\b/i.test(href)) li.style.display = 'none';
        }
    }

    // ------------------------------------------------------------------ start the extras once the app is up
    // Slimmer official header (56 -> 40 px, logo 36 -> 24 px): more map, logo still visible.
    // The map is fixed under the header, so this only reveals more map; nothing else moves.
    const HEADER_CSS = `
      header.MuiAppBar-root,header.MuiAppBar-root .MuiToolbar-root{min-height:40px!important;height:40px}
      header.MuiAppBar-root .MuiToolbar-root>span{padding-top:0!important;height:40px;display:flex;align-items:center}
      header.MuiAppBar-root img{height:24px!important;width:auto!important}
      header.MuiAppBar-root .MuiIconButton-root{padding:8px}
      #mds-lite-badge{top:calc(5px + env(safe-area-inset-top))}
      .mds-zoom{top:calc(48px + env(safe-area-inset-top))!important}`;

    // Mark the map's zoom control so CSS can move it under the slimmer header (CSS :has() needs Chrome 105).
    function markZoom() {
        const zin = document.querySelector('.ol-control>button[class$="-in"]');
        if (zin && zin.parentElement.querySelector('button[class$="-out"]')) zin.parentElement.classList.add('mds-zoom');
    }

    // Android app: a pinch that the map does not catch zoomed the whole page (measured 2x), pushing
    // the app's buttons off screen. The map has its own zoom, so the page itself must never zoom.
    function lockPageZoom() {
        if (!android()) return;
        let meta = document.querySelector('meta[name=viewport]');
        if (!meta) { meta = el('meta', { name: 'viewport' }); document.head.appendChild(meta); }
        meta.content = 'width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1, user-scalable=no, shrink-to-fit=no';
    }

    function startExtras() {
        guardOfficialFinish();
        ui.whenBody(() => { ui.ensure(); ui.renderBadge(); document.head.appendChild(el('style', { textContent: HEADER_CSS })); });
        nativePositionAtStart();
        centreOnGps();
        let tries = 0;
        const iv = setInterval(() => {
            tries++;
            const map = app.getMap();
            if (map && !map.__mdsHooked) {
                map.__mdsHooked = true;
                map.on('pointerdrag', () => { userMovedMap = true; });
            }
            fixMap();
            if (tries > 120) clearInterval(iv); // 2 minutes; layers are stable by then
        }, 1000);
        setInterval(() => {
            try { syncFlight(); addDurationButtons(); markDurationButtons(); tidyMenu(); markZoom(); }
            catch (e) { console.warn(TAG, e); }
        }, 1000);
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncFlight(); });
    }

    // ------------------------------------------------------------------ boot
    // The script tag that loaded us is the site's own, with its CSP nonce. Our scripts reuse that nonce,
    // so they keep working if the site enforces its Content-Security-Policy. The policy itself is untouched.
    const SCRIPT_NONCE = (document.currentScript && (document.currentScript.nonce || document.currentScript.getAttribute('nonce'))) || '';
    function addScript(code, url) {
        const s = document.createElement('script');
        if (SCRIPT_NONCE) s.nonce = SCRIPT_NONCE;
        if (code !== null) s.textContent = code; else s.src = url;
        (document.head || document.documentElement).appendChild(s);
    }
    function runScript(code, url) {
        // The app registers its mount listener for DOMContentLoaded asynchronously (inside a
        // promise), after that event has already fired because we load the bundle late. A
        // DOMContentLoaded listener added after the event can never fire, so for this document
        // we call such late listeners right away. Listeners added while still loading are untouched.
        if (!document.__mdsDclShim) {
            document.__mdsDclShim = true;
            const origAdd = document.addEventListener;
            document.addEventListener = function (type, fn, opts) {
                if (type === 'DOMContentLoaded' && document.readyState !== 'loading' && fn) {
                    setTimeout(() => (typeof fn === 'function' ? fn.call(document, new Event(type)) : fn.handleEvent(new Event(type))));
                    return undefined;
                }
                return origAdd.call(this, type, fn, opts);
            };
        }
        if (code === null) { addScript(null, url); return true; }
        // An inline script runs during appendChild. If the browser blocked it (CSP), the marker is missing:
        // then run the original app from its URL instead of leaving a blank page.
        window.__mdsRan = false;
        addScript('window.__mdsRan=true;' + code + '\n//# sourceURL=uav.bundle.mdslite.js', null);
        if (window.__mdsRan) return true;
        console.error(TAG, 'the patched app was blocked by the browser (CSP?); running the original app');
        addScript(null, url);
        return false;
    }

    // ------------------------------------------------------------------ slow server notice
    // Only watches how long MyDroneSpace's own server requests take (and the Google login check); never changes
    // them. Counted: the app bundle download at start, API calls, the login check. Firestore's long-polling
    // channels and map tiles are not counted.
    const SLOW_SERVER_MS = 2000;
    const SLOW_HOLD_MS = 3000;
    function watchSlowServer() {
        if (window.__mdsSlowWatch) return; window.__mdsSlowWatch = true;
        const pending = new Map(); let seq = 0;
        const isServer = (u) => /^https:\/\/(app\.mydronespace\.hu\/(api\/|assets\/uav\.bundle\.js)|identity\.mydronespace\.hu\/|www\.googleapis\.com\/identitytoolkit\/|securetoken\.googleapis\.com\/)/.test(u);
        // Stays up 3 s after the last slow request, so it does not flicker between back-to-back slow requests.
        let shown = false, hideTimer = null;
        const check = () => {
            const now = Date.now(); let slow = false;
            for (const t of pending.values()) if (now - t >= SLOW_SERVER_MS) slow = true;
            if (slow) { clearTimeout(hideTimer); hideTimer = null; if (!shown) { shown = true; ui.slowServer(true); } }
            else if (shown && !hideTimer) hideTimer = setTimeout(() => { hideTimer = null; shown = false; ui.slowServer(false); }, SLOW_HOLD_MS);
        };
        const abs = (u) => { try { return new URL(u, location.href).href; } catch (e) { return ''; } };
        const begin = (u) => { if (!isServer(abs(u))) return null; const id = ++seq; pending.set(id, Date.now()); setTimeout(check, SLOW_SERVER_MS + 50); return id; };
        const end = (id) => { if (id !== null) { pending.delete(id); check(); } };
        window.__mdsPendingRequests = () => pending.size; // iPhone: an old tab waits for these before it retires
        const X = XMLHttpRequest.prototype; const open = X.open; const send = X.send;
        X.open = function (m, u) { this.__mdsUrl = String(u); return open.apply(this, arguments); };
        X.send = function () {
            const id = begin(this.__mdsUrl || '');
            if (id !== null) this.addEventListener('loadend', () => end(id), { once: true });
            return send.apply(this, arguments);
        };
        const f = window.fetch;
        window.fetch = function (input) {
            const u = typeof input === 'string' ? input : (input && input.url) || String(input);
            const id = begin(u);
            const p = f.apply(this, arguments);
            if (id !== null) p.then(() => end(id), () => end(id));
            return p;
        };
    }

    // Android shows a native loading screen until the official app has drawn something.
    function signalReady() {
        const a = android(); if (!a) return;
        const t0 = Date.now();
        const tick = () => {
            const root = document.getElementById('main-app');
            if ((root && root.children.length) || Date.now() - t0 > 60000) { try { a.pageReady(); } catch (e) { /* ignore */ } return; }
            setTimeout(tick, 100);
        };
        tick();
    }

    window.__mdsBoot = async function (url, key) {
        bridgeKey = key || '';
        watchSlowServer();
        signalReady();
        window.__mdsBooted = true; // Android checks this to notice when our code was never injected
        const release = window.CLIENT_CONFIG && window.CLIENT_CONFIG.sentry && window.CLIENT_CONFIG.sentry.release;
        state.release = release; state.tested = KNOWN_RELEASES.includes(release);
        let code = null;
        try {
            const res = await fetch(url, { credentials: 'same-origin' });
            // An error page is not code: load the original from its URL instead (the browser handles errors).
            if (!res.ok) throw new Error('bundle HTTP ' + res.status);
            const original = await res.text();
            const r = applyPatches(original);
            if (r.ok) {
                code = r.src; state.patched = true;
                console.info(TAG, `v${VERSION}: all ${PATCHES.length} patches applied (build ${release}${state.tested ? ', tested' : ', NOT yet tested'})`);
                if (!state.tested) ui.banner('warn', 'NoLagSpace: a MyDroneSpace frissült. A javítások illeszkednek, de ezt a verziót még nem teszteltük.');
            } else {
                // Lock: run the official app exactly as published.
                window.__mdsRest = null; state.missing = r.missing; state.zones.mode = 'original';
                code = original;
                console.warn(TAG, 'patch targets missing, running the ORIGINAL app:', r.missing);
                ui.banner('err', 'NoLagSpace: a MyDroneSpace megváltozott, ezért a javítások KIKAPCSOLVA – az eredeti alkalmazás fut.');
            }
        } catch (e) {
            window.__mdsRest = null; state.zones.mode = 'original';
            console.error(TAG, 'could not load the app bundle for patching, loading it directly', e);
            code = null;
        }
        if (document.readyState === 'loading') await new Promise((r) => document.addEventListener('DOMContentLoaded', r, { once: true }));
        const ran = runScript(code, url);
        if (!ran && state.patched) {
            state.patched = false; state.zones.mode = 'original'; window.__mdsRest = null; state.missing = [];
            ui.banner('err', 'NoLagSpace: a böngésző nem engedte futni a javításokat, ezért az eredeti alkalmazás fut.');
        }
        ui.whenBody(lockPageZoom);
        if (state.patched) startExtras(); else ui.whenBody(() => { ui.ensure(); ui.renderBadge(); });
    };
})();

}

