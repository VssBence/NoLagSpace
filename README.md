# NoLagSpace (nem hivatalos)

Nagyon zavart, hogy a hivatalos drónbejelentő oldal nekem telefonon gyakorlatilag használhatatlan volt: percekig
töltött, a tiltott zónák meg sem jelentek, a Start után pedig lefagyott a képernyő. Ezért megcsináltam
magamnak egy használható változatot, és gondoltam, megosztom azokkal, akik szabályosan szeretnének
drónozni.

Két dologra figyeltem közben: ne akadjon, és ne kelljen aggódni miatta. A NoLagSpace ugyanazt a
hivatalos oldalt tölti be, amit a böngésződ is, csak kijavít benne néhány hibát.

> Nem hivatalos projekt, semmi köze a HungaroControlhoz és az R-SYS-hez. A repülést ugyanúgy a hivatalos
> rendszeren keresztül jelented be, ugyanazokkal az adatokkal. A NoLagSpace nem mondja meg, hol szabad
> repülni: a légteret neked kell ellenőrizned a hivatalos forrásokból.

## Nem akad

Valós repüléseknél, telefonon mérve:

| | Hivatalos webalkalmazás | NoLagSpace |
|---|---|---|
| Tiltott zónák a térképen | előfordult, hogy meg sem jelentek | kb. 3,5 mp az indítás után |
| Letöltött zónaadat | kb. 45 MB | 1,7 MB, utána csak a változások |
| Start után | kb. 85 mp-re lefagyott a képernyő | nincs akadás |
| Befejezés után | kb. 51 mp-re lefagyott | nincs akadás |

Honnan jön a különbség? A zónákkal együtt eddig letöltődött minden olyan repülés előzménye is, amelyik
valaha érintette őket. Ez az adat 97%-a, a térképhez viszont nem kell. A NoLagSpace csak azt tölti le,
ami a térképhez kell, és eltárol egy másolatot a telefonon, így a következő indításnál a zónák azonnal
látszanak, utána pedig csak a változásokat kéri le.

Néhány hibát is javít. Telefonon egy időzítési hiba miatt a tiltott zónák csendben eltűnhettek a
térképről, ezt kijavítja. A kék pont (a helyzeted) pár másodperc alatt megjelenik, nem fél perc után.
Nem nagyítódik el véletlenül az egész oldal, ha a térkép mellé csípsz. Az új repülés pedig az előző
beállításaiddal indul: drón, kategória, cél, magasság, időtartam. A helyet és az időt soha nem veszi át.

Repülés közben az értesítésben látod a drónt, a repülés azonosítóját, a hátralévő időt és egy
folyamatjelzőt. Két perccel a vége előtt rezeg, és onnan egy koppintással be is fejezheted. Ha a
szerver lassan válaszol, kis felirat jelzi, hogy az alkalmazás működik, csak várni kell.

## Biztonságos?

Igen. Minden a telefonodon marad, és az alkalmazás csak azt csinálja, amit a hivatalos oldal is: ugyanazokkal
a szerverekkel beszél (a hivatalossal és a Google Firestore-ral, ahol a zónák vannak). Egyedül a
frissítések miatt néz rá a GitHubra. Nincs mögötte külön szerver, és nincs benne követés, statisztika
vagy reklám.

- A hivatalos GoodID-oldalon lépsz be, a NoLagSpace a jelszavadat nem látja és nem tárolja. Telefonon QR-kód nélkül is megy: a GoodID alkalmazásban jóváhagyod, aztán a felajánlott
  böngészők közül a NoLagSpace-t választod. Az alkalmazás csak a belépés idejére (legfeljebb 5 percre)
  jelenik meg ebben a listában, máskor semmilyen linket nem kap meg. Ha véletlenül a Chrome-ot
  választod, ott hibaoldal jön fel: ilyenkor csak lépj be újra a NoLagSpace-ben.

  ![Belépés három lépésben: koppints a belépésre, hagyd jóvá a GoodID-ben, majd válaszd a NoLagSpace-t](docs/img/login-steps.png)

- Amit beküldesz, azt a hivatalos alkalmazás küldi el, a saját gombjával. A NoLagSpace
  nem ír bele, és nem küld semmit a nevedben. A Befejezés előtt rákérdez, hogy biztosan befejezed-e;
  ez a panelen kikapcsolható.
- Zónát soha nem rejt el és nem szűr ki, csak gyorsabban tölti be a hivatalos adatot. A
  változásokat kétpercenként ellenőrzi, így egy frissen kiadott zóna legfeljebb ennyi késéssel jelenhet
  meg. A jobb felső jelvény mutatja, mikor nézett utoljára. Ha piros, az adat 10 percnél régebbi.
- Ha a hivatalos alkalmazás megváltozik, és a javítások nem illeszkednek pontosan,
  a NoLagSpace mindet kikapcsolja. Ilyenkor az eredeti alkalmazás fut változtatás nélkül, és piros
  sáv jelzi. Félig javított változat soha nem fut.
- A telefonon a zónák mentett másolata és az előző repülésed beállításai maradnak meg, máshová nem kerülnek.
- Három engedélyt kér: helymeghatározást (csak a hivatalos oldal kapja meg, a háttérben nem fut),
  értesítést a repülés idejére, és frissítés telepítését. Ez utóbbit az Android egyszer megkérdezi,
  és minden telepítés előtt jóvá kell hagynod. A letöltött frissítést SHA-256 ellenőrzőösszeg alapján ellenőrzi.
- A forráskód nyílt: minden, amit a NoLagSpace a hivatalos oldalhoz hozzátesz, ebben a tárolóban van.

## Telepítés

Az APK-t a [Releases](../../releases/latest) oldalról töltheted le (`NoLagSpace-<verzió>.apk`).
Telepítéskor az Android megkérdezi, engedélyezed-e az ismeretlen forrásból származó alkalmazásokat a
böngésződnek, ezt egyszer jóvá kell hagyni. Utána az alkalmazás magától szól, ha újabb változat jön ki.
Még korai béta, úgyhogy ha valami furcsa, nézd meg a hivatalos oldalon is.

Saját fordításhoz Android SDK és JDK kell: `bash android/build.sh`

Asztali böngészőben is használható: `node userscript/build.mjs`, majd a `dist/nolagspace.user.js`
fájlt telepítsd Tampermonkeyba.

## Felelősség

Az alkalmazást úgy adom, ahogy van, garancia nélkül. A repülés előtti ellenőrzés, a légtér és a zónák
megnézése a pilóta felelőssége (EU 2019/947). Ha bizonytalan vagy, használd a hivatalos alkalmazást.
A repüléseket kizárólag a hivatalos rendszer rögzíti.

A tárolóban a hivatalos alkalmazás kódjából csak rövid részletek vannak: ezek jelölik, hol kell a javítást
elvégezni. Magát az alkalmazást a telefonod tölti le a hivatalos szerverről. A MyDroneSpace-t a
HungaroControl Zrt. üzemelteti, a nevek a tulajdonosaikéi.

## Licenc

A NoLagSpace saját kódja MIT licencű (lásd `LICENSE`). A hivatalos alkalmazás kódjára ez nem vonatkozik,
részletek a `NOTICE` fájlban.

## Felépítés

- `core/mds-core.js`: a javítások és a biztonsági zár, mindkét változat ezt használja.
- `android/`: az Android-alkalmazás, amely a hivatalos oldalt tölti be a javításokkal.
- `userscript/`: asztali változat ugyanabból a kódból.
