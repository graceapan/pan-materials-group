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
