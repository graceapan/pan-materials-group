// Keep the native controls and animated PNG link available without JavaScript.
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

for (const figure of document.querySelectorAll('.research-figures figure')) {
  const video = figure.querySelector('video');
  const fallback = figure.querySelector('a');
  const base = video.getAttribute('src').replace(/\.mp4$/, '');
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = fallback.textContent;

  function updateControl() {
    const action = video.paused ? 'Play' : 'Pause';
    button.setAttribute('aria-label', action + ' ' + button.textContent);
    button.classList.toggle('playing', !video.paused);
  }

  function play() {
    // A phone can decline autoplay. The button remains available for a tap.
    video.play().catch(updateControl);
  }

  // Both versions have the same timeline. Keep the current frame and play state.
  let resumeAt = 0;
  video.addEventListener('loadedmetadata', () => {
    if (resumeAt > 0) video.currentTime = resumeAt;
    resumeAt = 0;
  });

  function selectAnimation() {
    const dark = document.documentElement.dataset.theme === 'dark';
    const stem = dark ? base + '-dark' : base;
    if (video.getAttribute('src') === stem + '.mp4') return;

    resumeAt = resumeAt || video.currentTime;
    const playing = !video.paused;
    fallback.href = stem + '.png';
    video.poster = stem + '-still.png';
    video.src = stem + '.mp4';
    if (resumeAt > 0) video.preload = 'auto';
    if (playing) play();
  }

  selectAnimation();
  new MutationObserver(selectAnimation).observe(document.documentElement, {
    attributes: true, attributeFilter: ['data-theme']
  });

  button.addEventListener('click', () => video.paused ? play() : video.pause());
  video.addEventListener('play', updateControl);
  video.addEventListener('pause', updateControl);
  video.addEventListener('error', () => button.replaceWith(fallback));
  video.controls = false;
  video.muted = true;
  fallback.replaceWith(button);
  updateControl();

  if (!reducedMotion.matches) play();
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) video.pause();
  });
}
