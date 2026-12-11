import { froxy } from './brand.js?v=901f551c279e';
import { cardFields } from './billing.js?v=901f551c279e';

// Payment method examples belong only to the current prototype session.
const labels = { card: 'Карта', sbp: 'СБП', crypto: 'Crypto' };
const exampleCard = froxy && new URLSearchParams(location.search).get('state') === 'active'
  ? { kind: 'card', label: '2121' } : null;
const saved = exampleCard ? [exampleCard] : [];
let selectedKind = 'card';
let primary = exampleCard;
let renew = Boolean(exampleCard);
let returnFromAdd = false;

export function getPreferredMethod() { return primary?.kind; }

function node(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  return el;
}

function button(className, label, action) {
  const control = node('button', className);
  control.type = 'button';
  control.append(node('span', 'billing-display', label));
  control.onclick = action;
  return control;
}

function kindTabs(onSelect) {
  const group = node('div', 'billing-tabs glass');
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', 'Тип способа оплаты');
  group.dataset.active = selectedKind;
  for (const [kind, label] of Object.entries(labels)) {
    const choice = button('', label, () => { selectedKind = kind; onSelect(); });
    choice.setAttribute('aria-pressed', String(kind === selectedKind));
    group.append(choice);
  }
  return group;
}

export function renderPaymentCards(body, kind, ctx) {
  const redraw = () => { body.replaceChildren(); renderPaymentCards(body, kind, ctx); };
  const add = button('billing-add billing-btn glass', 'Добавить новый', () => {
    selectedKind = kind;
    returnFromAdd = true;
    ctx.go('add-method');
  });
  add.append(node('span', 'billing-plus', '+'));
  body.append(add);
  const matching = saved.filter(item => !kind || item.kind === kind);
  if (!matching.length) return;
  const list = node('div', 'billing-method-list');
  list.dataset.multiple = String(matching.length > 1);
  for (const item of matching) {
    const card = node('button', 'billing-method glass');
    card.type = 'button';
    card.setAttribute('aria-pressed', String(primary === item));
    const label = node('span', 'payment-label', item.label);
    label.dataset.method = item.kind;
    card.append(node('strong', item.kind === 'card' ? 'payment-mir' : '', item.kind === 'card' ? 'МИР' : labels[item.kind]),
      node('i', 'billing-dot'), label);
    card.onclick = () => { primary = item; redraw(); };
    list.append(card);
  }
  body.append(list);
}

export function mountPreviewMethods(container, route, ctx) {
  const adding = route === 'add-method';
  const screen = node('section', 'billing-screen billing-' + route);
  screen.innerHTML = '<header class="billing-heading"><h1 class="billing-title"><span>Способы</span> <span>оплаты</span></h1><p>Настройте способы оплаты</p></header>';
  const body = node('section', 'billing-body billing-method-content');
  const footer = node('footer', 'billing-footer');
  const redraw = () => mountPreviewMethods(container, route, ctx);
  if (!froxy && (adding || saved.length)) body.append(kindTabs(redraw));

  if (adding) {
    selectedKind ||= 'card';
    const field = node('div', 'billing-field glass');
    if (froxy && selectedKind === 'card') field.innerHTML = cardFields;
    else field.append(node('strong', 'billing-display', labels[selectedKind]), node('p', '', 'В макет будет добавлен пример. Ввод реквизитов не требуется.'));
    body.append(field);
    footer.append(button('billing-btn billing-light light-button', froxy && selectedKind === 'card' ? 'Привязать карту' : 'Добавить способ', () => {
      const count = saved.filter(item => item.kind === selectedKind).length + 1;
      const label = froxy && selectedKind === 'card' ? String(2120 + count) : labels[selectedKind] + ' ' + String(count).padStart(2, '0');
      const item = { kind: selectedKind, label };
      saved.push(item);
      primary = item;
      if (returnFromAdd) { returnFromAdd = false; ctx.back(); }
      else ctx.replace('methods');
      ctx.toast('Способ добавлен в макет');
    }));
  } else {
    const empty = node('div', 'billing-empty glass');
    empty.append(node('strong', 'billing-display', 'Пока нет способов оплаты'));
    if (!saved.length) body.append(empty);
    const add = button('billing-add billing-btn glass', 'Добавить новый', () => {
      returnFromAdd = true;
      ctx.go('add-method');
    });
    const plus = node('span', 'billing-plus', '+');
    plus.setAttribute('aria-hidden', 'true');
    add.append(plus);
    if (froxy) renderPaymentCards(body, null, ctx);
    else body.append(add);
    if (!froxy && saved.length) {
      const matching = saved.filter(item => item.kind === selectedKind);
      const list = node('div', 'billing-method-list');
      list.dataset.multiple = String(matching.length > 1);
      for (const item of matching) {
        const card = node('button', 'billing-method glass');
        card.type = 'button';
        card.append(node('strong', '', labels[item.kind]), node('i', 'billing-dot'), node('span', '', item.label));
        card.setAttribute('aria-pressed', String(primary === item));
        card.onclick = () => { primary = item; redraw(); };
        list.append(card);
      }
      body.append(matching.length ? list : empty);
    }
    const auto = button('billing-btn billing-light light-button', 'Автопродление', () => {
      if (!primary) { ctx.toast('Сначала добавьте способ оплаты'); return; }
      renew = !renew;
      auto.setAttribute('aria-checked', String(renew));
      ctx.toast(renew ? 'Автопродление включено в макете' : 'Автопродление выключено');
    });
    auto.setAttribute('role', 'switch');
    auto.setAttribute('aria-checked', String(renew));
    auto.append(node('span', 'billing-switch'));
    footer.append(auto);
  }
  screen.append(body, footer);
  container.replaceChildren(screen);
}
