// This module replaces the network account adapter only in the static build.
import { installMenu } from './scenarios.js';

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
export const scenarios = {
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
    account = model();
    const url = new URL(location.href);
    url.searchParams.set('state', state);
    history.replaceState(history.state, '', url);
    return account;
  }
  throw new Error('Для этого действия нужен подключённый сервис.');
}
