import { mountBilling } from './billing.js?v=901f551c279e';
import { plans, formatNumber } from './pricing.js?v=901f551c279e';
import { mountProfile } from './profile.js?v=901f551c279e';
import { renderSetup } from './setup.js?v=901f551c279e';
import * as accountSource from './store.js?v=901f551c279e';
import { config, applyPublicConfig } from './config.js?v=901f551c279e';
import { acceptTerms, hasConsent, renderEntry } from './entry.js?v=901f551c279e';
import { initTelegram, openExternalLink, setTelegramBack, telegramInitData } from './telegram.js?v=901f551c279e';
import { createAmbient } from './ambient.js?v=901f551c279e';
import { createHomeVideo } from './home-video.js?v=901f551c279e';
import { froxy, brandName, brandLogo, froxyArt } from './brand.js?v=901f551c279e';

const { api, isActive, scenarios } = accountSource;
const shell = document.querySelector('#app');
const view = document.querySelector('#view');
const navigation = document.querySelector('#navigation');
const backButton = document.querySelector('#back');
const toastBox = document.querySelector('#toast');
const backdrop = document.querySelector('#ambient');
let ambient;
function setAmbient(active) {
  if (active && !ambient && backdrop) ambient = createAmbient(backdrop);
  ambient?.setActive(active);
}
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const homeArt = document.querySelector('.home-art');
const homeVideo = homeArt && createHomeVideo(homeArt, reducedMotion);
const noticePeriod = 7 * 86400000;

const tabs = froxy ? [
  ['home', 'Главная'], ['setup', 'Подключение'], ['profile', 'Подписки'], ['support', 'Поддержка'],
] : [
  ['home', 'Главная', '<path d="M2.4 10.1 12 1.6l9.6 8.5v10.6c0 .7-.5 1.2-1.2 1.2H3.6c-.7 0-1.2-.5-1.2-1.2zM7 16.8v1.5h10v-1.5z"/>'],
  ['setup', 'Подключение', '<path d="m12 1.6 9.3 5.3v10.2L12 22.5l-9.3-5.4V6.9zm0 4.7a5.7 5.7 0 1 0 0 11.4 5.7 5.7 0 0 0 0-11.4zm0 1.9a3.8 3.8 0 1 1 0 7.6 3.8 3.8 0 0 1 0-7.6z"/>'],
  ['support', 'Поддержка', '<path d="M2.5 10.7a9.5 9.5 0 0 1 19 0v7.1h-3.3a3 3 0 0 1-3-3v-1.9a3 3 0 0 1 3-3h1.4a7.7 7.7 0 0 0-15.2 0h1.3a3 3 0 0 1 3 3v1.9a3 3 0 0 1-2.4 2.9c.4 1.1 1.6 1.6 3.7 1.7a2.1 2.1 0 1 1-.2 1.5c-3.2-.1-5.1-1.3-5.4-3.1H2.5z"/>'],
  ['profile', 'Профиль', '<path d="M6.3 7c0-3.7 1.9-5.6 5.7-5.6s5.7 1.9 5.7 5.6-1.9 5.7-5.7 5.7S6.3 10.7 6.3 7zM3.3 21.8v-2.2a5.6 5.6 0 0 1 5.6-5.6h6.2a5.6 5.6 0 0 1 5.6 5.6v2.2z"/>'],
];
const parents = {
  home: '', setup: 'home', profile: 'home', support: 'home', purchase: 'home', promo: 'purchase',
  'purchase/method': 'purchase', 'purchase/confirm': 'purchase/method', 'purchase/success': 'home',
  'setup/devices': 'support', 'guide/1': 'setup', 'guide/2': 'guide/1',
  'guide/3': 'guide/2', 'guide/4': 'guide/3', methods: 'profile',
  'add-method': 'methods', history: 'profile', referral: 'profile',
  'browser-account': 'profile', faq: 'support', 'support-chat': 'support',
};
const tabRoutes = new Set(tabs.map(tab => tab[0]));
const billingRoutes = new Set(['purchase', 'purchase/method', 'purchase/confirm', 'purchase/success', 'methods', 'add-method', 'promo']);
const detailRoutes = new Set(['history', 'referral', 'browser-account', 'faq', 'support-chat']);
const dateFormat = new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' });

let user = null;
let account = null;
let accountRevision = 0;
let checkingAccount = false;
let displayedPhase;
let configReady = false;
let currentRoute;
let landingRoute;
let toastTimer;
let toastFrame;
let refreshTimer;
let pageFade;
let lastSliderWaveAt = -Infinity;

