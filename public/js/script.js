const themeButton = document.querySelector('[data-theme-toggle]');
const mediaTheme = window.matchMedia('(prefers-color-scheme: dark)');
const html = document.documentElement;

function setTheme(theme) {
  if (theme === 'light' || theme === 'dark') html.dataset.theme = theme;
  const dark = html.dataset.theme ? html.dataset.theme === 'dark' : mediaTheme.matches;
  themeButton?.setAttribute('aria-pressed', String(dark));
  themeButton?.setAttribute('aria-label', dark ? 'Use light theme' : 'Use dark theme');
}

if (themeButton) {
  try { setTheme(localStorage.getItem('nook-and-key-theme')); } catch { setTheme(); }
  themeButton.hidden = false;
  themeButton.addEventListener('click', () => {
    const next = themeButton.getAttribute('aria-pressed') === 'true' ? 'light' : 'dark';
    setTheme(next);
    try { localStorage.setItem('nook-and-key-theme', next); } catch { /* Theme remains set for this page. */ }
  });
  mediaTheme.addEventListener('change', () => setTheme());
}

const retry = document.querySelector('[data-retry]');
if (retry) {
  retry.hidden = false;
  retry.addEventListener('click', () => window.location.assign(window.location.href));
}

function hideFailedPhoto(photo) {
  if (photo.matches?.('[data-property-photo]')) {
    photo.hidden = true;
    photo.parentElement.querySelector('.photo-fallback')?.removeAttribute('aria-hidden');
  }
}

document.addEventListener('error', (event) => hideFailedPhoto(event.target), true);
for (const photo of document.querySelectorAll('[data-property-photo]')) {
  if (photo.complete && !photo.naturalWidth) hideFailedPhoto(photo);
}

const filterToggle = document.querySelector('[data-filter-toggle]');
if (filterToggle) {
  const filterForm = document.getElementById('stay-filters');
  const compact = window.matchMedia('(max-width: 760px)');
  function updateFilters() {
    filterToggle.hidden = !compact.matches;
    filterForm.hidden = compact.matches;
    filterToggle.setAttribute('aria-expanded', String(!filterForm.hidden));
  }
  filterToggle.addEventListener('click', () => {
    filterForm.hidden = !filterForm.hidden;
    filterToggle.setAttribute('aria-expanded', String(!filterForm.hidden));
  });
  compact.addEventListener('change', updateFilters);
  updateFilters();
}

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
if ('IntersectionObserver' in window && !reduceMotion.matches) {
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.remove('reveal-pending');
      entry.target.classList.add('reveal-arrived');
      observer.unobserve(entry.target);
    }
  }, { rootMargin: '0px 0px -5% 0px' });
  for (const section of document.querySelectorAll('[data-reveal]')) {
    if (section.getBoundingClientRect().top < window.innerHeight) continue;
    section.classList.add('reveal-pending');
    observer.observe(section);
  }
}

const heroSearch = document.querySelector('[data-hero-search]');
if (heroSearch) {
  const label = heroSearch.querySelector('[data-search-label]');
  heroSearch.addEventListener('submit', () => { label.textContent = 'Searching…'; });
  window.addEventListener('pageshow', () => { label.textContent = 'Find a stay'; });
}

const shelf = document.getElementById('new-stays');
const shelfControls = document.querySelector('[data-shelf-controls]');
if (shelf && shelfControls) {
  const previous = shelfControls.querySelector('[data-shelf-prev]');
  const next = shelfControls.querySelector('[data-shelf-next]');
  function updateShelfControls() {
    const max = shelf.scrollWidth - shelf.clientWidth;
    shelfControls.hidden = max < 2;
    previous.disabled = shelf.scrollLeft < 2;
    next.disabled = shelf.scrollLeft > max - 2;
  }
  function moveShelf(direction) {
    shelf.scrollBy({ left: direction * shelf.clientWidth * 0.8, behavior: reduceMotion.matches ? 'instant' : 'smooth' });
  }
  previous.addEventListener('click', () => moveShelf(-1));
  next.addEventListener('click', () => moveShelf(1));
  shelf.addEventListener('scroll', updateShelfControls, { passive: true });
  window.addEventListener('resize', updateShelfControls);
  updateShelfControls();
}
