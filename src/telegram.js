// Display-only protocol events. The static site never loads a Telegram SDK.
export function initTelegram() {
  const sdk = window.Telegram?.WebApp;
  const proxy = window.TelegramWebviewProxy;
  const legacy = typeof window.external?.notify === 'function'
    && /(?:^#|&)tgWebAppPlatform=(?:ios|android|tdesktop|macos|windowsphone)(?:&|$)/.test(location.hash);
  let webOrigin = '';
  if (window.parent !== window && document.referrer) {
    try { if (new URL(document.referrer).origin === 'https://web.telegram.org') webOrigin = 'https://web.telegram.org'; } catch {}
  }
  if (!sdk && !proxy?.postEvent && !legacy && !webOrigin) return false;
  try {
    if (sdk?.ready && sdk?.expand) {
      sdk.ready();
      sdk.expand();
      if (!sdk.isFullscreen && (sdk.isVersionAtLeast?.('8.0') ?? parseFloat(sdk.version) >= 8)) sdk.requestFullscreen?.();
    } else {
      const post = eventType => {
        if (typeof proxy?.postEvent === 'function') proxy.postEvent(eventType, '{}');
        else if (legacy) window.external.notify(JSON.stringify({ eventType, eventData: {} }));
        else if (webOrigin) window.parent.postMessage(JSON.stringify({ eventType, eventData: {} }), webOrigin);
      };
      post('web_app_ready');
      post('web_app_expand');
      const version = /(?:^#|&)tgWebAppVersion=(\d+)(?:\.\d+)*(?:&|$)/.exec(location.hash);
      if (version && Number(version[1]) >= 8) post('web_app_request_fullscreen');
    }
    return true;
  } catch { return false; }
}
export function setTelegramBack() { return false; }
export function openExternalLink() { return false; }
export function telegramInitData() { return ''; }
