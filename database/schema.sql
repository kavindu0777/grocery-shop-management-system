-- =====================================================================
-- Nandasiri Stores - Grocery Shop Management System
-- database/schema.sql
--
-- Run once on an empty database:
--   mysql -u root -p nandasiri_store < database/schema.sql
--
-- RULES THE WHOLE TEAM FOLLOWS (see docs/conventions.md)
--  1. Money      = DECIMAL(12,2).  Quantity = DECIMAL(12,3).  Never FLOAT.
--  2. Stock (items.stock_qty) is STORED and changes ONLY through the
--     core functions in server/core/, inside a transaction.
--  3. Balances are CALCULATED (views at the bottom), never stored,
--     so they can never drift out of sync.
--  4. Statuses (Paid / Partially Paid / Not Paid) are CALCULATED too.
--  5. Each sale line saves cost_price at the moment of sale, so profit
--     stays correct when buying prices change later.
--  6. Nothing with history is deleted. Use is_active = 0, or
--     status = 'cancelled' for purchases and sales.
-- =====================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

DROP VIEW  IF EXISTS v_supplier_balances;
DROP VIEW  IF EXISTS v_customer_balances;
DROP VIEW  IF EXISTS v_purchase_summary;
DROP TABLE IF EXISTS stock_movements;
DROP TABLE IF EXISTS customer_payments;
DROP TABLE IF EXISTS sale_items;
DROP TABLE IF EXISTS sales;
DROP TABLE IF EXISTS supplier_payments;
DROP TABLE IF EXISTS purchase_items;
DROP TABLE IF EXISTS purchases;
DROP TABLE IF EXISTS customers;
DROP TABLE IF EXISTS items;
DROP TABLE IF EXISTS suppliers;
DROP TABLE IF EXISTS number_sequences;
DROP TABLE IF EXISTS users;

SET FOREIGN_KEY_CHECKS = 1;

