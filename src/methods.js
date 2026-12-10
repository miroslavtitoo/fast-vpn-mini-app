// Payment method examples belong only to the current prototype session.
const labels = { card: 'Карта', sbp: 'СБП', crypto: 'Crypto' };
const saved = [];
let selectedKind = 'card';
let primary;
let renew = false;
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

export function mountPreviewMethods(container, route, ctx) {
  const adding = route === 'add-method';
  const screen = node('section', 'billing-screen billing-' + route);
  screen.innerHTML = '<header class="billing-heading"><h1 class="billing-title"><span>Способы</span> <span>оплаты</span></h1><p>Настройте способы оплаты</p></header>';
  const body = node('section', 'billing-body billing-method-content');
  const footer = node('footer', 'billing-footer');
  const redraw = () => mountPreviewMethods(container, route, ctx);
  if (adding || saved.length) body.append(kindTabs(redraw));

  if (adding) {
    const field = node('div', 'billing-field glass');
    field.append(node('strong', 'billing-display', labels[selectedKind]), node('p', '', 'В макет будет добавлен пример. Ввод реквизитов не требуется.'));
    body.append(field);
    footer.append(button('billing-btn billing-light light-button', 'Добавить способ', () => {
      const count = saved.filter(item => item.kind === selectedKind).length + 1;
      const item = { kind: selectedKind, label: labels[selectedKind] + ' ' + String(count).padStart(2, '0') };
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
    body.append(add);
    if (saved.length) {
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
