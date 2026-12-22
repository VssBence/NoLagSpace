# NoLagSpace iPhone-ra (nem hivatalos)

<p><img src="docs/img/flag-hu.svg" height="14" alt=""> <b>Magyar</b> | <a href="https://github.com/VssBence/NoLagSpace/blob/ios/README.en.md"><img src="docs/img/flag-en.svg" height="14" alt=""> English</a><br>
<a href="https://github.com/VssBence/NoLagSpace">Android</a> | <b>iPhone</b></p>

Ez a NoLagSpace iPhone-os változata. Ugyanazokkal a javításokkal tölti be a hivatalos drónbejelentő
oldalt, mint az androidos alkalmazás: gyorsan jönnek a tiltott zónák, és nem fagy le Startnál és
Befejezésnél. Egyszer kell beállítani, kb. 5 perc, utána egy ikonról indul a Főképernyőn.

> Nem hivatalos, semmi köze a HungaroControlhoz és az R-SYS-hez. A repülést ugyanúgy a hivatalos rendszerben
> jelented be. A NoLagSpace nem mondja meg, hol szabad repülni: a légteret neked kell ellenőrizned.

<p><img src="docs/img/ios/map.jpg" width="260" alt="A térkép a tiltott zónákkal"> <img src="docs/img/ios/panel.jpg" width="260" alt="A NoLagSpace menü: 7/7 javítás bekapcsolva, 1039 zóna"></p>

## Mi kell hozzá

- iPhone, Safarival (iOS 27-en teszteltem)
- az ingyenes **Userscripts** app az App Store-ból
- kb. 5 perc

Fizetni semmit nem kell. Az App Store-hoz a szokásos Apple-fiókod elég, fizetős fejlesztői előfizetés nem kell.

## Telepítés

### 1. Userscripts telepítése

Töltsd le az App Store-ból a **Userscripts** appot (fejlesztő: Justin Wasack). Ingyenes és nyílt forrású.

