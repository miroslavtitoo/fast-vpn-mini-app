import { brandLogo, brandName, froxy } from './brand.js?v=901f551c279e';
import { config } from './config.js?v=901f551c279e';

const consentKey = user => brandName.toLowerCase() + '-vpn:terms:v2:' + user.id;
const edition = () => config.offerVersion + '|' + config.offerUrl;

export function hasConsent(user) {
  for (const storage of ['localStorage', 'sessionStorage']) {
    try {
      const entry = JSON.parse(window[storage].getItem(consentKey(user)));
      if (entry?.version === edition() && Number.isFinite(Date.parse(entry.acceptedAt))) return true;
    } catch { /* Storage is optional. Server login is always required. */ }
  }
  return false;
}

export function acceptTerms(user) {
  const record = JSON.stringify({ version: edition(), acceptedAt: new Date().toISOString() });
  for (const storage of ['localStorage', 'sessionStorage']) {
    try { window[storage].setItem(consentKey(user), record); return; } catch { /* Try the session store. */ }
  }
}

export function renderEntry(view, { loading = false, onLogin, message = '' } = {}) {
  const screen = document.createElement('section');
  screen.className = 'entry-screen';
  if (!froxy) {
    screen.classList.add('launch-screen');
    const status = document.createElement('p');
    status.setAttribute('role', 'status');
    status.textContent = loading ? 'Открываем FAST…' : (message || 'Откройте FAST через Telegram.');
    screen.append(status);
    if (!loading) {
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'entry-submit light-button';
      retry.textContent = message ? 'Повторить' : 'Открыть в Telegram';
      retry.onclick = async () => {
        retry.disabled = true;
        try { await onLogin(); } catch (error) { status.textContent = error.message; }
        finally { retry.disabled = false; }
      };
      screen.append(retry);
    }
    view.replaceChildren(screen);
    view.dataset.route = loading ? 'loading' : 'launch-help';
    return;
  }
  screen.innerHTML = `<header><img class="brand-mark" src="${brandLogo}" alt="${brandName} VPN"><h1>Вход в профиль</h1><p class="entry-intro"></p></header>`;
  const intro = screen.querySelector('.entry-intro');
  intro.textContent = loading ? 'Загрузка…' : 'Подписка и подключение в вашем Telegram.';
  if (!loading) {
    const form = document.createElement('form');
    form.className = 'entry-form';
    form.innerHTML = '<button id="entry-submit" class="entry-submit light-button" type="submit" disabled>Войти с помощью Telegram</button><div class="entry-agreement"><input type="checkbox" id="entry-consent" required><div><label for="entry-consent">Я принимаю </label><span class="entry-terms-link"></span></div></div><p class="entry-feedback" role="status"></p>';
    const terms = document.createElement('a');
    terms.href = config.offerUrl;
    terms.target = '_blank';
    terms.rel = 'noopener noreferrer';
    terms.textContent = 'условия оферты';
    form.querySelector('.entry-terms-link').append(terms);
    const consent = form.querySelector('input');
    const submit = form.querySelector('[type=submit]');
    const feedback = form.querySelector('.entry-feedback');
    feedback.textContent = message;
    consent.setAttribute('aria-label', 'Я принимаю ' + terms.textContent);
    consent.onchange = () => { submit.disabled = !consent.checked; };
    let pending = false;
    form.onsubmit = async event => {
      event.preventDefault();
      if (!consent.checked || pending) return;
      pending = true;
      consent.disabled = submit.disabled = true;
      feedback.textContent = '';
      try { await onLogin(); }
      catch (error) { feedback.textContent = error.message; }
      finally {
        pending = false;
        consent.disabled = false;
        submit.disabled = !consent.checked;
      }
    };
    screen.append(form);
  }
  view.replaceChildren(screen);
  view.dataset.route = 'welcome';
}

