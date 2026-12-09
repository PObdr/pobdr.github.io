const Validator = (function () {
  const ZV_RULES = {
    minPerGrade: { 1: 18, 2: 18, 3: 22, 4: 22, 5: 22, 6: 28, 7: 28, 8: 30, 9: 30 },
    maxPerGrade: { 1: 22, 2: 22, 3: 26, 4: 26, 5: 26, 6: 30, 7: 30, 8: 32, 9: 32 },
    stageTotals: [
      { from: 1, to: 5, total: 118, label: '1. stupeň' },
      { from: 6, to: 9, total: 122, label: '2. stupeň' }
    ],
    required: [
      {
        field: 'Anglický jazyk',
        from: 4,
        to: 9,
        min: 1,
        level: 'error',
        label: 'Anglický jazyk',
        note: 'výuka nejpozději od 4. ročníku do 9. ročníku'
      },
      {
        field: 'Anglický jazyk',
        from: 3,
        to: 3,
        min: 1,
        level: 'warning',
        label: 'Anglický jazyk',
        note: 'od 3. ročníku, nejpozději od 4. ročníku jen tehdy, když škola zavádí od 1. ročníku povinně jiný cizí jazyk'
      },
      {
        field: 'Další cizí jazyk',
        from: 7,
        to: 9,
        min: 1,
        level: 'warning',
        label: 'Další cizí jazyk',
        note: 'nabídnout všem žákům nejpozději od 7. ročníku jako povinný nebo volitelný předmět (německý, francouzský nebo španělský jazyk); neplatí pro školy s jazykem národnostní menšiny'
      },
      {
        field: 'Tělesná výchova',
        from: 1,
        to: 9,
        min: 2,
        level: 'error',
        label: 'Tělesná výchova',
        note: 'minimálně 2 hodiny týdně ve všech ročnících'
      }
    ]
  };

  function result(level, message) {
    return { level: level, message: message };
  }

  function gradeLimits(node) {
    const match = (node || '').match(/(\d+)\. ročník/);

    if (!match) {
      return null;
    }

    const max = Number(match[1]);
    const min = /2\. stupeň/.test(node) ? 6 : 1;

    return { min: Math.min(min, max), max: max };
  }

  function hoursIn(project, grade, field) {
    return project.subjects
      .filter(function (subject) {
        return !field || subject.field === field;
      })
      .reduce(function (total, subject) {
        return total + (Number(subject.hours[grade]) || 0);
      }, 0);
  }

  function checkChapters(project, pack) {
    const messages = [];

    pack.chapters.forEach(function (chapter) {
      const text = (project.chapters[chapter.id] || '').trim();

      if (chapter.required && !text) {
        messages.push(result('error', 'Chybí povinná kapitola: ' + chapter.title));
      }
    });

    return messages;
  }

  function checkZvHours(project) {
    const messages = [];

    for (let grade = 1; grade <= 9; grade++) {
      const sum = hoursIn(project, grade);
      const min = ZV_RULES.minPerGrade[grade];
      const max = ZV_RULES.maxPerGrade[grade];

      if (sum < min) {
        messages.push(result('error', grade + '. ročník: ' + sum + ' h týdně, minimum je ' + min + ' h'));
      }

      if (sum > max) {
        messages.push(result('error', grade + '. ročník: ' + sum + ' h týdně, maximum je ' + max + ' h'));
      }
    }

    ZV_RULES.stageTotals.forEach(function (stage) {
      let sum = 0;

      for (let grade = stage.from; grade <= stage.to; grade++) {
        sum += hoursIn(project, grade);
      }

      if (sum !== stage.total) {
        messages.push(result('error', stage.label + ': součet hodin je ' + sum + ', má být přesně ' + stage.total));
      }
    });

    ZV_RULES.required.forEach(function (rule) {
      for (let grade = rule.from; grade <= rule.to; grade++) {
        if (hoursIn(project, grade, rule.field) < rule.min) {
          messages.push(result(
            rule.level,
            rule.label + ' (' + grade + '. ročník): ' + rule.note
          ));
        }
      }
    });

    return messages;
  }

  function checkHours(project, pack) {
    const messages = [];

    if (project.scope === 'partial') {
      return messages;
    }

    if (project.rvpId === 'rvp-zv') {
      messages.push.apply(messages, checkZvHours(project));
    }

    (pack.hourRules || []).forEach(function (rule) {
      const sum = project.subjects
        .filter(function (subject) {
          return subject.area === rule.area;
        })
        .reduce(function (total, subject) {
          return total + (Number(subject.hours[rule.period]) || 0);
        }, 0);

      if (sum < rule.minHours) {
        messages.push(result(
          'error',
          'Oblast ' + rule.area + ', období ' + rule.period +
          ': ' + sum + ' h, minimum je ' + rule.minHours + ' h'
        ));
      }
    });

    return messages;
  }

  function checkTopics(project, pack) {
    const messages = [];
    const byCode = {};
    let gradesUsed = false;

    pack.outcomes.forEach(function (outcome) {
      byCode[outcome.code] = outcome;

      if (gradeLimits(outcome.node)) {
        gradesUsed = true;
      }
    });

    project.subjects.forEach(function (subject) {
      (subject.topics || []).forEach(function (topic) {
        const name = subject.name + ' – ' + (topic.title || 'učivo bez názvu');

        if (!topic.title) {
          messages.push(result('warning', 'Učivo bez názvu v předmětu ' + subject.name));
        }

        if (topic.outcomes.length === 0) {
          messages.push(result('warning', name + ': učivo nenaplňuje žádný výstup'));
        }

        if (gradesUsed && !topic.grade) {
          messages.push(result('warning', name + ': není zadán ročník'));
          return;
        }

        topic.outcomes.forEach(function (code) {
          const limits = byCode[code] ? gradeLimits(byCode[code].node) : null;
          const grade = Number(topic.grade);

          if (limits && grade && (grade > limits.max || grade < limits.min)) {
            messages.push(result(
              'warning',
              name + ' (' + grade + '. ročník) plní výstup ' + code +
              ' s uzlovým bodem ' + byCode[code].node
            ));
          }
        });
      });
    });

    return messages;
  }

  function checkOutcomes(project, pack) {
    const messages = [];
    const covered = new Set();
    const usedFields = new Set();
    const missing = {};

    project.subjects.forEach(function (subject) {
      (subject.outcomes || []).forEach(function (code) {
        covered.add(code);
      });

      if (subject.field) {
        usedFields.add(subject.field);
      }
    });

    pack.outcomes.forEach(function (outcome) {
      if (covered.has(outcome.code)) {
        return;
      }

      if (project.scope === 'partial' && !usedFields.has(outcome.field)) {
        return;
      }

      if (project.scope === 'minimal' && !outcome.minimumLevel) {
        return;
      }

      const key = outcome.area + ' / ' + outcome.field;

      missing[key] = (missing[key] || 0) + 1;
    });

    Object.keys(missing).forEach(function (key) {
      messages.push(result('warning', key + ': nepokryto výstupů ' + missing[key]));
    });

    return messages;
  }

  return {
    run: function (project, pack) {
      const messages = []
        .concat(checkChapters(project, pack))
        .concat(checkHours(project, pack))
        .concat(checkTopics(project, pack))
        .concat(checkOutcomes(project, pack));

      if (messages.length === 0) {
        messages.push(result('ok', 'Bez nalezených problémů.'));
      }

      return messages;
    }
  };
})();
