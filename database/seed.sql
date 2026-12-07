-- =====================================================================
-- Nandasiri Stores - database/seed.sql
-- TEST DATA ONLY. Never load this on the shop's real database.
--
-- Run right after schema.sql (schema.sql wipes and recreates everything,
-- so to reset your test data just run schema.sql and then this file):
--   mysql -u root -p nandasiri_store < database/schema.sql
--   mysql -u root -p nandasiri_store < database/seed.sql
--
-- Login for testing:   username: owner    password: admin123
--
-- The data is built so every rule in the UI document can be tested:
--   * partly paid / fully paid / unpaid purchases
--   * a credit sale paid in part, an unpaid credit sale, a fully paid one
--   * a sale in grams (250 g of a kg item) and in ml (500 ml of a L item)
--   * an item with NEGATIVE stock (Milk Powder: sold, purchase not entered)
--   * a LOW STOCK item (Tea loose)
--   * a cancelled bill (BILL-005) that must be ignored everywhere
--   * packed and loose versions of the same product (two items)
--   * a customer with no purchases (CUS-004 -> balance 0.00, last purchase empty)
-- =====================================================================

SET NAMES utf8mb4;

-- ---------------------------------------------------------------------
-- user  (password 'admin123' stored as a bcrypt hash)
-- ---------------------------------------------------------------------
INSERT INTO users (id, username, password_hash, full_name) VALUES
  (1, 'owner', '$2b$10$zNoHaUFE5QbeSnu/.wAbk.W2lr7pXppjSvf2ZlQ9/DzesREeUaYpe', 'Owner');

-- ---------------------------------------------------------------------
-- suppliers
-- ---------------------------------------------------------------------
INSERT INTO suppliers (id, code, name, contact_person, phone) VALUES
  (1, 'SUP-001', 'Lanka Distributors', 'Mr. Perera',     '0771234567'),
  (2, 'SUP-002', 'Prima Lanka',        'Ms. Fernando',   '0712345678'),
  (3, 'SUP-003', 'Fortune Lanka',      'Mr. Silva',      '0753456789'),
  (4, 'SUP-004', 'Zesta Lanka',        'Mr. Jayawardena','0764567890'),
  (5, 'SUP-005', 'Munchee Lanka',      'Ms. Dias',       '0725678901'),
  (6, 'SUP-006', 'Anchor Lanka',       'Mr. Rathnayake', '0786789012');

-- ---------------------------------------------------------------------
-- items  (stock_qty is filled in at the bottom from stock_movements)
-- ---------------------------------------------------------------------
INSERT INTO items (id, code, name, supplier_id, unit, buying_price, selling_price, stock_qty, low_stock_alert) VALUES
  ( 1, 'ITM-001', 'Rice (Lanka)',             1, 'kg',     240.00,  280.00, 0, 50),
  ( 2, 'ITM-002', 'Dhal (Lanka)',             1, 'kg',     320.00,  360.00, 0, 30),
  ( 3, 'ITM-003', 'Sugar (Prima)',            2, 'kg',     230.00,  280.00, 0, 40),
  ( 4, 'ITM-004', 'Noodles (Prima) 80g',          2, 'pcs',     70.00,   90.00, 0, 50),
  ( 5, 'ITM-005', 'Cooking Oil (Fortune) 1L',    3, 'bottle', 440.00,  480.00, 0, 20),
  ( 6, 'ITM-006', 'Coconut Oil (Lanka)',      1, 'L',      600.00,  700.00, 0, 10),
  ( 7, 'ITM-007', 'Tea (Zesta) 100g packet',  4, 'packet', 600.00,  700.00, 0, 20),
  ( 8, 'ITM-008', 'Tea (Zesta) loose',        4, 'kg',    5200.00, 6000.00, 0, 12),
  ( 9, 'ITM-009', 'Biscuits (Munchee) 100g',       5, 'packet',  85.00,  110.00, 0, 30),
  (10, 'ITM-010', 'Milk Powder (Anchor) 400g',     6, 'packet', 950.00, 1100.00, 0, 10);

-- ---------------------------------------------------------------------
-- customers
-- ---------------------------------------------------------------------
INSERT INTO customers (id, code, name, phone, address) VALUES
  (1, 'CUS-001', 'Kamal Perera',       '0771112233', 'No 12, Main Street, Kandy'),
  (2, 'CUS-002', 'Nimal Fernando',     '0712223344', 'No 5, Temple Road, Matale'),
  (3, 'CUS-003', 'Ishara Silva',       '0753334455', 'No 8, Lake Road, Kandy'),
  (4, 'CUS-004', 'Sunil Jayasinghe',   '0764445566', 'No 21, Hill Street, Peradeniya');

-- ---------------------------------------------------------------------
-- purchases (stock IN)
-- ---------------------------------------------------------------------
INSERT INTO purchases (id, invoice_no, supplier_id, purchase_date, total_amount, notes) VALUES
  (1, 'INV-001', 1, '2026-10-01', 104000.00, 'Monthly stock'),   -- Partially Paid (80,000 paid)
  (2, 'INV-002', 2, '2026-10-05',  55500.00, NULL),              -- Paid
  (3, 'INV-003', 4, '2026-10-10', 112000.00, 'Tea order'),       -- Not Paid
  (4, 'INV-004', 3, '2026-10-12',  26400.00, NULL),              -- Partially Paid (10,000 paid)
  (5, 'INV-005', 5, '2026-10-12',  17000.00, NULL);              -- Paid

