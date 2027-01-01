// Keep the native controls and animated PNG link available without JavaScript.
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

for (const figure of document.querySelectorAll('.research-figures figure')) {
  const video = figure.querySelector('video');
  const fallback = figure.querySelector('a');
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
