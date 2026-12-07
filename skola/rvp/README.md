# Tvorba ŠVP podle nového RVP

Statická webová aplikace (bez buildu), data se ukládají lokálně v prohlížeči (IndexedDB).

## Struktura

- `index.html` – úvodní stránka a základní editor
- `js/storage.js` – ukládání projektů
- `js/validator.js` – kontroly ŠVP podle datového balíčku RVP
- `js/app.js` – ovládání aplikace
- `data/` – datové balíčky RVP (zatím zástupná data)

## Další kroky

1. Import skutečných dat RVP ZV z prohlednout.rvp.cz.
2. Editor učebního plánu a výstupů.
3. Exporty XLSX a HTML.
