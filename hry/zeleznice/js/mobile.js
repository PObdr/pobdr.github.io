// Podpora hraní na mobilu: dotykové zařízení, výzva k otočení na šířku, výsuvný panel s jízdním
// řádem a celá obrazovka. Vzhled ve stavech „natvrdo“ řeší css/mobile.css, stejnými podmínkami.

const PORTRAIT_QUERY = '(pointer: coarse) and (orientation: portrait) and (max-width: 900px)';
const TOUCH_QUERY = '(pointer: coarse)';
const OPEN_CLASS = 'drawerOpen';

// Dotykové ovládání (prst místo myši): místa ke kliknutí ve schématu jsou větší.
export function isTouch() {
  return window.matchMedia(TOUCH_QUERY).matches;
}

function toggleFullscreen() {
  if (document.fullscreenElement) {
    document.exitFullscreen();

    return;
  }

  document.documentElement.requestFullscreen().then(() => {
    // Zámek orientace funguje jen v celé obrazovce a ne ve všech prohlížečích.
    if (screen.orientation && screen.orientation.lock) {
      screen.orientation.lock('landscape').catch(() => {});
    }
  }).catch(() => {});
}

// Výsuvný panel (jízdní řád a hlášení): leží pod záhlavím, aby tlačítko Řád zůstalo přístupné, zašedí
// zbytek obrazovky a zavře se tlačítkem Zavřít, tlačítkem Řád nebo klepnutím mimo něj.
function setupDrawer() {
  const panels = document.querySelector('.panels');
  const topbar = document.querySelector('.topbar');
  const button = document.getElementById('drawerBtn');
  const backdrop = document.createElement('div');
  const close = document.createElement('button');

  backdrop.className = 'drawerBackdrop';
  document.body.appendChild(backdrop);

  close.type = 'button';
  close.className = 'drawerClose';
  close.textContent = 'Zavřít ×';
  panels.insertBefore(close, panels.firstChild);

  function setOpen(open) {
    if (open) {
      panels.style.top = topbar.offsetHeight + 'px';
    }

    document.body.classList.toggle(OPEN_CLASS, open);
  }

  button.addEventListener('click', () => setOpen(!document.body.classList.contains(OPEN_CLASS)));
  backdrop.addEventListener('click', () => setOpen(false));
  close.addEventListener('click', () => setOpen(false));

  return () => setOpen(false);
}

// hooks.onPortrait a hooks.onLandscape se zavolají při každé změně orientace dotykového zařízení;
// řadič na portrait hru zastaví a po otočení ji znovu rozběhne.
export function setupMobile(hooks) {
  const portrait = window.matchMedia(PORTRAIT_QUERY);
  const closeDrawer = setupDrawer();
  const fullscreenButtons = document.querySelectorAll('[data-fullscreen]');

  fullscreenButtons.forEach((button) => {
    button.classList.toggle('available', Boolean(document.fullscreenEnabled));
    button.addEventListener('click', toggleFullscreen);
  });

  portrait.addEventListener('change', () => {
    if (portrait.matches) {
      closeDrawer();
      hooks.onPortrait();
    } else {
      hooks.onLandscape();
    }
  });
}
