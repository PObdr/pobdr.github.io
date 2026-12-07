const Overview = (function () {
  let lastPackId = null;

  function element(tag, text) {
    const node = document.createElement(tag);

    if (text) {
      node.textContent = text;
    }

    return node;
  }

  function populate() {
    const select = document.getElementById('overview-field');

    if (lastPackId === currentPack.id && select.options.length > 0) {
      return;
    }

    lastPackId = currentPack.id;
    select.innerHTML = '';

    fieldList.forEach(function (item) {
      const option = element('option', fieldLabel(item));

      option.value = item.key;
      select.appendChild(option);
    });
  }

  function render() {
    if (!currentProject || !currentPack) {
      return;
    }

    populate();

    const key = document.getElementById('overview-field').value;
    const onlyMissing = document.getElementById('overview-uncovered').checked;
    const covered = Exporter.coverage(currentProject);
    const box = document.getElementById('overview-table');
    const wrap = element('div');
    const table = element('table');
    const head = element('tr');

    box.innerHTML = '';
    wrap.style.overflowX = 'auto';

    ['Uzlový bod', 'Výstup', 'Plněno v'].forEach(function (title) {
      head.appendChild(element('th', title));
    });

    table.appendChild(head);

    currentPack.outcomes.forEach(function (outcome) {
      if (keyOf(outcome) !== key) {
        return;
      }

      const places = covered[outcome.code] || [];

      if (onlyMissing && places.length > 0) {
        return;
      }

      const row = element('tr');
      const where = element('td', places.length ? places.map(Exporter.placeText).join('\n') : 'nepokryto');

      where.style.whiteSpace = 'pre-line';
      where.className = places.length ? 'ok' : 'warning';

      row.appendChild(element('td', outcome.node));
      row.appendChild(element('td', outcome.code + ': ' + outcome.text));
      row.appendChild(where);
      table.appendChild(row);
    });

    wrap.appendChild(table);
    box.appendChild(wrap);
  }

  function init() {
    document.getElementById('overview').addEventListener('toggle', render);
    document.getElementById('overview-field').addEventListener('change', render);
    document.getElementById('overview-uncovered').addEventListener('change', render);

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
