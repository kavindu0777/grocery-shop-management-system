import { AppError } from '../lib/errors.js';
import { toMilli } from '../lib/money.js';

// kg items can be sold in kg or g, L items in L or ml. Other units have no choice.
const ALLOWED = { kg: ['kg', 'g'], L: ['L', 'ml'], pcs: ['pcs'], bottle: ['bottle'], packet: ['packet'] };
const COUNTED = ['pcs', 'bottle', 'packet'];

export function checkWhole(unit, qtyMilli) {
  if (COUNTED.includes(unit) && qtyMilli % 1000 !== 0) {
    throw new AppError(400, `Quantity for items counted in ${unit} must be a whole number`);
  }
}

/**
 * api.md section 9: validates the unit for the item and converts g -> kg, ml -> L.
 * Rice (kg), 250 g -> { unit: 'g', enteredMilli: 250000, baseMilli: 250 }  (= 0.25 kg)
 */
export function toBaseQuantity(item, quantity, unit) {
  const u = unit ?? item.unit;
  if (!ALLOWED[item.unit].includes(u)) {
    throw new AppError(400, `${item.name} is sold in ${ALLOWED[item.unit].join(' or ')}, not ${u}`);
  }
  const enteredMilli = toMilli(quantity);
  const baseMilli = u === 'g' || u === 'ml' ? Math.round(enteredMilli / 1000) : enteredMilli;
  checkWhole(item.unit, baseMilli);
  if (baseMilli <= 0) throw new AppError(400, 'Quantity is too small');
  return { unit: u, enteredMilli, baseMilli };
}
