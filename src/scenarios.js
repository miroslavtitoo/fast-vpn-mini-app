import { brandName, froxy } from './brand.js?v=901f551c279e';
const screens = {
  'Начало': [['home', 'Главная'], ...(froxy ? [['welcome', 'Вход в профиль']] : [])],
  'Подключение': [['setup', 'Настройка'], ['setup/devices', 'Другое устройство'], ['guide/1', 'Инструкция · начало'],
    ['guide/2', 'Инструкция · приложение'], ['guide/3', 'Инструкция · подписка'], ['guide/4', 'Инструкция · готово']],
  'Подписка': [['purchase', 'Выбор тарифа'], ['promo', 'Ввод промокода'], ['methods', 'Способы оплаты'],
    ['add-method', 'Доступные способы'], ['history', 'История платежей']],
  'Профиль и помощь': [['profile', 'Профиль'], ['referral', 'Реферальная программа'], ['browser-account', 'Кабинет в браузере'],
    ['support', 'Поддержка'], ['faq', 'Частые вопросы'], ['support-chat', 'Обращение'], ['offer', 'Условия оферты']],
};

export function installMenu(currentState) {
  const trigger = document.createElement('button');
  trigger.className = 'scenarios-trigger';
  trigger.type = 'button';
  trigger.textContent = 'Сценарии';
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.setAttribute('aria-controls', 'scenarios');
  const dialog = document.createElement('dialog');
  dialog.id = 'scenarios';
  dialog.setAttribute('aria-labelledby', 'scenarios-title');
  dialog.innerHTML = `<form>
    <header><h2 id="scenarios-title" autofocus tabindex="-1">Сценарии</h2><button class="scenarios-close" type="button" aria-label="Закрыть">×</button></header>
    <label>Состояние подписки<select name="state"><option value="inactive">Неактивна</option><option value="active">Активна</option><option value="expiring">Скоро закончится</option></select></label>
    <label>Экран<select name="page"></select></label>
    <p>Код <strong>${brandName}30</strong> показывает результат активации в макете.</p>
    <button class="scenarios-apply" type="submit">Открыть экран</button>
  </form>`;
  const form = dialog.querySelector('form');
  const pageSelect = form.elements.namedItem('page');
  const stateSelect = form.elements.namedItem('state');
  for (const [label, items] of Object.entries(screens)) {
    const group = document.createElement('optgroup');
    group.label = label;
    for (const [value, text] of items) group.append(new Option(text, value));
    pageSelect.append(group);
  }
  trigger.addEventListener('click', () => {
    pageSelect.value = document.querySelector('#view').dataset.route || 'home';
    stateSelect.value = currentState();
    dialog.showModal();
  });
  dialog.querySelector('.scenarios-close').onclick = () => dialog.close();
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (pageSelect.value === 'offer') { location.assign('./offer/'); return; }
    const url = new URL(location.pathname, location.origin);
    url.searchParams.set('page', pageSelect.value);
    url.searchParams.set('state', stateSelect.value);
    location.assign(url.href);
  });
  document.body.append(trigger, dialog);
}