[Userscripts az App Store-ban](https://apps.apple.com/app/userscripts/id1463298887)

Az appot meg sem kell nyitnod, elég, ha fent van.

<p><img src="docs/img/ios/appstore.jpg" width="260" alt="A Userscripts az App Store-ban"></p>

### 2. A bővítmény bekapcsolása a Safariban

**Beállítások → Appok → Safari → Bővítmények → Userscripts**, és kapcsold be a **Bővítmény
engedélyezése** kapcsolót. (Régebbi iOS-en: Beállítások → Safari → Bővítmények.)

<p><img src="docs/img/ios/apps.jpg" width="200" alt="Beállítások, Appok: Safari"> <img src="docs/img/ios/safari-settings.jpg" width="200" alt="Safari: Bővítmények"> <img src="docs/img/ios/extensions.jpg" width="200" alt="Bővítmények: Userscripts"> <img src="docs/img/ios/extension-page.jpg" width="200" alt="Userscripts: Bővítmény engedélyezése"></p>

### 3. Belépés Safariban GoodID-vel (egyszer kell)

Mielőtt a NoLagSpace-t telepíted, jelentkezz be egyszer Safariban a hivatalos oldalra. Utána a Safari
megjegyzi a belépést, és a NoLagSpace már bejelentkezve indul.

A buktató: a GoodID app a jóváhagyás után az iPhone **alapértelmezett böngészőjébe** dob vissza. Ha ez
nálad a Chrome (vagy más böngésző), a belépés ott fejeződik be, és a Safari nem kapja meg. A GoodID
saját böngészőbeállítása ezen **nem segít**, az iPhone fő beállításában kell átállítani.

1. **Beállítások → Appok → Alapértelmezett appok → Böngésző app → Safari**
2. Nyisd meg Safariban az **https://app.mydronespace.hu** oldalt, és jelentkezz be GoodID-vel.
3. Ha bent vagy, az alapértelmezett böngészőt **visszaállíthatod** a régire. A belépés megmarad.

Ha nálad eleve a Safari az alapértelmezett böngésző, csak jelentkezz be.

<p><img src="docs/img/ios/default-apps.jpg" width="260" alt="Alapértelmezett appok: Böngészőapp"> <img src="docs/img/ios/default-browser.jpg" width="260" alt="Itt válaszd a Safarit"></p>

### 4. A NoLagSpace szkript telepítése

Nyisd meg Safariban ezt a linket:

**https://raw.githubusercontent.com/VssBence/NoLagSpace/ios/ios/nolagspace-ios.user.js**
(röviden: `is.gd/hBKo8B`)

A Safari címsorában koppints a **puzzle** (vagy **aA**) ikonra, és válaszd a **Userscripts**-et.

A Safari közben kétszer is megkérdezi, hozzáférhet-e a Userscripts az oldalhoz. Mindkétszer a
**mindig** lehetőséget válaszd (nem az „egy napig”-ot):

<p><img src="docs/img/ios/allow-1.jpg" width="200" alt="Engedélyezés mindig"> <img src="docs/img/ios/allow-2.jpg" width="200" alt="Engedélyezés mindig ezen a webhelyen"></p>

Ezután a Userscripts ablakában megjelenik: **Userscript Installed**. Ha csak egy **Install** gomb
látszik, koppints rá.

<p><img src="docs/img/ios/script-installed.jpg" width="200" alt="Userscript Installed"></p>

Csak ezt az egy szkriptet telepítsd. Az asztali gépre szánt NoLagSpace szkript iPhone-on nem kell,
és összeakadna ezzel.

### 5. Ikon a Főképernyőre

Nyisd meg **Safariban** a beállító oldalt:

**https://vssbence.github.io/NoLagSpace/ios/#beallitas**
(röviden: `is.gd/b6930Y`)

Egy „NoLagSpace iPhone-ra” oldal jön fel a zöld ikonnal.

Ha a linket a Facebookban vagy a Messengerben nyitottad meg, az oldal szól, hogy nyisd meg Safariban:
koppints a **Megnyitás Safariban** gombra. (Az app saját menüjében a „Megnyitás külső böngészőben” az
alapértelmezett böngészőt nyitja meg, ami lehet a Chrome is, ezért a gombot használd.)

<p><img src="docs/img/ios/setup-page.jpg" width="230" alt="A beállító oldal"></p>

Itt:

1. Koppints a **Megosztás** gombra.
2. Válaszd a **Főképernyőhöz adás** lehetőséget (ha nem látod, görgess lejjebb a menüben).
3. A **Megnyitás webappként** kapcsolót kapcsold **ki**. Ez fontos, lásd lent.
4. Koppints a **Hozzáadás** gombra.

<p><img src="docs/img/ios/add-home.jpg" width="260" alt="Főképernyőhöz adás, a webapp-kapcsoló kikapcsolva"></p>

### 6. Első indítás

Koppints a Főképernyő **NoLagSpace** ikonjára.

- Ha a Safari az alapértelmezett böngésződ, a NoLagSpace egyből elindul.
- Ha a Chrome (vagy más), az ikon abban nyílik meg, és egy **Indítás Safariban** gombot mutat. Koppints
  rá, és a NoLagSpace Safariban indul. A NoLagSpace csak Safariban tud futni, ezért kell ez az egy koppintás.

<p><img src="docs/img/ios/chrome-start.jpg" width="230" alt="Indítás Safariban gomb Chrome-ban"></p>

Az első indításoknál a Safari többször is megkérdezi, hogy engedélyezed-e a Userscripts-et az
`app.mydronespace.hu` oldalon. Ilyenkor a **Mindig engedélyezés ezen a webhelyen** lehetőséget válaszd.
Ha csak egy napra engedélyezed, másnaptól az ikon csak egy szöveget fog mutatni.

### 7. Kész

Mostantól a Főképernyő **NoLagSpace** ikonjáról indítsd. A megszokott oldal jön be, de gyorsabban,
és a sarokban ott a NoLagSpace jelvény.

Miért az ikonról? A NoLagSpace-nek a hivatalos oldal betöltése **előtt** kell elindulnia, különben már
késő, és az eredeti oldal fut. Az ikon pontosan így indítja. Ha a sima címet nyitod meg, a NoLagSpace
nem fut (ezt egy sárga sáv jelzi). A részletek lent, a „Miért így?” résznél.


## Ha később újra be kell jelentkezned

Ha kijelentkezel, vagy a Safari elfelejti a belépést, csináld meg újra a 3. lépést (alapértelmezett
böngésző Safarira, belépés, visszaállítás). A belépés után a NoLagSpace magától visszaáll.

## Ha valami nem megy

**Csak egy hosszú szöveget látok (licencfájl).**
A Főképernyő ikonja webappként nyílik. Ilyenkor az iOS nem futtatja a Safari-bővítményeket. Töröld
az ikont, és add hozzá újra az 5. lépés szerint, kikapcsolt **Megnyitás webappként** kapcsolóval.
Ugyanezt látod akkor is, ha a Userscripts ki van kapcsolva (2. lépés), vagy ha az `app.mydronespace.hu`
engedélye lejárt: koppints a puzzle (vagy aA) ikonra, majd a Userscripts-re, és engedélyezd újra,
ezúttal a **Mindig** lehetőséggel. A NoLagSpace csak a Safariban fut: más böngészőben (például
Brave) ugyanez a szöveg jelenik meg.

**Privát lapon újra be kell lépnem.**
A Safari a privát lapokat elkülöníti, ott a belépés nem marad meg. Használd a NoLagSpace-t sima lapon.

**„Ez a lap már nem aktív”.**
Minden indítás új Safari-lapot nyit. Ha újabb NoLagSpace indul, a régi lapok leállnak, hogy ne fusson
a háttérben egy elavult példány. Egy régi lap csak akkor áll le, amikor újra előveszed, és ha épp
fut rajta egy kérés (például Start), megvárja, amíg befejeződik. Ezeket a lapokat nyugodtan bezárhatod. Ha a Safari magától zárja be a
régi lapokat, még kényelmesebb: **Beállítások → Appok → Safari → Lapok bezárása → Egy nap után**.

**„Helymeghatározás sikertelen”.**
Az iPhone nem ad helyet a weboldalaknak. **Beállítások → Adatvédelem és biztonság → Helymeghatározás →
Safari webhelyek** → „Az app használata közben”.

<p><img src="docs/img/ios/location.jpg" width="260" alt="Safari-webhelyek: Az app használata közben"></p>

**Sárga sáv: „A NoLagSpace nem fut ezen az oldalon”.**
A sima cím van megnyitva, ott a hivatalos oldal fut, javítások nélkül. Ez történik akkor is, ha
lehúzással vagy a frissítés gombbal újratöltöd az oldalt. Koppints a **Megnyitás NoLagSpace-szel**
gombra, vagy indítsd a Főképernyő ikonjáról.

**Sárga sáv: „A NoLagSpace most nem tudott elindulni”.**
Az indítás nem sikerült (például nem volt net), ezért az eredeti oldal jött be. Ugyanúgy használhatod,
később indítsd újra az ikonról.

**Piros sáv: a javítások kikapcsolva.**
A hivatalos oldal frissült, és a javítások nem illenek rá. Ilyenkor az eredeti oldal fut változtatás
nélkül, ugyanúgy használhatod. Amint lehet, kiadok egy frissítést.

**Sárga sáv: „ezt a verziót még nem teszteltük”.**
A hivatalos oldal frissült, a javítások illeszkednek, de még nem próbáltam ki. Általában rendben van.

## Frissítés és eltávolítás

**Automatikus frissítés nincs.** Új verzió csak akkor kerül fel, ha te magad frissíted: a Safariban
nyisd meg a Userscripts menüt (puzzle vagy aA ikon → **Userscripts**), és ott koppints a frissítésre.
A Userscripts ilyenkor a GitHubról tölti le az új verziót. Előtte megnézheted, mi változott: minden
verzió nyilvános itt a GitHubon. Használat közben a NoLagSpace csak a hivatalos
oldallal és annak adatbázisával (Google Firestore) kommunikál.

Eltávolítás: töröld a szkriptet a Userscripts appban, és a Főképernyő ikonját. Ha már semmire nem
kell, a Userscripts appot is.

## Miért így?

Az androidos változat egy rendes alkalmazás. iPhone-ra ugyanezt nem tudtam megcsinálni, és ennek okai vannak:

- **Miért nem App Store-app?** Egy iPhone-app terjesztéséhez (App Store vagy TestFlight) évi 99 dolláros
  Apple fejlesztői előfizetés kell. Ezt nem akartam, és egy nem hivatalos app valószínűleg át sem menne az
  Apple ellenőrzésén. A céges „megbízható fejlesztő” telepítés csak egy cég saját dolgozóinak engedélyezett.
- **Miért nem elég egy weboldal?** Egy másik címen futó oldal nem nyúlhat bele a hivatalos oldalba
  (a böngésző nem engedi), és a GoodID-belépés is csak a hivatalos címre tér vissza.
- **Miért a Userscripts?** Egy Safari-bővítmény a hivatalos oldalon belül tud futni. A Userscripts ingyenes,
  nyílt forrású, és az App Store-ban van.
- **Miért egy furcsa licencfájl-cím az ikon mögött?** A javításoknak a hivatalos alkalmazás *előtt* kell
  elindulniuk, de a Safari a bővítményeket csak az oldal betöltése után indítja, amikor már késő. Ezért
  az ikon a hivatalos oldal egy sima szövegfájlját nyitja meg, ahol nem fut semmi. Onnan a NoLagSpace
  betölti a megszokott oldalt, és a hivatalos alkalmazást már a javításokkal indítja. Mindez az
  `app.mydronespace.hu`-n marad.
- **Miért mutat az ikon egy GitHubos oldalra?** Ha az ikon közvetlenül az indítóra mutatna, és az
  alapértelmezett böngésződ a Chrome, az ikon Chrome-ban nyílna meg, ahol a NoLagSpace nem fut. A kis
  GitHubos oldal Safariban egyből továbbvisz, más böngészőből pedig egy gombbal átadja a Safarinak. Gomb
  azért kell, mert a böngésző csak koppintásra nyithat meg egy másik appot. Ez az oldal adja a saját ikont
  és nevet is (nem a hivatalos logót).
- **Miért kell kikapcsolni a webapp-kapcsolót?** Webappként az iOS nem futtatja a Safari-bővítményeket.

Ami iPhone-on nincs meg az androidoshoz képest: a repülés közbeni értesítés a „Befejezés” gombbal, a
betöltőképernyő és az alkalmazáson belüli frissítés.

## Biztonságos?

- Belépési adatot nem ment el és nem küld sehova. Nincs saját szerver, követés vagy reklám.
- Az ikon a GitHubon lévő kis oldalt nyitja meg (`vssbence.github.io`), így a GitHub látja, hogy az oldalt
  megnyitották, mint bármely weboldalnál. Adatot nem kap, követőkód nincs rajta.
- Amit beküldesz, azt a hivatalos alkalmazás küldi el, változtatás nélkül.
- Zónát soha nem rejt el.
- Ha a hivatalos oldal megváltozik, minden javítást kikapcsol, és az eredeti fut tovább.
- **A kód olvasható:** amit telepítesz, az pontosan ez a fájl:
  [`ios/nolagspace-ios.user.js`](ios/nolagspace-ios.user.js). Az elején leírja, mit csinál, utána jön az
  indító, majd ugyanaz a kód, ami az androidos alkalmazásban fut.

## Felelősség

Úgy adom, ahogy van, garancia nélkül. A repülés előtti ellenőrzés a pilóta felelőssége (EU 2019/947).
Ha bizonytalan vagy, használd a hivatalos alkalmazást. A MyDroneSpace-t a HungaroControl Zrt. üzemelteti,
a nevek a tulajdonosaikéi. A saját kód MIT licencű (`LICENSE`, `NOTICE`).

<details>
<summary>Fejlesztőknek</summary>

- A szkript a `node userscript/build.mjs` paranccsal készül: `userscript/ios-loader.js` (indító, sárga sáv,
  belépés utáni visszatérés) + `core/mds-core.js`.
- A beállító oldal és az ikon a `docs/ios/` mappában van (GitHub Pages, az `ios` ág `docs` mappájából).
- Az indító a `/` oldalt kéri le, a `<script src="/assets/uav.bundle.js…" defer>` helyére a
  `__mdsBoot(url)` hívást teszi, és `document.write`-tal kiírja az oldalt. A core innen ugyanúgy dolgozik,
  mint Androidon (mindent vagy semmit patch-ek, REST zónabetöltés).
- Az `@updateURL` az `ios` ágon lévő fájlra mutat. A Userscripts akkor frissít, ha nő az `@version`:
  ez a core verziója, plusz egy iPhone-os alverzió (`IOS_REVISION` a `build.mjs`-ben), amit minden
  iPhone-os kiadásnál növelni kell.

</details>
