# Železnice – řízení provozu

Hra pro dispečery: řiďte provoz ve stanici na jednokolejné trati.

Hra běží na GitHub Pages bez sestavení (ES moduly). Lokálně ji spusťte přes webový server, ne přímo ze souboru.

## Start hry

Nová hra je průvodce o čtyřech krocích, ve kterých se vybírá kliknutím na dlaždice: obtížnost, stanice,
režim a nakonec denní doba s počasím. Pokud má vybraná obtížnost jedinou stanici, krok se přeskočí. Pod
průvodcem jsou tlačítka Zvuky, Úspěchy, Jak hrát a Tutoriál.

- Směna: asi 40 minut herního času. Jízdní řád se vždy generuje podle denní doby a obtížnosti stanice;
  výchozí ranní směna začíná v čase stanice (kolem 8:00).
- Nekonečný provoz: jízdní řád se průběžně dogeneruje a odbavené vlaky se po čase odstraní, hra běží
  do stisknutí Ukončit nebo do zablokování nádraží.
- Denní doba: noc, ranní špička (svitání), dopoledne, odpolední špička, večer (soumrak). Určuje hustotu
  provozu (v noci méně osobních a víc nákladních vlaků, ve špičce hustší křižování) i světlo. V noci jsou
  rozsvícená světla vlaků, aut, návěstidel a závor a motorky nejezdí.
- Počasí: jasno, déšť, sníh, mlha nebo náhodné. Je jen vizuální a dá se ve hře vypnout tlačítkem
  v záhlaví. Náhodné počasí se během hry mění po úsecích dlouhých 20 až 40 herních minut (z jasna
  nejčastěji déšť nebo sníh, po dešti často jasno; stejné počasí dvakrát po sobě nenastane), změna se
  zapíše do hlášení a tlačítko má jen nápis „Počasí“, aby neprozrazovalo, jaké zrovna je. Za sněhu a deště
  se mění barva trávy a za sněžení projede přes přejezd sypač s blikajícím oranžovým majákem.
- Zvuky: hlasitost a vypínač jsou v záhlaví, jednotlivé skupiny zvuků se vypínají v menu.
- Tutoriál: krátký průvodce na malé stanici s pevně zadanými dvěma vlaky; nezapočítává se do úspěchů
  ani rekordů.

Herní čas běží desetinásobně (`GEO.timeScale`): při rychlosti 1× odpovídá herní minuta 6 sekundám.

Pauza (tlačítko ⏸ nebo klávesa Esc) zobrazí okno s aktuálními statistikami a tlačítky Pokračovat
(výchozí) a Ukončit směnu. Při pauze nelze nic stavět ani zavírat.

Na mobilu se hraje na šířku: jízdní řád a hlášení se vysouvají tlačítkem Řád, při otočení na výšku se hra
zastaví a po návratu na šířku se rozběhne.

## Stanice a obtížnost

Obtížnost je u každé stanice zadaná ručně (pole `difficulty`: `easy`, `medium`, `hard`, `expert`). Pokud pole
chybí, spočítá se ze složitosti rozložení (`complexity` v `js/menu.js`: koleje, přejezdy, severní větev, druhá
trať a couvání). Hustotu provozu určuje profil stanice (`intensity` v `PROFILES` v `js/schedule.js`) tak, aby
odpovídala obtížnosti: v ranní směně mají lehké stanice kolem 8 až 9 vlaků, střední 11 až 14 a těžké asi 15.

| Obtížnost | Stanice | Popis |
| --- | --- | --- |
| Lehká | Lipová | 3 koleje, přejezd na východním zhlaví |
| Lehká | Zahrádky | 3 koleje, přejezd na západním zhlaví, klidný místní provoz |
| Lehká | Ledce | 3 koleje bez přejezdu, jen nástupiště a průjezdy |
| Střední | Středov | 4 koleje, křižování osobních vlaků, průjezdy nákladních a expresu, 2 přejezdy |
| Střední | Brodec | křižovací výhybna, 4 koleje bez přejezdu, hustý provoz |
| Střední | Sedlec | 4 koleje, přejezd na východním zhlaví, střídající se osobní vlaky a rychlíky na hlavní koleji |
| Těžká | Uzlov | 5 kolejí, dvě křižování, 2 přejezdy |
| Těžká | Rozcestí | 5 kolejí, přejezd na západním zhlaví, hustý sled osobních vlaků, rychlíků a průjezdů |
| Expert | Hora | inspirováno skutečnou stanicí: 4 koleje bez přejezdu, couvání úvraťí na město a sever a vjezd ze severu jen přes kolej 4 |
| Expert | Křížov | dvě tratě: hlavní Z–V a druhá S–J, která hlavní kolej kříží v úrovni na východním zhlaví |

