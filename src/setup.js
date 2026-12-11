const sessionStorage = { getItem() { return null; }, setItem() {} };
import { froxy, brandName, froxyArt } from './brand.js?v=901f551c279e';

const platforms = {
  android: {
    name: 'Android',
    icon: 'android',
    store: 'Скачать в Play Market',
    storeIcon: 'play',
    description: 'Через Play Market или другой\nкаталог приложений',
    url: 'https://play.google.com/store/apps/details?id=com.happproxy',
  },
  ios: {
    name: 'iOS',
    icon: 'apple',
    store: 'Скачать в App Store',
    storeIcon: 'apple',
    description: 'Через App Store\nна вашем iPhone или iPad',
    url: 'https://apps.apple.com/app/id6504287215',
  },
  windows: { name: 'Windows', icon: 'monitor' },
  macos: { name: 'macOS', icon: 'monitor' },
  linux: { name: 'Linux', icon: 'monitor' },
};

const iconPaths = {
  copy: 'M4 2h12v2H6v14H4zm4 4h12v16H8z',
  monitor: 'M4 3h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-6l1 2h2v1H7v-1h2l1-2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z',
  android: 'm7 1.6 1.5 2.6a8 8 0 0 1 7 0L17 1.6l.9.5-1.5 2.7A6.2 6.2 0 0 1 19 9H5a6.2 6.2 0 0 1 2.6-4.2L6.1 2.1zM9 6.2a.8.8 0 1 0 0 1.6.8.8 0 1 0 0-1.6zm6 0a.8.8 0 1 0 0 1.6.8.8 0 1 0 0-1.6zM5 10h14v8a1 1 0 0 1-1 1h-1.5v2.5a1.2 1.2 0 0 1-2.4 0V19H10v2.5a1.2 1.2 0 0 1-2.4 0V19H6a1 1 0 0 1-1-1zm-2.4 0a1 1 0 0 1 1 1v5.5a1 1 0 0 1-2 0V11a1 1 0 0 1 1-1zm18.8 0a1 1 0 0 1 1 1v5.5a1 1 0 0 1-2 0V11a1 1 0 0 1 1-1z',
  apple: 'M15.9 1c.2 2-1.5 4.4-3.8 4.5-.3-2.2 1.7-4.2 3.8-4.5zm4.4 16.9c-.5 1.3-2.2 4.6-4.3 4.6-1.2 0-1.8-.8-3.2-.8-1.3 0-2.2.9-3.3.9C6 22.6 3.4 16.1 3.4 12.7c0-3.4 1.9-6.3 5.2-6.3 1.4 0 2.6.9 3.6.9s2.7-1.1 4.3-1c1.6.1 3.1.9 4.1 2.1-3.6 2.2-3.3 7.4-.3 9.5z',
  play: 'M2 1v2.6l12 9.2 3.7-3.5L4 1.3A2.1 2.1 0 0 0 2 1zm0 5.1v12.7l9.9-6.4zM15.4 14l3.9 2.9 2.2-1.3c1.6-.9 1.6-2.9 0-3.8l-2.1-1.3zm-1.6 1.2L2 21.3v1.6c.6.3 1.3.2 2-.2l13.7-6.6z',
  next: 'M12 0a12 12 0 1 0 0 24 12 12 0 0 0 0-24zm1.1 6.6 5.4 5.4-5.4 5.4-1.1-1.1 3.5-3.5H6v-1.6h9.5L12 7.7z',
  plus: 'M12 1a11 11 0 1 0 0 22 11 11 0 0 0 0-22zm.9 6v4.1H17v1.8h-4.1V17h-1.8v-4.1H7v-1.8h4.1V7z',
  done: 'M12 1a11 11 0 1 0 0 22 11 11 0 0 0 0-22zm5.1 7.2 1.2 1.1-7.5 7.9-4.1-4.1 1.2-1.2 2.9 2.9z',
};

function icon(name) {
  if (froxy && name !== 'apple') {
    const glyph = element('i', 'action-icon action-' + name);
    glyph.setAttribute('aria-hidden', 'true');
    return glyph;
  }
  if (name === 'plug') {
    const plug = new Image(22, 22);
    plug.alt = '';
    plug.src = new URL('../assets/connection.svg', import.meta.url).href;
    return plug;
  }
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', iconPaths[name]);
  path.setAttribute('fill', 'currentColor');
  path.setAttribute('fill-rule', 'evenodd');
  svg.append(path);
  return svg;
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
}

