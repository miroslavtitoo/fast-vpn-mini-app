const sessionStorage = { getItem() { return null; }, setItem() {} };
import { config } from './config.js?v=901f551c279e';
import { froxy, brandName, froxyArt } from './brand.js?v=901f551c279e';
import { plans } from './pricing.js?v=901f551c279e';

const svgPaths = {
  copy: '<path d="M5 3h12v2H7v13H5z"/><path d="M9 7h12v14H9z"/>',
  methods: '<circle cx="12" cy="12" r="10.5"/><path d="M8.2 10a4 4 0 0 1 0 4m3-6a7 7 0 0 1 0 8m3-10a10.5 10.5 0 0 1 0 12" fill="none" stroke="var(--profile-icon-cutout)" stroke-linecap="round" stroke-width="1.5"/>',
  history: '<path d="M2 5a2 2 0 0 1 2-2h6l2 2h8a2 2 0 0 1 2 2v13a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1z"/><path d="M12 9v5h4" fill="none" stroke="var(--profile-icon-cutout)" stroke-width="1.7"/>',
  referral: '<circle cx="6" cy="6" r="2.8"/><circle cx="18" cy="6" r="2.8"/><circle cx="12" cy="10" r="3.3"/><path d="M.8 15c0-3.5 1.8-5.3 5.2-5.3h1.2a5 5 0 0 0 1.6 3.8 7.3 7.3 0 0 0-3.1 3.1H.8zm22.4 0v1.6h-4.9a7.3 7.3 0 0 0-3.1-3.1 5 5 0 0 0 1.6-3.8H18c3.4 0 5.2 1.8 5.2 5.3zM6.5 21.3v-1.6a5.5 5.5 0 0 1 11 0v1.6z"/>',
  browser: '<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M6.5 7h.25m2.8 0h6.2" stroke="var(--profile-icon-cutout)" stroke-width="1.4" stroke-linecap="round"/>',
  faq: '<path d="m8 0 8 0 8 8v8l-8 8H8l-8-8V8z"/><path d="M9.3 9a2.8 2.8 0 0 1 5.5.2c0 2-2.9 2.2-2.9 4.7" fill="none" stroke="var(--profile-icon-cutout)" stroke-width="1.9" stroke-linecap="round"/><circle cx="11.9" cy="17.5" r="1.1" fill="var(--profile-icon-cutout)"/>',
  device: '<rect x="3" y="3" width="18" height="13" rx="2"/><path d="M10.5 16v3H8v2h8v-2h-2.5v-3zM2 20h6v1H2zm14 0h6v1h-6z"/>',
  chat: '<path d="M2 1h20a2 2 0 0 1 2 2v21l-5-5H2a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2z"/><path d="M6 9a2.5 2.5 0 1 1 4.7 1.2L9.1 13H7.6l1-2a2.4 2.4 0 0 1-2.6-2zm7 0a2.5 2.5 0 1 1 4.7 1.2L16.1 13h-1.5l1-2A2.4 2.4 0 0 1 13 9z" fill="#fbf4f1"/>',
  arrow: '<path d="m13.5 5-7 7 7 7M7.5 12H21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  next: '<path d="m9 6 6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'
};

const memoryDrafts = new Map();
const dateFormat = new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' });
const paymentDateFormat = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });

function el(tag, className, value) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (value !== undefined) element.textContent = value;
  return element;
}

function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('fill', 'currentColor');
  svg.classList.add('account-icon');
  // Only developer-authored SVG constants enter this element.
  svg.innerHTML = svgPaths[name];
  return svg;
}

function button(className, action) {
  const control = el('button', className);
  control.type = 'button';
  control.addEventListener('click', action);
  return control;
}

function tile(lines, symbol, action) {
  const control = button('account-tile glass', action);
  const label = el('span', 'account-tile__label');
  lines.forEach((line, index) => {
    if (index) label.append(el('br'), ' ');
    label.append(line);
  });
  if (froxy) control.append(el('i', 'tile-art tile-' + symbol));
  else control.append(icon(symbol));
  control.append(label);
  return control;
}

function actionButton(title, action, trailingIcon, isLight = true) {
  const control = button('account-action ' + (isLight ? 'light-button' : 'glass'), action);
  control.append(el('span', 'account-action__title', title));
  if (froxy && (trailingIcon === 'chat' || trailingIcon === 'next')) control.append(el('i', 'action-icon action-' + trailingIcon));
  else if (trailingIcon) control.append(icon(trailingIcon));
  return control;
}

