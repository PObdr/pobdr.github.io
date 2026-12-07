let currentProject = null;
let currentPack = null;

const packs = [
  { id: 'rvp-zv', title: 'RVP ZV – základní vzdělávání', file: 'data/rvp-zv.json' }
];

function $(id) {
  return document.getElementById(id);
}

async function loadPack(id) {
  const info = packs.find(function (pack) {
    return pack.id === id;
  });
  const response = await fetch(info.file);

  return response.json();
}

function createProject(pack, scope) {
  return {
    id: 'svp-' + Date.now(),
    rvpId: pack.id,
    rvpVersion: pack.version,
    scope: scope,
    chapters: {},
    subjects: [],
    createdAt: new Date().toISOString()
  };
}

async function openProject(project) {
  currentProject = project;
  currentPack = await loadPack(project.rvpId);

  $('project-title').textContent = project.id + ' (' + project.rvpId + ')';
  $('editor').hidden = false;
}

async function refreshList() {
  const list = $('project-list');
  const projects = await Storage.list();

  list.innerHTML = '';

  projects.forEach(function (project) {
    const item = document.createElement('li');
    const button = document.createElement('button');

    button.textContent = project.id + ' – ' + project.rvpId;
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

function init() {
  packs.forEach(function (pack) {
    const option = document.createElement('option');

    option.value = pack.id;
    option.textContent = pack.title;
    $('rvp-select').appendChild(option);
  });

  $('btn-new').addEventListener('click', async function () {
    const pack = await loadPack($('rvp-select').value);
    const project = createProject(pack, $('scope-select').value);

    await Storage.save(project);
    await refreshList();
    await openProject(project);
  });

  $('btn-validate').addEventListener('click', function () {
    const list = $('validation-result');

    list.innerHTML = '';

    Validator.run(currentProject, currentPack).forEach(function (message) {
      const item = document.createElement('li');

      item.className = message.level;
      item.textContent = message.message;
      list.appendChild(item);
    });
  });

  $('btn-export').addEventListener('click', function () {
    downloadJson(currentProject);
  });

  $('btn-import').addEventListener('click', function () {
    $('file-import').click();
  });

  $('file-import').addEventListener('change', async function (event) {
    const text = await event.target.files[0].text();
    const project = JSON.parse(text);

    await Storage.save(project);
    await refreshList();
    await openProject(project);
  });

  refreshList();
}

init();