function routeFromUrl(fallback = 'home') {
  const value = new URL(location.href).searchParams.get('page');
  return value && Object.hasOwn(parents, value) ? value : fallback;
}

function urlFor(route) {
  const url = new URL(location.href);
  if (route === 'home') url.searchParams.delete('page');
  else url.searchParams.set('page', route);
  return url;
}

function navigate(route, replace = false) {
  if (!user || !Object.hasOwn(parents, route) || route === currentRoute) return;
  const depth = history.state?.fastDepth || 0;
  if (replace) history.replaceState({ ...history.state, fastDepth: depth }, '', urlFor(route));
  else history.pushState({ ...history.state, fastDepth: depth + 1 }, '', urlFor(route));
  render(route, true);
}

function back() {
  const dialog = document.querySelector('dialog[open]');
  if (dialog) { dialog.close(); return; }
  const canPop = (history.state?.fastDepth || 0) > 0;
  if (!canPop && (currentRoute === landingRoute || !parents[currentRoute])) return;
  // history.back() completes on a later task. Keep the coordinate of the
  // actual Back action even if its control disappears in the meantime.
  if (!clickInProgress) lastActivation = null;
  pendingBack = clickInProgress || visibleBackPoint();
  if (canPop) history.back();
  else navigate(parents[currentRoute], true);
}

function toast(message) {
  clearTimeout(toastTimer);
  cancelAnimationFrame(toastFrame);
  toastBox.classList.remove('is-visible');
  toastBox.textContent = message;
  toastFrame = requestAnimationFrame(() => toastBox.classList.add('is-visible'));
  toastTimer = setTimeout(() => toastBox.classList.remove('is-visible'), 3300);
}

function showCopyDialog(value) {
  const dialog = document.createElement('dialog');
  dialog.className = 'copy-dialog';
  dialog.setAttribute('aria-label', 'Копирование');
  const label = document.createElement('label');
  label.append('Выделите текст и скопируйте его');
  const text = document.createElement('textarea');
  text.readOnly = true;
  text.value = value;
  label.append(text);
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'light-button';
  close.textContent = 'Готово';
  close.onclick = () => dialog.close();
  dialog.append(label, close);
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  view.append(dialog);
  dialog.showModal();
  text.focus();
  text.select();
}

async function copy(value, message = 'Скопировано') {
  try {
    if (!navigator.clipboard?.writeText) throw new Error('Legacy clipboard');
    await navigator.clipboard.writeText(value);
  } catch {
    const previous = document.activeElement;
    const field = document.createElement('textarea');
    field.value = value;
    field.setAttribute('readonly', '');
    field.className = 'clipboard-field';
    (document.querySelector('dialog[open]') || document.body).append(field);
    field.select();
    let copied = false;
    try { copied = document.execCommand('copy'); } catch { /* Show the selectable value below. */ }
    field.remove();
    previous?.focus?.({ preventScroll: true });
    if (!copied) {
      showCopyDialog(value);
      return;
    }
  }
  toast(message);
}

function activeTab(route) {
  if (tabRoutes.has(route)) return route;
  if (froxy && (billingRoutes.has(route) || route === 'referral' || route === 'history')) return 'profile';
  if (froxy && route === 'setup/devices') return 'support';
  if (route === 'purchase' || route.startsWith('purchase/') || route === 'promo' || route.startsWith('guide/') || route === 'setup/devices') return 'setup';
  return ['support-chat', 'faq'].includes(route) ? 'support' : 'profile';
}

for (const [route, label, icon] of tabs) {
  const link = document.createElement('a');
  link.className = 'nav-item';
  link.href = urlFor(route).pathname + urlFor(route).search;
  link.dataset.route = route;
  // All icon paths and labels are constants owned by this module.
  const glyph = froxy ? '<i class="nav-glyph" aria-hidden="true"></i>' :
    '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd">' + icon + '</svg>';
  link.innerHTML = glyph + '<span></span>';
  link.lastElementChild.textContent = label;
  link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(route);
  });
  navigation.append(link);
}

