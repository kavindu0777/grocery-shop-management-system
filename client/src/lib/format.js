// Display helpers. The server sends plain numbers; format only when showing them.
export const money = (n) =>
  `Rs. ${Number(n ?? 0).toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const qty = (n, unit) =>
  `${Number(n ?? 0).toLocaleString('en-LK', { maximumFractionDigits: 3 })}${unit ? ` ${unit}` : ''}`;

export const todayISO = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Colombo' }).format(new Date());
