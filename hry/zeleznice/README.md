# Železnice – řízení provozu

Hra pro dispečery: řiďte provoz ve stanici na jednokolejné trati.

Hra běží na GitHub Pages bez sestavení (ES moduly). Lokálně ji spusťte přes webový server, ne přímo ze souboru.

## Start hry

V menu se vybere stanice, denní doba a režim:

- Směna: asi 40 minut herního času; výchozí volba používá ručně napsaný jízdní řád stanice.
- Nekonečný provoz: jízdní řád se průběžně dogeneruje, hra běží do stisknutí Ukončit.
- Denní doba: noc, ranní špička (svitání), dopoledne, odpolední špička, večer (soumrak). Určuje hustotu
  provozu (v noci méně osobních a víc nákladních vlaků, ve špičce hustší křižování) i světlo.

Herní čas běží desetinásobně (`GEO.timeScale`): při rychlosti 1× odpovídá herní minuta 6 sekundám.

## Struktura (MVC)

| Soubor | Role |
| --- | --- |
| `js/config.js` | Konstanty, typy vlaků a jejich rychlosti |
| `js/time.js` | Práce s herním časem |
| `js/daytime.js` | Denní doby, tma, hustota vlakového a silničního provozu podle hodiny |
| `js/geometry.js` | Geometrie kolejiště a trasy vlaků |
| `js/stations.js` | Data stanic a ručních jízdních řádů |
| `js/schedule.js` | Generátor jízdních řádů podle denní doby |
| `js/vehicles.js` | Silniční vozidla na přejezdech (vč. motorek a brzdových světel) |
| `js/traffic.js` | Silniční provoz podle hodiny, motorky ne v noci |
| `js/rolling-stock.js` | Vzhled lokomotiv, vozů a vagonů podle druhu vlaku |
| `js/model.js` | Model: pravidla provozu, zámky, přejezdy, rychlosti, body |
| `js/session.js` | Nekonečný provoz: průběžné generování a mazání vlaků |
| `js/signals.js` | Stav návěstidel, závor a výkličníku u přejezdu odvozený z modelu |
| `js/timetable.js` | Obsah tabule jízdního řádu: stavy a aktuální zpoždění |
| `js/flap.js` | Pragotron: znaky s lístky, které se překlápějí jeden po druhém |
| `js/board.js` | Tabule jízdního řádu (`TimetableBoard`): řádky, přidávání a odebírání podle času |
| `js/view.js` | Pohled: scéna (SVG), ovládací panel a hlášení |
| `js/labels.js` | Značky kolejí na schématu |
| `js/daylight.js` | Vrstva světla: tma, světla vlaků, aut, návěstidel a závor |
| `js/achievements.js` | Úspěchy a rekordy (ukládají se v prohlížeči) |
| `js/countdown.js` | Vrstva s odpočtem do odjezdu a rychlostí vlaků |
| `js/clock.js` | Nádražní hodiny |
| `js/controller.js` | Řadič: menu, vstupy uživatele a herní smyčka |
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
- Projíždějící vlak má jet po hlavní koleji a nesmí ohrozit cestující na sousední koleji (čl. 372).
- Hlášení „vlak vjel celý“ a „vlak odjel celý“ (čl. 307 a 308).
- Rychlost: při vjezdu, průjezdu i odjezdu přes výhybky mimo hlavní kolej nejvýše 40 km/h od vjezdového
  návěstidla (čl. 125, 126, 128). Na hlavní koleji přímým směrem platí traťová rychlost.
- Nejvyšší rychlosti druhů vlaků: Os 80, Sp 100, R a Ex 120, Nex 60 km/h; traťová rychlost je 120 km/h.

## Stavnění cest a návěstidla

- Vjezdovou cestu lze postavit i vlaku, který se ještě neobjevil (nejvýše 20 minut předem); drжí zámky
  a lze ji zrušit v jízdním řádu.
- Vjezdové návěstidlo svítí Volno, je-li postavena cesta pro nejbližší vlak. Odjezdové návěstidlo koleje svítí
  Volno pro odjezdovou nebo průjezdovou cestu a po přejetí čela vlaku přepadne na Stůj.
- Přes nezavřený přejezd lze cestu postavit; nad přejezdem pak bliká žlutý výkličník a vlak před
  přejezdem zastaví.

## Přejezdy a jízdní řád

- Přejezd se zavírá ve dvou krocích: nejdříve výstraha (blikání, závory nahoře), přijíždějící vozidla zastaví
  před závorou a ta na přejezdu ho opustí. Závory se spustí až po uplynutí nejkratší doby výstrahy
  a po vyjetí všech vozidel.
- Závory jsou červené-bílé pruhované; v pohledu shora se při spouštění prodlužují přes silnici. V noci
  na nich blikají červená světla jen ze strany, odkud jedou auta.
- Auta, která jedou pomaleji, než by chtěla, mají rozsvícená brzdová světla. Když čekají u uzavřeného
  přejezdu příliš dlouho, vypnou motor a nastartují až po otevření závor.
- Doba jízdy vlaku se počítá simulací se stejnou fyzikou jako ve hře, včetně omezení 40 km/h přes
  výhybky. Vlak se objeví tak, aby při včas postavené cestě na plánovanou kolej dorazil podle jízdního řádu.
  Zpoždění projíždějícího vlaku se měří proti ideální jízdě po plánované koleji.
- Jízdní řád je tabule ve stylu pragotronu. Každý znak má bubnek s lístky v pevném pořadí (mezera, číslice,
  písmena) a při změně se přetočí přes všechny lístky až k cílovému znaku. Horní polovina lístku padá dolů
  a spodní se překlápí. Sloupec Zpož. ukazuje minuty zpoždění, které postupně narůstají
  (od 30 s žlutě, od 3 min červeně).

## Nová stanice

Přidejte objekt do pole `STATIONS` v `js/stations.js`. Koleje se zadávají přes `row`
(0 = průběžná, kladné hodnoty pod ní, záporné nad ní, řádky musí na sebe navazovat).
Pro generované jízdní řády přidejte profil stanice (hustota a čísla vlaků) do `PROFILES` v `js/schedule.js`.
