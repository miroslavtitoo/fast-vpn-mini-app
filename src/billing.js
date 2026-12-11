import { plans, planPrice, monthsLabel, devicesLabel, formatNumber } from './pricing.js?v=901f551c279e';
import { froxy } from './brand.js?v=901f551c279e';

export const cardFields = '<strong class="billing-display">Данные карты</strong><div class="card-digits" aria-label="Образец карты"><span>0000 0000 0000 0000</span><span>ММ/ГГ</span><span>000</span></div>';

const paymentMethods = { card: 'Банковская карта', sbp: 'СБП', crypto: 'Криптовалюта' };

function showPlan(screen, plan, devices, ctx) {
  const dialog = document.createElement('dialog');
  dialog.className = 'billing-confirm';
  dialog.setAttribute('aria-labelledby', 'plan-title');
  dialog.innerHTML = `<div class="billing-confirm-inner">
    <h2 id="plan-title">Выбранный тариф</h2>
    <dl><div><dt>Срок</dt><dd>${monthsLabel(plan.months)}</dd></div>
    <div><dt>Устройства</dt><dd>${devices}</dd></div>
    <div><dt>Стоимость</dt><dd>${formatNumber.format(planPrice(plan, devices))} ₽</dd></div></dl>
    <p>Сейчас подписку можно активировать промокодом. Срок и количество устройств указаны в условиях вашего кода.</p>
    <button class="billing-btn light-button" type="button" data-redeem>Ввести промокод</button>
    <button class="billing-dismiss" type="button" data-help>Помощь с подключением</button>
    <button class="billing-dismiss" type="button" data-dismiss>Вернуться к тарифам</button>
  </div>`;
  screen.append(dialog);
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  dialog.querySelector('[data-dismiss]').onclick = () => dialog.close();
  dialog.querySelector('[data-redeem]').onclick = () => { dialog.close(); ctx.go('promo'); };
  dialog.querySelector('[data-help]').onclick = () => { dialog.close(); ctx.go('support'); };
  dialog.showModal();
}

function header(purchase, renewal = false) {
  const title = purchase ? (renewal && !froxy ? 'Продление' : 'Покупка') : 'Способы';
  return `<header class="billing-heading">
    <h1 class="billing-title"><span>${title}</span> <span>${purchase ? 'подписки' : 'оплаты'}</span></h1>
    <p>${purchase ? 'Выберите количество устройств и<br>срок подписки на сервис' : 'Управление способами оплаты'}</p>
  </header>`;
}

function purchaseView(screen, state, ctx) {
  screen.innerHTML = `${header(true, Boolean(ctx.state.subscription))}
    <div class="billing-body">
      <section class="billing-device glass">
        <div class="billing-device-heading">
          <label for="billing-devices" class="billing-display">Количество<br>устройств</label>
          <output for="billing-devices" class="billing-count"></output>
        </div>
        <input id="billing-devices" class="billing-range" type="range" min="1" max="10" step="1" value="${state.devices}">
        <div class="billing-range-legend" aria-hidden="true"><span>1</span><span>5</span><span>10</span></div>
      </section>
      <div class="billing-plans" role="group" aria-label="Срок подписки">${plans.map(plan => `
        <button type="button" class="billing-plan glass" data-plan="${plan.months}">
          <span class="billing-period">${monthsLabel(plan.months)}</span><i class="billing-dot" aria-hidden="true"></i>
          <strong class="billing-price"></strong><span class="billing-per-month"></span>
        </button>`).join('')}</div>
    </div>
    <footer class="billing-footer"><button type="button" class="billing-btn billing-light light-button" data-pay>
      <span class="billing-display">${froxy ? 'К оплате' : 'Выбрать тариф'}</span>
      <span class="billing-totals"><b></b><s></s></span>
    </button></footer>`;
  const range = screen.querySelector('.billing-range');
  const cards = [...screen.querySelectorAll('[data-plan]')];
  const count = screen.querySelector('.billing-count');
  const devicePanel = screen.querySelector('.billing-device');
  const pay = screen.querySelector('[data-pay]');
  let adjustingTimer;
  function refresh() {
    count.value = String(state.devices).padStart(2, '0');
    range.setAttribute('aria-valuetext', devicesLabel(state.devices));
    range.style.setProperty('--bill-progress', ((state.devices - 1) / 9 * 100) + '%');

    cards.forEach((card, i) => {
      const plan = plans[i];
      const amount = planPrice(plan, state.devices);
      const selected = plan.months === state.months;
      if (selected) updateTotals(pay, amount, plan.months, state.devices);
      card.setAttribute('aria-pressed', String(selected));
      card.classList.toggle('billing-long-price', amount >= 10000);
      card.querySelector('.billing-price').textContent = formatNumber.format(amount) + '₽';
      card.querySelector('.billing-per-month').textContent = plan.months === 1
        ? 'За месяц' : Math.round(amount / plan.months) + '₽ в месяц';
    });
  }
  range.oninput = () => {
    state.devices = Number(range.value);
    refresh();
    devicePanel.classList.add('is-adjusting');
    clearTimeout(adjustingTimer);
    adjustingTimer = setTimeout(() => devicePanel.classList.remove('is-adjusting'), 190);
  };

  cards.forEach((card, i) => {
    card.onclick = () => { state.months = plans[i].months; refresh(); };
  });
  pay.onclick = () => {
    if (ctx.checkout || froxy) {
      if (state.attempt?.completed) state.attempt = null;
      ctx.go('purchase/method');
    } else {
      showPlan(screen, plans.find(plan => plan.months === state.months), state.devices, ctx);
    }
  };
  refresh();
}

