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
| `js/model.js` | Model: pravidla provozu, zámky, přejezdy, rychlosti, body |
| `js/view.js` | Pohled: vykreslení SVG a ovládacího panelu |
| `js/countdown.js` | Vrstva s odpočtem do odjezdu a rychlostí vlaků |
| `js/clock.js` | Nádražní hodiny |
| `js/controller.js` | Řadič: vstupy uživatele a herní smyčka |
| `js/main.js` | Vstupní bod |

## Pravidla z předpisu D1

- Vjezd na obsazenou kolej není dovolen (čl. 353).
- Projíždějící vlak má jet po hlavní koleji a nesmí ohrozit cestující na sousední koleji (čl. 372).
- Hlášení „vlak vjel celý“ a „vlak odjel celý“ (čl. 307 a 308).
- Rychlost: při vjezdu, průjezdu i odjezdu přes výhybky mimo hlavní kolej nejvýše 40 km/h od vjezdového
  návěstidla (čl. 125, 126, 128). Na hlavní koleji přímým směrem platí traťová rychlost.
- Nejvyšší rychlosti druhů vlaků: Os 80, Sp 100, R a Ex 120, Nex 60 km/h; traťová rychlost je 120 km/h.

## Nová stanice

Přidejte objekt do pole `STATIONS` v `js/stations.js`. Koleje se zadávají přes `row`
(0 = průběžná, kladné hodnoty pod ní, záporné nad ní, řádky musí na sebe navazovat).
