const Validator = (function () {
  function result(level, message) {
    return { level: level, message: message };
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
          return total + (subject.hours[rule.period] || 0);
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

  function checkOutcomes(project, pack) {
    const messages = [];
    const covered = new Set();

    project.subjects.forEach(function (subject) {
      (subject.outcomes || []).forEach(function (code) {
        covered.add(code);
      });
    });

    pack.outcomes.forEach(function (outcome) {
      if (!covered.has(outcome.code)) {
        messages.push(result('warning', 'Nepokrytý výstup: ' + outcome.code));
      }
    });

    return messages;
  }

  return {
    run: function (project, pack) {
      const messages = []
        .concat(checkChapters(project, pack))
        .concat(checkHours(project, pack))
        .concat(checkOutcomes(project, pack));

      if (messages.length === 0) {
        messages.push(result('ok', 'Bez nalezených problémů.'));
      }

      return messages;
    }
  };
})();
