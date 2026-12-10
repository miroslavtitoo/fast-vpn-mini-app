import { applyViewport, launchViewport, setMobilePlatform } from './viewport.js?v=8b648beac75a';

// This key only separates local prototype data. The server verifies identity independently.
export let previewScope = 'browser';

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
  if (sdk || proxy || launch.has('tgWebAppVersion') || launch.has('tgWebAppData') || launch.has('tgWebAppPlatform')) {
    let id = sdk?.initDataUnsafe?.user?.id;
    if (!id && launch.has('tgWebAppData')) {
      try { id = JSON.parse(new URLSearchParams(launch.get('tgWebAppData')).get('user'))?.id; } catch {}
    }
    if (!id && !launch.has('tgWebAppVersion') && !launch.has('tgWebAppData') && !launch.has('tgWebAppPlatform')) {
      id = history.state?.fastPreviewUser;
    }
    previewScope = Number.isSafeInteger(id) && id > 0 ? 'tg-' + id : null;
    history.replaceState({ ...history.state, fastPreviewUser: previewScope ? id : null }, '');
  } else if (history.state?.fastPreviewUser > 0 && Number.isSafeInteger(history.state.fastPreviewUser)) {
    previewScope = 'tg-' + history.state.fastPreviewUser;
  }
  const mobile = setMobilePlatform(sdk?.platform || launch.get('tgWebAppPlatform'));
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
      launchViewport(mobile, sdk.isVersionAtLeast?.('8.0') ?? parseFloat(sdk.version) >= 8, sdk.isFullscreen, {
        expand: () => sdk.expand(), enter: () => sdk.requestFullscreen?.(), exit: () => sdk.exitFullscreen?.(),
      });
    } else {
      const post = eventType => {
        if (typeof proxy?.postEvent === 'function') proxy.postEvent(eventType, '{}');
        else if (legacy) window.external.notify(JSON.stringify({ eventType, eventData: {} }));
        else if (webOrigin) window.parent.postMessage(JSON.stringify({ eventType, eventData: {} }), webOrigin);
      };
      const geometry = { fullscreen: launch.has('tgWebAppFullscreen') ? launch.get('tgWebAppFullscreen') === '1' : undefined };
      applyViewport(geometry);
      listenForGeometry(webOrigin, geometry);
      post('web_app_ready');
      const supported = parseFloat(launch.get('tgWebAppVersion')) >= 8;
      launchViewport(mobile, supported, geometry.fullscreen, {
        expand: () => post('web_app_expand'), enter: () => post('web_app_request_fullscreen'), exit: () => post('web_app_exit_fullscreen'),
      });
      if (supported) {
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