function header(title, subtitle) {
  const head = el('header', 'account-header');
  head.append(el('h1', 'account-title', title));
  if (subtitle) head.append(el('p', 'account-subtitle', subtitle));
  return head;
}

function readableDate(value, formatter = dateFormat) {
  if (value === undefined || value === null || value === '') return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : formatter.format(date).replace(/\s*г\.$/u, '');
}

function showProfile(screen, ctx) {
  const account = ctx.user;
  const head = header(account.name);
  const initials = account.name.trim().split(/\s+/u).slice(0, 2).map(part => Array.from(part)[0]).join('').toLocaleUpperCase('ru');
  const fallback = el('span', 'account-avatar account-initials', initials);
  fallback.setAttribute('aria-hidden', 'true');
  if (account.photo) {
    const avatar = el('img', 'account-avatar');
    avatar.alt = '';
    avatar.width = avatar.height = 118;
    avatar.referrerPolicy = 'no-referrer';
    avatar.addEventListener('error', () => avatar.replaceWith(fallback), { once: true });
    avatar.src = account.photo;
    head.prepend(avatar);
  } else head.prepend(fallback);
  if (account.id) {
    const id = button('account-id', () => ctx.copy(account.id, 'ID скопирован'));
    id.setAttribute('aria-label', 'Скопировать ID ' + account.id);
    id.append(el('span', '', 'ID: ' + account.id), icon('copy'));
    head.append(id);
  } else {
    const login = button('account-id', ctx.signIn);
    login.textContent = 'Войти с помощью Telegram';
    head.append(login);
  }

  const tiles = el('div', 'account-grid');
  tiles.append(
    tile(['Способы', 'оплаты'], 'methods', () => ctx.go('methods')),
    tile(['История', 'платежей'], 'history', () => ctx.go('history')),
    tile(['Реферальная', 'программа'], 'referral', () => ctx.go('referral')),
    tile(['Кабинет', 'в браузере'], 'browser', () => ctx.go('browser-account'))
  );
  const actions = el('div', 'account-actions');
  const expires = readableDate(ctx.state.subscription?.expires);
  const subscription = actionButton(expires ? 'Подписка до' : 'Оплатить подписку', () => ctx.go('purchase'), expires ? '' : 'next', false);
  if (expires) {
    subscription.append(el('span', 'account-action__date', expires));
    subscription.setAttribute('aria-label', 'Продлить подписку, действует до ' + expires);
  }
  const hasUrl = !!ctx.subscriptionUrl;
  const link = button('account-action account-link light-button', () => {
    if (hasUrl) ctx.copy(ctx.subscriptionUrl, 'Ссылка скопирована');
    else ctx.go(expires ? 'support-chat' : 'promo');
  });
  const linkText = el('span', 'account-link__text');
  linkText.append(el('span', 'account-action__title', 'Ваша ссылка'),
    el('small', 'account-link__url', hasUrl ? ctx.subscriptionUrl : expires ? 'Запросить ссылку у поддержки' : 'Подписка неактивна'));
  link.append(linkText, icon(hasUrl ? 'copy' : 'next'));
  actions.append(subscription, link);
  screen.append(head, tiles, actions);
}

function showSupport(screen, ctx) {
  const head = header('Поддержка', 'Узнайте ответ на свой вопрос или\nполучите помощь в чате');
  const tiles = el('div', 'account-grid');
  tiles.append(
    tile(['Часто задаваемые', 'вопросы'], 'faq', () => ctx.go('faq')),
    tile(['Установка на другом', 'устройстве'], 'device', () => ctx.go('setup/devices'))
  );
  const chat = actionButton('Написать в поддержку', () => ctx.go('support-chat'), 'chat');
  screen.append(head);
  if (froxy) {
    screen.append(froxyArt('beacon'));
  }
  screen.append(tiles, chat);
}

function detail(screen, ctx, title, lead) {
  const back = button('account-back', () => ctx.back());
  back.append(icon('arrow'), el('span', '', 'Назад'));
  screen.append(back, header(title, lead));
  const content = el('div', 'account-detail__content');
  screen.append(content);
  return content;
}

function panel(title, text) {
  const block = el('div', 'account-panel glass');
  block.append(el('h2', '', title), el('p', '', text));
  return block;
}

