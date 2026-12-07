-- One-time update: show the pack size in the names of packed test items.
-- Only needed for a database created BEFORE this change
-- (npm run db:reset already gives the new names).
--
-- Run in MySQL Workbench / phpMyAdmin on the nandasiri_store database.
-- Each line only changes the item if it still has the old name.

START TRANSACTION;

UPDATE items SET name = 'Noodles (Prima) 80g'       WHERE code = 'ITM-004' AND name = 'Noodles (Prima)';
UPDATE items SET name = 'Cooking Oil (Fortune) 1L'  WHERE code = 'ITM-005' AND name = 'Cooking Oil (Fortune)';
UPDATE items SET name = 'Biscuits (Munchee) 100g'   WHERE code = 'ITM-009' AND name = 'Biscuits (Munchee)';
UPDATE items SET name = 'Milk Powder (Anchor) 400g' WHERE code = 'ITM-010' AND name = 'Milk Powder (Anchor)';

-- Your OWN items without a size: copy this line, change the code and the name.
-- (Item names cannot be edited in the app - UI document, Inventory rules.)
-- UPDATE items SET name = 'Soap (Lux) 100g' WHERE code = 'ITM-011';

COMMIT;
