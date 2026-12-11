# Železnice – řízení provozu

Hra pro dispečery: řiďte provoz ve stanici na jednokolejné trati.

Hra běží na GitHub Pages bez sestavení (ES moduly). Lokálně ji spusťte přes webový server, ne přímo ze souboru.

## Struktura (MVC)

| Soubor | Role |
| --- | --- |
| `js/config.js` | Konstanty a typy vlaků |
| `js/time.js` | Práce s herním časem |
| `js/geometry.js` | Geometrie kolejiště a trasy vlaků |
| `js/stations.js` | Data stanic a jízdních řádů |
| `js/model.js` | Model: pravidla provozu, zámky, přejezdy, body |
| `js/view.js` | Pohled: vykreslení SVG a ovládacího panelu |
| `js/controller.js` | Řadič: vstupy uživatele a herní smyčka |
| `js/main.js` | Vstupní bod |

## Pravidla z předpisu D1

- Vjezd na obsazenou kolej není dovolen (čl. 353).
- Projíždějící vlak má jet po hlavní koleji a nesmí ohrozit cestující na sousední koleji (čl. 372).
- Hlášení „vlak vjel celý“ a „vlak odjel celý“ (čl. 307 a 308).

## Nová stanice

Přidejte objekt do pole `STATIONS` v `js/stations.js`. Koleje se zadávají přes `row`
(0 = průběžná, kladné hodnoty pod ní, záporné nad ní, řádky musí na sebe navazovat).