function renderHome(subscription, expiring) {
  const screen = document.createElement('section');
  screen.className = 'home-screen';
  screen.innerHTML = `
    <header>
      <h1 class="home-heading"><img class="brand-mark" src="${brandLogo}" alt="${brandName} VPN"></h1>
      ${froxy ? '' : '<p class="home-tagline">Сервис обхода блокировок</p>'}
    </header>
    <div class="home-middle"></div>
    <div class="home-actions">
      <a class="home-button glass" data-connect><strong>${froxy ? 'Подключение' : 'Подключиться к VPN'}</strong>
        ${froxy ? '<i class="action-icon action-plug" aria-hidden="true"></i>' : '<img src="./assets/connection.svg" width="22" height="22" alt="">'}
      </a>
      <button class="home-button light-button" type="button" data-go="purchase"><strong>${subscription && !froxy ? 'Продлить подписку' : 'Оплатить подписку'}</strong><span class="home-price">от ${formatNumber.format(plans[0].amount)}₽</span></button>
    </div>`;
  const middle = screen.querySelector('.home-middle');
  const title = document.createElement('p');
  title.className = 'home-status';
  title.textContent = subscription ? (expiring ? 'Подписка скоро' : 'Подписка активна') : 'Подписка неактивна';
  if (expiring) title.append(froxy ? ' ' : document.createElement('br'), 'закончится');
  middle.append(title);
  if (subscription) {
    const date = document.createElement('p');
    date.className = 'home-date';
    date.textContent = 'До ' + dateFormat.format(new Date(subscription.expires));
    middle.append(date);
  }
  const promo = document.createElement('button');
  promo.className = 'home-promo';
  promo.type = 'button';
  promo.textContent = 'Ввести промокод';
  promo.onclick = () => navigate('promo');
  if (!froxy || !subscription) middle.append(promo);
  if (froxy && subscription && !expiring) {
    middle.replaceChildren(froxyArt('planet'));
    middle.setAttribute('aria-label', 'Подписка активна до ' + dateFormat.format(new Date(subscription.expires)));
  }
  const connect = screen.querySelector('[data-connect]');
  connect.href = subscription ? 'happ://connect' : urlFor('purchase');
  connect.addEventListener('click', event => {
    if (froxy && (!isActive(account?.subscription) || !account.subscriptionUrl)) {
      event.preventDefault(); navigate('setup'); return;
    }
    if (!isActive(account?.subscription)) {
      event.preventDefault();
      navigate('purchase');
      toast('Для подключения активируйте подписку.');
      return;
    }
    if (!account.subscriptionUrl) {
      event.preventDefault();
      navigate('setup');
      toast('Персональная ссылка ещё не выдана.');
      return;
    }
    toast('Для подключения нужен настроенный Happ. Инструкция — во вкладке «Подключение».');
  });
  screen.querySelector('[data-go="purchase"]').addEventListener('click', () => navigate('purchase'));
  return screen;
}

function swapPage(mount, animate) {
  const opacity = pageFade ? getComputedStyle(view).opacity : '1';
  pageFade?.cancel();
  pageFade = null;
  if (!animate || reducedMotion.matches || document.hidden || !view.animate) {
    view.inert = false;
    view.removeAttribute('aria-busy');
    mount();
    return;
  }
  view.inert = true;
  view.setAttribute('aria-busy', 'true');
  const leaving = view.animate([{ opacity }, { opacity: 0 }], {
    duration: 85, easing: 'ease-in', fill: 'forwards',
  });
  pageFade = leaving;
  leaving.onfinish = () => {
    if (pageFade !== leaving) return;
    leaving.cancel();
    view.inert = false;
    mount();
    view.removeAttribute('aria-busy');
    const arriving = view.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 180, easing: 'cubic-bezier(.15,.72,.28,1)',
    });
    pageFade = arriving;
    arriving.onfinish = () => { if (pageFade === arriving) pageFade = null; };
  };
}

function syncHomeVideo() {
  homeVideo?.setScene(currentRoute === 'home' ? homeArt.dataset.artwork : null);
}

function subscriptionPhase(subscription, now = Date.now()) {
  if (!isActive(subscription, now)) return 'inactive';
  return Date.parse(subscription.expires) - now <= noticePeriod ? 'expiring' : 'active';
}

