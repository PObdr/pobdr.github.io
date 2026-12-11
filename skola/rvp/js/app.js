let currentProject = null;
let currentPack = null;
let fieldList = [];
let gradeMax = 0;
let saveTimer = null;

const packs = [
  {
    id: 'rvp-zv',
    title: 'RVP ZV – základní vzdělávání',
    xlsx: 'data/Základní vzdělávání.xlsx'
  },
  {
    id: 'rvp-pv',
    title: 'RVP PV – předškolní vzdělávání',
    xlsx: 'data/Předškolní vzdělávání.xlsx'
  },
  {
    id: 'rvp-zss-1',
    title: 'RVP ZŠS – Díl I (středně těžké mentální postižení)',
    xlsx: 'data/Základní škola speciální.xlsx',
    part: 'I'
  },
  {
    id: 'rvp-zss-2',
    title: 'RVP ZŠS – Díl II (těžké mentální postižení)',
    xlsx: 'data/Základní škola speciální.xlsx',
    part: 'II'
  },
  {
    id: 'rvp-zss',
    title: 'RVP ZŠS – oba díly (starší projekty)',
    xlsx: 'data/Základní škola speciální.xlsx',
    hidden: true
  }
];

const TERMS = {
  topic: ['Učivo', 'Integrovaný blok'],
  newTopic: ['Nové učivo', 'Nový integrovaný blok'],
  addTopic: ['Přidat učivo', 'Přidat integrovaný blok'],
  removeTopic: ['Odstranit učivo', 'Odstranit integrovaný blok'],
  topicName: ['Název učiva', 'Název integrovaného bloku'],
  subjectTopics: ['Učivo předmětu', 'Integrované bloky předmětu'],
  tableTitle: ['Učivo – tabulka a hromadné úpravy', 'Integrované bloky – tabulka a hromadné úpravy'],
  searchTopics: ['Hledat v učivě nebo kódech výstupů', 'Hledat v integrovaných blocích nebo kódech výstupů'],
  topicsSheet: ['Učivo', 'Integrované bloky']
};

function $(id) {
  return document.getElementById(id);
}

function element(tag, text, className) {
  const node = document.createElement(tag);

  if (text) {
    node.textContent = text;
  }

  if (className) {
    node.className = className;
  }

  return node;
}

function packInfo(id) {
  return packs.find(function (pack) {
    return pack.id === id;
  });
}

function term(key) {
  const preschool = Boolean(currentProject) && currentProject.rvpId === 'rvp-pv';

  return TERMS[key][preschool ? 1 : 0];
}

function saveSoon() {
  clearTimeout(saveTimer);

  saveTimer = setTimeout(function () {
    Storage.save(currentProject);
    $('save-state').textContent = 'Uloženo ' + new Date().toLocaleTimeString('cs-CZ');
  }, 500);
}

function createProject(pack, scope) {
  return {
    id: 'svp-' + Date.now(),
    name: 'Nové ŠVP',
    rvpId: pack.id,
    rvpVersion: pack.version,
    scope: scope,
    chapters: {},
    subjects: [],
    createdAt: new Date().toISOString()
  };
}

function createSubject() {
  return {
    name: 'Nový předmět',
    hours: {},
    fields: [],
    topics: [],
    outcomes: []
  };
}

function createTopic() {
  return {
    id: 'topic-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
    title: '',
    grade: '',
    outcomes: []
  };
}

function keyOf(outcome) {
  return outcome.kind + '|' + outcome.area + '|' + outcome.field;
}