Strany jsou označeny Z (západ, vlevo), V (východ, vpravo) a S (sever); druhá tratě Křížova má konce S a J.
Stejně se jmenují i přejezdy (Přejezd Z a Přejezd V). Sloupec Směr v jízdním řádu ukazuje, odkud vlak přijede a kam pojede (např. Z-S).
Požadovaná kolej vlaku, který čeká před návěstidlem, je označená modrou čárkovanou čárou a tlačítkem.

Vlak, který má odjet opačným koncem koleje, než přijel (např. ze západu zpět na západ nebo ze západu na sever),
couvá: po zastavení se otočí a vyjede zpět.

## Jízdní řády (generátor)

Všechny jízdní řády generuje `js/schedule.js`; ručně psané řády stanic jsou zrušené (pole `trains` ve stanicích je
prázdné, jedinou výjimkou je tutoriál). Generátor skládá události a hlídá, aby se vlaky nepotkaly na stejné
koleji ani na stejném úseku tratě:

- dvojice osobních vlaků z obou stran, které se ve stanici křížují;
- rychlíková dávka: expres (projíždí), Pendolino, rychlík a spěchaný vlak (zastavují);
- nákladní vlaky, které stanicí projedou po hlavní koleji;
- ve stanici s druhou tratí (Křížov) vlaky po druhé trati přes křížení;
- ve stanici se severní větví (Hora) osobní vlaky ze severu a na sever a obrácení vlaků (západ–západ,
  východ–východ). Jezdí jen po kolejích `north.rows`, ostatní vlaky tyto koleje nepoužívají. Vlak, který
  couvá, stojí o minutu déle a obsazuje kolej a odjezdový úsek o něco déle.

Hustota každého druhu událostí se řídí hodinou dne (`daytime.js`) a profilem stanice. Každý vlak dostane náhodnou
soupravu podle druhu (viz níže).

## Struktura (MVC)

| Soubor | Role |
| --- | --- |
| `js/config.js` | Konstanty, typy vlaků a jejich rychlosti |
| `js/time.js` | Práce s herním časem |
| `js/daytime.js` | Denní doby, tma, hustota vlakového a silničního provozu podle hodiny |
| `js/geometry.js` | Geometrie kolejíště, nástupiště a trasy vlaků |
| `js/layout.js` | Rozložení stanice (koleje, silnice, nástupiště) pro scénu i mapky v menu |
| `js/stations.js` | Data stanic: koleje, přejezdy, obtížnost |
| `js/schedule.js` | Generátor jízdních řádů podle denní doby, profily stanic (`PROFILES`) |
| `js/fleet.js` | Typy souprav (jednotky, šukafon, lokomotivy s vozy, Pendolino, nákladní vlaky) a jejich náhodné složení |
| `js/vehicles.js` | Silniční vozidla na přejezdech (vč. motorek, brzdových světel a sypače s majákem) |
| `js/traffic.js` | Silniční provoz podle hodiny, motorky ne v noci |
| `js/rolling-stock.js` | Vzhled lokomotiv, vozů a vagonů podle soupravy |
| `js/model.js` | Model: pravidla provozu, zámky, přejezdy, sníh na silnicích, zablokování nádraží, body |
| `js/session.js` | Nekonečný provoz: průběžné generování a mazání vlaků |
| `js/signals.js` | Stav návěstidel, závor a vykřičníku u přejezdu odvozený z modelu |
| `js/timetable.js` | Obsah tabule jízdního řádu: směr, stavy a aktuální zpoždění |
| `js/flap.js` | Pragotron: znaky s lístky, které se překlápějí jeden po druhém |
| `js/board.js` | Tabule jízdního řádu (`TimetableBoard`): řádky, přidávání a odebírání podle času |
| `js/view.js` | Pohled: scéna (SVG), ovládací panel, pauza a výsledky |
| `js/labels.js` | Značky kolejí na schématu |
| `js/daylight.js` | Vrstva světla: tma, světla vlaků, aut, návěstidel a závor, maják sypače |
| `js/weather.js` | Vrstva počasí: déšť, sníh, mlha (animace v `css/extras.css`), změny náhodného počasí |
| `js/audio.js` | Zvuky generované v prohlížeči (Web Audio) a jejich nastavení |
| `js/sound-panel.js` | Panel zvuků v menu: dlaždice skupin zvuků |
| `js/icons.js` | SVG ikony menu a úspěchů a mapky stanic |
| `js/menu.js` | Průvodce začátkem hry, výpočet obtížnosti stanic |
| `js/mobile.js` | Podpora mobilu: výsuvný panel, otočení telefonu, celá obrazovka |
| `js/achievements.js` | Úspěchy, celkové statistiky a rekordy (ukládají se v prohlížeči) |
| `js/tutorial.js` | Tutoriálová stanice (jediný pevný jízdní řád) a kroky průvodce |
| `js/countdown.js` | Vrstva s odpočtem do odjezdu a rychlostí vlaků |
| `js/clock.js` | Nádražní hodiny |
| `js/controller.js` | Řadič: menu, vstupy uživatele, pauza, zvuky, počasí a herní smyčka |
| `js/main.js` | Vstupní bod |
| `css/style.css`, `css/extras.css`, `css/menu.css`, `css/mobile.css` | Vzhled hry, počasí a úspěchy, průvodce a dlaždice, mobilní zobrazení |