function render(route, moveFocus = false) {
  if (!user) return;
  const switching = currentRoute && currentRoute !== route;
  currentRoute = route;
  if (route !== 'home') delete shell.dataset.homeArrival;
  clearTimeout(refreshTimer);
  const accountId = user.id || 'guest';
  const now = Date.now();
  displayedPhase = subscriptionPhase(account.subscription, now);
  const active = displayedPhase !== 'inactive';
  const state = { ...account, subscription: active ? account.subscription : null };
  const remaining = active ? Date.parse(state.subscription.expires) - now : 0;
  const expiring = displayedPhase === 'expiring';
  const showRenewal = !active || expiring;
  shell.dataset.expiring = String(expiring);
  shell.dataset.scene = route === 'home' ? (showRenewal ? 'member' : 'home') : 'metal';
  if (homeArt && route === 'home') homeArt.dataset.artwork = showRenewal ? 'renewal' : 'speedometer';
  syncHomeVideo();
  if (route !== 'home') homeVideo?.prepare(showRenewal ? 'renewal' : 'speedometer');
  setAmbient(route !== 'home');
  if (switching) routeWave(route);
  const ctx = {
    go: navigate, navigate, replace: target => navigate(target, true), back, toast, copy,
    user, accountId, state, subscriptionUrl: active ? account.subscriptionUrl : null,
    preferredPaymentMethod: accountSource.getPreferredMethod?.(),
    paymentCards: accountSource.renderPaymentCards,
    spendReferral: scenarios?.spendReferral && (async () => {
      setAccount(await scenarios.spendReferral());
      render('referral');
      toast('Пробная подписка продлена на месяц');
    }),
    checkout: scenarios?.checkout ? async plan => {
      const updated = await scenarios.checkout(plan);
      if (user?.id !== accountId || String(updated.user.id) !== accountId) throw new Error('Профиль изменился. Откройте тариф заново.');
      setAccount(updated);
      return updated.payments[0];
    } : undefined,
    signIn: () => showSignIn(),
    redeem: async code => {
      let updated;
      try { updated = await api('redeem', { code, expectedUserId: Number(accountId) }); }
      catch (error) {
        if (error.status === 401 && user?.id === accountId) showSignIn('Войдите снова для активации промокода.');
        throw error;
      }
      if (user?.id !== accountId) return;
      if (String(updated.user?.id) !== accountId) { showSignIn('Аккаунт изменился. Войдите снова.'); return; }
      setAccount(updated);
      if (currentRoute === 'promo') navigate('home', true);
      else render(currentRoute);
      toast(scenarios ? 'Открыт сценарий с активной подпиской' : (active ? 'Подписка продлена' : 'Подписка активирована'));
    },
  };
  swapPage(() => {
    if (route === 'home') view.replaceChildren(renderHome(state.subscription, expiring));
    else if (accountSource.mountPreviewMethods && (route === 'methods' || route === 'add-method')) accountSource.mountPreviewMethods(view, route, ctx);
    else if (billingRoutes.has(route)) mountBilling(view, route, ctx);
    else if (route === 'setup' || route === 'setup/devices' || route.startsWith('guide/')) view.replaceChildren(renderSetup(route, ctx));
    else mountProfile(view, route, ctx);
    view.dataset.route = route;
    view.scrollTop = 0;
    if (moveFocus) view.focus({ preventScroll: true });
    const title = view.querySelector('h1')?.textContent?.trim().replace(/\s+/g, ' ');
    document.title = title ? title + ' · ' + brandName + ' VPN' : brandName + ' VPN';
  }, switching);

  const tab = activeTab(route);
  navigation.style.setProperty('--tab-index', tabs.findIndex(([key]) => key === tab));
  for (const link of navigation.children) {
    if (link.dataset.route === tab) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  const canPop = (history.state?.fastDepth || 0) > 0;
  const atLanding = route === landingRoute && !canPop;
  backButton.hidden = atLanding || tabRoutes.has(route) || detailRoutes.has(route);
  setTelegramBack(!atLanding && (route !== 'home' || canPop), back);
  if (active) {
    const boundary = expiring ? remaining : remaining - noticePeriod;
    refreshTimer = setTimeout(() => render(currentRoute), Math.min(2147483647, boundary + 20));
  }
}

// Coordinates stay in the backdrop's space, including in Telegram's shorter sheet.
function backdropPoint(clientX, clientY) {
  if (!backdrop) return null;
  const bounds = backdrop.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return null;
  return {
    x: Math.max(0, Math.min(1, (clientX - bounds.left) / bounds.width)),
    y: Math.max(0, Math.min(1, (clientY - bounds.top) / bounds.height)),
  };
}

function controlCenter(control) {
  const box = control?.getBoundingClientRect();
  return box?.width && box.height ? backdropPoint(box.left + box.width / 2, box.top + box.height / 2) : null;
}

function visibleBackPoint() {
  return controlCenter(backButton) || controlCenter(view.querySelector('.account-back'));
}

function waveAt(clientX, clientY, strength) {
  if (currentRoute === 'home' || reducedMotion.matches || document.hidden) return;
  const point = backdropPoint(clientX, clientY);
  if (point) ambient?.impulse(point.x, point.y, strength);
}

const origins = new WeakMap();
const waveControls = 'button, a[href], summary, input[type="checkbox"], input[type="radio"]';
let clickInProgress = null, lastActivation = null, pendingBack = null;

function routeWave(route) {
  // For async confirmations the activation can precede the route change.
  const recent = lastActivation && performance.now() - lastActivation.at < 850 ? lastActivation : null;
  const origin = clickInProgress || pendingBack || recent || controlCenter(navigation.querySelector('[data-route="' + activeTab(route) + '"]'));
  if (clickInProgress) clickInProgress.routed = true;
  pendingBack = lastActivation = null;
  if (route !== 'home' && !reducedMotion.matches && !document.hidden) ambient?.transition(origin?.x ?? .5, origin?.y ?? .5);
}

shell.addEventListener('click', event => {
  if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || reducedMotion.matches) return;
  const control = event.target.closest(waveControls);
  if (!control) return;
  // Capture before the target handles the event: it can close a dialog
  // or replace the view before the click reaches the bubble listener.
  const point = event.detail === 0 ? controlCenter(control) : backdropPoint(event.clientX, event.clientY);
  if (!point) return;
  clickInProgress = lastActivation = { ...point, at: performance.now(), routed: false };
  origins.set(event, clickInProgress);
}, { capture: true });