function action(label, symbol, kind, handler) {
  const isLink = typeof handler === 'string';
  const control = element(isLink ? 'a' : 'button', 'setup-action ' + kind);
  if (isLink) {
    control.href = handler;
    control.target = '_blank';
    control.rel = 'noopener noreferrer';
  } else {
    control.type = 'button';
    control.addEventListener('click', handler);
  }
  control.append(element('span', 'setup-action-label', label), icon(symbol));
  return control;
}

let selectedPlatform;

function getPlatform() {
  if (selectedPlatform) return selectedPlatform;
  try {
    const saved = sessionStorage.getItem('fastvpn.setup.platform');
    if (Object.hasOwn(platforms, saved)) return saved;
  } catch {
    // Platform selection also works in WebViews with storage disabled.
  }
  const appleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  return appleMobile ? 'ios' : 'android';
}

function sheet(screen, title) {
  const modal = element('dialog', 'setup-sheet');
  const heading = element('h2', 'setup-sheet-title', title);
  heading.id = 'setup-sheet-title';
  heading.tabIndex = -1;
  heading.setAttribute('autofocus', '');
  modal.setAttribute('aria-labelledby', heading.id);
  const close = element('button', 'setup-sheet-close', '×');
  close.type = 'button';
  close.setAttribute('aria-label', 'Закрыть');
  close.addEventListener('click', () => modal.close());
  const header = element('header', 'setup-sheet-header');
  header.append(heading, close);
  modal.append(header);
  modal.addEventListener('close', () => modal.remove(), { once: true });
  modal.addEventListener('click', event => {
    if (event.target !== modal) return;
    const box = modal.getBoundingClientRect();
    if (event.clientY < box.top || event.clientY > box.bottom ||
        event.clientX < box.left || event.clientX > box.right) modal.close();
  });
  screen.append(modal);
  return modal;
}

function selectPlatform(key, ctx) {
  selectedPlatform = key;
  try { sessionStorage.setItem('fastvpn.setup.platform', key); } catch { /* The in-memory choice is sufficient. */ }
  ctx.navigate('guide/2');
}

function choosePlatform(screen, ctx) {
  const modal = sheet(screen, 'Выберите устройство');
  const choices = element('div', 'setup-choices');
  const current = getPlatform();
  for (const [key, platform] of Object.entries(platforms)) {
    const button = element('button', 'setup-choice');
    button.type = 'button';
    if (key === current) {
      button.classList.add('is-current');
      button.setAttribute('aria-label', platform.name + ', текущее устройство');
    }
    button.append(icon(platform.icon), element('span', '', platform.name));
    button.addEventListener('click', () => {
      modal.close();
      selectPlatform(key, ctx);
    });
    choices.append(button);
  }
  modal.append(choices);
  modal.showModal();
}

function devicesPage(ctx) {
  const screen = element('section', 'setup-screen devices-screen');
  const header = element('header', 'setup-heading');
  header.append(element('h1', 'setup-title', 'Установка\nна другом\nустройстве'));
  const choices = element('div', 'device-grid');
  for (const key of ['ios', 'android', 'macos', 'windows']) {
    const control = element('button', 'device-card');
    control.type = 'button';
    const mark = element('i', 'tile-art tile-' + key);
    control.append(mark, element('span', '', platforms[key].name));
    control.onclick = () => selectPlatform(key, ctx);
    choices.append(control);
  }
  const actions = element('div', 'setup-actions');
  actions.append(action('Другие платформы', 'next', 'light-button', () => choosePlatform(screen, ctx)));
  screen.append(header, choices, actions);
  return screen;
}

function regionHelp(screen) {
  const panel = element('aside', 'region-card');
  const more = element('button', 'region-link', 'Как сменить регион?');
  more.type = 'button';
  more.onclick = () => {
    const modal = sheet(screen, 'Регион App Store');
    modal.append(element('p', 'setup-sheet-copy',
      'В настройках iPhone откройте Apple Account → «Медиаматериалы и покупки» → «Просмотреть» → «Страна или регион». Выберите свой регион и следуйте подсказкам Apple.'));
    modal.showModal();
  };
  panel.append(element('h2', '', 'Нет приложения в App Store?'),
    element('p', '', 'Если Happ недоступен в вашем App Store, проверьте регион учётной записи. Воспользуйтесь нашей инструкцией.'), more);
  return panel;
}

