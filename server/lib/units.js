import { AppError } from './errors.js';

// Only these conversions exist: 1 kg = 1000 g, 1 L = 1000 ml.
const SUB_UNIT = { kg: 'g', L: 'ml' };
const COUNTED = ['pcs', 'bottle', 'packet'];

export function checkWhole(unit, qtyMilli) {
  if (COUNTED.includes(unit) && qtyMilli % 1000 !== 0) {
    throw new AppError(400, `Quantity for items counted in ${unit} must be a whole number`);
  }
}

/**
 * What the cashier typed -> the item's own unit (thousandths).
 * Rice is in kg, cashier types 250 g -> { unit: 'g', baseMilli: 250 } (= 0.250 kg)
 */
export function toBase(itemUnit, enteredUnit, enteredMilli) {
  const unit = enteredUnit ?? itemUnit;
  let baseMilli;
  if (unit === itemUnit) baseMilli = enteredMilli;
  else if (SUB_UNIT[itemUnit] === unit) baseMilli = Math.round(enteredMilli / 1000);
  else throw new AppError(400, `An item counted in ${itemUnit} cannot be sold in ${unit}`);
  checkWhole(itemUnit, baseMilli);
  if (baseMilli <= 0) throw new AppError(400, 'Quantity is too small');
  return { unit, baseMilli };
}