-- ---------------------------------------------------------------------
-- users  (single owner login, no roles)
-- ---------------------------------------------------------------------
CREATE TABLE users (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  username       VARCHAR(50)  NOT NULL,
  password_hash  VARCHAR(100) NOT NULL,            -- bcrypt hash, never the password
  full_name      VARCHAR(100) NOT NULL,
  created_at     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------
-- number_sequences  (auto numbers: SUP-, ITM-, CUS-, INV-, BILL-)
-- core/numbers.js:  SELECT ... FOR UPDATE, add 1, save, all inside the
-- same transaction as the record being created.
-- ---------------------------------------------------------------------
CREATE TABLE number_sequences (
  name         VARCHAR(10)  NOT NULL,              -- 'SUP','ITM','CUS','INV','S' (S = sales bills, prefix BILL-)
  prefix       VARCHAR(10)  NOT NULL,              -- text before the number
  last_number  INT UNSIGNED NOT NULL DEFAULT 0,
  pad_length   TINYINT UNSIGNED NOT NULL DEFAULT 3, -- INV-249 -> 3, BILL-011 -> 3
  PRIMARY KEY (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO number_sequences (name, prefix, last_number, pad_length) VALUES
  ('SUP', 'SUP-', 0, 3),
  ('ITM', 'ITM-', 0, 3),
  ('CUS', 'CUS-', 0, 3),
  ('INV', 'INV-', 0, 3),
  ('S',   'BILL-', 0, 3);

-- ---------------------------------------------------------------------
-- suppliers
-- ---------------------------------------------------------------------
CREATE TABLE suppliers (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  code            VARCHAR(20)  NOT NULL,           -- SUP-001
  name            VARCHAR(100) NOT NULL,
  contact_person  VARCHAR(100) NULL,
  phone           VARCHAR(20)  NOT NULL,
  is_active       TINYINT(1)   NOT NULL DEFAULT 1,
  created_at      TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_suppliers_code (code),
  UNIQUE KEY uq_suppliers_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------
-- items  (one row per product we sell)
--  * supplier_id = the item's MAIN supplier (set when the item is first
--    added from a purchase). Any supplier can sell it to us; each
--    purchase records the supplier it was really bought from.
--  * unit is fixed per item. Items counted in kg can be SOLD in g, and
--    L in ml - the sale line converts (1 kg = 1000 g). Stock is always
--    kept in the item's own unit.
--  * stock_qty is SIGNED: a sale at 0 stock is allowed, so it can go
--    negative until the purchase is entered.
--  * buying_price / selling_price are the CURRENT prices per unit.
--  * Same product sold packed AND loose = two separate items.
-- ---------------------------------------------------------------------
CREATE TABLE items (
  id               INT UNSIGNED NOT NULL AUTO_INCREMENT,
  code             VARCHAR(20)  NOT NULL,          -- ITM-001
  name             VARCHAR(150) NOT NULL,          -- e.g. 'Rice (Lanka)'
  supplier_id      INT UNSIGNED NOT NULL,          -- main supplier
  unit             ENUM('kg','L','pcs','bottle','packet') NOT NULL,
  buying_price     DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  selling_price    DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  stock_qty        DECIMAL(12,3) NOT NULL DEFAULT 0.000,
  low_stock_alert  DECIMAL(12,3) NOT NULL DEFAULT 0.000,
  is_active        TINYINT(1)   NOT NULL DEFAULT 1,
  created_at       TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_items_code (code),
  UNIQUE KEY uq_items_name (name),
  KEY ix_items_supplier (supplier_id),
  CONSTRAINT fk_items_supplier FOREIGN KEY (supplier_id) REFERENCES suppliers (id),
  CONSTRAINT ck_items_prices CHECK (buying_price >= 0 AND selling_price >= 0 AND low_stock_alert >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------
-- customers  (credit customers; a balance of 0.00 means "owes nothing")
-- ---------------------------------------------------------------------
CREATE TABLE customers (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  code        VARCHAR(20)  NOT NULL,               -- CUS-001
  name        VARCHAR(100) NOT NULL,
  phone       VARCHAR(20)  NOT NULL,
  address     VARCHAR(255) NULL,
  is_active   TINYINT(1)   NOT NULL DEFAULT 1,
  created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_customers_code (code),
  KEY ix_customers_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------
-- purchases  (stock IN).  Status Paid / Partially Paid / Not Paid is
-- calculated in v_purchase_summary from supplier_payments.
-- status 'cancelled' = Cancel Purchase (only allowed when no payment
-- has been recorded; removes the stock the purchase added).
-- ---------------------------------------------------------------------
CREATE TABLE purchases (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  invoice_no     VARCHAR(20)  NOT NULL,            -- INV-249 (auto)
  supplier_id    INT UNSIGNED NOT NULL,            -- who we really bought from
  purchase_date  DATE         NOT NULL,            -- defaults to today, editable
  total_amount   DECIMAL(12,2) NOT NULL,
  notes          VARCHAR(255) NULL,
  status         ENUM('active','cancelled') NOT NULL DEFAULT 'active',
  created_at     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_purchases_invoice (invoice_no),
  KEY ix_purchases_supplier (supplier_id),
  KEY ix_purchases_date (purchase_date),
  CONSTRAINT fk_purchases_supplier FOREIGN KEY (supplier_id) REFERENCES suppliers (id),
  CONSTRAINT ck_purchases_total CHECK (total_amount >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE purchase_items (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  purchase_id    INT UNSIGNED NOT NULL,
  item_id        INT UNSIGNED NOT NULL,
  quantity       DECIMAL(12,3) NOT NULL,           -- in the item's own unit
  unit_price     DECIMAL(12,2) NOT NULL,           -- buying price per unit on this purchase
  line_total     DECIMAL(12,2) NOT NULL,           -- quantity x unit_price (rounded)
  PRIMARY KEY (id),
  KEY ix_pi_purchase (purchase_id),
  KEY ix_pi_item (item_id),
  CONSTRAINT fk_pi_purchase FOREIGN KEY (purchase_id) REFERENCES purchases (id),
  CONSTRAINT fk_pi_item     FOREIGN KEY (item_id)     REFERENCES items (id),
  CONSTRAINT ck_pi_qty CHECK (quantity > 0 AND unit_price >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Payment history. The "Amount Paid" typed when the purchase is saved
-- is stored here as the first payment. Settle Payment adds more rows.
CREATE TABLE supplier_payments (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  purchase_id   INT UNSIGNED NOT NULL,
  amount        DECIMAL(12,2) NOT NULL,
  payment_date  DATE         NOT NULL,             -- defaults to today, editable
  created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_sp_purchase (purchase_id),
  CONSTRAINT fk_sp_purchase FOREIGN KEY (purchase_id) REFERENCES purchases (id),
  CONSTRAINT ck_sp_amount CHECK (amount > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------
-- sales  (stock OUT)
--  * customer_id NULL = normal bill, paid in full (walk-in)
--  * amount_paid = money received when the bill was completed
--  * balance of THIS bill = total_amount - amount_paid (credit part)
--  * Later payments go in customer_payments (Record Payment)
-- ---------------------------------------------------------------------
CREATE TABLE sales (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  bill_no       VARCHAR(20)  NOT NULL,             -- BILL-011 (auto)
  customer_id   INT UNSIGNED NULL,
  sale_date     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  total_amount  DECIMAL(12,2) NOT NULL,
  amount_paid   DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  status        ENUM('active','cancelled') NOT NULL DEFAULT 'active',
  created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_sales_bill (bill_no),
  KEY ix_sales_customer (customer_id),
  KEY ix_sales_date (sale_date),
  CONSTRAINT fk_sales_customer FOREIGN KEY (customer_id) REFERENCES customers (id),
  CONSTRAINT ck_sales_amounts CHECK (total_amount >= 0 AND amount_paid >= 0 AND amount_paid <= total_amount)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- quantity_entered/unit_entered = what the cashier typed (e.g. 250 g)
-- quantity_base                 = converted to the item's own unit (0.250 kg)
--                                 -> this is what leaves stock
-- unit_price                    = selling price per ITEM unit (e.g. per kg)
-- cost_price                    = buying price per item unit AT THE TIME OF SALE
--                                 -> profit = (unit_price - cost_price) x quantity_base
CREATE TABLE sale_items (
  id                INT UNSIGNED NOT NULL AUTO_INCREMENT,
  sale_id           INT UNSIGNED NOT NULL,
  item_id           INT UNSIGNED NOT NULL,
  quantity_entered  DECIMAL(12,3) NOT NULL,
  unit_entered      ENUM('kg','g','L','ml','pcs','bottle','packet') NOT NULL,
  quantity_base     DECIMAL(12,3) NOT NULL,
  unit_price        DECIMAL(12,2) NOT NULL,
  cost_price        DECIMAL(12,2) NOT NULL,
  line_total        DECIMAL(12,2) NOT NULL,
  PRIMARY KEY (id),
  KEY ix_si_sale (sale_id),
  KEY ix_si_item (item_id),
  CONSTRAINT fk_si_sale FOREIGN KEY (sale_id) REFERENCES sales (id),
  CONSTRAINT fk_si_item FOREIGN KEY (item_id) REFERENCES items (id),
  CONSTRAINT ck_si_qty CHECK (quantity_entered > 0 AND quantity_base > 0 AND unit_price >= 0 AND cost_price >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------
-- customer_payments  (Record Payment: a customer pays an old balance)
-- Not tied to one bill - credit is a running balance per customer.
-- ---------------------------------------------------------------------
CREATE TABLE customer_payments (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  customer_id   INT UNSIGNED NOT NULL,
  amount        DECIMAL(12,2) NOT NULL,
  payment_date  DATE         NOT NULL,             -- defaults to today, editable
  created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_cp_customer (customer_id),
  CONSTRAINT fk_cp_customer FOREIGN KEY (customer_id) REFERENCES customers (id),
  CONSTRAINT ck_cp_amount CHECK (amount > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------
-- stock_movements  (audit log - one row every time stock changes)
-- Written by core/stock.js together with the items.stock_qty update.
-- If stock ever looks wrong: SUM(change_qty) per item should equal
-- items.stock_qty (minus any opening stock).
-- ---------------------------------------------------------------------
CREATE TABLE stock_movements (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  item_id      INT UNSIGNED NOT NULL,
  change_qty   DECIMAL(12,3) NOT NULL,             -- + in, - out (item's own unit)
  reason       ENUM('purchase','sale','purchase_cancel','sale_cancel') NOT NULL,
  ref_id       INT UNSIGNED NOT NULL,              -- purchases.id or sales.id
  created_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_sm_item (item_id),
  KEY ix_sm_ref (reason, ref_id),
  CONSTRAINT fk_sm_item FOREIGN KEY (item_id) REFERENCES items (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =====================================================================
-- VIEWS  (calculated, so they can never drift)
-- =====================================================================

-- Purchases list: paid, remaining and status for every purchase
CREATE VIEW v_purchase_summary AS
SELECT
  p.id,
  p.invoice_no,
  p.supplier_id,
  s.name                                   AS supplier_name,
  p.purchase_date,
  p.total_amount,
  p.status                                 AS record_status,   -- active / cancelled
  COALESCE(SUM(sp.amount), 0.00)           AS paid_amount,
  p.total_amount - COALESCE(SUM(sp.amount), 0.00) AS remaining_amount,
  CASE
    WHEN COALESCE(SUM(sp.amount), 0) = 0              THEN 'Not Paid'
    WHEN COALESCE(SUM(sp.amount), 0) >= p.total_amount THEN 'Paid'
    ELSE 'Partially Paid'
  END                                      AS payment_status
FROM purchases p
JOIN suppliers s           ON s.id = p.supplier_id
LEFT JOIN supplier_payments sp ON sp.purchase_id = p.id
GROUP BY p.id, p.invoice_no, p.supplier_id, s.name, p.purchase_date, p.total_amount, p.status;

-- What we owe each supplier (cancelled purchases are ignored)
CREATE VIEW v_supplier_balances AS
SELECT
  s.id                                         AS supplier_id,
  s.name                                       AS supplier_name,
  COALESCE(SUM(v.remaining_amount), 0.00)      AS outstanding
FROM suppliers s
LEFT JOIN v_purchase_summary v
       ON v.supplier_id = s.id AND v.record_status = 'active'
GROUP BY s.id, s.name;

-- What each customer owes us:
--   credit left on active bills (total - paid at the till)
--   minus later payments (Record Payment)
-- 0.00 = owes nothing. A bill cancelled after the customer paid some of
-- it later can push this below 0 - the API blocks that (see docs/api.md).
CREATE VIEW v_customer_balances AS
SELECT
  c.id                                          AS customer_id,
  c.code,
  c.name,
  c.phone,
  COALESCE(b.credit_given, 0.00)                AS credit_given,
  COALESCE(p.paid_later, 0.00)                  AS paid_later,
  COALESCE(b.credit_given, 0.00) - COALESCE(p.paid_later, 0.00) AS outstanding,
  b.last_purchase
FROM customers c
LEFT JOIN (
  SELECT customer_id,
         SUM(total_amount - amount_paid) AS credit_given,
         MAX(sale_date)                  AS last_purchase
  FROM sales
  WHERE status = 'active' AND customer_id IS NOT NULL
  GROUP BY customer_id
) b ON b.customer_id = c.id
LEFT JOIN (
  SELECT customer_id, SUM(amount) AS paid_later
  FROM customer_payments
  GROUP BY customer_id
) p ON p.customer_id = c.id;
