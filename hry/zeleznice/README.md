# Železnice – řízení provozu

Hra pro dispečery: řiďte provoz ve stanici na jednokolejné trati.

Hra běží na GitHub Pages bez sestavení (ES moduly). Lokálně ji spusťte přes webový server, ne přímo ze souboru.

## Struktura (MVC)

| Soubor | Role |
| --- | --- |
| `js/config.js` | Konstanty, typy vlaků a jejich rychlosti |
| `js/time.js` | Práce s herním časem |
| `js/geometry.js` | Geometrie kolejiště a trasy vlaků |
| `js/stations.js` | Data stanic a jízdních řádů |
| `js/vehicles.js` | Silniční vozidla na přejezdech |
| `js/rolling-stock.js` | Vzhled lokomotiv, vozů a vagonů podle druhu vlaku |
| `js/model.js` | Model: pravidla provozu, zámky, přejezdy, rychlosti, body |
| `js/timetable.js` | Obsah tabule jízdního řádu: stavy a aktuální zpoždění |
| `js/flap.js` | Pragotron: znaky s lístky, které se překlápějí jeden po druhém |
| `js/view.js` | Pohled: vykreslení SVG, ovládacího panelu a tabule |
| `js/countdown.js` | Vrstva s odpočtem do odjezdu a rychlostí vlaků |
| `js/clock.js` | Nádražní hodiny |
| `js/controller.js` | Řadič: vstupy uživatele a herní smyčka |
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

## Přejezdy a jízdní řád

- Přejezd se zavírá ve dvou krcích: nejdříve výstraha (blikání, závory nahoře), přijíždějící vozidla zastaví
  před závorou a ta na přejezdu ho opustí. Závory se spustí až po uplynutí nejkratší doby výstrahy
  a po vyjetí všech vozidel.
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
