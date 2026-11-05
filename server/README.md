# Nandasiri Stores - server

Node.js + Express 5 + MySQL. Implements **docs/api.md** exactly, on **database/schema.sql**.

## Run it

```
cd server
npm install
copy .env.example .env      (then put your MySQL password in .env)
npm run db:reset            schema.sql + seed.sql   ->  login owner / admin123
npm run dev                 http://localhost:5000/api
npm test                    checks every api.md example on a separate *_test database
```

- `db:reset` exists because PowerShell can't run `mysql ... < schema.sql`.
- `npm run db:reset:empty` = schema only, no test data (for the real shop).
- Never run `npm audit fix --force` (it can install breaking versions). Ask the leader.

## Folders

```
index.js / app.js     start the server, connect routes
db.js                 MySQL pool (decimalNumbers -> money is a number) + withTransaction()
core/numbers.js       nextNumber(conn, 'INV')  - number_sequences, row locked
core/stock.js         changeStock(conn, itemId, qty, reason, refId) - the ONLY stock writer
core/units.js         toBaseQuantity(item, quantity, unit) - g->kg, ml->L, unit checks
lib/                  money (cents maths), dates (Sri Lanka time), validation
routes/               one file per api.md section
test/flow.test.js     api.md examples as tests
```

## Small additions to api.md (extra fields, nothing removed)

- `GET /sales` bills also have `customerName`.
- `GET /sales/:id` items also have `code` and `quantityBase`.
- `GET /purchases/:id` also has `supplierId`.

## Decisions taken from api.md "open questions"

- (3) Cancel Bill is **allowed** even if a later payment pushes the balance below 0 (api.md default).
  NOTE: the comment in schema.sql (v_customer_balances) says the API blocks it - fix one of the two.
- Items counted in pcs / bottle / packet must have whole-number quantities.
