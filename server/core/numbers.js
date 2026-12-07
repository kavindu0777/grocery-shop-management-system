// Auto numbers SUP-007, ITM-011, CUS-005, INV-006, BILL-006 from number_sequences.
// MUST be called inside the same transaction as the INSERT that uses it:
// FOR UPDATE makes a second cashier wait, so two bills never get the same number,
// and if the save fails the number is rolled back too (no gaps).
export async function nextNumber(conn, name) {
  const [[seq]] = await conn.query(
    'SELECT prefix, last_number, pad_length FROM number_sequences WHERE name = ? FOR UPDATE',
    [name],
  );
  if (!seq) throw new Error(`number_sequences row '${name}' is missing - run schema.sql`);
  const next = seq.last_number + 1;
  await conn.query('UPDATE number_sequences SET last_number = ? WHERE name = ?', [next, name]);
  return `${seq.prefix}${String(next).padStart(seq.pad_length, '0')}`;
}

/** Preview only (Add New Purchase / New Sale screens). The real number is given on save. */
export async function peekNumber(db, name) {
  const [[seq]] = await db.query('SELECT prefix, last_number, pad_length FROM number_sequences WHERE name = ?', [name]);
  return `${seq.prefix}${String(seq.last_number + 1).padStart(seq.pad_length, '0')}`;
}
