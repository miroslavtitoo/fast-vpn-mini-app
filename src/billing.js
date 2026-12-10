const plans = [
  { months: 1, amount: 299 },
  { months: 3, amount: 759 },
  { months: 6, amount: 1399 },
  { months: 12, amount: 2599 }
];

const formatNumber = new Intl.NumberFormat('ru-RU');

function monthsLabel(months) {
  return months === 1 ? '1 месяц' : months === 3 ? '3 месяца' : months + ' месяцев';
}

function devicesLabel(count) {
  return count + (count === 1 ? ' устройство' : count < 5 ? ' устройства' : ' устройств');
}

// Each base plan covers up to three devices. Additional devices cost 99 ₽ per month.
function planPrice(plan, devices) {
  return plan.amount + Math.max(0, devices - 3) * 99 * plan.months;
}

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
    <button class="billing-dismiss" type="button" data-dismiss>Вернуться к тарифам</button>
  </div>`;
  screen.append(dialog);
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  dialog.querySelector('[data-dismiss]').onclick = () => dialog.close();
  dialog.querySelector('[data-redeem]').onclick = () => { dialog.close(); ctx.go('promo'); };
  dialog.showModal();
}

function header(purchase, renewal = false) {
  const title = purchase ? (renewal ? 'Продление' : 'Покупка') : 'Способы';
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
      <span class="billing-display">Выбрать тариф</span>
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
      if (selected) {
        pay.querySelector('b').textContent = formatNumber.format(amount) + '₽';
        const fullPrice = planPrice(plans[0], state.devices) * plan.months;
        const comparison = pay.querySelector('s');
        comparison.textContent = formatNumber.format(fullPrice) + '₽';
        comparison.hidden = fullPrice === amount;
      }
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
  pay.onclick = () => showPlan(screen, plans.find(plan => plan.months === state.months), state.devices, ctx);
  refresh();
}

const selections = new Map();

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
  screen.className = 'billing-screen billing-' + route;
  container.replaceChildren(screen);
  if (route === 'promo') { promoView(screen, ctx); return; }
  if (route !== 'purchase') { methodsView(screen, ctx, route === 'add-method'); return; }
  if (!selections.has(ctx.accountId)) selections.set(ctx.accountId, { devices: 3, months: 6 });
  purchaseView(screen, selections.get(ctx.accountId), ctx);
}