function subscriptionAction(screen, ctx, showInstructions) {
  if (ctx.subscriptionUrl) {
    let url;
    try { url = new URL(ctx.subscriptionUrl); } catch { /* Handled below. */ }
    if (url?.protocol !== 'https:' || url.username || url.password) {
      ctx.toast('Проверьте ссылку на подписку у поддержки.');
      return;
    }
    if (!showInstructions) {
      ctx.copy(ctx.subscriptionUrl, 'Ссылка скопирована');
      return;
    }
  }
  const modal = sheet(screen, ctx.subscriptionUrl ? 'Добавить подписку' : 'Ссылка на подписку');
  const description = ctx.subscriptionUrl
    ? 'Скопируйте ссылку. В Happ нажмите «+» и выберите добавление из буфера обмена.'
    : ctx.state.subscription ? 'Персональная ссылка ещё не выдана. Обратитесь в поддержку, чтобы получить её.' : 'Для подключения активируйте подписку с помощью промокода.';
  const button = element('button', 'setup-sheet-primary', ctx.subscriptionUrl ? 'Скопировать ссылку' : ctx.state.subscription ? 'В поддержку' : 'Ввести промокод');
  button.type = 'button';
  button.addEventListener('click', () => {
    modal.close();
    if (ctx.subscriptionUrl) ctx.copy(ctx.subscriptionUrl, 'Ссылка скопирована');
    else ctx.navigate(ctx.state.subscription ? 'support-chat' : 'promo');
  });
  modal.append(element('p', 'setup-sheet-copy', description), button);
  modal.showModal();
}

function progress(step) {
  const indicator = element('div', 'setup-progress');
  indicator.setAttribute('role', 'img');
  indicator.setAttribute('aria-label', 'Шаг ' + step + ' из 3');
  for (let index = 1; index <= 3; index++) {
    indicator.append(element('span', index === step ? 'is-current' : ''));
  }
  return indicator;
}

export function renderSetup(route, ctx) {
  const deviceRoute = route === 'setup/devices';
  if (froxy && deviceRoute) return devicesPage(ctx);
  const step = deviceRoute ? 1 : Number(route.split('/')[1]) || 0;
  const platform = platforms[getPlatform()];
  const screen = element('section', 'setup-screen');
  screen.dataset.step = String(step);
  const actions = element('div', 'setup-actions');
  const header = element('header', 'setup-heading');
  let title, description;

  switch (step) {
    case 1:
      title = 'Инструкция';
      description = 'По подключению к ' + (froxy ? brandName : 'Fast') + ' VPN';
      actions.append(
        action('Другое устройство', 'monitor', 'glass', () => froxy ? ctx.navigate('setup/devices') : choosePlatform(screen, ctx)),
        action('Установить на ' + platform.name, platform.icon, 'light-button', () => ctx.navigate('guide/2')),
      );
      break;
    case 2:
      title = froxy ? 'Скачайте happ' : 'Скачайте Happ';
      description = platform.description ?? ('С сайта Happ для ' + platform.name);
      actions.append(
        action(platform.store ?? 'Скачать Happ', (froxy && getPlatform() === 'ios' ? 'appstore' : platform.storeIcon) ?? 'monitor', 'glass', platform.url ?? 'https://happ.info/'),
        action('Далее', 'next', 'light-button', () => ctx.navigate('guide/3')),
      );
      break;
    case 3:
      title = froxy ? 'Добавьте подписку' : 'Добавьте\nподписку';
      description = 'Скопируйте ссылку или добавьте\nподписку по кнопке ниже';
      actions.append(
        action('Добавить подписку', 'plus', 'glass', () => subscriptionAction(screen, ctx, true)),
        action('Далее', 'next', 'light-button', () => ctx.navigate('guide/4')),
      );
      break;
    case 4:
      title = 'Готово';
      description = 'Нажмите большую круглую кнопку\nподключения в Happ';
      actions.append(action('Готово', 'done', 'light-button', () => ctx.navigate('home')));
      break;
    default:
      title = 'Настройка';
      description = 'Подключение происходит в 3 шага\nза пару минут через Incy или Happ';
      actions.append(
        action('Инструкция', 'plug', 'glass', () => ctx.navigate('guide/1')),
        action('Копировать ссылку', 'copy', 'light-button', () => subscriptionAction(screen, ctx, false)),
      );
  }

  header.append(element('h1', 'setup-title', title), element('p', 'setup-description', description));
  screen.append(header);
  if (froxy && step === 2 && getPlatform() === 'ios') screen.append(regionHelp(screen));
  else if (froxy && step !== 4) {
    screen.append(froxyArt('lock'));
  }
  if (step > 0 && step < 4) screen.append(progress(step));
  screen.append(actions);
  if (deviceRoute) requestAnimationFrame(() => { if (screen.isConnected) choosePlatform(screen, ctx); });
  return screen;
}
