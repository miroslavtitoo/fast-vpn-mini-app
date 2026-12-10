// Both the SDK and the static Mini App report these values in CSS pixels.
export function setMobilePlatform(platform) {
  const web = !platform || ['web', 'weba', 'webk', 'unknown'].includes(platform);
  const mobile = ['ios', 'android', 'android_x'].includes(platform) ||
    (web && (navigator.userAgentData?.mobile === true || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)));
  document.documentElement.toggleAttribute('data-mobile-webview', mobile);
  return mobile;
}

export function launchViewport(mobile, supported, fullscreen, { expand, enter, exit }) {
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
