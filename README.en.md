# NoLagSpace for iPhone (unofficial)

<p><a href="https://github.com/VssBence/NoLagSpace/tree/ios"><img src="docs/img/flag-hu.svg" height="14" alt=""> Magyar</a> | <img src="docs/img/flag-en.svg" height="14" alt=""> <b>English</b><br>
<a href="https://github.com/VssBence/NoLagSpace/blob/main/README.en.md">Android</a> | <b>iPhone</b></p>

This is the iPhone version of NoLagSpace. It loads the official Hungarian drone flight notification site with the
same fixes as the Android app: no-drone zones load quickly, and it does not freeze at Start and Finish. You set it
up once, in about 5 minutes, and then start it from an icon on your Home Screen.

> Unofficial, not affiliated with HungaroControl or R-SYS. You still submit your flight in the official
> system. NoLagSpace does not tell you where you may fly: checking the airspace is up to you.

*NoLagSpace's own menu, setup page and messages are in Hungarian. The text in the pictures was translated for this
guide, so the wording on your phone may differ a little. Where you need a Hungarian button, its original name is
given in brackets.*

<p><img src="docs/img/ios/en/map.jpg" width="260" alt="The map with the no-drone zones"> <img src="docs/img/ios/en/panel.jpg" width="260" alt="The NoLagSpace menu: 7/7 fixes on, 1039 zones"></p>

## What you need

- an iPhone with Safari (I tested it on iOS 27)
- the free **Userscripts** app from the App Store
- about 5 minutes

You do not have to pay for anything. Your usual Apple Account is enough for the App Store; no paid developer
membership is needed.

## Installation

### 1. Install Userscripts

Download the **Userscripts** app from the App Store (developer: Justin Wasack). It is free and open source.

