// Both the SDK and the static Mini App report these values in CSS pixels.
export function prepareMiniAppViewport() {
  const root = document.documentElement;
  if (root.dataset.brand !== 'froxy' || root.hasAttribute('data-mini-app')) return;
  root.dataset.miniApp = '';
  const viewport = window.visualViewport;
  if (!viewport) return;
  const fitKeyboard = () => {
    const editing = document.activeElement?.matches('textarea, input:not([type]), input[type=text], input[type=email], input[type=search]');
    if (editing && viewport.scale === 1 && viewport.height < window.innerHeight - 80) {
      root.style.setProperty('--keyboard-viewport', viewport.height + 'px');
      root.toggleAttribute('data-keyboard', true);
    } else {
      root.style.removeProperty('--keyboard-viewport');
      root.removeAttribute('data-keyboard');
    }
  };
  viewport.addEventListener('resize', fitKeyboard);
  document.addEventListener('focusin', fitKeyboard);
  document.addEventListener('focusout', () => requestAnimationFrame(fitKeyboard));
}

export function setMobilePlatform(platform) {
  const web = !platform || ['web', 'weba', 'webk', 'unknown'].includes(platform);
  const mobile = ['ios', 'android', 'android_x'].includes(platform) ||
    (web && (navigator.userAgentData?.mobile === true || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)));
  document.documentElement.toggleAttribute('data-mobile-webview', mobile);
  return mobile;
}

export function launchViewport(mobile, supported, fullscreen, { expand, enter, exit }) {
  if (document.documentElement.dataset.brand !== 'froxy') {
    if (supported && (fullscreen || fullscreen == null)) exit();
    if (mobile) expand();
    return;
  }
  if (mobile) {
    expand();
    if (supported && !fullscreen) enter();
  } else if (supported && fullscreen !== false) {
    // Raw WebViews can start fullscreen without an initial geometry notification.
    exit();
  }
}

export function applyViewport({ height, fullscreen, safeArea, contentSafeArea }) {
  const root = document.documentElement;
  root.toggleAttribute('data-fullscreen', Boolean(fullscreen));
  if (!fullscreen && Number.isFinite(height) && height > 0) {
    root.style.setProperty('--app-viewport', 'min(var(--window-height), ' + height + 'px)');
  } else {
    root.style.removeProperty('--app-viewport');
  }
  for (const [prefix, insets] of [['--tg-safe-area-inset-', safeArea], ['--tg-content-safe-area-inset-', contentSafeArea]]) {
    if (!insets) continue;
    for (const side of ['top', 'right', 'bottom', 'left']) {
      if (!Number.isFinite(insets[side])) continue;
      const extent = side === 'top' || side === 'bottom' ? window.innerHeight : window.innerWidth;
      root.style.setProperty(prefix + side, Math.min(extent / 2, Math.max(0, insets[side])) + 'px');
    }
  }
}
