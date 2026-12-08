const NpiImport = (function () {
  const BASE = 'data/rvp_soubory_NPI/';
  const CODE_SOURCE = '[A-Z]{3}-[A-Z0-9]{3}-\\d{3}-[A-Z]{2}\\d-\\d{3}';
  const CODE_ALL = new RegExp(CODE_SOURCE, 'g');
  const CODE_ONE = new RegExp('^' + CODE_SOURCE + '$');

  function spec(files, title) {
    return { files: files, title: title || '' };
  }

  const PREDMETOVY_ENTRIES = [
    {
      label: 'Cvičení z matematiky',
      match: /cviceni z matematiky/,
      s2: [spec(['3140-2025-cviceni-z-matematiky-2st.xlsx', '2025-cviceni-z-matematiky-2st.xlsx'])]
    },
    {
      label: 'Český jazyk a literatura v souvislostech',
      match: /cesky jazyk.*souvislost/,
      s2: [spec(['2025-cesky-jazyk-a-literatura-v-souvislostech-2st.xlsx'])]
    },
    {
      label: 'Český jazyk a literatura',
      match: /^cesky jazyk/,
      s1: [spec(['2025-predmetovy-cesky-jazyk-1st-n.xlsx'])],
      s2: [spec(['3464-2025-predmetovy-cesky-jazyk-a-literatura-2st.xlsx', '2025-predmetovy-cesky-jazyk-a-literatura-2st.xlsx'])]
    },
    {
      label: 'Anglický jazyk',
      match: /^anglick/,
      s1: [spec(['4202-2025-predmetovy-anglicky-jazyk-1st-2.xlsx'])],
      s2: [spec(['3440-2025-predmetovy-anglicky-jazyk-2st.xlsx'])]
    },
    {
      label: 'Další cizí jazyk',
      match: /dalsi cizi|^nemeck|^francouz/,
      s2: [spec(['3452-2025-predmetovy-nemecky-jazyk-2st.xlsx'])]
    },
    {
      label: 'Matematika',
      match: /^matematika/,
      s1: [spec(['2025-predmetovy-matematika-1st.xlsx'])],
      s2: [spec(['3524-2025-predmetovy-matematika-2st.xlsx', '3470-2025-predmetovy-matematika-2st.xlsx'])]
    },
    {
      label: 'Informatika',
      match: /^informatika/,
      s1: [spec(['2025-predmetovy-informatika-1st.xlsx'])],
      s2: [spec(['3467-2025-predmetovy-informatika-2st.xlsx', '2025-predmetovy-informatika-2st.xlsx'])]
    },
    {
      label: 'Člověk a jeho svět',
      match: /clovek a jeho svet|prvouk|vlastiv/,
      s1: [spec(['2025-predmetovy-clovek-a-jeho-svet-1st.xlsx'])]
    },
    {
      label: 'Dějepis',
      match: /^dejepis/,
      s2: [
        spec(['2025-predmetovy-dejepis-2st.xlsx']),
        spec(['3152-2025-rozsireni-dejepis-2st.xlsx'], 'Rozšíření: ')
      ]
    },
    {
      label: 'Výchova k občanství',
      match: /obcan/,
      s2: [spec(['2025-predmetovy-obcanska-vychova-2st.xlsx'])]
    },
    {
      label: 'Fyzika',
      match: /^fyzika/,
      s2: [spec(['2025-predmetovy-fyzika-2st.xlsx'])]
    },
    {
      label: 'Chemie',
      match: /^chemie/,
      s2: [spec(['2025-predmetovy-chemie-2st.xlsx'])]
    },
    {
      label: 'Přírodopis',
      match: /^prirodopis/,
      s2: [
        spec(['2025-predmetovy-prirodopis-2st.xlsx']),
        spec(['2025-rozsireni-prirodopis-2st.xlsx'], 'Rozšíření: ')
      ]
    },
    {
      label: 'Geografie',
      match: /^geografie|^zemepis/,
      s2: [
        spec(['2025-predmetovy-geografie-2st.xlsx']),
        spec(['2025-rozsireni-geografie-2st.xlsx'], 'Rozšíření: ')
      ]
    },
    {
      label: 'Hudební, taneční a dramatická výchova',
      match: /^hudeb/,
      s1: [spec(['2025-predmetovy-hud-tan-dram-vychova-1st.xlsx'])],
      s2: [spec(['2025-predmetovy-hud-tan-dram-vychova-2st.xlsx'])]
    },
    {
      label: 'Výtvarná a filmová výchova',
      match: /^vytvarn/,
      s1: [spec(['2025-predmetovy-vytvarna-a-filmova-vyuka-1st.xlsx'])],
      s2: [spec(['2025-predmetovy-vytvarna-a-filmova-vychova-2st.xlsx'])]
    },
    {
      label: 'Výchova ke zdraví a bezpečí',
      match: /vychova ke zdravi/,
      s2: [spec(['2025-predmetovy-vychova-ke-zdravi-a-bezpeci-2st.xlsx'])]
    },
    {
      label: 'Tělesná výchova',
      match: /^telesn/,
      s1: [spec(['2025-predmetovy-telesna-vychova-1st.xlsx'])],
      s2: [spec(['3476-2025-predmetovy-telesna-vychova-2st.xlsx', '2025-predmetovy-telesna-vychova-2st.xlsx'])]
    },
    {
      label: 'Osobnostní a sociální výchova',
      match: /^osobnostn/,
      s1: [spec(['2025-predmetovy-osobnostni-a-socialni-vychova-1st.xlsx'])],
      s2: [spec(['2025-predmetovy-osobnostni-a-socialni-vychova-2st.xlsx'])]
    },
    {
      label: 'Polytechnická výchova',
      match: /^polytechn/,
      s1: [spec(['2025-predmetovy-polytechnicka-vychova-1st-n.xlsx'])],
      s2: [spec(['2025-predmetovy-polytechnicka-vychova-2st.xlsx'])]
    },
    {
      label: 'Průřezové projekty',
      match: /prurezov/,
      s1: [spec(['3560-2025-predmetovy-prurezove-projekty-1st.xlsx', '2025-predmetovy-prurezove-projekty-1st.xlsx'])]
    },
    {
      label: 'Čtenářské a pisatelské dílny',
      match: /ctenarsk/,
      s1: [spec(['3557-2025-predmetovy-ctenarske-a-pistatelske-dilny-1st.xlsx', '2025-predmetovy-ctenarske-a-pistatelske-dilny-1st.xlsx'])]
    },
    {
      label: 'Badatelská výuka',
      match: /badatel/,
      s1: [spec(['2025-predmetovy-badatelska-vyuka-1st.xlsx'])]
    },
    {
      label: 'Skupina Cizí jazyk (volitelné předměty)',
      match: /skupina cizi/,
      s2: [
        spec(['2025-skcj-kreativne-o-spolecnosti-aj-2st.xlsx'], 'auto'),
        spec(['2025-skcj-na-ceste-za-nemcinou-2st.xlsx'], 'auto'),
        spec(['3176-2025-skcj-svet-prirody-kolem-nas-aj-2st.xlsx'], 'auto')
      ]
    },
    {
      label: 'Skupina Svět v souvislostech (volitelné předměty)',
      match: /skupina svet/,
      s2: [
        spec(['3182-2025-sksvso-lide-a-globalni-vyzvy-2st.xlsx', '2025-sksvso-lide-a-globalni-vyzvy-2st.xlsx'], 'auto'),
        spec(['3179-2025-sksvso-prostredi-pro-zivot-2st.xlsx', '2025-sksvso-prostredi-pro-zivot-2st.xlsx'], 'auto')
      ]
    },
    {
      label: 'Skupina Příroda a technika (volitelné předměty)',
      match: /skupina priroda/,
      s2: [
        spec(['3200-2025-skpt-3d-technologie-a-konstruovani-2st.xlsx', '2025-skpt-3d-technologie-a-konstruovani-2st.xlsx'], 'auto'),
        spec(['3185-2025-skpt-biologicke-praktikum-2st.xlsx', '2025-skpt-biologicke-praktikum-2st.xlsx'], 'auto'),
        spec(['3188-2025-skpt-cesta-k-chemii-2st.xlsx', '2025-skpt-cesta-k-chemii-2st.xlsx'], 'auto'),
        spec(['3191-2025-skpt-fyzika-kolem-nas.xlsx', '2025-skpt-fyzika-kolem-nas.xlsx'], 'auto'),
        spec(['3194-2025-skpt-informaticke-projekty.xlsx', '2025-skpt-informaticke-projekty.xlsx'], 'auto'),
        spec(['3197-2025-skpt-technicka-praktika.xlsx', '2025-skpt-technicka-praktika.xlsx'], 'auto')
      ]
    },
    {
      label: 'Skupina Společnost (volitelné předměty)',
      match: /skupina spolecnost/,
      s2: [
        spec(['3203-2025-sks-medialni-tvorba.xlsx', '2025-sks-medialni-tvorba.xlsx'], 'auto'),
        spec(['3209-2025-sks-moje-geografie.xlsx', '2025-sks-moje-geografie.xlsx'], 'auto'),
        spec(['3212-2025-sks-prakticka-psychologie.xlsx', '2025-sks-prakticka-psychologie.xlsx'], 'auto'),
        spec(['3215-2025-sks-priprava-pokrmu.xlsx', '2025-sks-priprava-pokrmu.xlsx'], 'auto'),
        spec(['2025-sks-regionalni-dejiny.xlsx'], 'auto'),
        spec(['3206-2025-sks-seminar-financni-a-ekonomicke-gramotnost.xlsx', '2025-sks-seminar-financni-a-ekonomicke-gramotnost.xlsx'], 'auto')
      ]
    },
    {
      label: 'Skupina Umění a pohyb (volitelné předměty)',
      match: /skupina umeni/,
      s2: [
        spec(['2025-skup-pohyb-pro-zdravi-2st.xlsx'], 'auto'),
        spec(['3218-2025-skup-tvurci-dilny-2st.xlsx', '2025-skup-tvurci-dilny-2st.xlsx'], 'auto')
      ]
    },
    {
      label: 'Individuální a skupinové projekty',
      match: /individualni/,
      s2: [spec(['3149-2025-individualni-a-skupinove-projekty-2st.xlsx', '2025-individualni-a-skupinove-projekty-2st.xlsx'])]
    }
  ];

  function pickEntries(labels) {
    return PREDMETOVY_ENTRIES.filter(function (entry) {
      return labels.indexOf(entry.label) >= 0;
    });
  }

  function bare(label, match) {
    return { label: label, match: match };
  }

  const INTEGROVANY_ENTRIES = [
    {
      label: 'Jazyk a komunikace',
      match: /jazyk a komunikace/,
      s1: [spec(['4205-2025-integrovany-jazyk-a-komunikace-1st-wf.xlsx'])]
    },
    {
      label: 'Svět kolem nás',
      match: /svet kolem nas/,
      s1: [spec(['2025-integrovany-svet-kolem-nas-1st-wf.xlsx'])]
    },
    {
      label: 'Pohybové činnosti',
      match: /pohybov/,
      s1: [spec(['2025-integrovany-pohybove-cinnosti-1st-wf.xlsx'])]
    },
    {
      label: 'Tvořivé myšlení a manipulace',
      match: /tvorive/,
      s1: [spec(['2025-integrovany-tvorive-mysleni-a-manipulace-1st.xlsx'])]
    },
    {
      label: 'Osobnostní rozvoj, zdraví a bezpečí',
      match: /osobnostni rozvoj/,
      s2: [spec(['3689-2025-integrovany-osobnostni-rozvoj-zdravi-a-bezpeci-2st.xlsx'])]
    },
    bare('Umění', /^umeni/),
    bare('Příroda a já', /priroda a ja/),
    bare('Společnost', /^spolecnost/),
    bare('Český jazyk a literatura', /^cesky jazyk(?!.*souvislost)/),
    bare('Anglický jazyk', /^anglick/),
    bare('Další cizí jazyk', /dalsi cizi|^nemeck|^francouz/),
    bare('Matematika', /^matematika/),
    bare('Informatika', /^informatika/),
    bare('Tělesná výchova', /^telesn/),
    bare('Polytechnická výchova', /^polytechn/)
  ].concat(pickEntries([
    'Cvičení z matematiky',
    'Český jazyk a literatura v souvislostech',
    'Skupina Cizí jazyk (volitelné předměty)',
    'Skupina Svět v souvislostech (volitelné předměty)',
    'Skupina Příroda a technika (volitelné předměty)',
    'Skupina Společnost (volitelné předměty)',
    'Skupina Umění a pohyb (volitelné předměty)',
    'Individuální a skupinové projekty'
  ]));

  const MODELS = {
    predmetovy: {
      label: 'předmětový',
      entries: PREDMETOVY_ENTRIES,
      up: {
        1: ['3128-2025-predmetovy-sup-1st.xlsx'],
        2: ['3134-2025-predmetovyi-sup-2st.xlsx']
      },
      docs: {
        school: ['2025-predmetovy-charakteristika-skoly.docx'],
        programme: ['2025-predmetovy-charakteristika-svp.docx'],
        pupils: ['2025-predmetovy-hodnoceni-vysledku-vzdelavani-zaku.docx'],
        evaluation: ['2025-predmetovy-hodnoceni-svp.docx']
      }
    },
    integrovany: {
      label: 'integrovaný',
      entries: INTEGROVANY_ENTRIES,
      up: {
        1: ['2025-integrovany-sup-1st.xlsx'],
        2: ['2025-integrovany-sup-2st.xlsx']
      },
      docs: {
        school: ['2025-integrovany-charakteristika-skoly.docx'],
        programme: ['3329-2025-integrovany-charakteristika-svp.docx'],
        pupils: ['2025-integrovany-hodnoceni-vysledku-vzdelavani-zaku.docx'],
        evaluation: ['2025-integrovany-hodnoceni-svp.docx']
      }
    }
  };

  function normalize(text) {
    return String(text == null ? '' : text)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
  }

  function toNumber(value) {
    const number = parseInt(String(value), 10);

    return isNaN(number) ? 0 : number;
  }

  function parseUpRows(rows) {
    const gradeColumns = {};
    const result = { rows: [], noteColumn: -1 };
    let header = -1;

    rows.forEach(function (row, index) {
      if (header >= 0) {
        return;
      }

      const found = {};

      row.forEach(function (cell, column) {
        const match = String(cell).match(/^\s*(\d+)\.\s*ročník/i);

        if (match) {
          found[column] = Number(match[1]);
        }
      });

      if (Object.keys(found).length >= 3) {
        header = index;
        Object.assign(gradeColumns, found);
      }
    });

    if (header < 0) {
      return result;
    }

    rows.slice(0, header + 1).forEach(function (row) {
      row.forEach(function (cell, column) {
        if (/poznámk/i.test(String(cell))) {
          result.noteColumn = column;
        }
      });
    });

    rows.slice(header + 1).forEach(function (row) {
      const name = String(row[0] || '').split('\n')[0].trim();
      const key = normalize(name);

      if (!name || /^(dotace|z disponibilni|celkov|zaklad)/.test(key)) {
        return;
      }

      const hours = {};
      let any = false;

      Object.keys(gradeColumns).forEach(function (column) {
        const value = toNumber(row[column]);

        hours[gradeColumns[column]] = value;
        any = any || String(row[column]).trim() !== '';
      });

      if (any) {
        result.rows.push({
          name: name,
          hours: hours,
          note: result.noteColumn >= 0 ? String(row[result.noteColumn] || '').replace(/\s*\n\s*/g, ' ').trim() : ''
        });
      }
    });

    return result;
  }

  function parseSubjectName(rows) {
    for (let index = 0; index < rows.length; index++) {
      const label = String(rows[index][0]).trim();
      const value = String(rows[index][1] || '').trim();

      if (label.indexOf('Vyučovací předmět') === 0 && value) {
        return value;
      }
    }

    return '';
  }

  function parseTopicRows(rows, byCode) {
    const topics = {};
    const order = [];
    let grade = 0;
    let columns = null;

    function findColumn(row, pattern) {
      return row.findIndex(function (cell) {
        return pattern.test(String(cell).replace(/\s+/g, ' '));
      });
    }

    rows.forEach(function (row) {
      const first = String(row[0] == null ? '' : row[0]).trim();
      const section = first.match(/^(\d+)\.\s*ročník$/);

      if (section) {
        grade = Number(section[1]);
        columns = null;
        return;
      }

      if (grade && !columns && findColumn(row, /^Učivo/) >= 0) {
        columns = {
          school: findColumn(row, /^Školní OVU pro/),
          pt: findColumn(row, /^Školní OVU PT/),
          kk: findColumn(row, /KK/),
          zg: findColumn(row, /ZG/),
          other: findColumn(row, /další/i),
          topic: findColumn(row, /^Učivo/)
        };

        return;
      }

      if (!grade || !columns || !CODE_ONE.test(first)) {
        return;
      }

      const assigned = String(row[columns.school] == null ? '' : row[columns.school]).trim();

      if (['', 'X', 'x', 'None'].indexOf(assigned) >= 0) {
        return;
      }

      let title = String(row[columns.topic] == null ? '' : row[columns.topic]).trim();

      if (!title || title === 'X' || title === 'x') {
        title = '(učivo neuvedeno)';
      }

      const key = grade + '|' + title;

      if (!topics[key]) {
        topics[key] = { grade: grade, title: title, codes: [] };
        order.push(key);
      }

      const codes = [first];

      ['pt', 'kk', 'zg', 'other'].forEach(function (name) {
        if (columns[name] >= 0) {
          codes.push.apply(codes, String(row[columns[name]]).match(CODE_ALL) || []);
        }
      });

      codes.forEach(function (code) {
        if (byCode[code] && topics[key].codes.indexOf(code) < 0) {
          topics[key].codes.push(code);
        }
      });
    });

    return order.map(function (key) {
      return topics[key];
    });
  }

  function primaryField(codes, byCode) {
    const counts = {};
    let best = '';

    codes.forEach(function (code) {
      const outcome = byCode[code];

      if (outcome && outcome.kind === 'area') {
        const key = keyOf(outcome);

        counts[key] = (counts[key] || 0) + 1;

        if (!best || counts[key] > counts[best]) {
          best = key;
        }
      }
    });

    return best;
  }

  function buildSubject(entry, hours, topicGroups, byCode) {
    const subject = {
      name: entry.label,
      hours: hours,
      fields: [],
      topics: [],
      outcomes: [],
      field: ''
    };
    const allCodes = [];
    let counter = 0;

    topicGroups.forEach(function (group) {
      group.topics.forEach(function (topic) {
        counter++;

        subject.topics.push({
          id: 'topic-' + normalize(entry.label).replace(/[^a-z]+/g, '-').slice(0, 14) + '-' + String(counter).padStart(3, '0'),
          title: group.prefix + topic.title,
          grade: String(topic.grade),
          outcomes: topic.codes
        });

        topic.codes.forEach(function (code) {
          if (allCodes.indexOf(code) < 0) {
            allCodes.push(code);
          }
        });
      });
    });

    const main = primaryField(allCodes, byCode);

    if (main) {
      subject.fields.push(main);
    }

    allCodes.forEach(function (code) {
      const key = keyOf(byCode[code]);

      if (subject.fields.indexOf(key) < 0) {
        subject.fields.push(key);
      }
    });

    subject.topics.sort(function (a, b) {
      return Number(a.grade) - Number(b.grade);
    });

    subject.outcomes = allCodes;
    subject.field = main ? byCode[allCodes.find(function (code) {
      return keyOf(byCode[code]) === main;
    })].field : '';

    return subject;
  }

  async function fetchBuffer(candidates) {
    for (let index = 0; index < candidates.length; index++) {
      const url = (BASE + candidates[index]).split('/').map(encodeURIComponent).join('/');
      const response = await fetch(url);

      if (response.ok) {
        return response.arrayBuffer();
      }
    }

    return null;
  }

  async function fetchRows(candidates, sheetFilter) {
    const buffer = await fetchBuffer(candidates);

    if (!buffer) {
      return null;
    }

    const book = XLSX.read(buffer, { type: 'array' });
    const result = {};

    book.SheetNames.forEach(function (name) {
      if (sheetFilter(name)) {
        result[name] = XLSX.utils.sheet_to_json(book.Sheets[name], { header: 1, defval: '' });
      }
    });

    return result;
  }

  async function fetchText(candidates) {
    const buffer = await fetchBuffer(candidates);

    if (!buffer) {
      return '';
    }

    const result = await mammoth.extractRawText({ arrayBuffer: buffer });

    return result.value.trim();
  }

  function splitSchoolText(text) {
    const marker = 'Popis školy';
    const first = text.indexOf(marker);
    const second = first >= 0 ? text.indexOf(marker, first + marker.length) : -1;
    const cut = second >= 0 ? second : first;

    if (cut < 0) {
      return { identification: text.slice(0, 1500), school: text };
    }

    return { identification: text.slice(0, cut).trim(), school: text.slice(cut).trim() };
  }

  function curriculumText(upData) {
    const lines = ['Školní učební plán (import z modelových souborů NPI)', ''];

    [1, 2].forEach(function (stage) {
      const data = upData[stage];

      if (!data || data.rows.length === 0) {
        return;
      }

      lines.push(stage + '. stupeň', '');

      data.rows.forEach(function (row) {
        const parts = Object.keys(row.hours).map(function (grade) {
          return grade + '. r. ' + row.hours[grade];
        });

        lines.push(row.name + ': ' + parts.join(', ') + (row.note ? ' – ' + row.note : ''));
      });

      lines.push('');
    });

    return lines.join('\n');
  }

  async function run(report, options) {
    const model = MODELS[options.model];
    const stages = options.stages;
    const warnings = [];
    const pack = await PackLoader.load(packInfo('rvp-zv'));
    const byCode = {};
    const upData = {};
    const hoursByLabel = {};
    const extraRows = [];
    const subjects = [];

    pack.outcomes.forEach(function (outcome) {
      byCode[outcome.code] = outcome;
    });

    for (const stage of stages) {
      report('Načítám učební plán ' + stage + '. stupně…');

      const sheets = await fetchRows(model.up[stage], function () {
        return true;
      });

      if (!sheets) {
        warnings.push('Chybí soubor učebního plánu ' + stage + '. stupně.');
        continue;
      }

      upData[stage] = parseUpRows(sheets[Object.keys(sheets)[0]]);

      upData[stage].rows.forEach(function (row) {
        const key = normalize(row.name);
        const entry = model.entries.find(function (candidate) {
          return candidate.match.test(key);
        });

        if (entry) {
          hoursByLabel[entry.label] = Object.assign(hoursByLabel[entry.label] || {}, row.hours);
        } else {
          extraRows.push(row);
        }
      });
    }

    for (const entry of model.entries) {
      const hours = hoursByLabel[entry.label];
      const groups = [];

      if (!hours) {
        continue;
      }

      for (const stage of stages) {
        for (const item of (entry['s' + stage] || [])) {
          report('Načítám: ' + entry.label + ' (' + stage + '. stupeň)…');

          const sheets = await fetchRows(item.files, function (name) {
            return name.indexOf('Krok 8') === 0 || name === 'Předmět';
          });

          if (!sheets) {
            warnings.push('Nenalezen soubor: ' + item.files[0]);
            continue;
          }

          const stepName = Object.keys(sheets).find(function (name) {
            return name.indexOf('Krok 8') === 0;
          });
          const subjectName = sheets['Předmět'] ? parseSubjectName(sheets['Předmět']) : '';

          groups.push({
            prefix: item.title === 'auto' ? subjectName + ': ' : item.title,
            topics: stepName ? parseTopicRows(sheets[stepName], byCode) : []
          });
        }
      }

      if (groups.length === 0) {
        warnings.push('Bez zdrojového souboru s učivem (jen hodiny): ' + entry.label);
      }

      subjects.push(buildSubject(entry, hours, groups, byCode));
    }

    extraRows.forEach(function (row) {
      subjects.push({ name: row.name, hours: row.hours, fields: [], topics: [], outcomes: [], field: '' });
      warnings.push('Neznámý předmět z učebního plánu (jen hodiny): ' + row.name);
    });

    report('Načítám texty kapitol…');

    const school = splitSchoolText(await fetchText(model.docs.school));
    const programme = await fetchText(model.docs.programme);
    const pupils = await fetchText(model.docs.pupils);
    const evaluation = await fetchText(model.docs.evaluation);

    return {
      project: {
        id: 'svp-' + Date.now(),
        name: 'ŠVP podle modelu NPI – ' + model.label + (stages.length === 1 ? ' (' + stages[0] + '. stupeň)' : ''),
        rvpId: 'rvp-zv',
        rvpVersion: pack.version,
        scope: stages.length === 2 ? 'full' : 'partial',
        chapters: {
          'identification': school.identification,
          'school-characteristics': school.school,
          'programme-characteristics': programme,
          'curriculum': curriculumText(upData),
          'evaluation': [pupils, evaluation].filter(Boolean).join('\n\n')
        },
        subjects: subjects,
        createdAt: new Date().toISOString()
      },
      warnings: warnings
    };
  }

  function init() {
    const button = document.getElementById('btn-import-npi');
    const status = document.getElementById('import-status');

    button.addEventListener('click', async function () {
      const stageValue = document.getElementById('npi-stage').value;

      button.disabled = true;

      try {
        const result = await run(function (text) {
          status.textContent = text;
        }, {
          model: document.getElementById('npi-model').value,
          stages: stageValue === 'both' ? [1, 2] : [Number(stageValue)]
        });

        await Storage.save(result.project);
        await refreshList();
        await openProject(result.project);

        status.textContent = 'Naimportováno: ' + result.project.subjects.length + ' předmětů. ' +
          (result.warnings.length ? 'Upozornění: ' + result.warnings.join('; ') : '');
      } catch (error) {
        status.textContent = 'Import se nezdařil: ' + error.message;
      }

      button.disabled = false;
    });
  }

  if (typeof document !== 'undefined') {
    init();
  }

  return {
    parseUpRows: parseUpRows,
    parseTopicRows: parseTopicRows,
    parseSubjectName: parseSubjectName,
    buildSubject: buildSubject,
    normalize: normalize,
    MODELS: MODELS
  };
})();