## Druhy vlaků a soupravy

Druh vlaku (Os, Sp, R, Ex, SC, Nex) určuje číslování a to, zda vlak zastává. Konkrétní souprava určuje vzhled,
délku a nejvyšší rychlost; generovaným vlakům se vybere náhodně (typ i počet vozů, zastavující vlak se zkrátí
na délku nástupiště).

| Druh | Soupravy |
| --- | --- |
| Os | elektrická jednotka, Regionova, šukafon (810, krátký motorový vůz), lokomotiva s osobními vozy |
| Sp | dieselová lokomotiva, osobní a patrový vůz |
| R | elektrická lokomotiva, osobní vozy a jídelní vůz |
| Ex | elektrická lokomotiva, osobní vozy a dva jídelní vozy |
| SC | Pendolino (šest držáků, až 200 km/h) |
| Nex | dieselová nebo elektrická lokomotiva a směs nákladních vagonů (4 až 14) |

## Pravidla z předpisu D1

- Vjezd na obsazenou kolej není dovolen (čl. 353).
- Projíždějící vlak má jít po hlavní koleji a nesmí ohrozit cestující na sousední koleji (čl. 372).
- Hlášení „vlak vjel celý“ a „vlak odjel celý“ (čl. 307 a 308).
- Rychlost: při vjezdu, průjezdu i odjezdu přes výhybky mimo hlavní kolej nejvýše 40 km/h od vjezdového
  návěstidla (čl. 125, 126, 128). Na hlavní koleji přímým směrem platí traťová rychlost (120 km/h).
- Nejvyšší rychlosti podle soupravy, například: Os 80, Sp 100, R a Ex 120, SC 200, Nex 60 km/h.

## Stavění cest a návěstidla

- Vjezdovou cestu lze postavit i vlaku, který se ještě neobjevil (nejvýše 20 minut předem); drží zámky
  a lze ji zrušit v jízdním řádu. Zamčené úseky (koleje, zhlaví i trať před návěstidlem) jsou na schématu
  podbarvené žlutě.
- Vjezdové návěstidlo svítí Volno, je-li postavena cesta pro nejbližší vlak. Odjezdové návěstidlo koleje svítí
  Volno pro odjezdovou nebo průjezdovou cestu a po přejetí čela vlaku přepadne na Stůj. Návěstidla zůstávají
  na koncích kolejí. Vjezdová návěstidla jsou odsunutá od přejezdů.
- Zastavující vlak stojí uprostřed nástupiště; projíždějící vlak čekající na odjezdovou cestu zastaví
  u odjezdového návěstidla.
- Přes nezavřený přejezd lze cestu postavit; nad přejezdem pak bliká žlutý vykřičník a vlak před
  přejezdem zastaví a houká.
- Vlak ze severu a na sever použije jen kolej uvedenou ve stanici (`north.rows`).
- Ve stanici s druhou tratí vlaky po ní jen projedou přes křížení s hlavní koleí; křížení smí v jednu chvíli
  obsadit jen jedna cesta.
- Nelze-li žádnému čekajícímu ani stojícímu vlaku postavit cestu a nic se nehýbe, nadáží se zablokování;
  trvá-li aspoň 20 herních sekund, hra končí (i v nekonečném provozu).

## Přejezdy a body

- Přejezd se zavírá ve dvou krocích: nejdříve výstraha (blikání, závory nahoře), přijíždějící vozidla zastaví
  před závorou a ta na přejezdu ho opustí. Závory se spustí až po uplynutí nejkratší doby výstrahy
  a po vyjetí všech vozidel.
- Závory jsou červeně-bílé pruhované; v pohledu shora se při spouštění prodlužují přes silnici. V noci
  na nich blikají červená světla jen ze strany, odkud jedou auta.
