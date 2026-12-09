const Exporter = (function () {
  const CELL_LIMIT = 32000;

  function coverage(project) {
    const map = {};

    project.subjects.forEach(function (subject) {
      (subject.topics || []).forEach(function (topic) {
        topic.outcomes.forEach(function (code) {
          if (!map[code]) {
            map[code] = [];
          }

          map[code].push({
            subject: subject.name,
            topic: topic.title || '(bez názvu)',
            grade: topic.grade
          });
        });
      });
    });

    return map;
  }

  function placeText(entry) {
    return entry.subject + ': ' + entry.topic +
      (entry.grade ? ' (' + entry.grade + '. ročník)' : '');
  }

  function indexOutcomes(pack) {
    const map = {};

    pack.outcomes.forEach(function (outcome) {
      map[outcome.code] = outcome;
    });

    return map;
  }

  function safeName(project) {
    return (project.name || 'svp').replace(/[^\w\u00C0-\u017F -]+/g, '_');
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function cap(value) {
    if (typeof value !== 'string' || value.length <= CELL_LIMIT) {
      return value;
    }

    return value.slice(0, CELL_LIMIT - 20) + '\n… (zkráceno)';
  }

  function splitText(text) {
    const parts = [];

    for (let start = 0; start < text.length; start += CELL_LIMIT) {
      parts.push(text.slice(start, start + CELL_LIMIT));
    }

    return parts.length > 0 ? parts : [''];
  }

  function confirmExport(project, pack) {
    const errors = Validator.run(project, pack).filter(function (message) {
      return message.level === 'error';
    });

    if (errors.length === 0) {
      return true;
    }

    const sample = errors.slice(0, 5).map(function (message) {
      return '• ' + message.message;
    }).join('\n');

    return window.confirm(
      'Kontrola ŠVP našla chyby (' + errors.length + '):\n' + sample +
      (errors.length > 5 ? '\n…' : '') +
      '\n\nChcete přesto exportovat?'
    );
  }

  function sheet(rows, widths) {
    const ws = XLSX.utils.aoa_to_sheet(rows.map(function (row) {
      return row.map(cap);
    }));

    ws['!cols'] = widths.map(function (width) {
      return { wch: width };
    });

    return ws;
  }

  function planRows(project) {
    const rows = [['Předmět']];

    for (let grade = 1; grade <= gradeMax; grade++) {
      rows[0].push(grade + '. ročník');
    }

    rows[0].push('Celkem');

    project.subjects.forEach(function (subject) {
      const row = [subject.name];
      let sum = 0;

      for (let grade = 1; grade <= gradeMax; grade++) {
        const hours = Number(subject.hours[grade]) || 0;

        sum += hours;
        row.push(hours);
      }

      row.push(sum);
      rows.push(row);
    });

    return rows;
  }

  function topicRows(project, byCode) {
    const rows = [['Předmět', 'Ročník', term('topic'), 'Kódy výstupů', 'Počet výstupů', 'Znění výstupů']];

    project.subjects.forEach(function (subject) {
      subject.topics.forEach(function (topic) {
        rows.push([
          subject.name,
          topic.grade,
          topic.title,
          topic.outcomes.join(', '),
          topic.outcomes.length,
          topic.outcomes.map(function (code) {
            return code + ': ' + (byCode[code] ? byCode[code].text : '');
          }).join('\n')
        ]);
      });
    });

    return rows;
  }

  function outcomeRows(project, pack) {
    const covered = coverage(project);
    const rows = [[
      'Kód', 'Druh', 'Oblast', 'Obor', 'Uzlový bod', 'Znění', 'Pokryto', 'Kde je plněno'
    ]];

    pack.outcomes.forEach(function (outcome) {
      const places = covered[outcome.code] || [];

      rows.push([
        outcome.code,
        PackLoader.kindTitles[outcome.kind],
        outcome.area,
        outcome.field,
        outcome.node,
        outcome.text,
        places.length ? 'ano' : 'ne',
        places.map(placeText).join('\n')
      ]);
    });

    return rows;
  }

  function chapterRows(project, pack) {
    const rows = [['Kapitola', 'Text']];

    pack.chapters.forEach(function (chapter) {
      splitText(project.chapters[chapter.id] || '').forEach(function (part, index) {
        rows.push([
          index === 0 ? chapter.title : chapter.title + ' (pokračování)',
          part
        ]);
      });
    });

    return rows;
  }

  function toXlsx(project, pack) {
    if (!confirmExport(project, pack)) {
      return;
    }

    const workbook = XLSX.utils.book_new();
    const byCode = indexOutcomes(pack);

    if (gradeMax > 0) {
      XLSX.utils.book_append_sheet(workbook, sheet(planRows(project), [30, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8]), 'Učební plán');
    }

    XLSX.utils.book_append_sheet(workbook, sheet(topicRows(project, byCode), [25, 8, 40, 30, 10, 80]), term('topicsSheet'));
    XLSX.utils.book_append_sheet(workbook, sheet(outcomeRows(project, pack), [22, 18, 25, 25, 22, 80, 10, 60]), 'Výstupy');
    XLSX.utils.book_append_sheet(workbook, sheet(chapterRows(project, pack), [30, 100]), 'Kapitoly');

    XLSX.writeFile(workbook, safeName(project) + '.xlsx');
  }

  function toHtml(project, pack) {
    if (!confirmExport(project, pack)) {
      return;
    }

    const covered = coverage(project);
    const parts = [];

    parts.push('<!DOCTYPE html><html lang="cs"><head><meta charset="UTF-8">');
    parts.push('<title>' + escapeHtml(project.name) + '</title>');
    parts.push('<style>');
    parts.push('body { font-family: sans-serif; max-width: 60rem; margin: 2rem auto; padding: 0 1rem; }');
    parts.push('table { width: 100%; border-collapse: collapse; margin: 0.5rem 0 1.5rem; }');
    parts.push('th, td { border: 1px solid #999; padding: 0.3rem 0.5rem; text-align: left; vertical-align: top; }');
    parts.push('h2 { page-break-after: avoid; }');
    parts.push('@page { margin: 15mm; }');
    parts.push('@media print { .noprint { display: none; } body { max-width: none; margin: 0; } tr { page-break-inside: avoid; } th { background: #eee; } }');
    parts.push('</style></head><body>');
    parts.push('<button class="noprint" onclick="window.print()">Vytisknout nebo uložit jako PDF</button>');
    parts.push('<h1>' + escapeHtml(project.name) + '</h1>');

    pack.chapters.forEach(function (chapter) {
      parts.push('<h2>' + escapeHtml(chapter.title) + '</h2>');
      parts.push('<p>' + escapeHtml(project.chapters[chapter.id] || '').replace(/\n/g, '<br>') + '</p>');
    });

    if (gradeMax > 0) {
      parts.push('<h2>Učební plán</h2><table><tr>');

      planRows(project).forEach(function (row, index) {
        if (index > 0) {
          parts.push('<tr>');
        }

        row.forEach(function (cell) {
          parts.push((index === 0 ? '<th>' : '<td>') + escapeHtml(cell) + (index === 0 ? '</th>' : '</td>'));
        });

        parts.push('</tr>');
      });

      parts.push('</table>');
    }

    project.subjects.forEach(function (subject) {
      parts.push('<h2>' + escapeHtml(subject.name) + '</h2>');
      parts.push('<table><tr><th>Ročník</th><th>' + escapeHtml(term('topic')) + '</th><th>Výstupy</th></tr>');

      subject.topics.forEach(function (topic) {
        parts.push('<tr><td>' + escapeHtml(topic.grade) + '</td><td>' + escapeHtml(topic.title) +
          '</td><td>' + escapeHtml(topic.outcomes.join(', ')) + '</td></tr>');
      });

      parts.push('</table>');
    });

    const missing = pack.outcomes.filter(function (outcome) {
      return !covered[outcome.code];
    });

    parts.push('<h2>Nepokryté výstupy (' + missing.length + ')</h2><ul>');

    missing.forEach(function (outcome) {
      parts.push('<li>' + escapeHtml(outcome.code + ': ' + outcome.text) + '</li>');
    });

    parts.push('</ul></body></html>');

    const blob = new Blob([parts.join('\n')], { type: 'text/html' });

    window.open(URL.createObjectURL(blob), '_blank');
  }

  return {
    coverage: coverage,
    placeText: placeText,
    toXlsx: toXlsx,
    toHtml: toHtml
  };
})();
