let currentProject = null;
let currentPack = null;
let fieldList = [];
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
    id: 'rvp-zss',
    title: 'RVP ZŠS – základní škola speciální',
    xlsx: 'data/Základní škola speciální.xlsx'
  }
];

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

function normalizeSubject(subject) {
  subject.hours = subject.hours || {};
  subject.fields = subject.fields || [];

  if (!subject.plan) {
    subject.plan = {};

    (subject.outcomes || []).forEach(function (code) {
      subject.plan[code] = { grade: '', topics: '' };
    });
  }

  syncSubject(subject);
}

function syncSubject(subject) {
  subject.outcomes = Object.keys(subject.plan);

  const first = fieldList.find(function (item) {
    return item.key === subject.fields[0];
  });

  subject.field = first ? first.field : '';
}

function buildFieldList(pack) {
  const seen = {};

  pack.outcomes.forEach(function (outcome) {
    const key = outcome.kind + '|' + outcome.area + '|' + outcome.field;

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

  const max = Number(match[1]);
  const min = /2\. stupeň/.test(node) ? 6 : 1;

  return { min: Math.min(min, max), max: max };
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

function renderOutcomeRow(subject, outcome) {
  const row = element('div', '', 'outcome-row');
  const label = element('label', '', 'outcome');
  const box = document.createElement('input');
  const details = element('div', '', 'outcome-details');
  const range = gradeRange(outcome.node);
  const topics = document.createElement('textarea');

  box.type = 'checkbox';
  box.checked = Boolean(subject.plan[outcome.code]);
  details.hidden = !box.checked;

  label.appendChild(box);
  label.appendChild(document.createTextNode(' ' + outcome.code + ': ' + outcome.text));
  row.appendChild(label);

  if (range) {
    const gradeLabel = element('label', 'Ročník: ', 'inline');
    const grade = document.createElement('select');

    grade.appendChild(element('option', 'nezadáno'));
    grade.firstChild.value = '';

    for (let value = range.min; value <= range.max; value++) {
      const option = element('option', value + '.');

      option.value = value;
      grade.appendChild(option);
    }

    grade.value = subject.plan[outcome.code] ? subject.plan[outcome.code].grade : '';
    grade.addEventListener('change', function () {
      subject.plan[outcome.code].grade = grade.value;
      saveSoon();
    });

    gradeLabel.appendChild(grade);
    details.appendChild(gradeLabel);
  }

  topics.rows = 2;
  topics.placeholder = 'Konkrétní učivo, kterým se výstup naplňuje';
  topics.value = subject.plan[outcome.code] ? subject.plan[outcome.code].topics : '';
  topics.addEventListener('input', function () {
    subject.plan[outcome.code].topics = topics.value;
    saveSoon();
  });

  details.appendChild(topics);
  row.appendChild(details);

  box.addEventListener('change', function () {
    if (box.checked) {
      subject.plan[outcome.code] = { grade: '', topics: '' };
    } else {
      delete subject.plan[outcome.code];
    }

    details.hidden = !box.checked;
    syncSubject(subject);
    renderCoverage();
    saveSoon();
  });

  return row;
}

function renderFieldSection(subject, item, onRemove) {
  const section = element('div', '', 'field-section');
  const head = element('div', '', 'field-head');
  const remove = element('button', 'Odebrat obor');
  const nodes = {};
  const order = [];

  head.appendChild(element('h4', fieldLabel(item)));
  remove.type = 'button';
  remove.addEventListener('click', onRemove);
  head.appendChild(remove);
  section.appendChild(head);

  currentPack.outcomes.forEach(function (outcome) {
    if (outcome.kind !== item.kind || outcome.area !== item.area || outcome.field !== item.field) {
      return;
    }

    if (!nodes[outcome.node]) {
      nodes[outcome.node] = [];
      order.push(outcome.node);
    }

    nodes[outcome.node].push(outcome);
  });

  order.forEach(function (node) {
    const block = element('details', '', 'node');
    const chosen = nodes[node].filter(function (outcome) {
      return subject.plan[outcome.code];
    }).length;

    block.appendChild(element('summary', (node || 'Bez uzlového bodu') + ' (' + chosen + ' / ' + nodes[node].length + ')'));

    nodes[node].forEach(function (outcome) {
      block.appendChild(renderOutcomeRow(subject, outcome));
    });

    block.addEventListener('change', function () {
      const count = nodes[node].filter(function (outcome) {
        return subject.plan[outcome.code];
      }).length;

      block.firstChild.textContent = (node || 'Bez uzlového bodu') + ' (' + count + ' / ' + nodes[node].length + ')';
    });

    section.appendChild(block);
  });

  return section;
}

function renderHours(subject, container) {
  const row = element('div', '', 'hours');

  for (let grade = 1; grade <= 9; grade++) {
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

function renderSubjectCard(subject, wasOpen) {
  const card = element('details', '', 'subject');
  const summary = element('summary', subject.name);
  const name = document.createElement('input');
  const sections = element('div', '', 'field-sections');
  const adder = element('div', '', 'adder');
  const select = document.createElement('select');
  const add = element('button', 'Přidat obor / oblast');
  const remove = element('button', 'Odstranit předmět', 'danger');

  card.open = Boolean(wasOpen);
  name.value = subject.name;
  name.addEventListener('input', function () {
    subject.name = name.value;
    summary.textContent = name.value;
    saveSoon();
  });

  function refreshSections() {
    sections.innerHTML = '';
    select.innerHTML = '';

    fieldList.forEach(function (item) {
      if (subject.fields.indexOf(item.key) >= 0) {
        sections.appendChild(renderFieldSection(subject, item, function () {
          removeField(subject, item);
          refreshSections();
        }));
      } else {
        const option = element('option', fieldLabel(item));

        option.value = item.key;
        select.appendChild(option);
      }
    });
  }

  add.type = 'button';
  add.addEventListener('click', function () {
    if (select.value) {
      subject.fields.push(select.value);
      syncSubject(subject);
      refreshSections();
      saveSoon();
    }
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
  card.appendChild(element('label', 'Obory a výstupy (první obor je hlavní, další lze přidat i z jiných oblastí)'));
  card.appendChild(sections);

  adder.appendChild(select);
  adder.appendChild(add);
  card.appendChild(adder);
  card.appendChild(remove);

  refreshSections();

  return card;
}

function removeField(subject, item) {
  subject.fields = subject.fields.filter(function (key) {
    return key !== item.key;
  });

  currentPack.outcomes.forEach(function (outcome) {
    if (outcome.kind === item.kind && outcome.area === item.area && outcome.field === item.field) {
      delete subject.plan[outcome.code];
    }
  });

  syncSubject(subject);
  renderCoverage();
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
  currentProject = project;
  currentProject.subjects.forEach(normalizeSubject);

  $('project-title').textContent = project.name + ' (' + packInfo(project.rvpId).title + ')';
  $('editor').hidden = false;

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
    const subject = { name: 'Nový předmět', hours: {}, fields: [], plan: {}, outcomes: [] };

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
