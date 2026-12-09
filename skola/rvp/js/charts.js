const Charts = (function () {
  const COLORS = [
    '#1d4e89', '#2a9d8f', '#e9c46a', '#f4a261', '#e76f51',
    '#8e5ea2', '#3cba54', '#c45850', '#3e95cd', '#8d6e63'
  ];
  let timer = null;

  function el(tag, text, styles) {
    const node = document.createElement(tag);

    if (text) {
      node.textContent = text;
    }

    if (styles) {
      Object.keys(styles).forEach(function (name) {
        node.style[name] = styles[name];
      });
    }

    return node;
  }

  function svg(tag, attributes) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);

    Object.keys(attributes || {}).forEach(function (name) {
      node.setAttribute(name, attributes[name]);
    });

    return node;
  }

  function barColor(share) {
    if (share >= 1) {
      return '#1a7f37';
    }

    return share >= 0.5 ? '#d4a017' : '#b42318';
  }

  function bar(container, label, done, total) {
    const share = total ? done / total : 0;
    const row = el('div', '', { margin: '0.4rem 0' });
    const track = el('div', '', {
      height: '12px',
      background: '#e5e7eb',
      borderRadius: '6px',
      overflow: 'hidden'
    });
    const fill = el('div', '', {
      height: '100%',
      width: Math.round(share * 100) + '%',
      background: barColor(share)
    });

    row.appendChild(el('div', label + ' – ' + done + ' / ' + total +
      ' (' + Math.round(share * 100) + ' %)', { fontSize: '0.9rem' }));
    track.appendChild(fill);
    row.appendChild(track);
    container.appendChild(row);
  }

  function shortName(kind, name) {
    if (kind === 'competence') {
      return 'KK: ' + name.replace(/^Klíčová kompetence /, '');
    }

    if (kind === 'literacy') {
      return 'Gramotnost: ' + name;
    }

    if (kind === 'crosscutting') {
      return 'PT: ' + name;
    }

    return name;
  }

  function plainLabel(item) {
    const name = item.field && item.field !== item.area
      ? item.area + ' / ' + item.field
      : item.area;

    return item.kind === 'area' ? name : shortName(item.kind, name);
  }

  function wrapTable() {
    const wrap = el('div', '', { overflowX: 'auto', marginBottom: '1rem' });
    const table = el('table', '', { width: 'auto', fontSize: '0.85rem' });

    wrap.appendChild(table);

    return { wrap: wrap, table: table };
  }

  function verticalHeader(label, title) {
    const cell = el('th', '', { verticalAlign: 'bottom', padding: '0.3rem 0.15rem' });
    const text = el('span', label, {
      display: 'inline-block',
      writingMode: 'vertical-rl',
      transform: 'rotate(180deg)',
      whiteSpace: 'nowrap',
      textAlign: 'left',
      fontSize: '0.8rem',
      maxHeight: '14rem',
      overflow: 'hidden',
      textOverflow: 'ellipsis'
    });

    cell.title = title || label;
    cell.appendChild(text);

    return cell;
  }

  function labelCell(text) {
    return el('td', text, {
      position: 'sticky',
      left: '0',
      background: '#fff',
      whiteSpace: 'nowrap',
      paddingRight: '0.8rem'
    });
  }

  function shadedCell(count, max) {
    const cell = el('td', count ? String(count) : '', {
      textAlign: 'center',
      minWidth: '2rem'
    });

    if (count) {
      const level = 0.15 + 0.8 * (count / max);

      cell.style.background = 'rgba(29, 78, 137, ' + level + ')';
      cell.style.color = level > 0.5 ? '#fff' : '#222';
    }

    return cell;
  }

  function matrix(root, title, firstHeader, columns, rows, max) {
    const parts = wrapTable();
    const head = el('tr');

    root.appendChild(el('h5', title));

    if (rows.length === 0 || columns.length === 0) {
      root.appendChild(el('p', 'Zatím bez dat.'));
      return;
    }

    head.appendChild(el('th', firstHeader, { textAlign: 'left', verticalAlign: 'bottom' }));

    columns.forEach(function (column) {
      head.appendChild(column.vertical
        ? verticalHeader(column.label, column.title)
        : el('th', column.label));
    });

    parts.table.appendChild(head);

    rows.forEach(function (row) {
      const tr = el('tr');

      tr.appendChild(labelCell(row.label));

      row.values.forEach(function (value) {
        tr.appendChild(shadedCell(value, max));
      });

      parts.table.appendChild(tr);
    });

    root.appendChild(parts.wrap);
  }

  function renderFulfilment(root) {
    const covered = Exporter.coverage(currentProject);
    const kinds = PackLoader.kindTitles;

    root.appendChild(el('h4', 'Plnění výstupů podle druhu'));

    Object.keys(kinds).forEach(function (kind) {
      const all = currentPack.outcomes.filter(function (outcome) {
        return outcome.kind === kind;
      });

      if (all.length) {
        bar(root, kinds[kind], all.filter(function (outcome) {
          return covered[outcome.code];
        }).length, all.length);
      }
    });

    Object.keys(kinds).forEach(function (kind) {
      const items = fieldList.filter(function (item) {
        return item.kind === kind;
      });

      if (items.length === 0) {
        return;
      }

      root.appendChild(el('h4', kinds[kind] + ' – podle oborů'));

      items.forEach(function (item) {
        const all = currentPack.outcomes.filter(function (outcome) {
          return keyOf(outcome) === item.key;
        });

        bar(root, plainLabel(item), all.filter(function (outcome) {
          return covered[outcome.code];
        }).length, all.length);
      });
    });
  }

  function renderHeatmap(root) {
    const byCode = {};
    const data = {};

    currentPack.outcomes.forEach(function (outcome) {
      byCode[outcome.code] = outcome;
    });

    root.appendChild(el('h4', 'Mapy: obory × ročníky (počet pokrytých výstupů)'));

    if (gradeMax === 0) {
      root.appendChild(el('p', 'Tento RVP nemá výstupy děleny po ročnících.'));
      return;
    }

    currentProject.subjects.forEach(function (subject) {
      subject.topics.forEach(function (topic) {
        if (!topic.grade) {
          return;
        }

        topic.outcomes.forEach(function (code) {
          const outcome = byCode[code];

          if (!outcome) {
            return;
          }

          const key = keyOf(outcome);

          data[key] = data[key] || {};
          data[key][topic.grade] = data[key][topic.grade] || new Set();
          data[key][topic.grade].add(code);
        });
      });
    });

    const columns = [];
    let max = 1;

    for (let grade = 1; grade <= gradeMax; grade++) {
      columns.push({ label: grade + '.' });
    }

    Object.keys(data).forEach(function (key) {
      Object.keys(data[key]).forEach(function (grade) {
        max = Math.max(max, data[key][grade].size);
      });
    });

    [
      { title: 'Vzdělávací oblasti', test: function (item) { return item.kind === 'area'; } },
      { title: 'Klíčové kompetence, gramotnosti a průřezová témata', test: function (item) { return item.kind !== 'area'; } }
    ].forEach(function (group) {
      const rows = fieldList
        .filter(function (item) {
          return group.test(item) && data[item.key];
        })
        .map(function (item) {
          const values = [];

          for (let grade = 1; grade <= gradeMax; grade++) {
            values.push(data[item.key][grade] ? data[item.key][grade].size : 0);
          }

          return { label: plainLabel(item), values: values };
        });

      matrix(root, group.title, 'Obor', columns, rows, max);
    });
  }

  function renderHoursChart(root) {
    const subjects = currentProject.subjects;
    const totals = [];
    let max = 0;

    root.appendChild(el('h4', 'Hodinová dotace předmětů po ročnících'));

    if (gradeMax === 0) {
      root.appendChild(el('p', 'Tato část RVP nemá hodinovou dotaci po ročnících.'));
      return;
    }

    for (let grade = 1; grade <= gradeMax; grade++) {
      const sum = subjects.reduce(function (total, subject) {
        return total + (Number(subject.hours[grade]) || 0);
      }, 0);

      totals.push(sum);
      max = Math.max(max, sum);
    }

    if (max === 0) {
      root.appendChild(el('p', 'Zadejte hodinovou dotaci předmětů.'));
      return;
    }

    const width = 640;
    const height = 280;
    const left = 40;
    const bottom = 30;
    const top = 20;
    const slot = (width - left) / gradeMax;
    const barWidth = slot * 0.65;
    const scale = (height - bottom - top) / max;
    const chart = svg('svg', {
      viewBox: '0 0 ' + width + ' ' + height,
      role: 'img'
    });

    chart.style.width = '100%';
    chart.style.maxWidth = width + 'px';
    chart.style.height = 'auto';

    for (let grade = 1; grade <= gradeMax; grade++) {
      const x = left + (grade - 1) * slot + (slot - barWidth) / 2;
      let y = height - bottom;

      subjects.forEach(function (subject, index) {
        const hours = Number(subject.hours[grade]) || 0;

        if (!hours) {
          return;
        }

        const rect = svg('rect', {
          x: x,
          y: y - hours * scale,
          width: barWidth,
          height: hours * scale,
          fill: COLORS[index % COLORS.length]
        });
        const title = svg('title');

        title.textContent = subject.name + ': ' + hours + ' h';
        rect.appendChild(title);
        chart.appendChild(rect);
        y -= hours * scale;
      });

      const label = svg('text', {
        x: x + barWidth / 2,
        y: height - 10,
        'text-anchor': 'middle',
        'font-size': 12
      });
      const sum = svg('text', {
        x: x + barWidth / 2,
        y: y - 4,
        'text-anchor': 'middle',
        'font-size': 11
      });

      label.textContent = grade + '.';
      sum.textContent = totals[grade - 1] || '';
      chart.appendChild(label);
      chart.appendChild(sum);
    }

    root.appendChild(chart);

    const legend = el('div', '', { display: 'flex', flexWrap: 'wrap', gap: '0.75rem' });

    subjects.forEach(function (subject, index) {
      const item = el('span', '', { fontSize: '0.85rem' });
      const swatch = el('span', '', {
        display: 'inline-block',
        width: '0.8rem',
        height: '0.8rem',
        marginRight: '0.3rem',
        background: COLORS[index % COLORS.length]
      });

      item.appendChild(swatch);
      item.appendChild(document.createTextNode(subject.name));
      legend.appendChild(item);
    });

    root.appendChild(legend);
  }

  function renderSubjectAreas(root) {
    const byCode = {};
    const columns = {};
    const rows = [];
    let max = 1;

    currentPack.outcomes.forEach(function (outcome) {
      byCode[outcome.code] = outcome;
    });

    root.appendChild(el('h4', 'Předměty × oblasti a kompetence (počet pokrytých výstupů)'));

    currentProject.subjects.forEach(function (subject) {
      const counts = {};

      subject.outcomes.forEach(function (code) {
        const outcome = byCode[code];

        if (outcome) {
          const key = outcome.kind + '|' + outcome.area;

          counts[key] = (counts[key] || 0) + 1;
          columns[key] = { kind: outcome.kind, area: outcome.area };
          max = Math.max(max, counts[key]);
        }
      });

      rows.push({ subject: subject, counts: counts });
    });

    [
      { title: 'Předměty × vzdělávací oblasti', test: function (column) { return column.kind === 'area'; } },
      { title: 'Předměty × klíčové kompetence, gramotnosti a průřezová témata', test: function (column) { return column.kind !== 'area'; } }
    ].forEach(function (group) {
      const keys = Object.keys(columns).filter(function (key) {
        return group.test(columns[key]);
      });
      const headers = keys.map(function (key) {
        return {
          label: shortName(columns[key].kind, columns[key].area),
          title: columns[key].area,
          vertical: true
        };
      });
      const tableRows = rows.map(function (row) {
        return {
          label: row.subject.name,
          values: keys.map(function (key) {
            return row.counts[key] || 0;
          })
        };
      });

      matrix(root, group.title, 'Předmět', headers, tableRows, max);
    });
  }

  function renderSubjectBars(root) {
    root.appendChild(el('h4', 'Pokrytí výstupů oborů jednotlivých předmětů'));

    currentProject.subjects.forEach(function (subject) {
      const pool = subjectOutcomes(subject);
      const done = pool.filter(function (outcome) {
        return subject.outcomes.indexOf(outcome.code) >= 0;
      }).length;

      bar(root, subject.name + ' (učiva: ' + subject.topics.length + ')', done, pool.length);
    });
  }

  function render() {
    const root = document.getElementById('dashboard-body');

    if (!currentProject || !currentPack || !root) {
      return;
    }

    root.innerHTML = '';

    root.appendChild(el('h3', 'Plnění'));
    renderFulfilment(root);
    renderHeatmap(root);

    root.appendChild(el('h3', 'Předměty'));
    renderHoursChart(root);
    renderSubjectAreas(root);
    renderSubjectBars(root);
  }

  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(function () {
      if (document.getElementById('dashboard').open) {
        render();
      }
    }, 700);
  }

  function init() {
    const originalSave = saveSoon;
    const originalOpen = openProject;

    saveSoon = function () {
      originalSave();
      schedule();
    };

    openProject = async function (project) {
      await originalOpen(project);
      render();
    };

    document.getElementById('dashboard').addEventListener('toggle', render);
    document.getElementById('btn-dashboard').addEventListener('click', render);
  }

  init();

  return { render: render };
})();