INSERT INTO purchase_items (purchase_id, item_id, quantity, unit_price, line_total) VALUES
  (1, 1, 200.000,  240.00,  48000.00),   -- Rice
  (1, 2, 100.000,  320.00,  32000.00),   -- Dhal
  (1, 6,  40.000,  600.00,  24000.00),   -- Coconut Oil
  (2, 3, 150.000,  230.00,  34500.00),   -- Sugar
  (2, 4, 300.000,   70.00,  21000.00),   -- Noodles
  (3, 7, 100.000,  600.00,  60000.00),   -- Tea packets
  (3, 8,  10.000, 5200.00,  52000.00),   -- Tea loose
  (4, 5,  60.000,  440.00,  26400.00),   -- Cooking Oil
  (5, 9, 200.000,   85.00,  17000.00);   -- Biscuits

INSERT INTO supplier_payments (purchase_id, amount, payment_date) VALUES
  (1, 60000.00, '2026-10-01'),
  (1, 20000.00, '2026-10-15'),
  (2, 55500.00, '2026-10-05'),
  (4, 10000.00, '2026-10-12'),
  (5, 17000.00, '2026-10-12');

-- ---------------------------------------------------------------------
-- sales (stock OUT)   cost_price = item buying price at the time of sale
-- ---------------------------------------------------------------------
INSERT INTO sales (id, bill_no, customer_id, sale_date, total_amount, amount_paid, status) VALUES
  (1, 'BILL-001', NULL, '2026-10-20 09:15:00',  840.00,  840.00, 'active'),     -- walk-in, paid in full
  (2, 'BILL-002', 1,    '2026-10-21 10:30:00',  910.00,  400.00, 'active'),     -- credit, 510 left
  (3, 'BILL-003', 2,    '2026-10-22 11:00:00', 5600.00,    0.00, 'active'),     -- credit, nothing paid
  (4, 'BILL-004', 3,    '2026-10-22 12:00:00',  900.00,  900.00, 'active'),     -- credit customer, paid in full
  (5, 'BILL-005', NULL, '2026-10-23 14:00:00', 1400.00, 1400.00, 'cancelled');  -- cancelled bill

INSERT INTO sale_items (sale_id, item_id, quantity_entered, unit_entered, quantity_base, unit_price, cost_price, line_total) VALUES
  -- BILL-001
  (1,  1,   2.000, 'kg',     2.000,  280.00,  240.00,  560.00),
  (1,  3,   1.000, 'kg',     1.000,  280.00,  230.00,  280.00),
  -- BILL-002  (250 g of Rice = 0.250 kg)
  (2,  1, 250.000, 'g',      0.250,  280.00,  240.00,   70.00),
  (2,  2,   1.000, 'kg',     1.000,  360.00,  320.00,  360.00),
  (2,  5,   1.000, 'bottle', 1.000,  480.00,  440.00,  480.00),
  -- BILL-003  (500 ml of Coconut Oil = 0.500 L; Milk Powder has no stock yet)
  (3,  7,   2.000, 'packet', 2.000,  700.00,  600.00, 1400.00),
  (3,  9,   5.000, 'packet', 5.000,  110.00,   85.00,  550.00),
  (3,  6, 500.000, 'ml',     0.500,  700.00,  600.00,  350.00),
  (3, 10,   3.000, 'packet', 3.000, 1100.00,  950.00, 3300.00),
  -- BILL-004
  (4,  4,  10.000, 'pcs',   10.000,   90.00,   70.00,  900.00),
  -- BILL-005 (cancelled)
  (5,  1,   5.000, 'kg',     5.000,  280.00,  240.00, 1400.00);

-- Record Payment: Kamal pays part of his old balance
INSERT INTO customer_payments (customer_id, amount, payment_date) VALUES
  (1, 200.00, '2026-10-25');

-- ---------------------------------------------------------------------
-- stock movements + stock_qty  (built from the rows above, so stock is
-- consistent with the purchases and sales)
-- ---------------------------------------------------------------------
INSERT INTO stock_movements (item_id, change_qty, reason, ref_id)
SELECT item_id, quantity, 'purchase', purchase_id FROM purchase_items;

INSERT INTO stock_movements (item_id, change_qty, reason, ref_id)
SELECT item_id, -quantity_base, 'sale', sale_id FROM sale_items;

INSERT INTO stock_movements (item_id, change_qty, reason, ref_id)
SELECT si.item_id, si.quantity_base, 'sale_cancel', si.sale_id
FROM sale_items si JOIN sales s ON s.id = si.sale_id
WHERE s.status = 'cancelled';

UPDATE items i
SET i.stock_qty = COALESCE((SELECT SUM(m.change_qty) FROM stock_movements m WHERE m.item_id = i.id), 0);

-- ---------------------------------------------------------------------
-- number sequences: continue after the seed data
-- ---------------------------------------------------------------------
UPDATE number_sequences SET last_number = 6  WHERE name = 'SUP';
UPDATE number_sequences SET last_number = 10 WHERE name = 'ITM';
UPDATE number_sequences SET last_number = 4  WHERE name = 'CUS';
UPDATE number_sequences SET last_number = 5  WHERE name = 'INV';
UPDATE number_sequences SET last_number = 5  WHERE name = 'S';
