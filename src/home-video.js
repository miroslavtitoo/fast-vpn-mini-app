// Keep the buffered movie across visits. Replace it when the subscription
// selects a different movie, so stale media events cannot paint the new scene.
export function createHomeVideo(art, reducedMotion) {
  let video;
  let scene = null;
  let request = 0;
  let rewind = false;
  const posters = new Map();

  function preparePoster(name) {
    const url = new URL('../assets/' + name + (reducedMotion.matches ? '-end.webp' : '-start.webp'), import.meta.url).href;
    if (!posters.has(url)) {
      const image = new Image();
      image.src = url;
      const ready = image.decode().catch(() => { posters.delete(url); });
      posters.set(url, { image, ready });
    }
    return posters.get(url).ready;
  }

  function finish() {
    request++;
    video?.pause();
    art.dataset.playback = 'finished';
  }

  function createVideo(name) {
    const element = document.createElement('video');
    element.id = 'home-video';
    element.dataset.artwork = name;
    element.muted = element.defaultMuted = true;
    element.playsInline = true;
    element.preload = 'auto';
    element.disablePictureInPicture = true;
    element.poster = new URL('../assets/' + name + '-start.webp', import.meta.url).href;
    element.tabIndex = -1;
    const showFrame = () => {
      if (scene && video === element && element.videoWidth > 0 && element.readyState >= 2 && !element.seeking && !element.paused) {
        art.dataset.playback = 'playing';
      }
    };
    // On WebKit "playing" can precede the first presented frame.
    const onPlaying = () => {
      const current = request;
      const present = () => { if (current === request) showFrame(); };
      if (typeof element.requestVideoFrameCallback === 'function') element.requestVideoFrameCallback(present);
      else requestAnimationFrame(present);
    };
    element.addEventListener('playing', onPlaying);
    element.addEventListener('seeked', onPlaying);
    element.addEventListener('ended', () => { if (scene && video === element && element.ended) finish(); });
    element.addEventListener('error', () => { if (scene && video === element && element.error) finish(); });
    element.src = new URL('../assets/' + name + '.mp4', import.meta.url).href;
    art.append(element);
    return element;
  }

  function ensureVideo(name) {
    if (video?.dataset.artwork === name) return;
    if (video) {
      const previous = video;
      video = null;
      previous.pause();
      previous.remove();
      previous.removeAttribute('src');
      previous.load();
    }
    video = createVideo(name);
  }

  function playIfVisible() {
    if (!scene || art.dataset.playback === 'finished') return;
    if (reducedMotion.matches) { finish(); return; }
    if (document.hidden) return;
    ensureVideo(scene);
    if (rewind) {
      if (video.error) video.load();
      else if (video.currentTime > 0) video.currentTime = 0;
      rewind = false;
    }
    const id = ++request;
    video.play().catch(() => { if (id === request) finish(); });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { request++; video?.pause(); }
    else playIfVisible();
  });
  const onMotionChange = () => { if (scene && reducedMotion.matches) finish(); };
  if (reducedMotion.addEventListener) reducedMotion.addEventListener('change', onMotionChange);
  else reducedMotion.addListener(onMotionChange);

  return {
    prepare(name) {
      const ready = preparePoster(name);
      if (!reducedMotion.matches && !navigator.connection?.saveData) ensureVideo(name);
      return ready;
    },
    setScene(next) {
      if (scene === next) return;
      request++;
      scene = next;
      video?.pause();
      if (!scene) return;
      rewind = true;
      art.dataset.playback = 'starting';
      playIfVisible();
    },
  };
}