function showHistory(screen, ctx) {
  const content = detail(screen, ctx, 'История платежей', froxy ? 'Отслеживайте платежи в сервисе' : 'Все операции по вашей подписке');
  const payments = ctx.state.payments || [];
  if (payments.length === 0) {
    if (froxy) { content.append(el('p', 'billing-empty', 'У вас ещё нет транзакций')); return; }
    content.append(panel('Платежей пока нет', 'Оплаченные подписки появятся здесь. Активация по промокоду бесплатна.'),
      actionButton('Выбрать тариф', () => ctx.go('purchase'), 'next'));
    return;
  }
  const list = el('ul', 'account-payments');
  const sorted = [...payments].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  for (const payment of sorted) {
    const row = el('li', 'account-payment glass');
    const info = el('div', 'account-payment__info');
    const details = [readableDate(payment.createdAt), payment.months + ' мес.', payment.devices + ' устр.'];
    const methodName = { card: 'Карта', sbp: 'СБП', crypto: 'Криптовалюта' }[payment.method];
    if (methodName) details.push(methodName);
    if (payment.kind === 'preview') details.push('Без списания');
    if (froxy) {
      row.append(el('strong', 'payment-amount', new Intl.NumberFormat('ru-RU').format(payment.amount) + '₽'));
      const method = el('span', 'payment-label', payment.methodLabel || methodName || 'Подписка');
      if (methodName) method.dataset.method = payment.method;
      info.append(method, el('time', '', readableDate(payment.createdAt, paymentDateFormat)));
      row.append(info);
      list.append(row);
      continue;
    }
    info.append(el('strong', '', 'Подписка ' + brandName), el('small', '', details.filter(Boolean).join(' · ')));
    row.append(info, el('strong', '', new Intl.NumberFormat('ru-RU').format(payment.amount) + ' ₽'));
    list.append(row);
  }
  content.append(list);
}

function showReferral(screen, ctx) {
  const content = detail(screen, ctx, 'Реферальная программа', froxy ? 'Приглашайте друзей и\nзарабатывайте на их покупках' : 'Пригласите друзей в FAST');
  const link = new URL(config.telegramAppUrl || location.pathname, location.origin);
  const referral = ctx.state.referral;
  if (froxy) {
    if (config.telegramAppUrl && referral?.code) link.searchParams.set('startapp', 'ref_' + referral.code);
    const stats = el('div', 'referral-stats');
    for (const [value, label, symbol] of [[referral?.count ?? 0, 'Приглашённых', 'referral'], [(referral?.balance ?? 0) + '₽', 'Начислений', 'methods']]) {
      const card = symbol === 'referral' ? button('stat-card', () => ctx.copy(link.href, 'Ссылка скопирована')) : el('div', 'stat-card');
      if (symbol === 'referral') card.setAttribute('aria-label', label + ' ' + value + '. Скопировать приглашение');
      card.append(el('strong', '', value), el('i', 'stat-icon stat-' + symbol), el('span', '', label));
      stats.append(card);
    }
    const available = Boolean(ctx.spendReferral && referral?.balance >= plans[0].amount);
    const hint = el('p', 'referral-hint', available ? 'Вам хватает на подписку!' : 'Нажмите «Приглашённых», чтобы скопировать ссылку.');
    const spend = actionButton('Потратить', () => {
      const dialog = el('dialog', 'billing-confirm');
      const confirm = actionButton('Продлить на месяц', async () => {
        confirm.disabled = true;
        try { await ctx.spendReferral(); }
        catch (error) { ctx.toast(error.message); }
        finally { dialog.close(); }
      });
      const cancel = button('billing-dismiss', () => dialog.close());
      cancel.textContent = 'Отмена';
      dialog.append(el('h2', '', 'Потратить ' + plans[0].amount + '₽ начислений?'), confirm, cancel);
      dialog.addEventListener('close', () => dialog.remove(), { once: true });
      screen.append(dialog);
      dialog.showModal();
    }, 'next');
    spend.disabled = !available;
    content.append(stats, hint, spend);
    return;
  }
  if (referral && config.telegramAppUrl) {
    link.searchParams.set('startapp', 'ref_' + referral.code);
    content.append(panel('Приглашено друзей: ' + referral.count,
      'Отправьте эту ссылку другу. Он появится в счётчике после первого входа в FAST через Telegram.'));
  } else {
    content.append(panel('Приглашение в FAST', 'Отправьте другу ссылку, чтобы он мог открыть приложение.'));
  }
  content.append(actionButton('Скопировать приглашение', () => ctx.copy(link.href, 'Ссылка на приложение скопирована'), 'copy'));
}

