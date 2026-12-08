const SchoolData = (function () {
  const ARES = 'https://ares.gov.cz/ekonomicke-subjekty-v-be/rest/';
  const CSI = 'https://portal.csicr.cz/School/';
  const BLOCK_START = '--- Údaje z registrů (ARES, ČŠI) ---';
  const BLOCK_END = '--- Konec údajů z registrů ---';
  const LEGAL_FORMS = { '331': 'Příspěvková organizace' };

  const FIELDS = [
    ['name', 'Název školy'],
    ['address', 'Adresa sídla'],
    ['ico', 'IČO'],
    ['dic', 'DIČ'],
    ['legalForm', 'Právní forma'],
    ['established', 'Datum vzniku'],
    ['redizo', 'RED-IZO'],
    ['izo', 'IZO (školy a zařízení)'],
    ['director', 'Ředitel/ka'],
    ['founder', 'Zřizovatel'],
    ['capacity', 'Nejvyšší povolený počet žáků'],
    ['pupils', 'Aktuální počet žáků'],
    ['phone', 'Telefon'],
    ['email', 'E-mail'],
    ['web', 'Web'],
    ['databox', 'Datová schránka'],
    ['languages', 'Vyučované cizí jazyky']
  ];

  function normalizeIco(value) {
    const digits = String(value || '').replace(/\D/g, '');

    return digits.length > 0 && digits.length <= 8 ? digits.padStart(8, '0') : '';
  }

  function icoChecksumOk(ico) {
    if (!/^\d{8}$/.test(ico)) {
      return false;
    }

    let sum = 0;

    for (let index = 0; index < 7; index++) {
      sum += Number(ico[index]) * (8 - index);
    }

    let check = 11 - (sum % 11);

    if (check === 10) {
      check = 0;
    }

    if (check === 11) {
      check = 1;
    }

    return check === Number(ico[7]);
  }

  function flatten(value, path, out) {
    if (value === null || value === undefined) {
      return out;
    }

    if (Array.isArray(value)) {
      value.forEach(function (item, index) {
        flatten(item, path + '[' + index + ']', out);
      });
    } else if (typeof value === 'object') {
      Object.keys(value).forEach(function (key) {
        flatten(value[key], path ? path + '.' + key : key, out);
      });
    } else {
      out.push([path, String(value)]);
    }

    return out;
  }

  function findValue(data, pattern) {
    const hit = flatten(data, '', []).find(function (entry) {
      const key = entry[0].split('.').pop().replace(/\[\d+\]$/, '');

      return pattern.test(key);
    });

    return hit ? hit[1] : '';
  }

  function findAll(data, pattern) {
    return flatten(data, '', []).filter(function (entry) {
      const key = entry[0].split('.').pop().replace(/\[\d+\]$/, '');

      return pattern.test(key);
    }).map(function (entry) {
      return entry[1];
    });
  }

  async function getJson(url) {
    try {
      const response = await fetch(url, { headers: { Accept: 'application/json' } });

      if (!response.ok) {
        return { status: response.status, data: null };
      }

      return { status: 200, data: await response.json() };
    } catch (error) {
      return { status: 0, data: null };
    }
  }

  function parseCsiPage(html) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const values = {};

    doc.querySelectorAll('tr').forEach(function (row) {
      const cells = row.querySelectorAll('td, th');

      if (cells.length >= 2) {
        const label = cells[0].textContent.replace(/\s+/g, ' ').trim().replace(/:$/, '');
        const value = cells[1].textContent.replace(/\s+/g, ' ').trim();

        if (label && value && !(label in values)) {
          values[label] = value;
        }
      }
    });

    return values;
  }

  async function loadCsi(redizo) {
    try {
      const response = await fetch(CSI + redizo);

      if (!response.ok) {
        return null;
      }

      return parseCsiPage(await response.text());
    } catch (error) {
      return null;
    }
  }

  async function load(input, report) {
    const ico = normalizeIco(input);

    if (!ico) {
      throw new Error('Zadejte IČO (nejvýše 8 číslic). IZO ani RED-IZO se z veřejných rozhraní nedají převést na IČO.');
    }

    if (!icoChecksumOk(ico)) {
      throw new Error('IČO ' + ico + ' nemá správný kontrolní součet.');
    }

    report('Načítám ARES…');

    const base = await getJson(ARES + 'ekonomicke-subjekty/' + ico);

    if (!base.data) {
      throw new Error('ARES nevrátil údaje (stav ' + base.status + '). Zkontrolujte IČO nebo připojení.');
    }

    report('Načítám rejstřík škol (ARES)…');

    const rs = await getJson(ARES + 'ekonomicke-subjekty-rs/' + ico);
    const sources = ['ARES – základní údaje'];
    const school = {
      ico: ico,
      name: base.data.obchodniJmeno || '',
      address: base.data.sidlo ? base.data.sidlo.textovaAdresa || '' : '',
      dic: base.data.dic || '',
      legalForm: LEGAL_FORMS[base.data.pravniForma] || (base.data.pravniForma ? 'kód ' + base.data.pravniForma : ''),
      established: base.data.datumVzniku || '',
      redizo: '',
      izo: '',
      director: '',
      founder: '',
      capacity: '',
      pupils: '',
      phone: '',
      email: '',
      web: '',
      databox: '',
      languages: '',
      extra: [],
      loadedAt: new Date().toISOString()
    };

    if (rs.data) {
      sources.push('ARES – rejstřík škol (RŠ)');
      school.redizo = findValue(rs.data, /^redizo$/i);
      school.izo = findAll(rs.data, /^izo$/i).filter(function (value, index, list) {
        return list.indexOf(value) === index;
      }).join(', ');
      school.phone = findValue(rs.data, /telefon/i);
      school.email = findValue(rs.data, /e-?mail/i);
      school.web = findValue(rs.data, /^www$|web/i);
      school.databox = findValue(rs.data, /schr[aá]n/i);
      school.extra = flatten(rs.data, '', []).slice(0, 60);
    }

    if (school.redizo) {
      report('Načítám Portál ČŠI (kapacita, ředitel, zřizovatel)…');

      const csi = await loadCsi(school.redizo);

      if (csi) {
        sources.push('Portál ČŠI');
        school.director = csi['Ředitel'] || '';
        school.founder = csi['Zřizovatel'] || '';
        school.capacity = csi['Nejvyšší povolený počet žáků'] || '';
        school.pupils = csi['Aktuální počet žáků'] || '';
        school.languages = csi['Výuka cizích jazyků'] || '';
      }
    }

    school.sources = sources;

    return { school: school, rsStatus: rs.status };
  }

  function chapterBlock(school) {
    const lines = [BLOCK_START];

    FIELDS.forEach(function (field) {
      if (school[field[0]]) {
        lines.push(field[1] + ': ' + school[field[0]]);
      }
    });

    lines.push('Zdroje: ' + (school.sources || []).join(', ') + ' (' + String(school.loadedAt || '').slice(0, 10) + ')');
    lines.push(BLOCK_END);

    return lines.join('\n');
  }

  function insertBlock(text, block) {
    const start = text.indexOf(BLOCK_START);
    const end = text.indexOf(BLOCK_END);

    if (start >= 0 && end > start) {
      return text.slice(0, start) + block + text.slice(end + BLOCK_END.length);
    }

    return (text ? text.replace(/\s+$/, '') + '\n\n' : '') + block;
  }

  function render() {
    const body = document.getElementById('school-body');

    if (!body || !currentProject) {
      return;
    }

    const school = currentProject.school = currentProject.school || {};
    const status = element('p', '', 'school-status');
    const input = document.createElement('input');
    const load = element('button', 'Načíst údaje podle IČO');
    const insert = element('button', 'Vložit do kapitoly Identifikační údaje');
    const form = element('div', '', 'school-form');
    const links = element('p', '', 'school-links');

    body.innerHTML = '';
    input.type = 'text';
    input.placeholder = 'IČO školy (např. 45211353)';
    input.value = school.ico || '';
    load.type = 'button';
    insert.type = 'button';

    function renderForm() {
      form.innerHTML = '';

      FIELDS.forEach(function (field) {
        const label = element('label', field[1]);
        const box = document.createElement('input');

        box.type = 'text';
        box.value = school[field[0]] || '';
        box.addEventListener('input', function () {
          school[field[0]] = box.value;
          saveSoon();
        });
        label.appendChild(box);
        form.appendChild(label);
      });

      links.innerHTML = '';

      const registry = element('a', 'Rejstřík škol a školských zařízení (MŠMT)');

      registry.href = 'https://rejstriky.msmt.cz/rejskol/';
      registry.target = '_blank';
      registry.rel = 'noopener';
      links.appendChild(registry);

      if (school.redizo) {
        const csi = element('a', ' · Portál ČŠI');

        csi.href = CSI + school.redizo;
        csi.target = '_blank';
        csi.rel = 'noopener';
        links.appendChild(csi);
      }

      if (school.extra && school.extra.length) {
        const details = element('details');
        const list = element('ul');

        details.appendChild(element('summary', 'Další údaje z rejstříku škol (' + school.extra.length + ')'));
        school.extra.forEach(function (entry) {
          list.appendChild(element('li', entry[0] + ': ' + entry[1]));
        });
        details.appendChild(list);
        links.appendChild(details);
      }
    }

    load.addEventListener('click', async function () {
      load.disabled = true;
      status.textContent = '';
      status.className = 'school-status';

      try {
        const result = await SchoolData.load(input.value, function (text) {
          status.textContent = text;
        });

        Object.keys(result.school).forEach(function (key) {
          if (result.school[key] || !school[key]) {
            school[key] = result.school[key];
          }
        });

        renderForm();
        saveSoon();
        status.textContent = 'Načteno ze zdrojů: ' + school.sources.join(', ') + '. ' +
          (school.capacity ? '' : 'Kapacitu a další údaje z rejstříku škol doplňte ručně nebo přes odkazy níže. ');
      } catch (error) {
        status.textContent = error.message;
        status.className = 'school-status error';
      }

      load.disabled = false;
    });

    insert.addEventListener('click', function () {
      currentProject.chapters.identification = insertBlock(currentProject.chapters.identification || '', chapterBlock(school));
      saveSoon();
      renderChapters();
      status.textContent = 'Údaje vloženy do kapitoly Identifikační údaje.';
    });

    body.appendChild(element('label', 'IČO'));
    body.appendChild(input);
    body.appendChild(load);
    body.appendChild(insert);
    body.appendChild(status);
    body.appendChild(form);
    body.appendChild(links);
    renderForm();
  }

  function init() {
    const originalOpen = openProject;

    openProject = async function (project) {
      await originalOpen(project);
      render();
    };
  }

  if (typeof document !== 'undefined') {
    init();
  }

  return {
    load: load,
    normalizeIco: normalizeIco,
    icoChecksumOk: icoChecksumOk,
    flatten: flatten,
    findValue: findValue,
    chapterBlock: chapterBlock,
    insertBlock: insertBlock
  };
})();
