const Sample = (function () {
  const PRVOUKA = 'Prvouka, přírodověda a vlastivěda';

  const CHAPTERS = {
    'identification': 'Základní škola Vzorová, Vzorová 1, 100 00 Praha. ŠVP „Škola pro život“.',
    'school-characteristics': 'Úplná základní škola s 1. a 2. stupněm. Důraz na wellbeing, práci s digitálními technologiemi a spolupráci s rodinou.',
    'programme-characteristics': 'Vzdělávací obsah vychází z RVP ZV. Škola rozvíjí klíčové kompetence a základní gramotnosti napříč předměty a průřezová témata zařazuje do učiva vybraných předmětů.',
    'curriculum': 'Učební plán dodržuje celkovou dotaci 118 hodin na 1. stupni a 122 hodin na 2. stupni, týdenní minima a maxima po ročnících a povinnou výuku angličtiny, dalšího cizího jazyka a tělesné výchovy.',
    'evaluation': 'Škola vyhodnocuje ŠVP jednou ročně na pedagogické radě, využívá zpětnou vazbu žáků a zákonných zástupců a ŠVP po vyhodnocení upravuje.'
  };

  const PLANS = {
    generic: {
      name: 'Vzorové ŠVP ZV (ukázka)',
      chapters: CHAPTERS,
      subjects: {
        'Český jazyk': { field: 'Český jazyk a literatura', hours: [9, 9, 7, 7, 8, 4, 4, 4, 4] },
        'Matematika': { field: 'Matematika', hours: [4, 4, 5, 5, 5, 5, 5, 5, 5] },
        'Angličtina': { field: 'Anglický jazyk', hours: [1, 1, 3, 3, 3, 3, 3, 3, 3] },
        'Německý jazyk (další cizí jazyk)': { field: 'Další cizí jazyk', hours: [0, 0, 0, 0, 0, 0, 2, 2, 2] },
        'Informatika': { field: 'Informatika', hours: [0, 0, 0, 1, 1, 1, 1, 1, 1] },
        [PRVOUKA]: { field: 'Člověk a jeho svět', hours: [3, 3, 4, 3, 4, 0, 0, 0, 0] },
        'Dějepis': { field: 'Dějepis', hours: [0, 0, 0, 0, 0, 2, 2, 2, 2] },
        'Výchova k občanství': { field: 'Výchova k občanství', hours: [0, 0, 0, 0, 0, 1, 1, 1, 1] },
        'Fyzika': { field: 'Fyzika', hours: [0, 0, 0, 0, 0, 2, 2, 2, 2] },
        'Chemie': { field: 'Chemie', hours: [0, 0, 0, 0, 0, 0, 0, 2, 2] },
        'Přírodopis': { field: 'Přírodopis', hours: [0, 0, 0, 0, 0, 2, 2, 2, 2] },
        'Zeměpis': { field: 'Geografie', hours: [0, 0, 0, 0, 0, 2, 2, 2, 2] },
        'Hudební výchova': { field: 'Hudební, taneční a dramatická výchova', hours: [1, 1, 1, 1, 1, 1, 1, 1, 1] },
        'Výtvarná výchova': { field: 'Výtvarná a filmová výchova', hours: [1, 1, 1, 1, 1, 2, 1, 1, 1] },
        'Tělesná výchova': { field: 'Tělesná výchova', hours: [2, 2, 2, 2, 2, 2, 2, 2, 2] },
        'Výchova ke zdraví': { field: 'Výchova ke zdraví a bezpečí', hours: [0, 0, 0, 0, 0, 1, 0, 1, 1] },
        'Pracovní činnosti': { field: 'Polytechnická výchova a praktické činnosti', hours: [1, 1, 1, 1, 1, 1, 1, 1, 1] }
      },
      extra: {
        'Čtenářská a pisatelská': ['Český jazyk', 'Český jazyk'],
        'Logicko-matematická': ['Matematika', 'Matematika'],
        'Klíčová kompetence k učení': ['Český jazyk', 'Český jazyk'],
        'Klíčová kompetence komunikační': ['Angličtina', 'Angličtina'],
        'Klíčová kompetence osobnostní a sociální': [PRVOUKA, 'Výchova ke zdraví'],
        'Klíčová kompetence k občanství a udržitelnosti': [PRVOUKA, 'Výchova k občanství'],
        'Klíčová kompetence k podnikavosti a pracovní': ['Pracovní činnosti', 'Pracovní činnosti'],
        'Klíčová kompetence k řešení problémů': ['Matematika', 'Fyzika'],
        'Klíčová kompetence kulturní': ['Výtvarná výchova', 'Hudební výchova'],
        'Klíčová kompetence digitální': ['Informatika', 'Informatika'],
        'Péče o sebe a druhé': [PRVOUKA, 'Výchova ke zdraví'],
        'Společnost pro všechny': [PRVOUKA, 'Dějepis'],
        'Udržitelné prostředí': [PRVOUKA, 'Přírodopis'],
        'Osobnostní a sociální výchova': [PRVOUKA, 'Výchova k občanství']
      },
      electives: {}
    }
  };

  function gradeRange(node) {
    const match = node.match(/(\d+)\. ročník/);
    const max = Number(match[1]);
    const min = node.indexOf('2. stupeň') >= 0 ? 6 : 1;

    return { min: Math.min(min, max), max: max };
  }

  function stageOf(outcome) {
    return outcome.node.indexOf('1. stupeň') >= 0 ? 0 : 1;
  }

  function ownerOf(plan, outcome) {
    const names = Object.keys(plan.subjects);
    const mainOwner = names.find(function (name) {
      return plan.subjects[name].field === outcome.field;
    });

    if (outcome.kind === 'area' && mainOwner) {
      return mainOwner;
    }

    const extraKey = outcome.kind === 'area' ? outcome.field : outcome.area;

    return plan.extra[extraKey][stageOf(outcome)];
  }

  function createSubjects(plan, pack) {
    const subjects = {};

    function makeHours(values) {
      const hours = {};

      values.forEach(function (value, index) {
        hours[index + 1] = value;
      });

      return hours;
    }

    Object.keys(plan.subjects).forEach(function (name) {
      const definition = plan.subjects[name];
      const mainOutcome = pack.outcomes.find(function (outcome) {
        return outcome.kind === 'area' && outcome.field === definition.field;
      });

      subjects[name] = {
        name: name,
        hours: makeHours(definition.hours),
        fields: [keyOf(mainOutcome)],
        topics: [],
        outcomes: [],
        field: definition.field
      };
    });

    Object.keys(plan.electives).forEach(function (name) {
      subjects[name] = {
        name: name,
        hours: makeHours(plan.electives[name]),
        fields: [],
        topics: [],
        outcomes: [],
        field: ''
      };
    });

    return subjects;
  }

  function build(pack, planId) {
    const plan = PLANS[planId];
    const subjects = createSubjects(plan, pack);
    const groups = {};
    const sorted = pack.outcomes.slice().sort(function (a, b) {
      return a.code < b.code ? -1 : (a.code > b.code ? 1 : 0);
    });
    let counter = 0;

    sorted.forEach(function (outcome) {
      const key = [ownerOf(plan, outcome), stageOf(outcome), gradeRange(outcome.node).max].join('|');

      groups[key] = groups[key] || [];
      groups[key].push(outcome);
    });

    Object.keys(groups).sort().forEach(function (key) {
      const list = groups[key];
      const name = key.split('|')[0];
      const subject = subjects[name];
      const range = gradeRange(list[0].node);
      const grades = [];

      list.forEach(function (outcome) {
        if (subject.fields.indexOf(keyOf(outcome)) < 0) {
          subject.fields.push(keyOf(outcome));
        }
      });

      for (let grade = range.min; grade <= range.max; grade++) {
        if (subject.hours[grade] > 0) {
          grades.push(grade);
        }
      }

      for (let start = 0, index = 0; start < list.length; start += 5, index++) {
        counter++;

        subject.topics.push({
          id: 'topic-' + String(counter).padStart(4, '0'),
          title: name + ': tematický celek ' + (subject.topics.length + 1),
          grade: String(grades[index % grades.length]),
          outcomes: list.slice(start, start + 5).map(function (outcome) {
            return outcome.code;
          })
        });
      }
    });

    Object.keys(subjects).forEach(function (name) {
      const subject = subjects[name];
      const all = new Set();

      subject.topics.sort(function (a, b) {
        return Number(a.grade) - Number(b.grade) || (a.id < b.id ? -1 : 1);
      });

      subject.topics.forEach(function (topic) {
        topic.outcomes.forEach(function (code) {
          all.add(code);
        });
      });

      subject.outcomes = Array.from(all);
    });

    return {
      id: 'svp-' + Date.now(),
      name: plan.name,
      rvpId: 'rvp-zv',
      rvpVersion: pack.version,
      scope: 'full',
      chapters: Object.assign({}, plan.chapters),
      subjects: Object.keys(subjects).map(function (name) {
        return subjects[name];
      }),
      createdAt: new Date().toISOString()
    };
  }

  function bindButton(buttonId, planId) {
    document.getElementById(buttonId).addEventListener('click', async function () {
      try {
        const pack = await PackLoader.load(packInfo('rvp-zv'));
        const project = build(pack, planId);

        await Storage.save(project);
        await refreshList();
        await openProject(project);
      } catch (error) {
        document.getElementById('editor').hidden = false;
        showError(error);
      }
    });
  }

  if (typeof document !== 'undefined') {
    bindButton('btn-sample', 'generic');
  }

  return { build: build };
})();
