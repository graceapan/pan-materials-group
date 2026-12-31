// Finder opens files directly, so local previews need explicit filenames.
if (location.protocol === 'file:') {
  for (const link of document.querySelectorAll('a[href$="/"]')) {
    if (link.protocol === 'file:') link.href += 'index.html';
  }
} else if (location.pathname.endsWith('/index.html')) {
  // Clean up old bookmarks without reloading or losing a query or fragment.
  const url = new URL(location.href);
  url.pathname = url.pathname.slice(0, -'index.html'.length);
  history.replaceState(history.state, '', url);
}

// The links stay visible on small screens if JavaScript is unavailable.
const menu = document.querySelector('.menu-toggle');
const nav = document.querySelector('#navigation');
const narrow = window.matchMedia('(max-width: 800px)');

function setMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  nav.hidden = narrow.matches && !open;
}

function matchLayout() {
  menu.hidden = !narrow.matches;
  setMenu(false);
}

menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    menu.focus();
  }
});
narrow.addEventListener('change', matchLayout);
window.addEventListener('pageshow', matchLayout);
matchLayout();
