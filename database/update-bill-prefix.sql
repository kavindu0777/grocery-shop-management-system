-- One-time update: bill numbers S-001 -> BILL-001
-- Only needed for a database created BEFORE this change.
-- (npm run db:reset already gives the new format, so test databases
--  can simply be reset instead.)
--
-- Run in MySQL Workbench / phpMyAdmin on the nandasiri_store database.

START TRANSACTION;

-- new bills will be numbered BILL-...
UPDATE number_sequences SET prefix = 'BILL-' WHERE name = 'S';

-- rename the bills that already exist: S-007 -> BILL-007
UPDATE sales
SET bill_no = CONCAT('BILL-', SUBSTRING(bill_no, 3))
WHERE bill_no LIKE 'S-%';

COMMIT;
