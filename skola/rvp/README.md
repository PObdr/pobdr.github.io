# Tvorba ŠVP podle nového RVP

Statická webová aplikace bez buildu. Projekty se ukládají lokálně v prohlížeči (IndexedDB), zálohovat je lze do souboru.

## Co aplikace umí

- Vytvořit ŠVP podle RVP ZV, RVP PV a RVP ZŠS (Díl I a Díl II); data RVP se načítají z XLSX v `data/`.
- Upravovat kapitoly, předměty, hodinovou dotaci, učivo a vazby na očekávané výsledky učení.
- Kontrolovat pravidla ze závazné části RVP (hodiny, povinné předměty, kapitoly) a pokrytí výstupů.
- Importovat ŠVP z modelových souborů NPI (`data/rvp_soubory_NPI`).
- Generovat ŠVP pomocí AI: stáhnout zadání, zkontrolovat JSON od AI a importovat ho jako nový projekt nebo přidat do existujícího projektu stejného RVP.
- Exportovat JSON, XLSX a tisknutelné HTML; zálohovat a obnovit všechny projekty.

## Struktura

- `index.html` – úvodní stránka a editor
- `css/style.css` – vzhled
- `js/storage.js` – ukládání projektů
- `js/pack-loader.js` – načítání dat RVP z XLSX, kapitoly ŠVP, výběr Dílu ZŠS
- `js/validator.js` – kontroly ŠVP
- `js/exporter.js` – exporty
- `js/app.js` – hlavní editor, seznam RVP (vč. ZŠS Díl I a II), počet ročníků, popisky pro PV
- `js/overview.js`, `js/charts.js`, `js/topic-table.js` – přehledy, grafy, tabulka učiva
- `js/npi-import.js`, `js/sample.js` – import z modelu NPI a vzorové ŠVP
- `js/school-data.js`, `js/backup.js` – údaje o škole z registrů, zálohy
- `js/ai-helper.js` – zadání pro AI, kontrola a import JSON od AI
- `data/` – XLSX a PDF s daty RVP, `data/rvp_soubory_NPI/` – modelové soubory NPI
