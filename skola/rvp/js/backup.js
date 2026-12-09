const Backup = (function () {
  let dirty = false;
  let dirtyTimer = null;

  function $(id) {
    return document.getElementById(id);
  }

  function setStatus(text, isError) {
    const status = $('backup-status');

    status.textContent = text;
    status.className = isError ? 'error' : '';
  }

  function download(name, data) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const link = document.createElement('a');

    link.href = URL.createObjectURL(blob);
    link.download = name;
    link.click();

    setTimeout(function () {
      URL.revokeObjectURL(link.href);
    }, 1000);
  }

  function isProject(value) {
    return Boolean(value) &&
      typeof value.id === 'string' &&
      typeof value.name === 'string' &&
      Boolean(value.rvpId) &&
      typeof value.chapters === 'object' &&
      Array.isArray(value.subjects);
  }

  async function exportAll() {
    const projects = await Storage.list();

    if (projects.length === 0) {
      setStatus('Není co zálohovat, žádný projekt není uložený.', true);
      return;
    }

    download('svp-zaloha-' + new Date().toISOString().slice(0, 10) + '.json', {
      type: 'svp-backup',
      version: 1,
      exportedAt: new Date().toISOString(),
      projects: projects
    });

    setStatus('Zálohováno projektů: ' + projects.length + '.');
  }

  async function restore(file) {
    let data;

    try {
      data = JSON.parse(await file.text());
    } catch (error) {
      setStatus('Soubor není platný JSON.', true);
      return;
    }

    const candidates = data && data.type === 'svp-backup' && Array.isArray(data.projects)
      ? data.projects
      : [data];
    const valid = candidates.filter(isProject);

    if (valid.length === 0) {
      setStatus('V souboru nejsou žádné použitelné projekty.', true);
      return;
    }

    const existing = (await Storage.list()).map(function (project) {
      return project.id;
    });
    const conflicts = valid.filter(function (project) {
      return existing.indexOf(project.id) >= 0;
    });
    let overwrite = true;

    if (conflicts.length > 0) {
      overwrite = window.confirm(
        conflicts.length + ' projektů už existuje.\n\nOK = přepsat existující,\nZrušit = uložit jako kopie.'
      );
    }

    for (let index = 0; index < valid.length; index++) {
      const project = valid[index];

      if (existing.indexOf(project.id) >= 0 && !overwrite) {
        project.id = 'svp-' + Date.now() + '-' + index;
        project.name = project.name + ' (ze zálohy)';
      }

      await Storage.save(project);
    }

    await refreshList();

    setStatus('Obnoveno projektů: ' + valid.length +
      (valid.length < candidates.length ? ', přeskočeno neplatných: ' + (candidates.length - valid.length) : '') + '.');
  }

  async function decorateList() {
    const items = $('project-list').children;
    const projects = await Storage.list();

    Array.prototype.forEach.call(items, function (item, index) {
      const project = projects[index];

      if (!project) {
        return;
      }

      const info = document.createElement('small');
      const exportButton = document.createElement('button');
      const removeButton = document.createElement('button');

      info.textContent = project.updatedAt ? 'upraveno ' + new Date(project.updatedAt).toLocaleString('cs-CZ') : '';

      exportButton.type = 'button';
      exportButton.textContent = 'Exportovat';
      exportButton.addEventListener('click', function () {
        downloadJson(project);
      });

      removeButton.type = 'button';
      removeButton.textContent = 'Smazat';
      removeButton.className = 'danger';
      removeButton.addEventListener('click', async function () {
        if (!window.confirm('Opravdu smazat projekt „' + project.name + '“? Doporučujeme předtím zálohu.')) {
          return;
        }

        await Storage.remove(project.id);

        if (currentProject && currentProject.id === project.id) {
          currentProject = null;
          $('editor').hidden = true;
        }

        await refreshList();
      });

      item.appendChild(info);
      item.appendChild(exportButton);
      item.appendChild(removeButton);
    });
  }

  function markDirty() {
    dirty = true;
    clearTimeout(dirtyTimer);
    dirtyTimer = setTimeout(function () {
      dirty = false;
    }, 900);
  }

  function init() {
    const originalList = refreshList;
    const originalSave = saveSoon;

    refreshList = async function () {
      await originalList();
      await decorateList();
    };

    saveSoon = function () {
      markDirty();
      originalSave();
    };

    window.addEventListener('beforeunload', function (event) {
      if (dirty) {
        event.preventDefault();
        event.returnValue = '';
      }
    });

    $('btn-backup').addEventListener('click', exportAll);

    $('btn-restore').addEventListener('click', function () {
      $('file-restore').click();
    });

    $('file-restore').addEventListener('change', async function (event) {
      const file = event.target.files[0];

      event.target.value = '';

      if (file) {
        await restore(file);
      }
    });

    refreshList();
  }

  init();

  return { exportAll: exportAll, restore: restore };
})();
