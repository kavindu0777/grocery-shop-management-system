import { AppError } from './errors.js';

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** Today in Sri Lanka as 'YYYY-MM-DD' (UTC would be 5h30 behind). */
export function todayColombo() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Colombo' }).format(new Date());
}

export function addDays(date, n) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/**
 * ?from=&to= (default today). Also returns toNext = the day after "to",
 * because sales.sale_date is a DATETIME:  sale_date >= from AND sale_date < toNext
 * (this keeps the index usable, unlike DATE(sale_date) BETWEEN ...)
 */
export function readDateRange(query) {
  const from = query.from ?? todayColombo();
  const to = query.to ?? from;
  if (!ISO.test(from) || !ISO.test(to)) throw new AppError(400, 'Dates must be YYYY-MM-DD');
  if (from > to) throw new AppError(400, '"from" date must be before "to" date');
  return { from, to, toNext: addDays(to, 1) };
}

export function eachDay(from, to) {
  const days = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
  return days;
}
