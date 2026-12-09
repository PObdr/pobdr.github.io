(function () {
  const KINDS = [
    { id: 'area', label: 'Vzdělávací oblasti a obory' },
    { id: 'competence', label: 'Klíčové kompetence' },
    { id: 'literacy', label: 'Základní gramotnosti' },
    { id: 'crosscutting', label: 'Průřezová témata' }
  ];

  const HOUR_RULES = {
    'rvp-zv': [
      'Týdenní hodiny celkem v ročníku (součet všech předmětů): 1.–2. ročník 18–22, 3.–5. ročník 22–26, 6.–7. ročník 28–30, 8.–9. ročník 30–32.',
      'Součet hodin za stupeň: 1. stupeň (1.–5. ročník) přesně 118, 2. stupeň (6.–9. ročník) přesně 122.',
      'Tělesná výchova: minimálně 2 hodiny týdně v každém ročníku 1.–9.',
      'Anglický jazyk: nejpozději od 3. ročníku do 9. ročníku (od 4. ročníku jen tehdy, když je od 1. ročníku povinně jiný cizí jazyk).',
      'Další cizí jazyk (německý, francouzský, španělský): nabídnout nejpozději od 7. ročníku jako povinný nebo volitelný předmět.',
      'Hodiny se hlídají podle názvu hlavního oboru předmětu (první položka v "fields"), např. obor "Anglický jazyk", "Další cizí jazyk", "Tělesná výchova".'
    ],
    'rvp-zss-1': [
      'Týdenní hodiny celkem v ročníku (1.–10. ročník): minimum 20, 20, 21, 21, 22, 22, 25, 25, 27, 27; maximum 22, 22, 26, 26, 26, 30, 30, 32, 32, 32.',
      'Součet hodin: 1. stupeň (1.–6. ročník) 135, 2. stupeň (7.–10. ročník) 114.',
      'Povinně od 1. do 10. ročníku: Čtení a psaní (min. 2 h týdně), Komunikační výchova, Matematika, Tělesná výchova (min. 3 h týdně), oblast Člověk, jeho osobnost a svět práce (min. 3 h týdně dohromady za obory Osobnostní a sociální výchova a Pracovní činnosti).',
      'Informatika od 4. do 10. ročníku, Člověk a jeho svět od 1. do 6. ročníku.'
    ],
    'rvp-zss-2': [
      'Týdenní hodiny celkem v každém ročníku (1.–10. ročník): 18 až 24; za celé 1.–10. ročník celkem 210.',
      'Povinně od 1. do 10. ročníku: Rozumová výchova, Komunikační výchova, Člověk a jeho svět (obor Smyslová výchova), Hudební výchova, Výtvarná výchova, Tělesná výchova (min. 3 h týdně), oblast Člověk, jeho osobnost a svět práce (min. 3 h týdně dohromady za obory Osobnostní a sociální výchova a Pracovní činnosti).'
    ],
    'rvp-pv': [
      'Předškolní vzdělávání nemá učební plán ani hodiny po ročnících: "hours" nech prázdné ({}) a "grade" u učiva nech prázdné ("").',
      'Položky "subjects" odpovídají třídám nebo skupinám integrovaných bloků; "topics" jsou integrované bloky (název bloku, jeho smysl a účel popiš do názvu nebo do kapitoly Vzdělávací obsah) a v "outcomes" mají očekávané výsledky učení, ke kterým blok směřuje.'
    ]
  };

  let checked = null;

  function stageOf(node) {
    if (/1\. stupeň/.test(node)) {
      return '1';
    }

    if (/2\. stupeň/.test(node)) {
      return '2';
    }

    return '';
  }

  function selectOutcomes(pack, options) {
    return pack.outcomes.filter(function (outcome) {
      const stage = stageOf(outcome.node);

      if (options.kinds.indexOf(outcome.kind) < 0) {
        return false;
      }

      return options.stage === 'both' || !stage || stage === options.stage;
    });
  }

  function groupOutcomes(outcomes) {
    const groups = {};
    const order = [];

    outcomes.forEach(function (outcome) {
      const key = keyOf(outcome);

      if (!groups[key]) {
        groups[key] = [];
        order.push(key);
      }

      groups[key].push(outcome);
    });

    return order.map(function (key) {
      return { key: key, outcomes: groups[key] };
    });
  }

  function exampleJson(pack, rvpId) {
    const chapters = {};

    pack.chapters.forEach(function (chapter) {
      chapters[chapter.id] = 'Text kapitoly: ' + chapter.title;
    });

    return JSON.stringify({
      id: 'svp-1',
      name: 'Název ŠVP',
      rvpId: rvpId,
      scope: 'full',
      chapters: chapters,
      subjects: [
        {
          name: 'Název předmětu',
          hours: { 1: 5, 2: 5 },
          fields: ['<klíč hlavního oboru ze seznamu>', '<další klíč ze seznamu>'],
          topics: [
            {
              id: 't-001',
              title: 'Název učiva',
              grade: '1',
              outcomes: ['<KÓD ZE SEZNAMU>', '<KÓD ZE SEZNAMU>']
            }
          ]
        }
      ],
      createdAt: '2026-01-01T00:00:00.000Z'
    }, null, 2);
  }

  function buildPrompt(pack, rvpId, options) {
    const outcomes = selectOutcomes(pack, options);
    const maxGrade = rvpId === 'rvp-zv' ? 9 : 10;
    const lines = [];

    lines.push('# Zadání: vytvoř školní vzdělávací program (ŠVP) jako soubor JSON');
    lines.push('');
    lines.push('Program: ' + pack.title + ' (rvpId: ' + rvpId + ')');
    lines.push('');
    lines.push('## Úkol');
    lines.push('');
    lines.push('Vytvoř ŠVP pro školu popsanou níže a vrať ho jako jediný platný JSON objekt ve formátu popsaném dále.');
    lines.push('Odpověď nesmí obsahovat nic jiného než JSON (žádný úvodní text, žádné Markdown ohraničení). Použij odsazení dvěma mezerami.');
    lines.push('');
    lines.push('## Údaje o škole (doplň před odesláním)');
    lines.push('');
    lines.push('- Název, místo a typ školy:');
    lines.push('- Počet tříd a žáků, specifika (např. třídy s rozšířenou výukou):');
    lines.push('- Zaměření a vize školy:');
    lines.push('- Model (předmětový, integrovaný, jiný) a požadavky na disponibilní hodiny:');
    lines.push('- Vyučované cizí jazyky:');
    lines.push('');
    lines.push('## Formát souboru');
    lines.push('');
    lines.push('```json');
    lines.push(exampleJson(pack, rvpId));
    lines.push('```');
    lines.push('');
    lines.push('Vysvětlení polí:');
    lines.push('');
    lines.push('- `id`: libovolný řetězec, např. "svp-" a číslo.');
    lines.push('- `rvpId`: přesně "' + rvpId + '".');
    lines.push('- `scope`: "full" pro úplné ŠVP, "partial" pro část (např. jen jeden stupeň; hodiny se pak nekontrolují).');
    lines.push('- `chapters`: objekt, jehož klíče jsou identifikátory kapitol uvedené níže a hodnoty jsou souvislé texty.');
    lines.push('- `subjects[].name`: název vyučovacího předmětu nebo skupiny.');
    lines.push('- `subjects[].hours`: objekt, klíče jsou čísla ročníků jako řetězce, hodnoty jsou týdenní hodiny (celé číslo).');
    lines.push('- `subjects[].fields`: pole klíčů oborů ze seznamu výstupů níže (přesně ve tvaru `druh|oblast|obor`). První položka je hlavní obor předmětu. Uveď všechny obory, ze kterých předmět plní výstupy, včetně klíčových kompetencí, gramotností a průřezových témat.');
    lines.push('- `subjects[].topics[]`: učivo. `title` je název učiva, `grade` je ročník jako řetězec ("1" až "' + maxGrade + '", u RVP PV prázdný řetězec), `outcomes` jsou kódy výstupů ze seznamu.');
    lines.push('- `topics[].id`: unikátní v rámci souboru, např. "t-001".');
    lines.push('- Pole `outcomes` a `field` u předmětu nevyplňuj, nástroj je dopočítá.');
    lines.push('');
    lines.push('## Kapitoly ŠVP (klíče v `chapters`)');
    lines.push('');

    pack.chapters.forEach(function (chapter) {
      lines.push('- `' + chapter.id + '`: ' + chapter.title + (chapter.required ? ' (povinná)' : ''));
    });

    lines.push('');
    lines.push('Kapitoly naplň souvislým textem v češtině podle údajů o škole. Kapitola s učebním plánem má vystihovat tabulku hodin v `subjects`.');
    lines.push('');
    lines.push('## Pravidla, která musí ŠVP splňovat');
    lines.push('');

    (HOUR_RULES[rvpId] || []).forEach(function (rule) {
      lines.push('- ' + rule);
    });

    lines.push('- Používej jen kódy výstupů a klíče oborů ze seznamu níže. Žádné kódy nevymýšlej a neměň je.');
    lines.push('- Každý výstup ze seznamu má být pokryt alespoň jedním učivem v nějakém předmětu. Výstupy klíčových kompetencí, gramotností a průřezových témat přiřaď k učivům předmětů, kde se skutečně rozvíjejí (kódy můžeš vložit do `outcomes` jakéhokoli učiva).');
    lines.push('- Učivo přiřaď k ročníku, který odpovídá uzlovému bodu výstupu (učivo může plnit výstup nejpozději v ročníku uzlového bodu, u 2. stupně ZV jen v ročnících 6.–9.).');
    lines.push('- Učiva piš stručně (název, ne celé věty) a seskup výstupy do rozumných celků (zpravidla 3 až 8 výstupů na učivo).');
    lines.push('- Odpověď musí být validní JSON: bez komentářů, bez čárek za posledními položkami.');
    lines.push('');
    lines.push('## Seznam výstupů a klíčů oborů');
    lines.push('');
    lines.push('Formát řádku: `KÓD | uzlový bod | znění výstupu`. Nadpis každé skupiny obsahuje klíč oboru pro pole `fields`.');
    lines.push('');

    KINDS.forEach(function (kind) {
      const groups = groupOutcomes(outcomes.filter(function (outcome) {
        return outcome.kind === kind.id;
      }));

      if (groups.length === 0) {
        return;
      }

      lines.push('### ' + kind.label);
      lines.push('');

      groups.forEach(function (group) {
        lines.push('#### Klíč oboru: `' + group.key + '`');
        lines.push('');

        group.outcomes.forEach(function (outcome) {
          lines.push(outcome.code + ' | ' + outcome.node + ' | ' + outcome.text);
        });

        lines.push('');
      });
    });

    return lines.join('\n');
  }

  function download(text, name) {
    const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
    const link = document.createElement('a');

    link.href = URL.createObjectURL(blob);
    link.download = name;
    link.click();
  }

  function selectedKinds() {
    return KINDS.filter(function (kind) {
      return document.getElementById('ai-kind-' + kind.id).checked;
    }).map(function (kind) {
      return kind.id;
    });
  }

  function addMessage(list, level, text) {
    list.appendChild(element('li', text, level));
  }

  function mainFieldName(subject, byCode) {
    const key = (subject.fields || [])[0];

    if (key) {
      return key.split('|')[2] || '';
    }

    for (const topic of (subject.topics || [])) {
      for (const code of (topic.outcomes || [])) {
        if (byCode[code] && byCode[code].kind === 'area') {
          return byCode[code].field;
        }
      }
    }

    return '';
  }

  async function checkProject(project, list) {
    const info = packInfo(project.rvpId);
    let errors = 0;

    if (!info) {
      addMessage(list, 'error', 'Neznámé rvpId: ' + project.rvpId);
      return null;
    }

    const pack = await PackLoader.load(info);
    const byCode = {};
    const unknown = new Set();
    const used = new Set();

    pack.outcomes.forEach(function (outcome) {
      byCode[outcome.code] = outcome;
    });

    project.chapters = project.chapters || {};
    project.scope = project.scope || 'full';
    project.subjects = project.subjects || [];

    project.subjects.forEach(function (subject) {
      subject.hours = subject.hours || {};
      subject.topics = subject.topics || [];
      subject.outcomes = [];

      subject.topics.forEach(function (topic) {
        topic.outcomes = topic.outcomes || [];

        topic.outcomes.forEach(function (code) {
          if (byCode[code]) {
            used.add(code);
            subject.outcomes.push(code);
          } else {
            unknown.add(code);
          }
        });
      });

      subject.field = mainFieldName(subject, byCode);
    });

    if (unknown.size > 0) {
      errors++;
      addMessage(list, 'error', 'Neznámé kódy výstupů (' + unknown.size + '): ' +
        Array.from(unknown).slice(0, 20).join(', ') + (unknown.size > 20 ? ', …' : ''));
    }

    Validator.run(project, pack).forEach(function (message) {
      if (message.level === 'error') {
        errors++;
      }

      addMessage(list, message.level, message.message);
    });

    addMessage(list, 'ok', 'Předměty: ' + project.subjects.length + ', pokryté výstupy: ' +
      used.size + ' / ' + pack.outcomes.length + '.');

    return { project: project, errors: errors };
  }

  async function fillTargets(project) {
    const select = document.getElementById('ai-target');
    const saved = await Storage.list();
    const newOption = element('option', 'Nový projekt');

    select.innerHTML = '';
    newOption.value = '';
    select.appendChild(newOption);

    saved.filter(function (item) {
      return item.rvpId === project.rvpId;
    }).forEach(function (item) {
      const option = element('option', 'Přidat do projektu: ' + item.name);

      option.value = item.id;
      select.appendChild(option);
    });

    if (currentProject && currentProject.rvpId === project.rvpId) {
      select.value = currentProject.id;
    }

    document.getElementById('ai-import').hidden = false;
  }

  function uniqueTopicId(used) {
    let id;

    do {
      id = 'topic-' + Date.now() + '-' + Math.floor(Math.random() * 100000);
    } while (used.has(id));

    return id;
  }

  function mergeInto(target, source) {
    const usedIds = new Set();
    const result = { added: 0, extended: 0, chapters: 0 };

    target.chapters = target.chapters || {};
    target.subjects = target.subjects || [];

    target.subjects.forEach(function (subject) {
      (subject.topics || []).forEach(function (topic) {
        usedIds.add(topic.id);
      });
    });

    Object.keys(source.chapters || {}).forEach(function (key) {
      if (source.chapters[key] && !target.chapters[key]) {
        target.chapters[key] = source.chapters[key];
        result.chapters++;
      }
    });

    source.subjects.forEach(function (incoming) {
      const existing = target.subjects.find(function (subject) {
        return subject.name.trim().toLowerCase() === incoming.name.trim().toLowerCase();
      });

      incoming.topics.forEach(function (topic) {
        if (!topic.id || usedIds.has(topic.id)) {
          topic.id = uniqueTopicId(usedIds);
        }

        usedIds.add(topic.id);
      });

      if (!existing) {
        target.subjects.push(incoming);
        result.added++;
        return;
      }

      existing.fields = existing.fields || [];
      existing.hours = existing.hours || {};
      existing.topics = existing.topics || [];

      (incoming.fields || []).forEach(function (key) {
        if (existing.fields.indexOf(key) < 0) {
          existing.fields.push(key);
        }
      });

      Object.keys(incoming.hours || {}).forEach(function (grade) {
        if (!existing.hours[grade]) {
          existing.hours[grade] = incoming.hours[grade];
        }
      });

      incoming.topics.forEach(function (topic) {
        existing.topics.push(topic);
      });

      result.extended++;
    });

    return result;
  }

  async function importChecked() {
    const status = document.getElementById('ai-status');
    const targetId = document.getElementById('ai-target').value;
    let project;

    if (!checked) {
      return;
    }

    if (!targetId) {
      checked.id = 'svp-' + Date.now();
      await Storage.save(checked);
      await refreshList();
      await openProject(checked);
      status.textContent = 'Projekt byl vytvořen a otevřen.';
      return;
    }

    if (currentProject && currentProject.id === targetId) {
      project = currentProject;
    } else {
      const saved = await Storage.list();

      project = saved.find(function (item) {
        return item.id === targetId;
      });
    }

    if (!project) {
      status.textContent = 'Cílový projekt se nepodařilo najít.';
      return;
    }

    const result = mergeInto(project, checked);

    await Storage.save(project);
    await refreshList();
    await openProject(project);

    status.textContent = 'Přidáno předmětů: ' + result.added + ', rozšířeno stávajících: ' +
      result.extended + ', doplněno prázdných kapitol: ' + result.chapters + '.';
  }

  async function onCheck(file) {
    const list = document.getElementById('ai-report');
    let project;

    list.innerHTML = '';
    checked = null;
    document.getElementById('ai-import').hidden = true;

    try {
      project = JSON.parse(await file.text());
    } catch (error) {
      addMessage(list, 'error', 'Soubor není platný JSON: ' + error.message);
      return;
    }

    if (!project || !Array.isArray(project.subjects)) {
      addMessage(list, 'error', 'Chybí pole "subjects".');
      return;
    }

    try {
      const result = await checkProject(project, list);

      if (result) {
        checked = result.project;

        addMessage(list, result.errors > 0 ? 'warning' : 'ok', result.errors > 0
          ? 'Nalezené chyby (' + result.errors + ') lze po importu opravit v editoru.'
          : 'Soubor lze importovat.');

        await fillTargets(checked);
      }
    } catch (error) {
      addMessage(list, 'error', error.message);
    }
  }

  function init() {
    const select = document.getElementById('ai-rvp');

    packs.forEach(function (pack) {
      if (pack.hidden) {
        return;
      }

      const option = element('option', pack.title);

      option.value = pack.id;
      select.appendChild(option);
    });

    document.getElementById('btn-ai-prompt').addEventListener('click', async function () {
      const status = document.getElementById('ai-status');
      const rvpId = select.value;

      try {
        status.textContent = 'Připravuji zadání…';

        const pack = await PackLoader.load(packInfo(rvpId));
        const text = buildPrompt(pack, rvpId, {
          kinds: selectedKinds(),
          stage: document.getElementById('ai-stage').value
        });

        download(text, 'zadani-pro-ai-' + rvpId + '.md');
        status.textContent = 'Zadání má ' + Math.round(text.length / 1000) + ' tisíc znaků.';
      } catch (error) {
        status.textContent = 'Zadání se nepodařilo vytvořit: ' + error.message;
      }
    });

    document.getElementById('btn-ai-check').addEventListener('click', function () {
      document.getElementById('ai-file').click();
    });

    document.getElementById('ai-file').addEventListener('change', function (event) {
      if (event.target.files[0]) {
        onCheck(event.target.files[0]);
      }

      event.target.value = '';
    });

    document.getElementById('btn-ai-import').addEventListener('click', function () {
      importChecked().catch(function (error) {
        document.getElementById('ai-status').textContent = 'Import se nepodařil: ' + error.message;
      });
    });
  }

  init();
})();
