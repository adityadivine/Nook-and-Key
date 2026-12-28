const themeButton = document.querySelector('[data-theme-toggle]');
const mediaTheme = window.matchMedia('(prefers-color-scheme: dark)');
const html = document.documentElement;

function setTheme(theme) {
  if (theme === 'light' || theme === 'dark') html.dataset.theme = theme;
  const dark = html.dataset.theme ? html.dataset.theme === 'dark' : mediaTheme.matches;
  themeButton?.setAttribute('aria-pressed', String(dark));
}

if (themeButton) {
  try { setTheme(localStorage.getItem('wanderlust-theme')); } catch { setTheme(); }
  themeButton.hidden = false;
  themeButton.addEventListener('click', () => {
    const next = themeButton.getAttribute('aria-pressed') === 'true' ? 'light' : 'dark';
    setTheme(next);
    try { localStorage.setItem('wanderlust-theme', next); } catch { /* Theme remains set for this page. */ }
  });
  mediaTheme.addEventListener('change', () => setTheme());
}

const retry = document.querySelector('[data-retry]');
if (retry) {
  retry.hidden = false;
  retry.addEventListener('click', () => window.location.assign(window.location.href));
}
