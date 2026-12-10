import { applyViewport, setMobilePlatform } from './viewport.js?v=94bb5f548080';

// Listen only for screen geometry. The static site never loads a Telegram SDK.
function listenForGeometry(webOrigin, geometry) {
  function receive(type, data) {
    if (!data || typeof data !== 'object') return;
    switch (type) {
      case 'safe_area_changed': geometry.safeArea = data; break;
      case 'content_safe_area_changed': geometry.contentSafeArea = data; break;
      case 'fullscreen_changed': geometry.fullscreen = data.is_fullscreen === true; break;
      case 'viewport_changed':
        if (data.is_state_stable === false) return;
        geometry.height = data.height;
        break;
      default: return;
    }
    applyViewport(geometry);
  }
  if (webOrigin) {
    window.addEventListener('message', event => {
      if (event.origin !== webOrigin || event.source !== window.parent) return;
      try {
        const message = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
        if (message) receive(message.eventType, message.eventData);
      } catch { /* Ignore unrelated messages. */ }
    });
  } else {
    const telegram = window.Telegram ??= {};
    for (const [target, key] of [[telegram.WebView ??= {}, 'receiveEvent'],
      [window.TelegramGameProxy ??= {}, 'receiveEvent'], [window, 'TelegramGameProxy_receiveEvent']]) {
      const previous = target[key];
      target[key] = function(type, data) {
        receive(type, data);
        if (typeof previous === 'function') return previous.apply(this, arguments);
      };
    }
  }
  window.addEventListener('resize', () => applyViewport(geometry), { passive: true });
}

export function initTelegram() {
  const sdk = window.Telegram?.WebApp;
  const proxy = window.TelegramWebviewProxy;
  const launch = new URLSearchParams(location.hash.slice(1));
  setMobilePlatform(sdk?.platform || launch.get('tgWebAppPlatform'));
  const legacy = typeof window.external?.notify === 'function'
    && /(?:^#|&)tgWebAppPlatform=(?:ios|android|tdesktop|macos|windowsphone)(?:&|$)/.test(location.hash);
  let webOrigin = '';
  if (window.parent !== window && document.referrer) {
    try { if (new URL(document.referrer).origin === 'https://web.telegram.org') webOrigin = 'https://web.telegram.org'; } catch {}
  }
  if (!sdk && !proxy?.postEvent && !legacy && !webOrigin) return false;
  try {
    if (sdk?.ready && sdk?.expand) {
      const update = () => applyViewport({ height: sdk.viewportStableHeight, fullscreen: sdk.isFullscreen,
        safeArea: sdk.safeAreaInset, contentSafeArea: sdk.contentSafeAreaInset });
      for (const event of ['viewportChanged', 'fullscreenChanged', 'safeAreaChanged', 'contentSafeAreaChanged']) {
        sdk.onEvent?.(event, update);
      }
      update();
      sdk.ready();
      sdk.expand();
      if (!sdk.isFullscreen && (sdk.isVersionAtLeast?.('8.0') ?? parseFloat(sdk.version) >= 8)) sdk.requestFullscreen?.();
    } else {
      const post = eventType => {
        if (typeof proxy?.postEvent === 'function') proxy.postEvent(eventType, '{}');
        else if (legacy) window.external.notify(JSON.stringify({ eventType, eventData: {} }));
        else if (webOrigin) window.parent.postMessage(JSON.stringify({ eventType, eventData: {} }), webOrigin);
      };
      const geometry = { fullscreen: launch.get('tgWebAppFullscreen') === '1' };
      applyViewport(geometry);
      listenForGeometry(webOrigin, geometry);
      post('web_app_ready');
      post('web_app_expand');
      if (parseFloat(launch.get('tgWebAppVersion')) >= 8) {
        if (!geometry.fullscreen) post('web_app_request_fullscreen');
        post('web_app_request_safe_area');
        post('web_app_request_content_safe_area');
      }
    }
    return true;
  } catch { return false; }
}
export function setTelegramBack() { return false; }
export function openExternalLink() { return false; }
export function telegramInitData() { return ''; }