[Userscripts on the App Store](https://apps.apple.com/app/userscripts/id1463298887)

You do not even have to open the app, it just has to be installed.

<p><img src="docs/img/ios/en/appstore.jpg" width="260" alt="Userscripts on the App Store"></p>

### 2. Turn on the extension in Safari

Go to **Settings → Apps → Safari → Extensions → Userscripts**, and turn on **Allow Extension**.
(On older iOS versions: Settings → Safari → Extensions.)

<p><img src="docs/img/ios/en/apps.jpg" width="200" alt="Settings, Apps: Safari"> <img src="docs/img/ios/en/safari-settings.jpg" width="200" alt="Safari: Extensions"> <img src="docs/img/ios/en/extensions.jpg" width="200" alt="Extensions: Userscripts"> <img src="docs/img/ios/en/extension-page.jpg" width="200" alt="Userscripts: Allow Extension"></p>

### 3. Log in with GoodID in Safari (once)

Before you install NoLagSpace, log in to the official site once in Safari. Safari then remembers the login, and
NoLagSpace starts already logged in.

The catch: after you approve the login, the GoodID app sends you back to the iPhone's **default browser**. If that
is Chrome (or another browser), the login finishes there and Safari does not get it. GoodID's own browser setting
**does not help** with this; you have to change the iPhone's main setting.

1. **Settings → Apps → Default Apps → Browser App → Safari**
2. Open **https://app.mydronespace.hu** in Safari, and log in with GoodID.
3. Once you are in, you **can change the default browser back**. The login stays.

If Safari is already your default browser, just log in.

<p><img src="docs/img/ios/en/default-apps.jpg" width="260" alt="Default Apps: Browser App"> <img src="docs/img/ios/en/default-browser.jpg" width="260" alt="Choose Safari here"></p>

### 4. Install the NoLagSpace script

Open this link in Safari:

**https://raw.githubusercontent.com/VssBence/NoLagSpace/ios/ios/nolagspace-ios.user.js**
(short link: `is.gd/hBKo8B`)

In Safari's address bar, tap the **puzzle** (or **aA**) icon, and choose **Userscripts**.

Safari asks twice whether Userscripts may access the page. Choose the **always** option both times
(not "for One Day"):

<p><img src="docs/img/ios/en/allow-1.jpg" width="200" alt="Always Allow"> <img src="docs/img/ios/en/allow-2.jpg" width="200" alt="Always Allow on This Website"></p>

The Userscripts window then shows **Userscript Installed**. If you only see an **Install** button, tap it.

<p><img src="docs/img/ios/en/script-installed.jpg" width="200" alt="Userscript Installed"></p>

Install only this one script. The NoLagSpace script made for desktop computers is not needed on iPhone, and would
clash with this one.

### 5. Add the icon to the Home Screen

Open the setup page in **Safari**:

**https://vssbence.github.io/NoLagSpace/ios/#beallitas**
(short link: `is.gd/b6930Y`)

A page titled "NoLagSpace iPhone-ra" (NoLagSpace for iPhone) opens, with the green icon.

If you opened the link inside Facebook or Messenger, the page asks you to open it in Safari: tap the
**Open in Safari** (*Megnyitás Safariban*) button. (The "open in external browser" option in the app's own menu
opens your default browser, which may be Chrome, so use the button.)

<p><img src="docs/img/ios/en/setup-page.jpg" width="230" alt="The setup page"></p>

Here:

1. Tap the **Share** button.
2. Choose **Add to Home Screen** (if you do not see it, scroll down in the menu).
3. Turn **Open as Web App** **off**. This is important, see below.
4. Tap **Add**.

<p><img src="docs/img/ios/en/add-home.jpg" width="260" alt="Add to Home Screen, with the web app switch turned off"></p>

### 6. First start

Tap the **NoLagSpace** icon on the Home Screen.

- If Safari is your default browser, NoLagSpace starts right away.
- If it is Chrome (or another browser), the icon opens there and shows a **Start in Safari** (*Indítás Safariban*)
  button. Tap it, and NoLagSpace starts in Safari. NoLagSpace can only run in Safari, which is why this one tap is
  needed.

<p><img src="docs/img/ios/en/chrome-start.jpg" width="230" alt="The Start in Safari button in Chrome"></p>

During the first few starts, Safari asks several times whether you allow Userscripts on `app.mydronespace.hu`.
Choose **Always Allow on This Website**. If you allow it for one day only, from the next day the icon will just
show a page of text.

### 7. Done

From now on, start it from the **NoLagSpace** icon on the Home Screen. The usual site opens, only faster, with the
NoLagSpace badge in the corner.

Why from the icon? NoLagSpace has to start **before** the official site loads, otherwise it is too late and the
original site runs. The icon starts it exactly this way. If you open the plain address, NoLagSpace does not run (a
yellow bar tells you). For the details, see "Why does it work this way?" below.

## If you have to log in again later

If you log out, or Safari forgets the login, repeat step 3 (set the default browser to Safari, log in, change it
back). After the login, NoLagSpace comes back by itself.

## If something does not work

**I only see a long text (a licence file).**
The Home Screen icon opens as a web app. In that case iOS does not run Safari extensions. Delete the icon and add
it again as in step 5, with **Open as Web App** turned off. You see the same text if Userscripts is turned off
(step 2), or if the permission for `app.mydronespace.hu` has expired: tap the puzzle (or aA) icon, then
Userscripts, and allow it again, this time with the **Always** option. NoLagSpace runs only in Safari: other
browsers (for example Brave) show this same text.

**I have to log in again in a private tab.**
Safari keeps private tabs separate, and the login is not remembered there. Use NoLagSpace in a normal tab.

**"This tab is no longer active" (*Ez a lap már nem aktív*).**
Every start opens a new Safari tab. When a newer NoLagSpace starts, the old tabs stop, so that no outdated copy
keeps running in the background. An old tab stops only when you return to it, and if a request is still running in
it (for example Start), it waits until that finishes. You can safely close these tabs. It is even more convenient if Safari
closes old tabs by itself: **Settings → Apps → Safari → Close Tabs → After One Day**.

**"Location failed" (*Helymeghatározás sikertelen*).**
The iPhone does not give websites your location. **Settings → Privacy & Security → Location Services →
Safari Websites** → "While Using the App".

<p><img src="docs/img/ios/en/location.jpg" width="260" alt="Safari Websites: While Using the App"></p>

**Yellow bar: "NoLagSpace is not running on this page" (*A NoLagSpace nem fut ezen az oldalon*).**
The plain address is open, where the official site runs without the fixes. This also happens if you reload the page
by pulling down or with the reload button. Tap the **Open with NoLagSpace** (*Megnyitás NoLagSpace-szel*) button, or
start it from the Home Screen icon.

**Yellow bar: "NoLagSpace could not start this time" (*A NoLagSpace most nem tudott elindulni*).**
The start failed (for example, there was no internet), so the original site opened. You can use it as usual; start
NoLagSpace again later from the icon.

**Red bar: the fixes are turned off (*a javítások KIKAPCSOLVA*).**
The official site was updated, and the fixes do not fit it. The original site then runs without changes, and you
can use it as usual. I will release an update as soon as I can.

**Yellow bar: "we have not tested this version yet" (*ezt a verziót még nem teszteltük*).**
The official site was updated and the fixes still fit, but I have not tried it yet. It is usually fine.

## Updating and removing

**There are no automatic updates.** A new version is installed only if you update it yourself: open the
Userscripts menu in Safari (puzzle or aA icon → **Userscripts**), and tap the update there. Userscripts then
downloads the new version from GitHub. You can check what changed beforehand: every version is public here on
GitHub. While in use, NoLagSpace only communicates with the official site and its database (Google Firestore).

To remove it, delete the script in the Userscripts app, and the icon from the Home Screen. If you do not need the
Userscripts app for anything else, you can delete that too.

## Why does it work this way?

The Android version is a normal app. I could not do the same for iPhone, for these reasons:

- **Why not an App Store app?** Distributing an iPhone app (App Store or TestFlight) requires an Apple developer
  membership for 99 dollars a year. I did not want that, and an unofficial app would probably not pass Apple's
  review anyway. The enterprise "trusted developer" installation is only allowed for a company's own employees.
- **Why is a website not enough?** A page on another address cannot change the official site (the browser does not
  allow it), and the GoodID login also returns only to the official address.
- **Why Userscripts?** A Safari extension can run inside the official site. Userscripts is free, open source, and
  available on the App Store.
- **Why is there a strange licence file address behind the icon?** The fixes have to start *before* the official
  app, but Safari starts extensions only after the page has loaded, when it is too late. So the icon opens a plain
  text file of the official site, where nothing runs. From there, NoLagSpace loads the usual site and starts the
  official app with the fixes already in place. All of this stays on `app.mydronespace.hu`.
- **Why does the icon point to a GitHub page?** If the icon pointed directly to the launcher and your default
  browser is Chrome, it would open in Chrome, where NoLagSpace does not run. The small GitHub page goes straight on
  in Safari, and from other browsers hands over to Safari with a button. The button is needed because a browser may
  open another app only after a tap. This page also provides NoLagSpace's own icon and name (not the official logo).
- **Why does the web app switch have to be off?** As a web app, iOS does not run Safari extensions.

What the iPhone version lacks compared to Android: the notification during the flight with the "Finish" button, the
loading screen, and updating inside the app.

## Is it safe?

- It does not save your login details or send them anywhere. There is no server of its own, no tracking and no ads.
- The icon opens the small page on GitHub (`vssbence.github.io`), so GitHub can see that the page was opened, as
  with any website. It gets no data, and there is no tracking code on it.
- What you submit is sent by the official app, unchanged.
- It never hides a zone.
- If the official site changes, it turns off every fix and the original keeps running.
- **The code is readable:** what you install is exactly this file:
  [`ios/nolagspace-ios.user.js`](ios/nolagspace-ios.user.js). It starts with a description of what it does, followed
  by the launcher, and then the same code that runs in the Android app.

## Responsibility

Provided as is, without warranty. The checks before a flight are the pilot's responsibility (EU 2019/947).
If you are unsure, use the official app. MyDroneSpace is operated by HungaroControl Zrt.; the names belong to
their owners. My own code is under the MIT licence (`LICENSE`, `NOTICE`).

<details>
<summary>For developers</summary>

- The script is built with `node userscript/build.mjs`: `userscript/ios-loader.js` (launcher, yellow bar, return
  after login) + `core/mds-core.js`.
- The setup page and the icon are in the `docs/ios/` folder (GitHub Pages, from the `docs` folder of the `ios` branch).
- The launcher fetches the `/` page, puts the `__mdsBoot(url)` call in place of
  `<script src="/assets/uav.bundle.js…" defer>`, and writes the page out with `document.write`. From there the core
  works the same way as on Android (all-or-nothing patches, REST zone loading).
- `@updateURL` points to the file on the `ios` branch. Userscripts updates when `@version` grows: this is the core
  version plus an iPhone sub-version (`IOS_REVISION` in `build.mjs`), which has to be increased for every iPhone
  release.

</details>