function normalizeText(text) {
  return String(text == null ? '' : text)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeSubject(subject) {
  subject.hours = subject.hours || {};
  subject.fields = subject.fields || [];

  if (!subject.topics) {
    const old = subject.plan || {};
    const codes = Object.keys(old).length ? Object.keys(old) : (subject.outcomes || []);

    subject.topics = codes.map(function (code) {
      const topic = createTopic();
      const entry = old[code] || {};

      topic.title = entry.topics || code;
      topic.grade = entry.grade || '';
      topic.outcomes = [code];

      return topic;
    });

    delete subject.plan;
  }

  subject.topics.forEach(function (topic) {
    topic.outcomes.forEach(function (code) {
      const outcome = currentPack.outcomes.find(function (item) {
        return item.code === code;
      });

      if (outcome && subject.fields.indexOf(keyOf(outcome)) < 0) {
        subject.fields.push(keyOf(outcome));
      }
    });
  });

  syncSubject(subject);
}

function syncSubject(subject) {
  const all = new Set();

  subject.topics.forEach(function (topic) {
    topic.outcomes.forEach(function (code) {
      all.add(code);
    });
  });

  subject.outcomes = Array.from(all);

  const first = fieldList.find(function (item) {
    return item.key === subject.fields[0];
  });

  subject.field = first ? first.field : '';
}

function buildFieldList(pack) {
  const seen = {};

  pack.outcomes.forEach(function (outcome) {
    const key = keyOf(outcome);

    if (!seen[key]) {
      seen[key] = {
        key: key,
        kind: outcome.kind,
        area: outcome.area,
        field: outcome.field
      };
    }
  });

  return Object.keys(seen).map(function (key) {
    return seen[key];
  });
}

function fieldLabel(item) {
  const title = PackLoader.kindTitles[item.kind];
  const name = item.field && item.field !== item.area
    ? item.area + ' / ' + item.field
    : item.area;

  return title + ': ' + name;
}

function gradeRange(node) {
  const match = node.match(/(\d+)\. ročník/);

  if (!match) {
    return null;
  }

  return { max: Number(match[1]) };
}

function computeGradeMax(pack) {
  let max = 0;

  pack.outcomes.forEach(function (outcome) {
    const range = gradeRange(outcome.node);

    if (range && range.max > max) {
      max = range.max;
    }
  });

  return max;
}

function subjectOutcomes(subject) {
  return currentPack.outcomes.filter(function (outcome) {
    return subject.fields.indexOf(keyOf(outcome)) >= 0;
  });
}

function renderChapters() {
  const box = $('chapters');

  box.innerHTML = '';

  currentPack.chapters.forEach(function (chapter) {
    const label = element('label', chapter.title + (chapter.required ? ' *' : ''));
    const area = document.createElement('textarea');

    area.rows = 4;
    area.value = currentProject.chapters[chapter.id] || '';
    area.addEventListener('input', function () {
      currentProject.chapters[chapter.id] = area.value;
      saveSoon();
    });

    box.appendChild(label);
    box.appendChild(area);
  });
}

function renderHours(subject, container) {
  if (gradeMax === 0) {
    container.appendChild(element(
      'p',
      'Tato část RVP nemá hodinovou dotaci po ročnících.',
      'warning'
    ));
    return;
  }

  const row = element('div', '', 'hours');

  for (let grade = 1; grade <= gradeMax; grade++) {
    const label = element('label', grade + '. r.', 'hour');
    const input = document.createElement('input');

    input.type = 'number';
    input.min = 0;
    input.value = subject.hours[grade] || '';
    input.addEventListener('input', function () {
      subject.hours[grade] = Number(input.value) || 0;
      saveSoon();
    });

    label.appendChild(input);
    row.appendChild(label);
  }

  container.appendChild(row);
}

function renderOutcomePicker(subject, topic, container, onChange) {
  const pool = subjectOutcomes(subject);

  if (pool.length === 0) {
    container.appendChild(element('p', 'Nejdříve přidejte předmětu obor, ze kterého se výstupy berou, nebo výstup vyhledejte výše.', 'warning'));
    return;
  }

  subject.fields.forEach(function (key) {
    const item = fieldList.find(function (candidate) {
      return candidate.key === key;
    });
    const nodes = {};
    const order = [];

    if (!item) {
      return;
    }

    container.appendChild(element('h5', fieldLabel(item)));

    pool.filter(function (outcome) {
      return keyOf(outcome) === key;
    }).forEach(function (outcome) {
      if (!nodes[outcome.node]) {
        nodes[outcome.node] = [];
        order.push(outcome.node);
      }

      nodes[outcome.node].push(outcome);
    });

    order.forEach(function (node) {
      const block = element('details', '', 'node');
      const summary = element('summary');

      function updateSummary() {
        const count = nodes[node].filter(function (outcome) {
          return topic.outcomes.indexOf(outcome.code) >= 0;
        }).length;

        summary.textContent = (node || 'Bez uzlového bodu') + ' (' + count + ' / ' + nodes[node].length + ')';
      }

      updateSummary();
      block.appendChild(summary);

      nodes[node].forEach(function (outcome) {
        const row = element('label', '', 'outcome');
        const box = document.createElement('input');

        box.type = 'checkbox';
        box.checked = topic.outcomes.indexOf(outcome.code) >= 0;
        box.addEventListener('change', function () {
          const index = topic.outcomes.indexOf(outcome.code);

          if (box.checked && index < 0) {
            topic.outcomes.push(outcome.code);
          }

          if (!box.checked && index >= 0) {
            topic.outcomes.splice(index, 1);
          }

          updateSummary();
          onChange();
        });

        row.appendChild(box);
        row.appendChild(document.createTextNode(' ' + outcome.code + ': ' + outcome.text));
        block.appendChild(row);
      });

      container.appendChild(block);
    });
  });
}

function outcomeSearchText(outcome) {
  if (!outcome.searchText) {
    outcome.searchText = normalizeText([
      outcome.code,
      outcome.text,
      outcome.node,
      outcome.field,
      outcome.area
    ].join(' '));
  }

  return outcome.searchText;
}

function renderOutcomeFinder(subject, topic, onPick) {
  const LIMIT = 40;
  const box = element('div', '', 'finder');
  const input = document.createElement('input');
  const info = element('p', '', 'stat');
  const list = element('div', '', 'finder-results');
  let timer = null;

  input.type = 'text';
  input.placeholder = 'Kód nebo text výstupu, např. MAT-MAT-004 nebo zlomky';
  list.style.maxHeight = '18rem';
  list.style.overflowY = 'auto';

  function hintText(outcome) {
    const known = subject.fields.indexOf(keyOf(outcome)) >= 0;

    if (known) {
      return ' [obor už je v předmětu]';
    }

    return ' [přidá do předmětu: ' + fieldLabel(fieldList.find(function (item) {
      return item.key === keyOf(outcome);
    })) + ']';
  }

  function renderResults() {
    const words = normalizeText(input.value).split(' ').filter(Boolean);

    list.innerHTML = '';

    if (words.length === 0) {
      info.textContent = '';
      return;
    }

    const found = currentPack.outcomes.filter(function (outcome) {
      const text = outcomeSearchText(outcome);

      return words.every(function (word) {
        return text.indexOf(word) >= 0;
      });
    });

    info.textContent = 'Nalezeno výstupů: ' + found.length +
      (found.length > LIMIT ? ' (zobrazeno prvních ' + LIMIT + ', upřesněte hledání)' : '');

    found.slice(0, LIMIT).forEach(function (outcome) {
      const row = element('label', '', 'outcome-row outcome');
      const check = document.createElement('input');
      const hint = element('small', hintText(outcome), 'warning');

      check.type = 'checkbox';
      check.checked = topic.outcomes.indexOf(outcome.code) >= 0;
      check.addEventListener('change', function () {
        const index = topic.outcomes.indexOf(outcome.code);
        let fieldAdded = false;

        if (check.checked && index < 0) {
          topic.outcomes.push(outcome.code);

          if (subject.fields.indexOf(keyOf(outcome)) < 0) {
            subject.fields.push(keyOf(outcome));
            fieldAdded = true;
          }
        }

        if (!check.checked && index >= 0) {
          topic.outcomes.splice(index, 1);
        }

        hint.textContent = hintText(outcome);
        onPick(fieldAdded);
      });

      row.appendChild(check);
      row.appendChild(document.createTextNode(' ' + outcome.code + ': ' + outcome.text + ' '));
      row.appendChild(hint);
      list.appendChild(row);
    });
  }

  input.addEventListener('input', function () {
    clearTimeout(timer);
    timer = setTimeout(renderResults, 200);
  });

  box.appendChild(input);
  box.appendChild(info);
  box.appendChild(list);

  return box;
}

function renderFieldOutcomes(subject, item) {
  const block = element('details', '', 'node');
  const summary = element('summary');
  const body = element('div', '', 'field-outcomes');

  function outcomesOf() {
    return currentPack.outcomes.filter(function (outcome) {
      return keyOf(outcome) === item.key;
    });
  }

  function topicsFor(code) {
    return subject.topics.filter(function (topic) {
      return topic.outcomes.indexOf(code) >= 0;
    });
  }

  function fulfilled() {
    return outcomesOf().filter(function (outcome) {
      return topicsFor(outcome.code).length > 0;
    });
  }

  function updateSummary() {
    summary.textContent = 'Splněné výstupy oboru (' + fulfilled().length + ' / ' + outcomesOf().length + ')';
  }

  function build() {
    const done = fulfilled();
    let node = null;

    body.innerHTML = '';

    if (done.length === 0) {
      body.appendChild(element('p', 'Zatím žádný výstup tohoto oboru není splněn učivem tohoto předmětu.', 'warning'));
      return;
    }

    done.forEach(function (outcome) {
      const entry = element('div', '', 'outcome-entry');
      const head = element('p', outcome.code + ': ' + outcome.text, 'outcome');

      if (outcome.node !== node) {
        node = outcome.node;
        body.appendChild(element('h5', node || 'Bez uzlového bodu'));
      }

      head.style.marginBottom = '0.15rem';
      head.style.fontWeight = '600';
      entry.style.margin = '0.5rem 0';
      entry.appendChild(head);

      topicsFor(outcome.code).forEach(function (topic) {
        const line = element('p', '→ ' + (topic.title || term('newTopic')), 'outcome ok');

        line.style.margin = '0 0 0.1rem 1.25rem';
        entry.appendChild(line);
      });

      body.appendChild(entry);
    });
  }

  block.refresh = function () {
    updateSummary();

    if (block.open) {
      build();
    }
  };

  block.addEventListener('toggle', function () {
    if (block.open) {
      updateSummary();
      build();
    }
  });

  updateSummary();
  block.appendChild(summary);
  block.appendChild(body);

  return block;
}

function renderTopicCard(subject, topic, onChange, onRemove, onFieldsChanged) {
  const card = element('details', '', 'node topic');
  const summary = element('summary');
  const title = document.createElement('input');
  const picker = element('div', '', 'picker');
  const remove = element('button', term('removeTopic'), 'danger');

  function updateSummary() {
    summary.textContent = (topic.title || term('newTopic')) +
      (topic.grade ? ' – ' + topic.grade + '. ročník' : '') +
      ' (výstupů: ' + topic.outcomes.length + ')';
  }

  function handlePickerChange() {
    syncSubject(subject);
    updateSummary();
    onChange();
    saveSoon();
  }

  function buildPicker() {
    picker.innerHTML = '';
    renderOutcomePicker(subject, topic, picker, handlePickerChange);
  }

  const finder = renderOutcomeFinder(subject, topic, function (fieldAdded) {
    syncSubject(subject);

    if (fieldAdded && onFieldsChanged) {
      onFieldsChanged();
    }

    if (card.open) {
      buildPicker();
    }

    updateSummary();
    onChange();
    saveSoon();
  });

  title.value = topic.title;
  title.placeholder = term('topicName');
  title.addEventListener('input', function () {
    topic.title = title.value;
    updateSummary();
    saveSoon();
  });

  card.appendChild(summary);
  card.appendChild(element('label', term('topic')));
  card.appendChild(title);

  if (gradeMax > 0) {
    const label = element('label', 'Ročník: ', 'inline');
    const grade = document.createElement('select');

    grade.appendChild(element('option', 'nezadáno'));
    grade.firstChild.value = '';

    for (let value = 1; value <= gradeMax; value++) {
      const option = element('option', value + '.');

      option.value = value;
      grade.appendChild(option);
    }

    grade.value = topic.grade;
    grade.addEventListener('change', function () {
      topic.grade = grade.value;
      updateSummary();
      saveSoon();
    });

    label.appendChild(grade);
    card.appendChild(label);
  }

  card.appendChild(element('label', 'Najít a přidat výstup (hledá podle kódu i textu v celém RVP)'));
  card.appendChild(finder);

  card.appendChild(element('label', 'Výstupy, které ' + (term('topic') === 'Učivo' ? 'učivo' : 'blok') + ' naplňuje'));
  card.appendChild(picker);

  card.addEventListener('toggle', function () {
    if (card.open) {
      buildPicker();
    }
  });

  remove.type = 'button';
  remove.addEventListener('click', function () {
    onRemove();
  });
  card.appendChild(remove);

  updateSummary();

  return card;
}

function renderSubjectCard(subject, wasOpen) {
  const card = element('details', '', 'subject');
  const summary = element('summary', subject.name);
  const name = document.createElement('input');
  const fieldBox = element('div', '', 'field-sections');
  const topicBox = element('div', '', 'topics');
  const adder = element('div', '', 'adder');
  const select = document.createElement('select');
  const add = element('button', 'Přidat obor / oblast');
  const addTopic = element('button', term('addTopic'));
  const remove = element('button', 'Odstranit předmět', 'danger');
  const stat = element('p', '', 'stat');
  let fieldViews = [];

  function updateStat() {
    const pool = subjectOutcomes(subject);
    const done = pool.filter(function (outcome) {
      return subject.outcomes.indexOf(outcome.code) >= 0;
    }).length;

    stat.textContent = 'Výstupy oborů předmětu pokryté učivem: ' + done + ' / ' + pool.length;

    fieldViews.forEach(function (view) {
      view.refresh();
    });

    renderCoverage();
  }

  function refreshFields() {
    fieldBox.innerHTML = '';
    select.innerHTML = '';
    fieldViews = [];

    fieldList.forEach(function (item) {
      if (subject.fields.indexOf(item.key) >= 0) {
        const row = element('div', '', 'field-head');
        const drop = element('button', 'Odebrat');
        const view = renderFieldOutcomes(subject, item);

        row.appendChild(element('span', fieldLabel(item)));
        drop.type = 'button';
        drop.addEventListener('click', function () {
          removeField(subject, item);
          refreshFields();
          refreshTopics();
          updateStat();
        });
        row.appendChild(drop);
        fieldBox.appendChild(row);

        fieldViews.push(view);
        fieldBox.appendChild(view);
      } else {
        const option = element('option', fieldLabel(item));

        option.value = item.key;
        select.appendChild(option);
      }
    });
  }

  function refreshTopics() {
    topicBox.innerHTML = '';

    subject.topics.forEach(function (topic) {
      topicBox.appendChild(renderTopicCard(subject, topic, updateStat, function () {
        subject.topics.splice(subject.topics.indexOf(topic), 1);
        syncSubject(subject);
        refreshTopics();
        updateStat();
        saveSoon();
      }, refreshFields));
    });
  }

  card.open = Boolean(wasOpen);
  name.value = subject.name;
  name.addEventListener('input', function () {
    subject.name = name.value;
    summary.textContent = name.value;
    saveSoon();
  });

  add.type = 'button';
  add.addEventListener('click', function () {
    if (select.value) {
      subject.fields.push(select.value);
      syncSubject(subject);
      refreshFields();
      refreshTopics();
      updateStat();
      saveSoon();
    }
  });

  addTopic.type = 'button';
  addTopic.addEventListener('click', function () {
    subject.topics.push(createTopic());
    refreshTopics();
    saveSoon();
  });

  remove.type = 'button';
  remove.addEventListener('click', function () {
    currentProject.subjects.splice(currentProject.subjects.indexOf(subject), 1);
    card.remove();
    renderCoverage();
    saveSoon();
  });

  card.appendChild(summary);
  card.appendChild(element('label', 'Název předmětu'));
  card.appendChild(name);
  card.appendChild(element('label', 'Hodinová dotace v ročnících'));
  renderHours(subject, card);

  card.appendChild(element('label', 'Obory a oblasti, ze kterých předmět plní výstupy (lze i z jiných oblastí)'));
  card.appendChild(fieldBox);
  adder.appendChild(select);
  adder.appendChild(add);
  card.appendChild(adder);

  card.appendChild(element('label', term('subjectTopics')));
  card.appendChild(topicBox);
  card.appendChild(addTopic);
  card.appendChild(stat);
  card.appendChild(remove);

  refreshFields();
  refreshTopics();
  updateStat();

  return card;
}

function removeField(subject, item) {
  const removed = new Set();

  subject.fields = subject.fields.filter(function (key) {
    return key !== item.key;
  });

  currentPack.outcomes.forEach(function (outcome) {
    if (keyOf(outcome) === item.key) {
      removed.add(outcome.code);
    }
  });

  subject.topics.forEach(function (topic) {
    topic.outcomes = topic.outcomes.filter(function (code) {
      return !removed.has(code);
    });
  });

  syncSubject(subject);
  saveSoon();
}

function renderSubjects() {
  const box = $('subjects');

  box.innerHTML = '';

  currentProject.subjects.forEach(function (subject) {
    box.appendChild(renderSubjectCard(subject, false));
  });
}

function renderCoverage() {
  const covered = new Set();
  const table = $('coverage');

  currentProject.subjects.forEach(function (subject) {
    subject.outcomes.forEach(function (code) {
      covered.add(code);
    });
  });

  table.innerHTML = '';

  Object.keys(PackLoader.kindTitles).forEach(function (kind) {
    const all = currentPack.outcomes.filter(function (outcome) {
      return outcome.kind === kind;
    });

    if (all.length === 0) {
      return;
    }

    const done = all.filter(function (outcome) {
      return covered.has(outcome.code);
    }).length;
    const row = document.createElement('tr');

    row.appendChild(element('td', PackLoader.kindTitles[kind]));
    row.appendChild(element('td', done + ' / ' + all.length));
    table.appendChild(row);
  });
}

async function openProject(project) {
  currentPack = await PackLoader.load(packInfo(project.rvpId));
  fieldList = buildFieldList(currentPack);
  gradeMax = computeGradeMax(currentPack);
  currentProject = project;
  currentProject.subjects.forEach(normalizeSubject);

  $('project-title').textContent = project.name + ' (' + packInfo(project.rvpId).title + ')';
  $('editor').hidden = false;
  $('topic-table').querySelector('summary').textContent = term('tableTitle');

  renderChapters();
  renderSubjects();
  renderCoverage();
}

async function refreshList() {
  const list = $('project-list');
  const projects = await Storage.list();

  list.innerHTML = '';

  projects.forEach(function (project) {
    const item = document.createElement('li');
    const button = element('button', project.name + ' – ' + project.rvpId);

    button.addEventListener('click', function () {
      openProject(project);
    });

    item.appendChild(button);
    list.appendChild(item);
  });
}

function downloadJson(project) {
  const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
  const link = document.createElement('a');

  link.href = URL.createObjectURL(blob);
  link.download = project.id + '.svp.json';
  link.click();
}

function showError(error) {
  $('validation-result').innerHTML = '';
  $('validation-result').appendChild(element('li', error.message, 'error'));
}

function init() {
  packs.forEach(function (pack) {
    if (pack.hidden) {
      return;
    }

    const option = element('option', pack.title);

    option.value = pack.id;
    $('rvp-select').appendChild(option);
  });

  $('btn-new').addEventListener('click', async function () {
    try {
      const pack = await PackLoader.load(packInfo($('rvp-select').value));
      const project = createProject(pack, $('scope-select').value);

      await Storage.save(project);
      await refreshList();
      await openProject(project);
    } catch (error) {
      $('editor').hidden = false;
      showError(error);
    }
  });

  $('btn-add-subject').addEventListener('click', function () {
    const subject = createSubject();

    currentProject.subjects.push(subject);
    $('subjects').appendChild(renderSubjectCard(subject, true));
    saveSoon();
  });

  $('btn-validate').addEventListener('click', function () {
    const list = $('validation-result');

    list.innerHTML = '';

    Validator.run(currentProject, currentPack).forEach(function (message) {
      list.appendChild(element('li', message.message, message.level));
    });
  });

  $('btn-export').addEventListener('click', function () {
    downloadJson(currentProject);
  });

  $('btn-import').addEventListener('click', function () {
    $('file-import').click();
  });

  $('file-import').addEventListener('change', async function (event) {
    const project = JSON.parse(await event.target.files[0].text());

    await Storage.save(project);
    await refreshList();
    await openProject(project);
  });

  refreshList();
}

init();
