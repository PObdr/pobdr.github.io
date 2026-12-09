const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function load(file, name) {
  const code = fs.readFileSync(path.join(__dirname, '..', 'js', file), 'utf8');
  const context = vm.createContext({});

  vm.runInContext(code, context);

  return vm.runInContext(name, context);
}

const Validator = load('validator.js', 'Validator');
const ProjectMerge = load('merge.js', 'ProjectMerge');

function emptyPack() {
  return { chapters: [], outcomes: [] };
}

function zvProject(subjects) {
  return { rvpId: 'rvp-zv', scope: 'full', chapters: {}, subjects: subjects };
}

function subject(name, field, hours, topics) {
  return { name: name, field: field, hours: hours, topics: topics || [], outcomes: [] };
}

test('describeHours vrací pravidla ZV včetně součtů za stupeň', function () {
  const text = Validator.describeHours('rvp-zv').join('\n');

  assert.match(text, /přesně 118/);
  assert.match(text, /přesně 122/);
  assert.match(text, /Tělesná výchova/);
});

test('describeHours pro ZŠS Díl II uvádí 210 hodin', function () {
  assert.match(Validator.describeHours('rvp-zss-2').join('\n'), /přesně 210/);
});

test('describeHours pro PV je prázdné', function () {
  assert.deepStrictEqual(Array.from(Validator.describeHours('rvp-pv')), []);
});

test('ZV: chybějící tělesná výchova je chyba', function () {
  const project = zvProject([subject('Matematika', 'Matematika', { 1: 20 })]);
  const messages = Validator.run(project, emptyPack());

  assert.ok(messages.some(function (item) {
    return item.level === 'error' && /Tělesná výchova \(1\. ročník\)/.test(item.message);
  }));
});

test('ZV: částečné ŠVP nekontroluje hodiny', function () {
  const project = zvProject([subject('Matematika', 'Matematika', { 1: 1 })]);

  project.scope = 'partial';

  assert.ok(Validator.run(project, emptyPack()).every(function (item) {
    return !/ročník/.test(item.message);
  }));
});

test('PV: zprávy používají pojem integrovaný blok', function () {
  const project = {
    rvpId: 'rvp-pv',
    scope: 'full',
    chapters: {},
    subjects: [subject('Třída', '', {}, [{ id: 't1', title: 'Podzim', grade: '', outcomes: [] }])]
  };
  const text = Validator.run(project, emptyPack()).map(function (item) {
    return item.message;
  }).join('\n');

  assert.match(text, /integrovaný blok nenaplňuje/);
});

test('sloučení: stejný název rozšíří předmět a vytvoří nová ID učiva', function () {
  const target = { chapters: {}, subjects: [subject('Matematika', 'M', { 1: 4 }, [{ id: 'a', title: 'Čísla', outcomes: [] }])] };
  const source = { chapters: {}, subjects: [subject('matematika ', 'M', { 1: 5, 2: 5 }, [{ id: 'a', title: 'Zlomky', outcomes: [] }])] };
  const result = ProjectMerge.merge(target, source, { subjects: 'merge' });

  assert.strictEqual(result.extended, 1);
  assert.strictEqual(target.subjects.length, 1);
  assert.strictEqual(target.subjects[0].topics.length, 2);
  assert.notStrictEqual(target.subjects[0].topics[1].id, 'a');
  assert.strictEqual(target.subjects[0].hours[1], 4);
  assert.strictEqual(target.subjects[0].hours[2], 5);
});

test('sloučení: režim separate přidá předmět s příponou', function () {
  const target = { chapters: {}, subjects: [subject('Matematika', 'M', {})] };
  const source = { chapters: {}, subjects: [subject('Matematika', 'M', {})] };

  ProjectMerge.merge(target, source, { subjects: 'separate' });

  assert.strictEqual(target.subjects.length, 2);
  assert.strictEqual(target.subjects[1].name, 'Matematika (import)');
});

test('sloučení: kapitoly podle režimu', function () {
  const source = { chapters: { a: 'nové', b: 'další' }, subjects: [] };
  const empty = { chapters: { a: 'staré' }, subjects: [] };
  const overwrite = { chapters: { a: 'staré' }, subjects: [] };
  const skip = { chapters: {}, subjects: [] };

  ProjectMerge.merge(empty, source, { chapters: 'empty' });
  ProjectMerge.merge(overwrite, source, { chapters: 'overwrite' });
  ProjectMerge.merge(skip, source, { chapters: 'skip' });

  assert.strictEqual(empty.chapters.a, 'staré');
  assert.strictEqual(empty.chapters.b, 'další');
  assert.strictEqual(overwrite.chapters.a, 'nové');
  assert.deepStrictEqual(Object.keys(skip.chapters), []);
});

test('náhled sloučení nemění cílový projekt ani zdroj', function () {
  const target = { chapters: {}, subjects: [] };
  const source = { chapters: {}, subjects: [subject('Fyzika', 'F', {}, [{ id: 'x', title: 'T', outcomes: [] }])] };
  const result = ProjectMerge.preview(target, source, {});

  assert.strictEqual(result.added, 1);
  assert.strictEqual(target.subjects.length, 0);
  assert.strictEqual(source.subjects.length, 1);
});
