const Overview = (function () {
  const ROW_LIMIT = 300;
  let lastPackId = null;
  let searchTimer = null;

  function element(tag, text) {
    const node = document.createElement(tag);

    if (text) {
      node.textContent = text;
    }

    return node;
  }

  function normalize(text) {
    return String(text || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  }

  function populateFields() {
    const select = document.getElementById('overview-field');

    if (lastPackId === currentPack.id && select.options.length > 0) {
      return;
    }

    lastPackId = currentPack.id;
    select.innerHTML = '';

    const all = element('option', 'Všechny obory a oblasti');

    all.value = '';
    select.appendChild(all);

    fieldList.forEach(function (item) {
      const option = element('option', fieldLabel(item));

      option.value = item.key;
      select.appendChild(option);
    });
  }

  function populateSubjects() {
    const select = document.getElementById('overview-subject');
    const previous = select.value;

    select.innerHTML = '';

    const all = element('option', 'Všechny předměty');

    all.value = '';
    select.appendChild(all);

    currentProject.subjects.forEach(function (subject, index) {
      const option = element('option', subject.name || 'Bez názvu');

      option.value = String(index);
      select.appendChild(option);
    });

    select.value = previous && select.querySelector('option[value="' + previous + '"]') ? previous : '';
  }

  function fieldName(key) {
    const item = fieldList.find(function (candidate) {
      return candidate.key === key;
    });

    return item ? fieldLabel(item) : '';
  }

  function render() {
    if (!currentProject || !currentPack) {
      return;
    }

    populateFields();
    populateSubjects();

    const key = document.getElementById('overview-field').value;
    const subjectIndex = document.getElementById('overview-subject').value;
    const subject = subjectIndex === '' ? null : currentProject.subjects[Number(subjectIndex)];
    const query = normalize(document.getElementById('overview-search').value).trim();
    const onlyMissing = document.getElementById('overview-uncovered').checked;
    const covered = Exporter.coverage(currentProject);
    const box = document.getElementById('overview-table');
    const count = document.getElementById('overview-count');
    const wrap = element('div');
    const table = element('table');
    const head = element('tr');
    const showField = key === '';
    const rows = [];

    box.innerHTML = '';
    wrap.style.overflowX = 'auto';

    (showField ? ['Obor', 'Uzlový bod', 'Výstup', 'Plněno v'] : ['Uzlový bod', 'Výstup', 'Plněno v']).forEach(function (title) {
      head.appendChild(element('th', title));
    });

    table.appendChild(head);

    currentPack.outcomes.forEach(function (outcome) {
      if (key && keyOf(outcome) !== key) {
        return;
      }

      const places = covered[outcome.code] || [];

      if (subject) {
        if (subject.fields.indexOf(keyOf(outcome)) < 0) {
          return;
        }

        const inSubject = subject.outcomes.indexOf(outcome.code) >= 0;

        if (onlyMissing === inSubject) {
          return;
        }
      } else if (onlyMissing && places.length > 0) {
        return;
      }

      const placeLines = places.map(Exporter.placeText);

      if (query && normalize(outcome.code + ' ' + outcome.text + ' ' + outcome.node + ' ' + placeLines.join(' ')).indexOf(query) < 0) {
        return;
      }

      rows.push({ outcome: outcome, places: places, lines: placeLines });
    });

    rows.slice(0, ROW_LIMIT).forEach(function (entry) {
      const row = element('tr');
      const where = element('td', entry.places.length ? entry.lines.join('\n') : 'nepokryto');

      where.style.whiteSpace = 'pre-line';
      where.className = entry.places.length ? 'ok' : 'warning';

      if (showField) {
        row.appendChild(element('td', fieldName(keyOf(entry.outcome))));
      }

      row.appendChild(element('td', entry.outcome.node));
      row.appendChild(element('td', entry.outcome.code + ': ' + entry.outcome.text));
      row.appendChild(where);
      table.appendChild(row);
    });

    count.textContent = rows.length > ROW_LIMIT
      ? 'Zobrazeno ' + ROW_LIMIT + ' z ' + rows.length + ' výstupů. Zúžte výběr oborem, předmětem nebo hledáním.'
      : 'Nalezeno výstupů: ' + rows.length + '.';

    wrap.appendChild(table);
    box.appendChild(wrap);
  }

  function init() {
    document.getElementById('overview').addEventListener('toggle', render);
    document.getElementById('overview-field').addEventListener('change', render);
    document.getElementById('overview-subject').addEventListener('change', render);
    document.getElementById('overview-uncovered').addEventListener('change', render);

    document.getElementById('overview-search').addEventListener('input', function () {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(render, 250);
    });

    document.getElementById('btn-export-xlsx').addEventListener('click', function () {
      Exporter.toXlsx(currentProject, currentPack);
    });

    document.getElementById('btn-export-html').addEventListener('click', function () {
      Exporter.toHtml(currentProject, currentPack);
    });
  }

  init();

  return { render: render };
})();
