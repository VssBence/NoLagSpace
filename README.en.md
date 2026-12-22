# NoLagSpace (unofficial)

<p><a href="https://github.com/VssBence/NoLagSpace"><img src="docs/img/flag-hu.svg" height="14" alt=""> Magyar</a> | <img src="docs/img/flag-en.svg" height="14" alt=""> <b>English</b><br>
<b>Android</b> | <a href="https://github.com/VssBence/NoLagSpace/blob/ios/README.en.md">iPhone</a></p>

On my phone, the official Hungarian drone flight notification site was often very slow, so I made myself a faster
version, and I am sharing it with those who want to fly their drones by the rules.

**[Download (APK)](https://github.com/VssBence/NoLagSpace/releases/latest/download/NoLagSpace.apk)**
(Android 7 or newer). Still an early beta. [How to install it](#how-to-install)

![The map with the zones, the NoLagSpace menu and the measured speed-up](docs/img/en/showcase.png)

*NoLagSpace's own menu and messages are in Hungarian. The text in the pictures was translated for this guide.*

> Unofficial, not affiliated with HungaroControl or R-SYS. You still submit your flight in the official
> system. NoLagSpace does not tell you where you may fly: checking the airspace is up to you.

## How to install

It takes about 2 minutes. Button names may differ a little from phone to phone.

1. **Download:** open this page on your phone and tap
   [Download (APK)](https://github.com/VssBence/NoLagSpace/releases/latest/download/NoLagSpace.apk). If the
   browser warns you about the file type, choose to download it anyway. Only download it from this GitHub page.
2. **Open the file:** tap the download notification, or find `NoLagSpace.apk` in your Downloads folder.
3. **Allow the installation:** the first time, Android says your browser may not install unknown apps. Tap
   **Settings**, turn on **Allow from this source**, then go back.
4. **Install:** tap **Install**. If Play Protect shows a warning, tap **More details**, then **Install anyway**.
5. **Log in:** open NoLagSpace, log in with GoodID, then choose NoLagSpace from the list ([pictures](#logging-in)).
   Allow location access if you want to see your position on the map.

You can turn **Allow from this source** off again for your browser afterwards.

**Samsung says the installation is blocked?** Auto Blocker is probably on: **Settings → Security and privacy →
Auto Blocker**. Turn it off for the installation, then you can turn it back on.

**Updating:** the app tells you when there is a new version; tap **Update** (*Frissítés*). The first time, Android
asks you to allow NoLagSpace to install apps. You stay in control: Android asks before installing.

## No more freezing

| My own measurements (Dec 2026) | Official site | NoLagSpace (on a phone) |
|---|---|---|
| No-drone zones | on a phone, sometimes did not appear at all | about 3.5 s |
| After Start | about 85 s freeze (on a desktop) | no freeze |
| After Finish | about 51 s freeze (on a desktop) | no freeze |

I measured the freezes in one real flight each: the official site in desktop Chrome, NoLagSpace on a phone, so this
is not an exact comparison. Other devices may differ.

A new flight starts with your previous settings, and during the flight a notification shows how much time you have left.
A slider in the menu makes the fill of the airspaces lighter; their outlines stay just as strong.

## Is it safe?

It loads the same official site, only faster.

- It does not save your login details or send them anywhere. There is no server of its own, no tracking and
  no ads. It only looks for updates on GitHub.
- What you submit is sent by the official app, unchanged.
- It never hides a zone.
- If the official site changes, it turns off every fix and the original keeps running.
- The code is open, anyone can read it.

### Logging in

On the phone, approve the login in GoodID, then choose NoLagSpace from the list.

![Login in three steps: tap log in, approve it in GoodID, then choose NoLagSpace](docs/img/en/login-steps.png)

## Responsibility

Provided as is, without warranty. The checks before a flight are the pilot's responsibility (EU 2019/947).
If you are unsure, use the official app. MyDroneSpace is operated by HungaroControl Zrt.; the names belong to
their owners. The repository contains only short fragments of the official code, which mark where the fixes go.
My own code is under the MIT licence (`LICENSE`, `NOTICE`).

<details>
<summary>For developers</summary>

### How it works

The Android app is a WebView that loads the official site. When the page requests its own `uav.bundle.js`
file, the app puts `core/mds-core.js` in front of it. This downloads the original bundle from the official
server, makes small text replacements (patches) in it, and runs it. The desktop userscript uses the same code.

- **All or nothing:** every patch matches exact text, with a checked number of matches. If even one does not
  match (the official site was updated), none are applied, the original runs, and a red bar says so. For an
  unknown version that still matches, a yellow bar is shown.
- **Zones:** no-drone zones are fetched with Firestore REST `runQuery` and a field mask, which leaves out
  several MB of conflict and message history. If this fails on the first load, the official Firestore code
  loads them instead. It checks for changes every minute, on returning to the
  app and when a new flight is started; the saved copy stays on the phone.
- **Submitting:** it does not rewrite the submitted data; everything goes through the official buttons and
  requests. It does one thing: it prefills the new flight form with your previous settings (without place and
  time), which you can see and change before submitting. The other fixes target loading, rendering and timing bugs.
- **Login:** for GoodID's return link, an `activity-alias` is enabled as a browser only while you log in (for
  5 minutes at most). Every other link opens in your normal browser.
- **Updates:** the app checks `releases/latest/download/latest.json`, verifies the SHA-256 checksum of the APK,
  and hands it to Android's own installer.
- **Permissions:** location (only for the official site, in the foreground), notifications, package installation.

### Building

- Android: `bash android/build.sh` (needs the Android SDK and a JDK, no Gradle). Release: `RELEASE=1`, which
  turns off WebView debugging and creates `latest.json`.
- Desktop: `node userscript/build.mjs`, then add `dist/nolagspace.user.js` to Tampermonkey.

### When the official site is updated

Download the new bundle, check that every patch target is there with the expected number of matches, test on a
phone (zones, Start, Finish), then add the new release ID to `KNOWN_RELEASES`. Never put the R-SYS bundle or its
source map in the repository.

</details>

---

P.S. If the official app's team comes across this: I am happy to help, you could even hire me.
