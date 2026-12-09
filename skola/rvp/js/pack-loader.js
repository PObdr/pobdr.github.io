const PackLoader = (function () {
  const SHEETS = [
    { name: 'Vzdělávací oblasti', kind: 'area' },
    { name: 'Základní gramotnosti', kind: 'literacy' },
    { name: 'Klíčové kompetence', kind: 'competence' },
    { name: 'Průřezová témata', kind: 'crosscutting' }
  ];

  const KIND_TITLES = {
    area: 'Vzdělávací oblasti',
    literacy: 'Základní gramotnosti',
    competence: 'Klíčové kompetence',
    crosscutting: 'Průřezová témata'
  };

  const CHAPTERS_SCHOOL = [
    { id: 'identification', title: 'Identifikační údaje', required: true },
    { id: 'school-characteristics', title: 'Charakteristika školy', required: true },
    { id: 'programme-characteristics', title: 'Charakteristika ŠVP', required: true },
    { id: 'curriculum', title: 'Učební plán', required: true },
    { id: 'evaluation', title: 'Hodnocení výsledků vzdělávání žáků a hodnocení ŠVP', required: true }
  ];

  const CHAPTERS_PRESCHOOL = [
    { id: 'identification', title: 'Identifikační údaje školy', required: true },
    { id: 'school-characteristics', title: 'Charakteristika školy (lokalita, budovy, nejvyšší povolený počet dětí, třídy)', required: true },
    { id: 'team', title: 'Pedagogický tým školy', required: true },
    { id: 'conditions', title: 'Podmínky vzdělávání', required: true },
    { id: 'programme-characteristics', title: 'Charakteristika vzdělávacího programu', required: true },
    { id: 'content', title: 'Vzdělávací obsah (integrované bloky, projekty a programy)', required: true },
    { id: 'evaluation', title: 'Plán autoevaluace', required: true }
  ];

  const cache = {};

  function chaptersFor(id) {
    return id === 'rvp-pv' ? CHAPTERS_PRESCHOOL : CHAPTERS_SCHOOL;
  }

  function partOf(node) {
    if (/^Díl II\b/.test(node)) {
      return 'II';
    }

    if (/^Díl I\b/.test(node)) {
      return 'I';
    }

    return '';
  }

  function clean(value) {
    return String(value == null ? '' : value)
      .replace(/[\u00a0\u202f]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function findColumn(header, prefix) {
    return header.findIndex(function (title) {
      return title.indexOf(prefix) === 0;
    });
  }

  function parseSheet(sheet, kind) {
    const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });

    if (rows.length < 2) {
      return [];
    }

    const header = rows[0].map(clean);
    const columns = {
      code: findColumn(header, 'Očekávaný výsledek učení - Kód'),
      text: findColumn(header, 'Očekávaný výsledek učení - Znění'),
      node: findColumn(header, 'Uzlový bod'),
      minimum: findColumn(header, 'Úroveň metodické podpory - Minimální doporučená')
    };
    const outcomes = [];

    rows.slice(1).forEach(function (row) {
      const code = clean(row[columns.code]);

      if (!code) {
        return;
      }

      const outcome = {
        code: code,
        kind: kind,
        area: clean(row[0]),
        field: clean(row[2]),
        node: clean(row[columns.node]),
        text: clean(row[columns.text])
      };

      if (columns.minimum >= 0 && clean(row[columns.minimum])) {
        outcome.minimumLevel = clean(row[columns.minimum]);
      }

      outcomes.push(outcome);
    });

    return outcomes;
  }

  async function loadFromXlsx(info) {
    const url = info.xlsx.split('/').map(encodeURIComponent).join('/');
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error('Nelze načíst ' + info.xlsx + ' (' + response.status + ')');
    }

    const workbook = XLSX.read(await response.arrayBuffer(), { type: 'array' });
    let outcomes = [];

    SHEETS.forEach(function (sheet) {
      if (workbook.Sheets[sheet.name]) {
        outcomes = outcomes.concat(parseSheet(workbook.Sheets[sheet.name], sheet.kind));
      }
    });

    if (info.part) {
      outcomes = outcomes.filter(function (outcome) {
        return partOf(outcome.node) === info.part;
      });
    }

    return {
      id: info.id,
      title: info.title,
      version: 'xlsx-import',
      chapters: chaptersFor(info.id),
      hourRules: info.hourRules || [],
      outcomes: outcomes
    };
  }

  return {
    kindTitles: KIND_TITLES,

    load: async function (info) {
      if (!cache[info.id]) {
        cache[info.id] = await loadFromXlsx(info);
      }

      return cache[info.id];
    }
  };
})();
