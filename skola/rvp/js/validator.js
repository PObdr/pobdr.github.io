const Validator = (function () {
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

  function checkHours(project, pack) {
    const messages = [];

    if (project.scope === 'partial') {
      return messages;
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