const selections = new Map();

function updateTotals(button, amount, months, devices) {
  button.querySelector('b').textContent = formatNumber.format(amount) + '₽';
  const fullPrice = planPrice(plans[0], devices) * months;
  const comparison = button.querySelector('s');
  comparison.textContent = formatNumber.format(fullPrice) + '₽';
  comparison.hidden = fullPrice === amount;
}

function selectedOrder(state) {
  const plan = plans.find(item => item.months === state.months);
  return { months: plan.months, devices: state.devices, amount: planPrice(plan, state.devices), method: state.method };
}

function orderSummary(order, includeMethod) {
  const summary = document.createElement('dl');
  summary.className = 'checkout-summary glass';
  summary.id = 'checkout-summary';
  const rows = [['Срок подписки', monthsLabel(order.months)], ['Устройства', devicesLabel(order.devices)]];
  if (includeMethod) rows.push(['Способ оплаты', paymentMethods[order.method] || '—']);
  rows.push(['Итого по тарифу', formatNumber.format(order.amount) + ' ₽']);
  for (const [label, value] of rows) {
    const row = document.createElement('div'), term = document.createElement('dt'), description = document.createElement('dd');
    term.textContent = label;
    description.textContent = value;
    row.append(term, description);
    summary.append(row);
  }
  return summary;
}

function checkoutScreen(screen, title, caption) {
  screen.classList.add('billing-checkout');
  screen.innerHTML = '<header class="billing-heading"><h1 class="billing-title"></h1><p></p></header><div class="checkout-body"></div><footer class="billing-footer checkout-actions"></footer>';
  screen.querySelector('h1').textContent = title;
  screen.querySelector('.billing-heading p').textContent = caption;
}

function checkoutMethod(screen, state, ctx) {
  checkoutScreen(screen, froxy ? 'Покупка подписки' : 'Способ оплаты', froxy ? 'Выберите способ оплаты' : 'Выберите способ для оформления подписки');
  const body = screen.querySelector('.checkout-body');
  if (!froxy) body.append(orderSummary(selectedOrder(state), false));
  const cards = document.createElement('div');
  cards.className = 'payment-cards';
  const tabs = document.createElement('div');
  tabs.className = 'billing-tabs glass';
  tabs.setAttribute('role', 'group');
  tabs.setAttribute('aria-label', 'Способ оплаты');
  for (const [method, label] of [['card', 'Карта'], ['sbp', 'СБП'], ['crypto', 'Crypto']]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.method = method;
    button.textContent = label;
    button.setAttribute('aria-label', paymentMethods[method]);
    button.onclick = () => {
      state.method = method;
      state.methodChosen = true;
      update();
    };
    tabs.append(button);
  }
  function update() {
    tabs.dataset.active = state.method;
    for (const button of tabs.children) button.setAttribute('aria-pressed', String(button.dataset.method === state.method));
    if (froxy) {
      cards.replaceChildren();
      if (ctx.paymentCards) ctx.paymentCards(cards, state.method, ctx);
      else {
        const info = document.createElement('p');
        info.className = 'billing-empty';
        info.textContent = 'Онлайн-оплата пока недоступна. Подписку можно активировать промокодом.';
        cards.append(info);
      }
    }
  }
  update();
  body.append(tabs);
  if (froxy) body.append(cards);
  const actions = screen.querySelector('footer');
  actions.innerHTML = '<button type="button" class="billing-btn billing-light light-button" data-next><strong class="billing-display">Продолжить</strong><span aria-hidden="true">→</span></button><button type="button" class="billing-dismiss" data-redeem>Ввести промокод</button>';
  const next = actions.querySelector('[data-next]');
  if (froxy) {
    next.querySelector('strong').textContent = 'К оплате';
    const totals = next.lastElementChild;
    totals.className = 'billing-totals';
    totals.removeAttribute('aria-hidden');
    totals.replaceChildren(document.createElement('b'), document.createElement('s'));
    updateTotals(next, selectedOrder(state).amount, state.months, state.devices);
    if (ctx.checkout) actions.querySelector('[data-redeem]').hidden = true;
  }
  next.onclick = () => {
    if (ctx.checkout) ctx.go('purchase/confirm');
    else showPlan(screen, plans.find(plan => plan.months === state.months), state.devices, ctx);
  };
  actions.querySelector('[data-redeem]').onclick = () => ctx.go('promo');
}

