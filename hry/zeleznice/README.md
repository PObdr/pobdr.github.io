# Železnice – řízení provozu

Hra pro dispečery: řiďte provoz ve stanici na jednokolejné trati.

Hra běží na GitHub Pages bez sestavení (ES moduly). Lokálně ji spusťte přes webový server, ne přímo ze souboru.

## Start hry

V menu se vybírá stanice, denní doba, počasí a režim:

- Směna: asi 40 minut herního času; výchozí volba používá ručně napsaný jízdní řád stanice.
- Nekonečný provoz: jízdní řád se průběžně dogeneruje, hra běží do stisknutí Ukončit.
- Denní doba: noc, ranní špička (svitání), dopoledne, odpolední špička, večer (soumrak). Určuje hustotu
  provozu (v noci méně osobních a víc nákladních vlaků, ve špičce hustší křižování) i světlo.
- Počasí: jasno, déšť, sníh, mlha nebo náhodné. Je jen vizuální a dá se ve hře vypnout tlačítkem v záhlaví.
- Zvuky: hlasitost a vypínač jsou v záhlaví, jednotlivé skupiny zvuků se vypínají v menu.
- Tutoriál: krátký průvodce na malé stanici; nezapočítává se do úspěchů ani rekordů.

Herní čas běží desetinásobně (`GEO.timeScale`): při rychlosti 1× odpovídá herní minuta 6 sekundám.

Pauza (tlačítko ⏸ nebo klávesa Esc) zobrazí okno s aktuálními statistikami a tlačítky Pokračovat
(výchozí) a Ukončit směnu. Při pauze nelze nic stavět ani zavírat.

## Stanice

| Stanice | Popis |
| --- | --- |
| Lipová | lehčí, 3 koleje, přejezd na východním zhlaví |
| Středov | střední, 4 koleje, křižování osobních vlaků, 2 přejezdy |
| Uzlov | těžší, 5 kolejí, dvě křižování, 2 přejezdy |
| Brodec | křižovací výhybna, 4 koleje bez přejezdu, hustý provoz |
| Kutná Hora hl. n. | inspirováno skutečnou stanicí: 4 koleje bez přejezdu, couvání úvraťí na město a sever a vjezd ze severu jen přes kolej 4 |

Strany jsou označeny Z (západ, vlevo), V (východ, vpravo) a S (sever). Stejně se jmenují i přejezdy
(Přejezd Z a Přejezd V). Sloupec Směr v jízdním řádu ukazuje, odkud vlak přijede a kam pojede (např. Z-S).
Požadovaná kolej vlaku, který čeká před návěstidlem, je označená modrou čárkovanou čárou a tlačítkem.

Vlak, který má odjet opačným koncem koleje, než přijel (např. ze západu zpět na západ nebo ze západu na sever),
couvá: po zastavení se otočí a vyjede zpět.

## Struktura (MVC)

| Soubor | Role |
| --- | --- |
| `js/config.js` | Konstanty, typy vlaků a jejich rychlosti |
| `js/time.js` | Práce s herním časem |
| `js/daytime.js` | Denní doby, tma, hustota vlakového a silničního provozu podle hodiny |
| `js/geometry.js` | Geometrie kolejíště, nástupiště a trasy vlaků |
| `js/stations.js` | Data stanic a ručních jízdních řádů |
| `js/schedule.js` | Generátor jízdních řádů podle denní doby |
| `js/vehicles.js` | Silniční vozidla na přejezdech (vč. motorek a brzdových světel) |
| `js/traffic.js` | Silniční provoz podle hodiny, motorky ne v noci |
| `js/rolling-stock.js` | Vzhled lokomotiv, vozů a vagonů podle druhu vlaku |
| `js/model.js` | Model: pravidla provozu, zámky, přejezdy, rychlosti, body |
| `js/session.js` | Nekonečný provoz: průběžné generování a mazání vlaků |
| `js/signals.js` | Stav návěstidel, závor a vykřičníku u přejezdu odvozený z modelu |
| `js/timetable.js` | Obsah tabule jízdního řádu: směr, stavy a aktuální zpoždění |
| `js/flap.js` | Pragotron: znaky s lístky, které se překlápějí jeden po druhém |
| `js/board.js` | Tabule jízdního řádu (`TimetableBoard`): řádky, přidávání a odebírání podle času |
| `js/view.js` | Pohled: scéna (SVG), ovládací panel, pauza a výsledky |
| `js/labels.js` | Značky kolejí na schématu |
| `js/daylight.js` | Vrstva světla: tma, světla vlaků, aut, návěstidel a závor |
| `js/weather.js` | Vrstva počasí: déšť, sníh, mlha (animace v `css/extras.css`) |
| `js/audio.js` | Zvuky generované v prohlížeči (Web Audio) a jejich nastavení |
| `js/achievements.js` | Úspěchy a rekordy (ukládají se v prohlížeči) |
| `js/tutorial.js` | Tutoriálová stanice a kroky průvodce |
| `js/countdown.js` | Vrstva s odpočtem do odjezdu a rychlostí vlaků |
| `js/clock.js` | Nádražní hodiny |
| `js/controller.js` | Řadič: menu, vstupy uživatele, pauza, zvuky a herní smyčka |
| `js/main.js` | Vstupní bod |

## Druhy vlaků