shell.addEventListener('click', event => {
  const origin = origins.get(event);
  if (!origin) return;
  clickInProgress = null;
  if (currentRoute === 'home' || reducedMotion.matches || document.hidden) return;
  ambient?.impulse(origin.x, origin.y, origin.routed || event.target.closest('nav') ? 1 : .82);
  if (!origin.routed && pendingBack !== origin) ambient?.transition(origin.x, origin.y, .64);
});

view.addEventListener('input', event => {
  const range = event.target;
  if (!range.matches('input[type="range"]') || reducedMotion.matches) return;
  const now = performance.now();
  if (now - lastSliderWaveAt < 100) return;
  lastSliderWaveAt = now;
  const box = range.getBoundingClientRect();
  const fraction = (range.valueAsNumber - Number(range.min)) / (Number(range.max) - Number(range.min));
  waveAt(box.left + fraction * box.width, box.top + box.height / 2, .48);
});

backButton.addEventListener('click', back);
view.addEventListener('pointerdown', event => {
  if (!event.isPrimary || reducedMotion.matches) return;
  const control = event.target.closest('.home-button, .setup-action, .account-action, .billing-btn');
  if (!control) return;
  const box = control.getBoundingClientRect();
  control.style.setProperty('--touch-x', (event.clientX - box.left) + 'px');
  control.style.setProperty('--touch-y', (event.clientY - box.top) + 'px');
}, { passive: true });
view.addEventListener('click', event => {
  const link = event.target.closest('a[target="_blank"]');
  if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (openExternalLink(link.href)) event.preventDefault();
});
window.addEventListener('popstate', () => {
  // A browser gesture or native history traversal has no DOM click.
  lastActivation = null;
  pendingBack ??= visibleBackPoint();
  render(routeFromUrl(), true);
  pendingBack = null;
});
// Browser Back can restore a whole document without rerunning the router.
window.addEventListener('pagehide', () => homeVideo?.setScene(null));
window.addEventListener('pageshow', event => {
  if (event.persisted && currentRoute) {
    render(currentRoute);
    refreshAccount();
  }
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshAccount(); });
window.addEventListener('focus', refreshAccount);
if (!Number.isInteger(history.state?.fastDepth)) {
  history.replaceState({ ...history.state, fastDepth: 0 }, '');
}
if (froxy) setAmbient(true);
renderEntry(view, { loading: true });
let telegramLaunch = false;
let telegramUser = null;

function setAccount(data) {
  accountRevision++;
  account = data;
  user = data.user.id ? { ...data.user, id: String(data.user.id) } : data.user;
}

