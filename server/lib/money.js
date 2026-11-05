// Do the maths in whole numbers: cents for money, thousandths for quantity.
// (0.1 + 0.2 !== 0.3 in JavaScript, but 10 + 20 === 30.)
export const toCents = (v) => Math.round(Number(v) * 100);
export const toMilli = (v) => Math.round(Number(v) * 1000);
export const fromCents = (c) => c / 100;    // -> JSON number, e.g. 1250.5
export const fromMilli = (m) => m / 1000;   // -> JSON number, e.g. 0.25
export const centsToStr = (c) => (c / 100).toFixed(2);   // for SQL params
export const milliToStr = (m) => (m / 1000).toFixed(3);  // for SQL params
/** price (cents per unit) x quantity (thousandths of a unit) -> cents, rounded */
export const lineTotalCents = (priceCents, qtyMilli) => Math.round((priceCents * qtyMilli) / 1000);
