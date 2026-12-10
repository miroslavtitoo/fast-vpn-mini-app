// Keep the buffered movie across visits. Replace it when the subscription
// selects a different movie, so stale media events cannot paint the new scene.
export function createHomeVideo(art, reducedMotion) {
  let video;
  let scene = null;
  let request = 0;
  let rewind = false;

  function finish() {
    request++;
    video?.pause();
    art.dataset.playback = 'finished';
  }

  function createVideo() {
    const element = document.createElement('video');
    element.id = 'home-video';
    element.dataset.artwork = scene;
    element.muted = element.defaultMuted = true;
    element.playsInline = true;
    element.disablePictureInPicture = true;
    element.tabIndex = -1;
    const showFrame = () => {
      if (scene && video === element && element.videoWidth > 0 && element.readyState >= 2 && !element.seeking && !element.paused) {
        art.dataset.playback = 'playing';
      }
    };
    element.addEventListener('loadeddata', showFrame);
    element.addEventListener('playing', showFrame);
    element.addEventListener('seeked', showFrame);
    element.addEventListener('ended', () => { if (scene && video === element && element.ended) finish(); });
    element.addEventListener('error', () => { if (scene && video === element && element.error) finish(); });
    element.src = new URL('../assets/' + scene + '.mp4', import.meta.url).href;
    art.append(element);
    return element;
  }

  function playIfVisible() {
    if (!scene || art.dataset.playback === 'finished') return;
    if (reducedMotion.matches) { finish(); return; }
    if (document.hidden) return;
    video ??= createVideo();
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
    setScene(next) {
      if (scene === next) return;
      request++;
      scene = next;
      video?.pause();
      if (!scene) return;
      if (video && video.dataset.artwork !== scene) {
        const previous = video;
        video = null;
        previous.remove();
        previous.removeAttribute('src');
        previous.load();
      }
      rewind = true;
      art.dataset.playback = 'starting';
      playIfVisible();
    },
  };
}
