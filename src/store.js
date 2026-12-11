// This module replaces the network account adapter only in the static build.
import { installMenu } from './scenarios.js?v=901f551c279e';
import { previewScope } from './telegram.js?v=901f551c279e';
import { plans, planPrice } from '../src/pricing.js?v=901f551c279e';
import { froxy, brandName } from './brand.js?v=901f551c279e';
export { getPreferredMethod, mountPreviewMethods, renderPaymentCards } from './methods.js?v=901f551c279e';

const day = 86400000;
const initial = new URLSearchParams(location.search);
const preset = ['active', 'expiring', 'inactive'].includes(initial.get('state')) ? initial.get('state') : null;
let storageKey = !preset && previewScope ? brandName.toLowerCase() + '-vpn:pages:v1:' + previewScope : null;
const profile = Object.freeze(froxy ? { id: 3246436, name: 'Александр', photo: './assets/froxy/avatar.webp' } : { id: 10001, name: 'Пользователь', photo: null });
const emptyAccount = { user: profile, subscription: null, subscriptionUrl: null, payments: [] };
function model() {
  const days = preset === 'active' ? 30 : preset === 'expiring' ? 3 : 0;
  const sample = froxy && preset === 'active' ? {
    referral: { count: 22, balance: 1399 },
    payments: ['card', 'sbp', 'crypto'].map((method, index) => ({
      id: 'example-' + method, method, kind: 'preview', months: index ? 1 : 6,
      devices: 3, amount: index ? 299 : 1299, methodLabel: ['2121', 'СБП Альфа-банк', 'Tsad...nj3y'][index],
      createdAt: index ? '2026-03-22T12:00:00Z' : '2026-04-22T12:00:00Z',
    })),
  } : {};
  return { ...emptyAccount, ...sample, subscription: days ? { devices: 3, expires: new Date(Date.now() + days * day).toISOString() } : null };
}
let account = model();
let openAccount;
export function isActive(subscription, now = Date.now()) {
  return Boolean(subscription && Date.parse(subscription.expires) > now);
}
function restore() {
  if (!storageKey) return account;
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    const sub = saved?.subscription;
    if (Number.isFinite(Date.parse(sub?.expires)) && Number.isInteger(sub.devices) && sub.devices >= 1 && sub.devices <= 10 && Array.isArray(saved.payments)) {
      account = { ...emptyAccount, subscription: { expires: sub.expires, devices: sub.devices },
        payments: saved.payments.filter(p => p?.kind === 'preview' && typeof p.id === 'string' &&
          Number.isFinite(Date.parse(p.createdAt)) && Number.isSafeInteger(p.amount) && Number.isInteger(p.devices) &&
          plans.some(plan => plan.months === p.months) && ['card', 'sbp', 'crypto'].includes(p.method)) };
    }
  } catch { /* Storage is optional in private WebViews. */ }
  return account;
}

function updateSaved(change) {
  const run = () => {
    restore();
    const updated = change();
    if (storageKey) {
      try { localStorage.setItem(storageKey, JSON.stringify({ subscription: updated.subscription, payments: updated.payments })); }
      catch { storageKey = null; /* Keep subsequent changes in this session. */ }
    }
    return updated;
  };
  const locks = globalThis.window?.navigator?.locks;
  return storageKey && locks ? locks.request(storageKey, run) : run();
}

function addCalendarMonths(start, months) {
  const end = new Date(start);
  const anchorDay = end.getUTCDate();
  end.setUTCMonth(end.getUTCMonth() + months + 1, 0);
  end.setUTCDate(Math.min(anchorDay, end.getUTCDate()));
  return end.toISOString();
}

function checkout(selection) {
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
  return account;
}

export const scenarios = {
  async spendReferral() {
    const cost = plans[0].amount;
    if (!froxy || preset !== 'active' || !(account.referral?.balance >= cost)) throw new Error('Недостаточно начислений.');
    const start = isActive(account.subscription) ? Date.parse(account.subscription.expires) : Date.now();
    account = { ...account, referral: { ...account.referral, balance: account.referral.balance - cost },
      subscription: { devices: account.subscription?.devices ?? 3, expires: addCalendarMonths(start, 1) } };
    return account;
  },
  async checkout(selection) { return updateSaved(() => checkout(selection)); },
  start(actions) {
    openAccount = actions.openAccount;
    restore();
    if (initial.get('controls') !== '0') installMenu(() => !isActive(account.subscription) ? 'inactive' :
      Date.parse(account.subscription.expires) <= Date.now() + 7 * day ? 'expiring' : 'active');
    const page = initial.get('page');
    if (froxy && (page === 'welcome' || (!page && !preset))) actions.showSignIn('', account.subscription);
    else openAccount(account);
  },
  enter() {
    return openAccount(restore());
  },
};
export async function api(path, body) {
  if (path === 'account') return restore();
  if (path === 'redeem') {
    if (body?.code?.trim().toUpperCase() !== brandName + '30') throw new Error('Для просмотра этого сценария введите ' + brandName + '30.');
    return updateSaved(() => {
      const active = isActive(account.subscription);
      account = {
        ...account,
        subscription: {
          devices: active ? account.subscription.devices : 3,
          expires: new Date(Math.max(active ? Date.parse(account.subscription.expires) : 0, Date.now() + 30 * day)).toISOString(),
        },
      };
      return account;
    });
  }
  throw new Error('Для этого действия нужен подключённый сервис.');
}
