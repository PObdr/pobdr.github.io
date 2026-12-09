const Validator = (function () {
  const ZV_RULES = {
    min: { 1: 18, 2: 18, 3: 22, 4: 22, 5: 22, 6: 28, 7: 28, 8: 30, 9: 30 },
    max: { 1: 22, 2: 22, 3: 26, 4: 26, 5: 26, 6: 30, 7: 30, 8: 32, 9: 32 },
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

  const ZSS_ONE = {
    min: { 1: 20, 2: 20, 3: 21, 4: 21, 5: 22, 6: 22, 7: 25, 8: 25, 9: 27, 10: 27 },
    max: { 1: 22, 2: 22, 3: 26, 4: 26, 5: 26, 6: 30, 7: 30, 8: 32, 9: 32, 10: 32 },
    stageTotals: [
      { from: 1, to: 6, total: 135, label: '1. stupeň (1.–6. ročník)' },
      { from: 7, to: 10, total: 114, label: '2. stupeň (7.–10. ročník)' }
    ],
    required: [
      { field: 'Čtení a psaní', from: 1, to: 10, min: 2 },
      { field: 'Komunikační výchova', from: 1, to: 10, min: 1 },
      { field: 'Matematika', from: 1, to: 10, min: 1 },
      { field: 'Informatika', from: 4, to: 10, min: 1 },
      { area: 'Člověk a jeho svět', from: 1, to: 6, min: 1 },
      { field: 'Tělesná výchova', from: 1, to: 10, min: 3 },
      { area: 'Člověk, jeho osobnost a svět práce', from: 1, to: 10, min: 3 }
    ]
  };

  const ZSS_TWO = {
    min: { 1: 18, 2: 18, 3: 18, 4: 18, 5: 18, 6: 18, 7: 18, 8: 18, 9: 18, 10: 18 },
    max: { 1: 24, 2: 24, 3: 24, 4: 24, 5: 24, 6: 24, 7: 24, 8: 24, 9: 24, 10: 24 },
    stageTotals: [
      { from: 1, to: 10, total: 210, label: '1.–10. ročník' }
    ],
    required: [
      { field: 'Rozumová výchova', from: 1, to: 10, min: 1 },
      { field: 'Komunikační výchova', from: 1, to: 10, min: 1 },
      { area: 'Člověk a jeho svět', from: 1, to: 10, min: 1 },
      { field: 'Hudební výchova', from: 1, to: 10, min: 1 },
      { field: 'Výtvarná výchova', from: 1, to: 10, min: 1 },
      { field: 'Tělesná výchova', from: 1, to: 10, min: 3 },
      { area: 'Člověk, jeho osobnost a svět práce', from: 1, to: 10, min: 3 }
    ]
  };

  const HOUR_RULES = {
    'rvp-zv': ZV_RULES,
    'rvp-zss-1': ZSS_ONE,
    'rvp-zss-2': ZSS_TWO
  };

  function result(level, message) {
    return { level: level, message: message };
  }

  function topicWord(project, lower) {
    const word = project.rvpId === 'rvp-pv' ? 'Integrovaný blok' : 'Učivo';

    return lower ? word.toLowerCase() : word;
  }

  function gradeLimits(node) {
    const match = (node || '').match(/(\d+)\. ročník/);

    if (!match) {
      return null;
    }

    const max = Number(match[1]);
    let min = /2\. stupeň/.test(node) ? 6 : 1;

    if (/^Díl I\s*[–-]/.test(node) && max === 10) {
      min = 7;
    }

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

  function hoursInArea(project, grade, area, areaOfField) {
    return project.subjects
      .filter(function (subject) {
        return areaOfField[subject.field] === area;
      })
      .reduce(function (total, subject) {
        return total + (Number(subject.hours[grade]) || 0);
      }, 0);
  }

  function describeHours(rvpId) {
    const rules = HOUR_RULES[rvpId];

    if (!rules) {
      return [];
    }

    const grades = Object.keys(rules.max).map(Number);
    const lines = [];

    lines.push('Týdenní hodiny celkem v ročníku (minimum–maximum): ' + grades.map(function (grade) {
      return grade + '. ročník ' + rules.min[grade] + '–' + rules.max[grade];
    }).join(', ') + '.');

    lines.push('Součet hodin za stupeň: ' + rules.stageTotals.map(function (stage) {
      return stage.label + ' přesně ' + stage.total;
    }).join(', ') + '.');

    rules.required.forEach(function (rule) {
      const name = rule.area ? 'oblast ' + rule.area : (rule.label || rule.field);

      lines.push(name + ': ročníky ' + rule.from + '–' + rule.to + ', minimálně ' + rule.min +
        ' h týdně' + (rule.note ? ' (' + rule.note + ')' : '') + '.');
    });

    lines.push('Hodiny se hlídají podle hlavního oboru předmětu (první položka v "fields"), u oblastí podle oblasti tohoto oboru.');

    return lines;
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

  function checkGradeLimits(project, limits, lastGrade) {
    const messages = [];

    for (let grade = 1; grade <= lastGrade; grade++) {
      const sum = hoursIn(project, grade);

      if (sum < limits.min[grade]) {
        messages.push(result('error', grade + '. ročník: ' + sum + ' h týdně, minimum je ' + limits.min[grade] + ' h'));
      }

      if (sum > limits.max[grade]) {
        messages.push(result('error', grade + '. ročník: ' + sum + ' h týdně, maximum je ' + limits.max[grade] + ' h'));
      }
    }

    return messages;
  }

  function checkStageTotals(project, stages, level) {
    const messages = [];

    stages.forEach(function (stage) {
      let sum = 0;

      for (let grade = stage.from; grade <= stage.to; grade++) {
        sum += hoursIn(project, grade);
      }

      if (sum !== stage.total) {
        messages.push(result(level, stage.label + ': součet hodin je ' + sum + ', má být přesně ' + stage.total));
      }
    });

    return messages;
  }

  function checkZvHours(project) {
    const messages = checkGradeLimits(project, ZV_RULES, 9);

    messages.push.apply(messages, checkStageTotals(project, ZV_RULES.stageTotals, 'error'));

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

  function checkZssHours(project, pack) {
    const rules = HOUR_RULES[project.rvpId];
    const areaOfField = {};
    const messages = checkGradeLimits(project, rules, 10);

    pack.outcomes.forEach(function (outcome) {
      if (outcome.kind === 'area' && !areaOfField[outcome.field]) {
        areaOfField[outcome.field] = outcome.area;
      }
    });

    messages.push.apply(messages, checkStageTotals(project, rules.stageTotals, 'warning'));

    rules.required.forEach(function (rule) {
      for (let grade = rule.from; grade <= rule.to; grade++) {
        const hours = rule.area
          ? hoursInArea(project, grade, rule.area, areaOfField)
          : hoursIn(project, grade, rule.field);

        if (hours < rule.min) {
          messages.push(result(
            'error',
            (rule.area || rule.field) + ' (' + grade + '. ročník): minimálně ' + rule.min + ' h týdně'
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

    if (project.rvpId === 'rvp-zss-1' || project.rvpId === 'rvp-zss-2') {
      messages.push.apply(messages, checkZssHours(project, pack));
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
        const name = subject.name + ' – ' + (topic.title || topicWord(project, true) + ' bez názvu');

        if (!topic.title) {
          messages.push(result('warning', topicWord(project) + ' bez názvu v předmětu ' + subject.name));
        }

        if (topic.outcomes.length === 0) {
          messages.push(result('warning', name + ': ' + topicWord(project, true) + ' nenaplňuje žádný výstup'));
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
    describeHours: describeHours,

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
