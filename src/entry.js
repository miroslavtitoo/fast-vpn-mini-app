import { config } from './config.js?v=123ada56cc6f';

const consentKey = user => 'fast-vpn:terms:v2:' + user.id;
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

export function renderEntry(view, { loading = false, onLogin, onGuest, message = '' } = {}) {
  const screen = document.createElement('section');
  screen.className = 'entry-screen';
  screen.innerHTML = '<header><img class="brand-mark" src="./assets/fast.svg" width="286" height="56" alt="FAST"><h1>Вход в профиль</h1><p class="entry-intro"></p></header>';
  const intro = screen.querySelector('.entry-intro');
  intro.textContent = loading ? 'Загрузка…' : 'Подписка и подключение в вашем Telegram.';
  if (!loading) {
    const form = document.createElement('form');
    form.className = 'entry-form';
    form.innerHTML = '<button id="entry-submit" class="entry-submit light-button" type="submit" disabled>Войти с помощью Telegram</button><div class="entry-agreement"><input type="checkbox" id="entry-consent" required><div><label for="entry-consent">Я принимаю </label><span class="entry-terms-link"></span></div></div><p class="entry-feedback" role="status"></p><button class="entry-guest" id="entry-guest" type="button">Продолжить без входа</button>';
    const terms = document.createElement('a');
    terms.href = config.offerUrl;
    terms.target = '_blank';
    terms.rel = 'noopener noreferrer';
    terms.textContent = 'условия оферты';
    form.querySelector('.entry-terms-link').append(terms);
    const consent = form.querySelector('input');
    const submit = form.querySelector('[type=submit]');
    const guest = form.querySelector('#entry-guest');
    const feedback = form.querySelector('.entry-feedback');
    feedback.textContent = message;
    consent.setAttribute('aria-label', 'Я принимаю ' + terms.textContent);
    consent.onchange = () => { submit.disabled = !consent.checked; };
    let pending = false;
    form.onsubmit = async event => {
      event.preventDefault();
      if (!consent.checked || pending) return;
      pending = true;
      consent.disabled = submit.disabled = guest.disabled = true;
      feedback.textContent = '';
      try { await onLogin(); }
      catch (error) { feedback.textContent = error.message; }
      finally {
        pending = false;
        consent.disabled = guest.disabled = false;
        submit.disabled = !consent.checked;
      }
    };
    guest.hidden = !onGuest;
    if (onGuest) guest.onclick = onGuest;
    screen.append(form);
  }
  view.replaceChildren(screen);
  view.dataset.route = 'welcome';
}

