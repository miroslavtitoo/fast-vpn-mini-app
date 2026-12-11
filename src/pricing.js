import { froxy } from './brand.js?v=901f551c279e';
// Prices are in rubles. The listed subscription includes up to three devices.
export const plans = [
  { months: 1, amount: froxy ? 299 : 499 },
  { months: 3, amount: 759 },
  { months: 6, amount: 1399 },
  { months: 12, amount: 2599 },
];

export const formatNumber = new Intl.NumberFormat('ru-RU');

export function monthsLabel(months) {
  return months === 1 ? '1 месяц' : months === 3 ? '3 месяца' : months + ' месяцев';
}

export function devicesLabel(count) {
  return count + (count === 1 ? ' устройство' : count < 5 ? ' устройства' : ' устройств');
}

export function planPrice(plan, devices) {
  return plan.amount + Math.max(0, devices - 3) * 99 * plan.months;
}