function showBrowser(screen, ctx) {
  const content = detail(screen, ctx, 'Кабинет в браузере', 'Веб-версия ' + brandName);
  const url = new URL(location.href);
  // Telegram launch parameters in the current query or hash must stay in the WebView.
  url.search = '';
  url.hash = '';
  url.searchParams.set('page', 'profile');
  const open = el('a', 'account-action light-button');
  open.href = url.href;
  open.target = '_blank';
  open.rel = 'noopener noreferrer';
  open.append(el('span', 'account-action__title', 'Открыть в браузере'), icon('next'));
  content.append(panel('Веб-кабинет', 'Откройте ' + brandName + ' в отдельном окне. Для доступа к подписке понадобится вход через Telegram.'), open,
    actionButton('Скопировать ссылку', () => ctx.copy(url.href, 'Адрес скопирован'), 'copy', false));
}

const questions = [
  ['Как подключить VPN?', 'Откройте «Подключение», выберите своё устройство и пройдите инструкцию. Для запуска VPN понадобится персональная ссылка от сервиса.'],
  ['Где найти мою ссылку?', 'После подключения сервиса персональная ссылка будет доступна в профиле в строке «Ваша ссылка», а также на экране настройки.'],
  ['Как подключить другое устройство?', 'В разделе «Подключение» откройте инструкцию и выберите нужную платформу. Выполните шаги на устройстве, которое хотите подключить.'],
  ['Где проверить срок подписки?', 'Откройте вкладку «Профиль». Под плитками указана дата окончания активной подписки.'],
  ['Как активировать промокод?', 'На главной нажмите «Ввести промокод». Войдите с помощью Telegram и введите полученный код. Если подписка уже действует, срок прибавится к дате её окончания.']
];

function showFaq(screen, ctx) {
  const content = detail(screen, ctx, 'Частые вопросы', 'Ответы по настройке и подписке');
  for (const [question, answer] of questions) {
    const item = el('details', 'account-question glass');
    const summary = el('summary');
    summary.append(el('span', '', question), icon('next'));
    item.append(summary, el('p', '', answer));
    content.append(item);
  }
  content.append(actionButton('Написать в поддержку', () => ctx.go('support-chat'), 'chat'));
  if (!froxy) {
    const offer = el('a', 'account-id', 'Пользовательская оферта');
    offer.href = config.offerUrl;
    offer.target = '_blank';
    offer.rel = 'noopener noreferrer';
    content.append(offer);
  }
}

function showChat(screen, ctx) {
  const content = detail(screen, ctx, 'Написать в поддержку', 'Опишите, на каком шаге возник вопрос');
  const block = el('div', 'account-panel account-message glass');
  const label = el('label', '', 'Ваше сообщение');
  label.htmlFor = 'support-message';
  const input = el('textarea');
  input.id = label.htmlFor;
  input.rows = 5;
  input.maxLength = 2000;
  input.placeholder = 'Например, не получается добавить подписку…';
  const draftKey = 'fast-vpn.support-draft.v1.' + ctx.accountId;
  input.value = memoryDrafts.get(draftKey) || '';
  try { input.value = sessionStorage.getItem(draftKey) ?? input.value; } catch { /* In-memory fallback. */ }
  const caption = el('small', 'account-caption', 'Скопируйте сообщение для отправки в чат поддержки.');
  input.setAttribute('aria-describedby', 'support-draft-hint');
  caption.id = 'support-draft-hint';
  const copy = actionButton('Скопировать текст', () => ctx.copy(input.value.trim(), 'Текст обращения скопирован'), 'copy');
  copy.disabled = !input.value.trim();
  input.addEventListener('input', () => {
    memoryDrafts.set(draftKey, input.value);
    try { sessionStorage.setItem(draftKey, input.value); } catch { /* In-memory fallback. */ }
    copy.disabled = !input.value.trim();
  });
  block.append(label, input, caption);
  content.append(block, copy);
  if (config.supportUrl) {
    const chat = el('a', 'account-action light-button', 'Открыть чат поддержки');
    chat.href = config.supportUrl;
    chat.target = '_blank';
    chat.rel = 'noopener noreferrer';
    content.append(chat);
  }
}

const routes = {
  profile: showProfile, support: showSupport, history: showHistory, referral: showReferral,
  'browser-account': showBrowser, faq: showFaq, 'support-chat': showChat
};

export function mountProfile(container, route, ctx) {
  const page = Object.hasOwn(routes, route) ? route : 'profile';
  const screen = el('section', 'account-screen account-screen--' + page);
  if (page !== 'profile' && page !== 'support') screen.classList.add('account-detail');
  routes[page](screen, ctx);
  container.replaceChildren(screen);
}
