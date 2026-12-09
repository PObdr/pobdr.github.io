const TopicTable = (function () {
  const selected = new Set();
  let subjectIndex = '';
  let filterText = '';
  let filterGrade = '';

  function $(id) {
    return document.getElementById(id);
  }

  function normalize(text) {
    return String(text || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  }

  function currentSubject() {
    return subjectIndex === '' ? null : currentProject.subjects[Number(subjectIndex)] || null;
  }

  function changed(subject) {
    syncSubject(subject);
    saveSoon();
    renderCoverage();
  }

  function visibleTopics(subject) {
    const query = normalize(filterText).trim();

    return subject.topics.filter(function (topic) {
      if (filterGrade === 'none' && topic.grade) {
        return false;
      }

      if (filterGrade && filterGrade !== 'none' && String(topic.grade) !== filterGrade) {
        return false;
      }

      return !query || normalize(topic.title + ' ' + topic.outcomes.join(' ')).indexOf(query) >= 0;
    });
  }

  function gradeSelect(value, includeAll) {
    const select = document.createElement('select');
    const first = element('option', includeAll ? 'Všechny ročníky' : 'nezadáno');

    first.value = '';
    select.appendChild(first);

    if (includeAll) {
      const none = element('option', 'Bez ročníku');

      none.value = 'none';
      select.appendChild(none);
    }

    for (let grade = 1; grade <= gradeMax; grade++) {
      const option = element('option', grade + '. ročník');

      option.value = String(grade);
      select.appendChild(option);
    }

    select.value = value;

    return select;
  }

  function button(text, handler, className) {
    const node = element('button', text, className);

    node.type = 'button';
    node.addEventListener('click', handler);

    return node;
  }

  function renderRow(subject, topic, table) {
    const row = document.createElement('tr');
    const detail = document.createElement('tr');
    const detailCell = document.createElement('td');
    const picker = element('div', '', 'picker');
    const check = document.createElement('input');
    const title = document.createElement('input');
    const grade = gradeSelect(String(topic.grade || ''), false);
    const outcomes = button('', function () {
      detail.hidden = !detail.hidden;

      if (!detail.hidden && !picker.hasChildNodes()) {
        renderOutcomePicker(subject, topic, picker, function () {
          changed(subject);
          updateCount();
        });
      }
    });

    function updateCount() {
      outcomes.textContent = 'Výstupy: ' + topic.outcomes.length;
    }

    check.type = 'checkbox';
    check.checked = selected.has(topic.id);
    check.addEventListener('change', function () {
      if (check.checked) {
        selected.add(topic.id);
      } else {
        selected.delete(topic.id);
      }
    });

    title.type = 'text';
    title.value = topic.title;
    title.addEventListener('input', function () {
      topic.title = title.value;
      saveSoon();
    });

    grade.addEventListener('change', function () {
      topic.grade = grade.value;
      saveSoon();
    });

    updateCount();
    detail.hidden = true;
    detailCell.colSpan = 5;
    detailCell.appendChild(picker);
    detail.appendChild(detailCell);

    [check, grade, title, outcomes].forEach(function (control) {
      const cell = document.createElement('td');

      cell.appendChild(control);
      row.appendChild(cell);
    });

    const actions = document.createElement('td');

    actions.appendChild(button('Kopie', function () {
      const copy = createTopic();

      copy.title = topic.title + ' (kopie)';
      copy.grade = topic.grade;
      copy.outcomes = topic.outcomes.slice();
      subject.topics.splice(subject.topics.indexOf(topic) + 1, 0, copy);
      changed(subject);
      render();
    }));

    actions.appendChild(button('Smazat', function () {
      subject.topics.splice(subject.topics.indexOf(topic), 1);
      selected.delete(topic.id);
      changed(subject);
      render();
    }, 'danger'));

    row.appendChild(actions);
    row.children[1].style.minWidth = '8rem';
    row.children[2].style.minWidth = '14rem';
    table.appendChild(row);
    table.appendChild(detail);
  }

  function selectedTopics(subject) {
    return subject.topics.filter(function (topic) {
      return selected.has(topic.id);
    });
  }

  function renderBulk(subject, root) {
    const bar = element('div', '', 'adder');
    const target = gradeSelect('', false);

    target.firstChild.textContent = 'Cílový ročník';

    bar.appendChild(target);

    bar.appendChild(button('Přesunout vybrané do ročníku', function () {
      selectedTopics(subject).forEach(function (topic) {
        topic.grade = target.value;
      });

      saveSoon();
      render();
    }));

    bar.appendChild(button('Sloučit vybrané', function () {
      const picked = selectedTopics(subject);

      if (picked.length < 2) {
        return;
      }

      const first = picked[0];

      picked.slice(1).forEach(function (topic) {
        topic.outcomes.forEach(function (code) {
          if (first.outcomes.indexOf(code) < 0) {
            first.outcomes.push(code);
          }
        });

        subject.topics.splice(subject.topics.indexOf(topic), 1);
        selected.delete(topic.id);
      });

      changed(subject);
      render();
    }));

    bar.appendChild(button('Smazat vybrané', function () {
      const picked = selectedTopics(subject);

      if (picked.length === 0 || !window.confirm('Opravdu smazat ' + picked.length + ' vybraných položek?')) {
        return;
      }

      subject.topics = subject.topics.filter(function (topic) {
        return !selected.has(topic.id);
      });

      selected.clear();
      changed(subject);
      render();
    }, 'danger'));

    root.appendChild(bar);
  }

  function render() {
    const root = $('topic-table-body');

    if (!currentProject || !currentPack || !root) {
      return;
    }

    root.innerHTML = '';

    const subjectSelect = document.createElement('select');
    const search = document.createElement('input');
    const gradeFilter = gradeSelect(filterGrade, true);

    currentProject.subjects.forEach(function (subject, index) {
      const option = element('option', subject.name || 'Bez názvu');

      option.value = String(index);
      subjectSelect.appendChild(option);
    });

    if (subjectIndex === '' && currentProject.subjects.length > 0) {
      subjectIndex = '0';
    }

    subjectSelect.value = subjectIndex;
    subjectSelect.addEventListener('change', function () {
      subjectIndex = subjectSelect.value;
      selected.clear();
      render();
    });

    search.type = 'text';
    search.placeholder = term('searchTopics');
    search.value = filterText;
    search.addEventListener('change', function () {
      filterText = search.value;
      render();
    });

    gradeFilter.addEventListener('change', function () {
      filterGrade = gradeFilter.value;
      render();
    });

    root.appendChild(element('label', 'Předmět'));
    root.appendChild(subjectSelect);
    root.appendChild(element('label', 'Hledat'));
    root.appendChild(search);

    if (gradeMax > 0) {
      root.appendChild(element('label', 'Zobrazit ročník'));
      root.appendChild(gradeFilter);
    }

    const subject = currentSubject();

    if (!subject) {
      root.appendChild(element('p', 'Projekt zatím nemá žádný předmět.'));
      return;
    }

    const topics = visibleTopics(subject);
    const wrap = element('div');
    const table = document.createElement('table');
    const head = document.createElement('tr');
    const all = document.createElement('input');

    all.type = 'checkbox';
    all.setAttribute('aria-label', 'Vybrat vše');
    all.addEventListener('change', function () {
      topics.forEach(function (topic) {
        if (all.checked) {
          selected.add(topic.id);
        } else {
          selected.delete(topic.id);
        }
      });

      render();
    });

    const allCell = document.createElement('th');

    allCell.appendChild(all);
    head.appendChild(allCell);

    ['Ročník', term('topic'), 'Výstupy', 'Akce'].forEach(function (title) {
      head.appendChild(element('th', title));
    });

    table.appendChild(head);
    topics.forEach(function (topic) {
      renderRow(subject, topic, table);
    });

    wrap.style.overflowX = 'auto';
    wrap.appendChild(table);

    root.appendChild(element('p', 'Zobrazeno položek: ' + topics.length + ' z ' + subject.topics.length +
      ', vybráno: ' + selectedTopics(subject).length + '.'));
    renderBulk(subject, root);
    root.appendChild(wrap);

    const actions = element('div', '', 'adder');

    actions.appendChild(button(term('addTopic'), function () {
      const topic = createTopic();

      if (/^\d+$/.test(filterGrade)) {
        topic.grade = filterGrade;
      }

      subject.topics.push(topic);
      changed(subject);
      render();
    }));

    actions.appendChild(button('Seřadit podle ročníku', function () {
      subject.topics = subject.topics
        .map(function (topic, index) {
          return { topic: topic, index: index };
        })
        .sort(function (a, b) {
          return (Number(a.topic.grade) || 99) - (Number(b.topic.grade) || 99) || a.index - b.index;
        })
        .map(function (entry) {
          return entry.topic;
        });

      saveSoon();
      render();
    }));

    root.appendChild(actions);
  }

  function init() {
    const panel = $('topic-table');
    const originalOpen = openProject;

    panel.addEventListener('toggle', function () {
      if (panel.open) {
        render();
      } else if (currentProject) {
        renderSubjects();
        renderCoverage();
      }
    });

    openProject = async function (project) {
      await originalOpen(project);
      panel.open = false;
      subjectIndex = '';
      filterText = '';
      filterGrade = '';
      selected.clear();
    };
  }

  init();

  return { render: render };
})();
