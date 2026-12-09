const ProjectMerge = (function () {
  const DEFAULTS = { subjects: 'merge', chapters: 'empty' };

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function normalizeName(name) {
    return String(name || '').trim().toLowerCase();
  }

  function uniqueId(used) {
    let id;

    do {
      id = 'topic-' + Date.now() + '-' + Math.floor(Math.random() * 100000);
    } while (used.has(id));

    return id;
  }

  function mergeChapters(target, source, mode, result) {
    if (mode === 'skip') {
      return;
    }

    Object.keys(source.chapters || {}).forEach(function (key) {
      const value = source.chapters[key];

      if (!value) {
        return;
      }

      if (!target.chapters[key] || (mode === 'overwrite' && target.chapters[key] !== value)) {
        target.chapters[key] = value;
        result.chapters++;
      }
    });
  }

  function separateName(target, name) {
    const taken = new Set(target.subjects.map(function (subject) {
      return normalizeName(subject.name);
    }));
    let candidate = name;

    while (taken.has(normalizeName(candidate))) {
      candidate += ' (import)';
    }

    return candidate;
  }

  function mergeSubject(existing, incoming) {
    existing.fields = existing.fields || [];
    existing.hours = existing.hours || {};
    existing.topics = existing.topics || [];

    (incoming.fields || []).forEach(function (key) {
      if (existing.fields.indexOf(key) < 0) {
        existing.fields.push(key);
      }
    });

    Object.keys(incoming.hours || {}).forEach(function (grade) {
      if (!existing.hours[grade]) {
        existing.hours[grade] = incoming.hours[grade];
      }
    });

    incoming.topics.forEach(function (topic) {
      existing.topics.push(topic);
    });
  }

  function merge(target, source, options) {
    const settings = Object.assign({}, DEFAULTS, options || {});
    const used = new Set();
    const result = { added: 0, extended: 0, chapters: 0, topics: 0 };

    target.chapters = target.chapters || {};
    target.subjects = target.subjects || [];

    target.subjects.forEach(function (subject) {
      (subject.topics || []).forEach(function (topic) {
        used.add(topic.id);
      });
    });

    mergeChapters(target, source, settings.chapters, result);

    source.subjects.forEach(function (incoming) {
      const existing = settings.subjects === 'merge'
        ? target.subjects.find(function (subject) {
          return normalizeName(subject.name) === normalizeName(incoming.name);
        })
        : null;

      incoming.topics = incoming.topics || [];

      incoming.topics.forEach(function (topic) {
        if (!topic.id || used.has(topic.id)) {
          topic.id = uniqueId(used);
        }

        used.add(topic.id);
        result.topics++;
      });

      if (existing) {
        mergeSubject(existing, incoming);
        result.extended++;
        return;
      }

      incoming.name = separateName(target, incoming.name);
      target.subjects.push(incoming);
      result.added++;
    });

    return result;
  }

  function preview(target, source, options) {
    return merge(clone(target), clone(source), options);
  }

  const api = { merge: merge, preview: preview };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }

  return api;
})();
