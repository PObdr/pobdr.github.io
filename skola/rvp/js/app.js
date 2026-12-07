let currentProject = null;
let currentPack = null;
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

function fieldsOf(pack) {
  const seen = {};

  pack.outcomes.forEach(function (outcome) {
    const key = outcome.kind + '|' + outcome.area + '|' + outcome.field;

    seen[key] = { kind: outcome.kind, area: outcome.area, field: outcome.field };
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

function renderOutcomePicker(subject, container) {
  const fields = fieldsOf(currentPack);
  const select = document.createElement('select');
  const list = element('div', '', 'outcome-list');

  fields.forEach(function (item, index) {
    const option = element('option', fieldLabel(item));

    option.value = index;
    select.appendChild(option);
  });

  function renderList() {
    const item = fields[select.value];

    list.innerHTML = '';

    currentPack.outcomes
      .filter(function (outcome) {
        return outcome.kind === item.kind &&
          outcome.area === item.area &&
          outcome.field === item.field;
      })
      .forEach(function (outcome) {
        const row = element('label', '', 'outcome');
        const box = document.createElement('input');

        box.type = 'checkbox';
        box.checked = subject.outcomes.indexOf(outcome.code) >= 0;
        box.addEventListener('change', function () {
          toggleOutcome(subject, outcome.code, box.checked);
        });

        row.appendChild(box);
        row.appendChild(document.createTextNode(
          ' ' + outcome.code + ' (' + outcome.node + '): ' + outcome.text
        ));
        list.appendChild(row);
      });
  }

  select.addEventListener('change', renderList);
  container.appendChild(select);
  container.appendChild(list);
  renderList();
}

function toggleOutcome(subject, code, checked) {
  const index = subject.outcomes.indexOf(code);

  if (checked && index < 0) {
    subject.outcomes.push(code);
  }

  if (!checked && index >= 0) {
    subject.outcomes.splice(index, 1);
  }

  renderCoverage();
  saveSoon();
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

function renderSubjects() {
  const box = $('subjects');

  box.innerHTML = '';

  currentProject.subjects.forEach(function (subject, index) {
    const card = element('details', '', 'subject');
    const summary = element('summary', subject.name);
    const name = document.createElement('input');
    const remove = element('button', 'Odstranit předmět');

    name.value = subject.name;
    name.addEventListener('input', function () {
      subject.name = name.value;
      summary.textContent = name.value;
      saveSoon();
    });

    remove.type = 'button';
    remove.addEventListener('click', function () {
      currentProject.subjects.splice(index, 1);
      renderSubjects();
      renderCoverage();
      saveSoon();
    });

    card.appendChild(summary);
    card.appendChild(name);
    renderHours(subject, card);
    renderOutcomePicker(subject, card);
    card.appendChild(remove);
    box.appendChild(card);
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
  currentProject = project;
  currentPack = await PackLoader.load(packInfo(project.rvpId));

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
    currentProject.subjects.push({
      name: 'Nový předmět',
      hours: {},
      outcomes: []
    });

    renderSubjects();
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
