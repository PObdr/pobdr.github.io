(function () {
  const select = document.getElementById('rvp-select');
  const legacy = packs.find(function (pack) {
    return pack.id === 'rvp-zss';
  });
  const xlsx = legacy ? legacy.xlsx : 'data/Základní škola speciální.xlsx';

  packs.push({
    id: 'rvp-zss-1',
    title: 'RVP ZŠS – Díl I (středně těžké mentální postižení)',
    xlsx: xlsx,
    part: 'I'
  });

  packs.push({
    id: 'rvp-zss-2',
    title: 'RVP ZŠS – Díl II (těžké mentální postižení)',
    xlsx: xlsx,
    part: 'II'
  });

  if (legacy) {
    legacy.title = 'RVP ZŠS – oba díly (starší projekty)';
  }

  select.innerHTML = '';

  packs.forEach(function (pack) {
    if (pack.id === 'rvp-zss') {
      return;
    }

    const option = element('option', pack.title);

    option.value = pack.id;
    select.appendChild(option);
  });

  renderHours = function (subject, container) {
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
  };
})();