function checkoutConfirm(screen, state, ctx) {
  checkoutScreen(screen, 'Подтверждение', 'Проверьте параметры подписки');
  const order = selectedOrder(state);
  const signature = [order.months, order.devices, order.amount, order.method].join('/');
  if (state.attempt?.signature !== signature) {
    const requestId = globalThis.crypto.randomUUID?.() || Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('');
    state.attempt = { signature, requestId, pending: false, completed: false };
  }
  const attempt = state.attempt;
  const body = screen.querySelector('.checkout-body');
  body.append(orderSummary(order, true));
  const notice = document.createElement('p');
  notice.className = 'checkout-notice';
  notice.textContent = 'Деньги не списываются. Заказ появится в истории этого макета.';
  body.append(notice);
  const actions = screen.querySelector('footer');
  actions.innerHTML = '<p class="checkout-error" role="alert"></p><button class="billing-btn billing-light light-button" type="button" data-confirm><strong class="billing-display">Подтвердить</strong><span aria-hidden="true">→</span></button><button class="billing-dismiss" type="button" data-cancel>Отмена</button>';
  const confirm = actions.querySelector('[data-confirm]'), cancel = actions.querySelector('[data-cancel]');
  cancel.onclick = () => ctx.go('purchase');
  confirm.onclick = async () => {
    if (attempt.pending) return;
    if (attempt.completed) { ctx.replace('purchase/success'); return; }
    attempt.pending = confirm.disabled = cancel.disabled = true;
    const feedback = actions.querySelector('.checkout-error');
    feedback.textContent = '';
    confirm.setAttribute('aria-busy', 'true');
    try {
      await ctx.checkout({ ...order, requestId: attempt.requestId });
      attempt.completed = true;
      if (screen.isConnected && !screen.closest('[inert]')) ctx.replace('purchase/success');
    } catch (error) {
      feedback.textContent = error?.message || 'Не удалось оформить подписку. Попробуйте ещё раз.';
    } finally {
      attempt.pending = confirm.disabled = cancel.disabled = false;
      confirm.removeAttribute('aria-busy');
    }
  };
}

function checkoutResult(screen, ctx) {
  const order = ctx.lastOrder ?? ctx.state.payments?.[0];
  if (!order) {
    checkoutScreen(screen, 'Оформление подписки', 'В этом профиле пока нет оформленного заказа.');
    const actions = screen.querySelector('footer');
    actions.innerHTML = '<button type="button" class="billing-btn billing-light light-button" data-choose><strong class="billing-display">Выбрать тариф</strong><span aria-hidden="true">→</span></button>';
    actions.querySelector('[data-choose]').onclick = () => ctx.replace('purchase');
    return;
  }
  checkoutScreen(screen, 'Подписка оформлена', 'Срок подписки обновлён в профиле. Деньги не списаны.');
  const body = screen.querySelector('.checkout-body');
  body.dataset.orderResult = '';
  body.append(orderSummary(order, true));
  const actions = screen.querySelector('footer');
  actions.innerHTML = '<button class="billing-btn billing-light light-button" type="button" data-home><strong class="billing-display">На главную</strong><span aria-hidden="true">→</span></button><button class="billing-btn glass" type="button" data-profile><strong class="billing-display">В профиль</strong><span aria-hidden="true">→</span></button>';
  actions.querySelector('[data-home]').onclick = () => ctx.replace('home');
  actions.querySelector('[data-profile]').onclick = () => ctx.go('profile');
}

