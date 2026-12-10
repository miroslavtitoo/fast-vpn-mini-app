// This module replaces the network account adapter only in the static build.
import { installMenu } from './scenarios.js?v=ca39f8ea68ed';
import { previewScope } from './telegram.js?v=ca39f8ea68ed';
import { plans, planPrice } from '../src/pricing.js?v=ca39f8ea68ed';
export { getPreferredMethod, mountPreviewMethods } from './methods.js?v=ca39f8ea68ed';

const day = 86400000;
const initial = new URLSearchParams(location.search);
const preset = ['active', 'expiring', 'inactive'].includes(initial.get('state')) ? initial.get('state') : null;
let storageKey = !preset && previewScope ? 'fast-vpn:pages:v1:' + previewScope : null;
const profile = Object.freeze({ id: 10001, name: 'Пользователь', photo: null });
const emptyAccount = { user: profile, subscription: null, subscriptionUrl: null, payments: [] };
function model() {
  const days = preset === 'active' ? 30 : preset === 'expiring' ? 3 : 0;
  return { ...emptyAccount, subscription: days ? { devices: 3, expires: new Date(Date.now() + days * day).toISOString() } : null };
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
  async checkout(selection) { return updateSaved(() => checkout(selection)); },
  start(actions) {
    openAccount = actions.openAccount;
    restore();
    if (initial.get('controls') !== '0') installMenu(() => !isActive(account.subscription) ? 'inactive' :
      Date.parse(account.subscription.expires) <= Date.now() + 7 * day ? 'expiring' : 'active');
    const page = initial.get('page');
    if (page === 'welcome' || (!page && !preset)) actions.showSignIn('', account.subscription);
    else openAccount(account);
  },
  enter() {
    return openAccount(restore());
  },
};
export async function api(path, body) {
  if (path === 'account') return restore();
  if (path === 'redeem') {
    if (body?.code?.trim().toUpperCase() !== 'FAST30') throw new Error('Для просмотра этого сценария введите FAST30.');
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