async function openAccount(data) {
  setAccount(data);
  landingRoute = isActive(data.subscription) ? 'home' : 'purchase';
  const route = routeFromUrl(landingRoute);
  history.replaceState({ ...history.state, fastDepth: 0 }, '', urlFor(route));
  if (homeVideo && route === 'home' && shell.hasAttribute('data-entry')) {
    const revision = accountRevision;
    const art = subscriptionPhase(account.subscription) === 'active' ? 'speedometer' : 'renewal';
    // Keep the entry visible until the still is decoded. A stalled resource
    // falls back to the scene colours; the interactive screen always opens.
    let timer;
    await Promise.race([homeVideo?.prepare(art), new Promise(resolve => { timer = setTimeout(resolve, 850); })]);
    clearTimeout(timer);
    if (revision !== accountRevision) return;
    shell.dataset.homeArrival = '';
  }
  delete shell.dataset.entry;
  navigation.hidden = false;
  render(route, true);
}

async function refreshAccount() {
  if (account && currentRoute && displayedPhase !== subscriptionPhase(account.subscription)) render(currentRoute);
  if (checkingAccount || !user?.id || document.hidden) return;
  checkingAccount = true;
  const revision = accountRevision;
  try {
    const updated = await api('account');
    if (revision !== accountRevision) return;
    if (String(updated.user.id) !== user.id) { showSignIn('Аккаунт изменился. Войдите снова.'); return; }
    if (JSON.stringify(account) !== JSON.stringify(updated)) {
      setAccount(updated);
      render(currentRoute);
    }
  } catch (error) {
    if (error.status === 401 && revision === accountRevision) showSignIn('Срок входа истёк. Войдите снова.');
  } finally { checkingAccount = false; }
}

async function loadConfig() {
  applyPublicConfig(await api('config'));
  configReady = true;
}

async function login() {
  if (!configReady) {
    await loadConfig();
    if (froxy) { showSignIn('Ознакомьтесь с условиями и подтвердите вход.'); return; }
  }
  const initData = telegramInitData();
  if (!initData) {
    if (!telegramLaunch && (config.telegramAppUrl || !froxy)) { location.assign(config.telegramAppUrl || 'https://t.me/vpnfst_bot?startapp'); return; }
    throw new Error('Для входа откройте приложение из чата с ботом ' + brandName + ' в Telegram.');
  }
  let data;
  try { data = await api('session', froxy ? { initData, offerVersion: config.offerVersion } : { initData }); }
  catch (error) {
    if (froxy && error.status === 400) {
      const previousVersion = config.offerVersion;
      await loadConfig();
      if (previousVersion !== config.offerVersion) {
        showSignIn('Условия использования обновились. Ознакомьтесь с новой редакцией.');
        return;
      }
    }
    throw error;
  }
  if (froxy) acceptTerms(data.user);
  return openAccount(data);
}

function showSignIn(message = '', subscription) {
  accountRevision++;
  account = user = currentRoute = null;
  clearTimeout(refreshTimer);
  pageFade?.cancel();
  pageFade = null;
  view.inert = false;
  view.removeAttribute('aria-busy');
  view.scrollTop = 0;
  shell.dataset.entry = 'true';
  delete shell.dataset.homeArrival;
  shell.dataset.scene = 'metal';
  navigation.hidden = backButton.hidden = true;
  homeVideo?.setScene(null);
  if (subscription === undefined || isActive(subscription)) {
    homeVideo?.prepare(subscriptionPhase(subscription) === 'active' ? 'speedometer' : 'renewal');
  }
  setAmbient(true);
  setTelegramBack(false);
  document.title = 'Вход · ' + brandName + ' VPN';
  renderEntry(view, { message, onLogin: scenarios?.enter || login });
}

async function start() {
  await Promise.allSettled([
    loadConfig(),
    initTelegram({ onBack: back, onLaunch: value => { telegramLaunch = value; }, onUser: value => { telegramUser = value; } }),
  ]);
  if (configReady && telegramInitData() && (!froxy || (telegramUser && hasConsent(telegramUser)))) {
    try { await login(); return; }
    catch (error) {
      if (error.status === 401) {
        try {
          const existing = await api('account');
          if (String(existing.user.id) === telegramUser?.id) { openAccount(existing); return; }
        } catch { /* A fresh Telegram launch is required after session expiry. */ }
      }
      showSignIn(error.message);
      return;
    }
  }
  if (configReady && !telegramLaunch) {
    try {
      const data = await api('account');
      if (!froxy || hasConsent(data.user)) { openAccount(data); return; }
    } catch { /* Without an authenticated session the public entry screen is available. */ }
  }
  showSignIn(!froxy && telegramLaunch ? 'Не удалось войти. Откройте FAST заново из Telegram.' : '');
}
if (scenarios) scenarios.start({ openAccount, showSignIn });
else start();