- Auta, která jedou pomaleji, než by chtěla, mají rozsvícená brzdová světla. Když čekají u uzavřeného
  přejezdu příliš dlouho, vypnou motor a nastartují až po otevření závor.
- Za sněžení se na silnici hromadí sníh, po sněhu taje; sypač ho odhrne.
- Za vlak je 100 bodů, za zpoždění a pokuty se odpočítává. Do záporných bodů se počítá jen zbytečné
  čekání aut: auta čekat musí, když přes přejezd jede nebo se blíží vlak s postavenou cestou a po dobu
  otevírání závor. Výsledky ukazují čekání celkem i z toho zbytečné.
- Doba jízdy vlaku se počítá simulací se stejnou fyzikou jako ve hře, včetně omezení 40 km/h přes
  výhybky. Vlak se objeví tak, aby při včas postavené cestě na plánovanou kolej dorazil podle jízdního řádu.
  Zpoždění projíždějícího vlaku se měří proti ideální jízdě po plánované koleji.
- Jízdní řád je tabule ve stylu pragotronu. Každý znak má buben s lístky v pevném pořadí (mezera, číslice,
  písmena) a při změně se přetočí přes všechny lístky až k cílovému znaku. Horní polovina lístku padá dolů
  a spodní se překlápí. Řádky, které na tabuli jsou při startu, se zobrazí okamžitě. Sloupec Zpož. ukazuje
  minuty zpoždění, které postupně narůstají (od 30 s žlutě, od 3 min červeně).

## Úspěchy

Úspěchů je 58 a rozdělují se do pěti skupin: Dlouhodobé, Stanice a směny, Počasí a denní doba, Vlaky
a silnice a Nekonečný provoz. V menu jsou jako dlaždice s vlastní SVG ikonou: odemknuté jsou zlaté,
zamčené šedé se zámkem. Splnění se oznámí hned během hry a po konci směny se vypíše ve výsledcích.

- Dlouhodobé úspěchy se počítají napříč hrami: odbavené vlaky (100, 200, 500, 1000, 5000), dokončené
  směny (5, 25, 100), směny s alespoň 95 % bodů, herní čas ve službě (1, 10, 50 hodin), vlaky přes přejezd, Pendolina,
  nákladní vlaky a vlaky druhé tratě. Statistiky se ukládají průběžně (každé 3 sekundy a na konci směny),
  takže se neztratí ani při zavření prohlížeče. U úspěchů s postupem je pod popisem ukazatel a hodnota.
- Každá stanice má úspěch za směnu s alespoň 60 % bodů. Křížem k nim jsou úspěchy za všechny stanice
  jedné obtížnosti (Lokálky, Hlavní tratě, Uzly, Expert), Dispečer sítě (alespoň jedna stanice z každé
  obtížnosti) a Mistr dispečer (všech deset stanic).
- Ostatní úspěchy se týkají kvality směny (bez pokut, bez zpoždění, dokonalá směna), noci a špičky, počasí,
  silničního provozu, druhů a počtů vlaků a nekonečného provozu (50 a 100 vlaků, 2 a 4 hodiny).
- Rekord každé kombinace stanice, denní doby a režimu se ukládá zvlášť.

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

Skupiny zvuků (přejezd, houkačka, píšťalka, tabule, počasí a jízda) se vypínají v menu v panelu Zvuky.

## Nová stanice

1. Přidejte objekt do pole `STATIONS` v `js/stations.js` s prázdným polem `trains`. Koleje se zadávají
   přes `row` (0 = průběžná, kladné hodnoty pod ní, záporné nad ní, řádky musí na sebe navázat). Přejezdy
   jsou `W` a `E`. Stanice se severním vjezdem má `north: { rows: [-1] }`, stanice s druhou tratí `line: true`.
   Obtížnost zadejte v poli `difficulty`. Pořadí stanic ve výběru je pořadí v poli.
2. Přidejte profil stanice (hustota `intensity` a čísla vlaků) do `PROFILES` v `js/schedule.js`; hustotu
   zvolte podle obtížnosti (viz výše). Generátor sam vyrobí vlaky ze západu a z východu, u stanice s druhou
   tratí i vlaky druhé tratě a u stanice se severní větví vlaky ze severu a na sever, včetně couvajících.
3. Přidejte úspěch za zvládnutí stanice (`station(...)` v `js/achievements.js`, id úspěchu je id stanice)
   a stanici zapište do příslušné skupiny v `TIERS`, aby se počítala do úspěchů za obtížnost
   a do Mistra dispečera.
