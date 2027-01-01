// Restore the visitor's choice before the first paint. New visitors get light mode.
(() => {
  const key = 'pan-materials-theme';
  const root = document.documentElement;
  let toggle;

  function applyTheme(dark) {
    root.dataset.theme = dark ? 'dark' : 'light';
    if (toggle) {
      const label = dark ? 'Switch to light mode' : 'Switch to dark mode';
      toggle.title = label;
      toggle.setAttribute('aria-label', label);
    }
  }

  function restoreTheme() {
    try {
      applyTheme(localStorage.getItem(key) === 'dark');
    } catch {
      // The toggle still works on this page when storage is disabled.
    }
  }

  restoreTheme();
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) restoreTheme();
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) restoreTheme();
  });

  document.addEventListener('DOMContentLoaded', () => {
    toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'theme-toggle';
    toggle.innerHTML = `
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
           stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path class="moon" d="M21 13A9.1 9.1 0 1 1 11 3a7.6 7.6 0 0 0 10 10Z"/>
        <g class="sun">
          <circle cx="12" cy="12" r="4.5"/>
          <path d="M12 1.5V4m0 16v2.5M1.5 12H4m16 0h2.5M4.6 4.6l1.8 1.8m11.2 11.2 1.8 1.8M4.6 19.4l1.8-1.8M17.6 6.4l1.8-1.8"/>
        </g>
      </svg>`;
    applyTheme(root.dataset.theme === 'dark');
    toggle.addEventListener('click', () => {
      applyTheme(root.dataset.theme !== 'dark');
      try {
        localStorage.setItem(key, root.dataset.theme);
      } catch {
        // Respect browsers that block local storage.
      }
    });
    const header = document.querySelector('.masthead');
    if (header) header.append(toggle);
    else document.body.prepend(toggle);
  });
})();
