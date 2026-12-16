// Podpora hraní na mobilu: dotykové zařízení, výzva k otočení na šířku, výsuvný panel s jízdním
// řádem a celá obrazovka. Vzhled ve stavích „natvrdo“ řeší css/mobile.css, stejnými podmínkami.

const PORTRAIT_QUERY = '(pointer: coarse) and (orientation: portrait) and (max-width: 900px)';
const TOUCH_QUERY = '(pointer: coarse)';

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

// hooks.onPortrait a hooks.onLandscape se zavolají při každé změně orientace dotykového zařízení;
// řadč na portrait hru zastaví a po otočení ji znovu rozběhne.
export function setupMobile(hooks) {
  const portrait = window.matchMedia(PORTRAIT_QUERY);
  const drawerButton = document.getElementById('drawerBtn');
  const scheme = document.getElementById('scheme');
  const fullscreenButtons = document.querySelectorAll('[data-fullscreen]');

  function closeDrawer() {
    document.body.classList.remove('drawerOpen');
  }

  drawerButton.addEventListener('click', () => {
    document.body.classList.toggle('drawerOpen');
  });

  scheme.addEventListener('click', closeDrawer);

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
