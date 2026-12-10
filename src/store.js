// This module replaces the network account adapter only in the static build.
import { installMenu } from './scenarios.js?v=94bb5f548080';
import { plans, planPrice } from '../src/pricing.js?v=94bb5f548080';
export { getPreferredMethod, mountPreviewMethods } from './methods.js?v=94bb5f548080';

const day = 86400000;
const initial = new URLSearchParams(location.search);
let state = ['active', 'expiring'].includes(initial.get('state')) ? initial.get('state') : 'inactive';
const profile = Object.freeze({ id: 10001, name: 'Пользователь', photo: null });
export const guestAccount = { user: profile, subscription: null, subscriptionUrl: null, payments: [] };
function model() {
  const days = state === 'active' ? 30 : state === 'expiring' ? 3 : 0;
  return { ...guestAccount, subscription: days ? { devices: 3, expires: new Date(Date.now() + days * day).toISOString() } : null };
}
let account = model();
let openAccount;
export function isActive(subscription, now = Date.now()) {
  return Boolean(subscription && Date.parse(subscription.expires) > now);
}
function setHomeUrl() {
  const url = new URL(location.pathname, location.origin);
  if (state !== 'inactive') url.searchParams.set('state', state);
  if (initial.get('controls') === '0') url.searchParams.set('controls', '0');
  history.replaceState({ fastDepth: 0 }, '', url);
}

function addCalendarMonths(start, months) {
  const end = new Date(start);
  const anchorDay = end.getUTCDate();
  end.setUTCMonth(end.getUTCMonth() + months + 1, 0);
  end.setUTCDate(Math.min(anchorDay, end.getUTCDate()));
  return end.toISOString();
}

async function checkout(selection) {
  const { months, devices, amount, method, requestId } = selection ?? {};
  const plan = plans.find(option => option.months === months);
  if (!plan || !Number.isInteger(devices) || devices < 1 || devices > 10) {
    throw new Error('Проверьте срок и количество устройств.');
  }
  if (amount !== planPrice(plan, devices)) throw new Error('Стоимость тарифа изменилась. Выберите тариф снова.');
  if (!['card', 'sbp', 'crypto'].includes(method)) throw new Error('Выберите способ оплаты.');
  if (typeof requestId !== 'string' || !requestId.trim() || requestId.length > 128) {
    throw new Error('Откройте подтверждение тарифа ещё раз.');
  }
  const previous = account.payments.find(payment => payment.id === requestId);
  if (previous) {
    if (previous.months !== months || previous.devices !== devices || previous.amount !== amount || previous.method !== method) {
      throw new Error('Этот заказ уже оформлен с другими параметрами.');
    }
    return account;
  }

  const now = Date.now();
  const start = isActive(account.subscription, now) ? Date.parse(account.subscription.expires) : now;
  const payment = { id: requestId, kind: 'preview', months, devices, amount, method, createdAt: new Date(now).toISOString() };
  account = {
    ...account,
    subscription: { devices, expires: addCalendarMonths(start, months) },
    payments: [payment, ...account.payments],
  };
  state = 'active';
  return account;
}

export const scenarios = {
  checkout,
  start(actions) {
    openAccount = actions.openAccount;
    if (initial.get('controls') !== '0') installMenu(() => state);
    if (initial.get('page') === 'welcome') actions.showSignIn();
    else openAccount(account);
  },
  enter() {
    setHomeUrl();
    openAccount(account);
  },
};
export async function api(path, body) {
  if (path === 'account') return account;
  if (path === 'redeem') {
    if (body?.code?.trim().toUpperCase() !== 'FAST30') throw new Error('Для просмотра этого сценария введите FAST30.');
    state = 'active';
    const active = isActive(account.subscription);
    account = {
      ...account,
      subscription: {
        devices: active ? account.subscription.devices : 3,
        expires: new Date(Math.max(active ? Date.parse(account.subscription.expires) : 0, Date.now() + 30 * day)).toISOString(),
      },
    };
    const url = new URL(location.href);
    url.searchParams.set('state', state);
    history.replaceState(history.state, '', url);
    return account;
  }
  throw new Error('Для этого действия нужен подключённый сервис.');
}
