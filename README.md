# NoLagSpace (nem hivatalos)

<p><img src="docs/img/flag-hu.svg" height="14" alt=""> <b>Magyar</b> | <a href="https://github.com/VssBence/NoLagSpace/blob/main/README.en.md"><img src="docs/img/flag-en.svg" height="14" alt=""> English</a><br>
<b>Android</b> | <a href="https://github.com/VssBence/NoLagSpace/tree/ios">iPhone</a></p>

Nálam telefonon a hivatalos drónbejelentő oldal sokszor nagyon lassú volt, ezért csináltam magamnak egy
gyorsabb változatot, és megosztom azokkal, akik szabályosan szeretnének drónozni.

**[Letöltés (APK)](https://github.com/VssBence/NoLagSpace/releases/latest/download/NoLagSpace.apk)**
(Android 7 vagy újabb). Még korai béta. [Így telepítsd](#telepítés)

![A térkép a zónákkal, a NoLagSpace menü és a mért gyorsulás](docs/img/showcase.png)

> Nem hivatalos, semmi köze a HungaroControlhoz és az R-SYS-hez. A repülést ugyanúgy a hivatalos rendszerben
> jelented be. A NoLagSpace nem mondja meg, hol szabad repülni: a légteret neked kell ellenőrizned.

## Telepítés

Kb. 2 perc. A gombok neve telefononként kicsit eltérhet.

1. **Letöltés:** nyisd meg ezt az oldalt a telefonodon, és koppints a
   [Letöltés (APK)](https://github.com/VssBence/NoLagSpace/releases/latest/download/NoLagSpace.apk) linkre. Ha a
   böngésző a fájltípus miatt figyelmeztet, válaszd a letöltést. Csak erről a GitHub-oldalról töltsd le.
2. **A fájl megnyitása:** koppints a letöltés értesítésére, vagy keresd meg a `NoLagSpace.apk` fájlt a
   Letöltések mappában.
3. **A telepítés engedélyezése:** első alkalommal az Android szól, hogy a böngésző nem telepíthet ismeretlen
   appokat. Koppints a **Beállítások** gombra, kapcsold be az **Engedélyezés ebből a forrásból** lehetőséget,
   majd lépj vissza.
4. **Telepítés:** koppints a **Telepítés** gombra. Ha a Play Protect figyelmeztet, koppints a **További
   részletek**, majd a **Telepítés mégis** gombra.
5. **Belépés:** nyisd meg a NoLagSpace-t, lépj be GoodID-vel, majd a listából válaszd a NoLagSpace-t
   ([képekkel](#belépés)). Ha látni szeretnéd a helyzetedet a térképen, engedélyezd a helymeghatározást.

Utána a böngészőnél az **Engedélyezés ebből a forrásból** kapcsolót nyugodtan kikapcsolhatod.

**A Samsung letiltotta a telepítést?** Valószínűleg be van kapcsolva az automatikus blokkoló (Auto Blocker):
**Beállítások → Biztonság és adatvédelem → Automatikus blokkoló**. A telepítés idejére kapcsold ki, utána
visszakapcsolhatod.

**Frissítés:** az alkalmazás szól, ha van új verzió, ekkor koppints a **Frissítés** gombra. Első alkalommal az
Android kéri, hogy engedélyezd a NoLagSpace-nek az appok telepítését. Telepítés előtt mindig megkérdez.

## Nem akad

| Saját mérés (2026. dec.) | Hivatalos oldal | NoLagSpace (telefonon) |
|---|---|---|
| Tiltott zónák | telefonon volt, hogy meg sem jelentek | kb. 3,5 mp |
| Start után | kb. 85 mp fagyás (asztali gépen) | nincs akadás |
| Befejezés után | kb. 51 mp fagyás (asztali gépen) | nincs akadás |

A fagyásokat egy-egy valódi repülésnél mértem, a hivatalos oldalon asztali Chrome-ban, a NoLagSpace-ben
telefonon, ezért ez nem pontos összehasonlítás. Más eszközön eltérhet.

Az új repülés az előző beállításaiddal indul, és repülés közben értesítés mutatja, mennyi időd van még.
A légterek kitöltését a menüben csúszkával halványíthatod, a körvonaluk ilyenkor is ugyanolyan erős marad.

## Biztonságos?

Ugyanazt a hivatalos oldalt tölti be, csak gyorsabban.

- Belépési adatot nem ment el és nem küld sehova. Nincs saját szerver, követés vagy reklám, frissítést
  csak a GitHubon keres.
- Amit beküldesz, azt a hivatalos alkalmazás küldi el, változtatás nélkül.
- Zónát soha nem rejt el.
- Ha a hivatalos oldal megváltozik, minden javítást kikapcsol, és az eredeti fut tovább.
- A kód nyílt, bárki megnézheti.

### Belépés

A telefonon a GoodID-ben jóváhagyod a belépést, aztán a listából a NoLagSpace-t választod.

![Belépés három lépésben: koppints a belépésre, hagyd jóvá a GoodID-ben, majd válaszd a NoLagSpace-t](docs/img/login-steps.png)

## Felelősség

Úgy adom, ahogy van, garancia nélkül. A repülés előtti ellenőrzés a pilóta felelőssége (EU 2019/947).
Ha bizonytalan vagy, használd a hivatalos alkalmazást. A MyDroneSpace-t a HungaroControl Zrt. üzemelteti,
a nevek a tulajdonosaikéi. A tárolóban a hivatalos kódból csak rövid részletek vannak, amelyek a javítások
helyét jelölik. A saját kód MIT licencű (`LICENSE`, `NOTICE`).

<details>
<summary>Fejlesztőknek</summary>

### Hogyan működik

Az Android-alkalmazás egy WebView, ami a hivatalos oldalt tölti be. Amikor az oldal a saját
`uav.bundle.js` fájlját kérné, az alkalmazás elé teszi a `core/mds-core.js`-t. Ez letölti az eredeti
bundle-t a hivatalos szerverről, kis szöveges cseréket (patch-eket) hajt végre rajta, és úgy futtatja.
Az asztali userscript ugyanezt a kódot használja.

- **Mindent vagy semmit:** minden patch pontos szövegre illeszt, ellenőrzött darabszámmal. Ha egy is
  nem illeszkedik (a hivatalos oldal frissült), egyik sem kerül be, az eredeti fut, és piros sáv jelzi.
  Ismeretlen, de illeszkedő változatnál sárga sáv jelez.
- **Zónák:** a tiltott zónákat a Firestore REST `runQuery`-vel kéri le, mezőszűréssel (field mask),
  így kimarad a több MB-os ütközés- és üzenetelőzmény. Ha ez az első betöltésnél hibát ad, a hivatalos
  Firestore-kód tölt helyette. A változásokat percenként, visszatéréskor és új
  repülés megadásakor nézi, a mentett másolat a telefonon marad.
- **Beküldés:** a beküldött adatot nem írja át, minden a hivatalos gombokon és kéréseken megy. Egyetlen
  dolgot tesz: az új repülés űrlapját előre kitölti az előző beállításokkal (hely és idő nélkül), amit
  beküldés előtt látsz és átírhatsz. A többi javítás a betöltést, a renderelést és az időzítési hibákat célozza.
- **Belépés:** a GoodID visszatérő linkjéhez egy `activity-alias` csak a belépés idejére (legfeljebb
  5 percre) kapcsol be böngészőként. Minden más link a rendes böngészőben nyílik.
- **Frissítés:** az alkalmazás a `releases/latest/download/latest.json`-t nézi, az APK SHA-256
  összegét ellenőrzi, és az Android saját telepítőjének adja át.
- **Engedélyek:** helymeghatározás (csak a hivatalos oldalnak, előtérben), értesítés, csomagtelepítés.

### Fordítás

- Android: `bash android/build.sh` (Android SDK és JDK kell, Gradle nem). Kiadás: `RELEASE=1`, ez
  kikapcsolja a WebView-hibakeresést, és elkészíti a `latest.json`-t.
- Asztali: `node userscript/build.mjs`, majd a `dist/nolagspace.user.js` mehet Tampermonkeyba.

### Ha frissül a hivatalos oldal

Töltsd le az új bundle-t, nézd meg, hogy minden patch célpontja megvan-e a várt darabszámmal, teszteld
telefonon (zónák, Start, Befejezés), aztán add hozzá az új kiadás azonosítóját a `KNOWN_RELEASES`-hez.
Az R-SYS bundle-jét és a forrástérképét soha ne tedd a tárolóba.

</details>

---

U.i.: ha a hivatalos alkalmazás csapata erre jár: szívesen segítek, akár fel is vehettek.
