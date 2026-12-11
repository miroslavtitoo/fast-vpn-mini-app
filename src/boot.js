import { initTelegram } from './telegram.js?v=901f551c279e';
document.documentElement.dataset.preview = '';
initTelegram();
// Keep only controls that belong to this prototype in its navigation URLs.
const input = new URLSearchParams(location.search);
const clean = new URL(location.pathname, location.origin);
for (const key of ['page', 'state', 'controls']) {
  const value = input.get(key);
  if (value) clean.searchParams.set(key, value);
}
history.replaceState(history.state, '', clean);
await import('./app.js?v=901f551c279e');