| Druh | Vlak |
| --- | --- |
| Os | motorová jednotka s kabinou na obou koncích |
| Sp | dieselová lokomotiva, osobní a patrový vůz |
| R, Ex | elektrická lokomotiva, osobní vozy a jídelní vůz |
| Nex | dieselová lokomotiva a směs nákladních vagonů (otevřený, krytý, cisterna, plošinový s kontejnery) |

## Pravidla z předpisu D1

- Vjezd na obsazenou kolej není dovolen (čl. 353).
- Projíždějící vlak má jít po hlavní koleji a nesmí ohrozit cestující na sousední koleji (čl. 372).
- Hlášení „vlak vjel celý“ a „vlak odjel celý“ (čl. 307 a 308).
- Rychlost: při vjezdu, průjezdu i odjezdu přes výhybky mimo hlavní kolej nejvýše 40 km/h od vjezdového
  návěstidla (čl. 125, 126, 128). Na hlavní koleji přímým směrem platí traťová rychlost.
- Nejvyšší rychlosti druhů vlaků: Os 80, Sp 100, R a Ex 120, Nex 60 km/h; traťová rychlost je 120 km/h.

## Stavění cest a návěstidla

- Vjezdovou cestu lze postavit i vlaku, který se ještě neobjevil (nejvýše 20 minut předem); drží zámky
  a lze ji zrušit v jízdním řádu. Zamčené úseky (koleje, zhlaví i trať před návěstidlem) jsou na schématu
  podbarvené žlutě.
- Vjezdové návěstidlo svítí Volno, je-li postavena cesta pro nejbližší vlak. Odjezdové návěstidlo koleje svítí
  Volno pro odjezdovou nebo průjezdovou cestu a po přejetí čela vlaku přepadne na Stůj. Návěstidla zůstávají
  na koncích kolejí.
- Zastavující vlak stojí uprostřed nástupiště; projíždějící vlak čekající na odjezdovou cestu zastaví
  u odjezdového návěstidla.
- Přes nezavřený přejezd lze cestu postavit; nad přejezdem pak bliká žlutý vykřičník a vlak před
  přejezdem zastaví a houká.
- Vlak ze severu a na sever použije jen kolej uvedenou ve stanici (`north.rows`).

## Přejezdy a body

- Přejezd se zavírá ve dvou krocích: nejdříve výstraha (blikání, závory nahoře), přijíždějící vozidla zastaví
  před závorou a ta na přejezdu ho opustí. Závory se spustí až po uplynutí nejkratší doby výstrahy
  a po vyjetí všech vozidel.
- Závory jsou červeně-bílé pruhované; v pohledu shora se při spouštění prodlužují přes silnici. V noci
  na nich blikají červená světla jen ze strany, odkud jedou auta.
- Auta, která jedou pomaleji, než by chtěla, mají rozsvícená brzdová světla. Když čekají u uzavřeného
  přejezdu příliš dlouho, vypnou motor a nastartují až po otevření závor.
- Do záporných bodů se počítá jen zbytečné čekání aut: auta čekat musí, když přes přejezd jede nebo se blíží
  vlak s postavenou cestou a po dobu otevírání závor. Výsledky ukazují čekání celkem i z toho zbytečné.
- Doba jízdy vlaku se počítá simulací se stejnou fyzikou jako ve hře, včetně omezení 40 km/h přes
  výhybky. Vlak se objeví tak, aby při včas postavené cestě na plánovanou kolej dorazil podle jízdního řádu.
  Zpoždění projíždějícího vlaku se měří proti ideální jízdě po plánované koleji.
- Jízdní řád je tabule ve stylu pragotronu. Každý znak má buben s lístky v pevném pořadí (mezera, číslice,
  písmena) a při změně se přetočí přes všechny lístky až k cílovému znaku. Horní polovina lístku padá dolů
  a spodní se překlápí. Řádky, které na tabuli jsou při startu, se zobrazí okamžitě. Sloupec Zpož. ukazuje
  minuty zpoždění, které postupně narůstají (od 30 s žlutě, od 3 min červeně).

## Zvuky

Všechny zvuky se generují v prohlížeči, nejsou k nim žádné soubory:

- přejezdový zvonek (elektronický, souvislé údery střídající dvě výšky) tiše zvoní jen od začátku výstrahy
  do sklopení závor;
- houkačka: dvoutoná lokomotivní houkačka (návěst Pozor, jeden dlouhý zvuk), když vlak stojí před
  nezavřeným přejezdem;
- píšťalka: jeden krátký a jeden dlouhý zvuk trylkové píšťaly ve chvíli, kdy je zastavující vlak připraven
  k odjezdu (podle jízdního řádu, nejméně 30 s po zastavení), i když cesta ještě není postavena;
- tíkání pragotronu, bučák při pokutě a tón při úspěchu;
- šum počasí a hukot jedoucích vlaků.

## Nová stanice

Přidejte objekt do pole `STATIONS` v `js/stations.js`. Koleje se zadávají přes `row`
(0 = průběžná, kladné hodnoty pod ní, záporné nad ní, řádky musí na sebe navázat).
Vlak může mít `side` (odkud přijede: `W`, `E` nebo `N`) a `to` (kam pojede; výchozí je protilehlá strana).
Stanice se severním vjezdem má `north: { rows: [-1] }`. Pro generované jízdní řády přidejte profil
stanice (hustota a čísla vlaků) do `PROFILES` v `js/schedule.js`; generátor zatím vyrobí jen vlaky ze západu
a z východu bez couvání.