function promoView(screen, ctx) {
  screen.classList.add('account-screen', 'account-detail', 'promo-screen');
  screen.innerHTML = '<header class="account-header"><h1 class="account-title">Промокод</h1><p class="account-subtitle">Введите код, чтобы активировать или продлить подписку</p></header><form class="promo-form"><label class="promo-field glass"><span>Ваш промокод</span><input name="code" maxlength="64" autocapitalize="characters" spellcheck="false" autocomplete="off" placeholder="Введите код" required></label><p class="promo-feedback" role="status"></p><button class="billing-btn billing-light light-button" type="submit"><strong class="billing-display"></strong><span aria-hidden="true">→</span></button></form>';
  const form = screen.querySelector('form');
  const input = form.elements.code;
  const submit = form.querySelector('button');
  const feedback = form.querySelector('.promo-feedback');
  submit.querySelector('strong').textContent = ctx.user.id ? 'Активировать' : 'Войти с помощью Telegram';
  if (!ctx.user.id) {
    input.disabled = true;
    feedback.textContent = 'Для активации войдите в свой профиль Telegram.';
  }
  form.onsubmit = async event => {
    event.preventDefault();
    if (!ctx.user.id) { ctx.signIn(); return; }
    if (submit.disabled) return;
    const code = input.value.trim();
    if (!code) { input.focus(); return; }
    submit.disabled = true;
    input.readOnly = true;
    feedback.textContent = 'Проверяем промокод…';
    try { await ctx.redeem(code); }
    catch (error) {
      feedback.textContent = error.message;
      input.focus();
    } finally { submit.disabled = false; input.readOnly = false; }
  };
}

function methodsView(screen, ctx, showAvailable) {
  if (froxy) {
    screen.innerHTML = header(false) + '<section class="billing-body billing-method-content"></section><footer class="billing-footer"></footer>';
    screen.querySelector('.billing-heading p').textContent = 'Настройте способы оплаты';
    const body = screen.querySelector('.billing-body'), footer = screen.querySelector('footer');
    if (showAvailable) {
      body.innerHTML = '<div class="billing-field glass">' + cardFields + '</div><p class="checkout-notice">Привязка карт пока недоступна. Для активации подписки можно использовать промокод.</p>';
      footer.innerHTML = '<button class="billing-btn light-button" type="button">Ввести промокод</button>';
      footer.firstElementChild.onclick = () => ctx.go('promo');
    } else {
      body.innerHTML = '<p class="billing-empty">Пока нет способов оплаты</p><button class="billing-add billing-btn glass" type="button">Добавить новый<span class="billing-plus">+</span></button>';
      body.querySelector('button').onclick = () => ctx.go('add-method');
      footer.innerHTML = '<button class="billing-btn light-button" type="button" role="switch" aria-checked="false">Автопродление<span class="billing-switch"></span></button>';
      footer.firstElementChild.onclick = () => ctx.toast('Автопродление доступно после подключения платёжного сервиса.');
    }
    return;
  }
  if (showAvailable) {
    screen.innerHTML = header(false) +
      '<section class="billing-body billing-method-content"><div class="billing-field glass"><strong class="billing-display">Промокод</strong><p>Код определяет срок подписки и число устройств. Привязка карты не требуется.</p></div></section><footer class="billing-footer"><button class="billing-btn light-button" type="button" data-promo><span class="billing-display">Ввести промокод</span><span aria-hidden="true">→</span></button></footer>';
    screen.querySelector('[data-promo]').onclick = () => ctx.go('promo');
    return;
  }
  screen.innerHTML = header(false) +
    '<section class="billing-body billing-method-content"><div class="billing-empty glass"><span class="billing-display">Нет сохранённых<br>способов оплаты</span></div><button class="billing-add billing-btn glass" type="button" data-options><span class="billing-display">Доступные способы</span><span aria-hidden="true">→</span></button></section><footer class="billing-footer"><button class="billing-btn light-button" type="button" data-promo><span class="billing-display">Ввести промокод</span><span aria-hidden="true">→</span></button></footer>';
  screen.querySelector('[data-options]').onclick = () => ctx.go('add-method');
  screen.querySelector('[data-promo]').onclick = () => ctx.go('promo');
}

export function mountBilling(container, route, ctx) {
  const screen = document.createElement('section');
  screen.className = 'billing-screen billing-' + route.replace('/', '-');
  container.replaceChildren(screen);
  if (route === 'promo') { promoView(screen, ctx); return; }
  if (route === 'methods' || route === 'add-method') { methodsView(screen, ctx, route === 'add-method'); return; }
  if (!selections.has(ctx.accountId)) selections.set(ctx.accountId, { devices: 3, months: ctx.checkout && !froxy ? 1 : 6 });
  const state = selections.get(ctx.accountId);
  const preferred = Object.hasOwn(paymentMethods, ctx.preferredPaymentMethod) ? ctx.preferredPaymentMethod : 'card';
  if (!state.methodChosen || state.lastPreferred !== preferred) state.method = preferred;
  state.lastPreferred = preferred;
  if ((ctx.checkout || froxy) && route === 'purchase/method') { checkoutMethod(screen, state, ctx); return; }
  if (ctx.checkout && route === 'purchase/confirm') { checkoutConfirm(screen, state, ctx); return; }
  if (ctx.checkout && route === 'purchase/success') { checkoutResult(screen, ctx); return; }
  screen.classList.add('billing-purchase');
  purchaseView(screen, state, ctx);
}
