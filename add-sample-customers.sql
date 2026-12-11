-- =====================================================================
-- Adds sample customers to an EXISTING database. Safe to run again:
--   * deletes nothing, changes no bills, purchases or stock
--   * skips any customer whose phone number is already saved
--   * gives new customers the next free code (CUS-005, CUS-006, ...)
--     and moves the CUS counter on, so "Add New Customer" keeps working
--
-- Run (Command Prompt, from the project folder):
--   mysql -u root -p nandasiri_store < database/add-sample-customers.sql
-- or open it in MySQL Workbench and press the lightning button.
-- =====================================================================

-- start numbering after the highest code already used
SET @n = GREATEST(
  (SELECT last_number FROM number_sequences WHERE name = 'CUS'),
  (SELECT COALESCE(MAX(CAST(SUBSTRING(code, 5) AS UNSIGNED)), 0) FROM customers)
);

INSERT INTO customers (code, name, phone, address)
SELECT CONCAT('CUS-', LPAD(@n := @n + 1, 3, '0')), t.name, t.phone, t.address
FROM (
  SELECT 1 AS ord, 'Kamal Perera'      AS name, '0771112233' AS phone, 'No 12, Main Street, Kandy'       AS address UNION ALL
  SELECT 2, 'Nimal Fernando',      '0712223344', 'No 5, Temple Road, Matale'        UNION ALL
  SELECT 3, 'Ishara Silva',        '0753334455', 'No 8, Lake Road, Kandy'           UNION ALL
  SELECT 4, 'Sunil Jayasinghe',    '0764445566', 'No 21, Hill Street, Peradeniya'   UNION ALL
  SELECT 5, 'Chamari Wijesinghe',  '0775556677', 'No 3, School Lane, Katugastota'   UNION ALL
  SELECT 6, 'Ruwan Bandara',       '0716667788', 'No 44, Peradeniya Road, Kandy'    UNION ALL
  SELECT 7, 'Dilani Rathnayake',   '0757778899', 'No 17, Station Road, Gampola'     UNION ALL
  SELECT 8, 'Asanka Gunawardena',  '0768889900', 'No 9, Market Street, Matale'
) AS t
WHERE NOT EXISTS (SELECT 1 FROM customers c WHERE c.phone = t.phone)
ORDER BY t.ord;

-- keep the automatic numbering in step with the codes just used
UPDATE number_sequences
SET last_number = (SELECT COALESCE(MAX(CAST(SUBSTRING(code, 5) AS UNSIGNED)), 0) FROM customers)
WHERE name = 'CUS';

SELECT code, name, phone FROM customers ORDER BY code;
