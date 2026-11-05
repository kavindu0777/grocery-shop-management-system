import express from 'express';
import cors from 'cors';
import { requireAuth } from './middleware/auth.js';
import { errorHandler } from './middleware/error.js';
import authRouter from './routes/auth.js';
import dashboardRouter from './routes/dashboard.js';
import suppliersRouter from './routes/suppliers.js';
import itemsRouter from './routes/items.js';
import purchasesRouter from './routes/purchases.js';
import salesRouter from './routes/sales.js';
import customersRouter from './routes/customers.js';
import reportsRouter from './routes/reports.js';

export function createApp() {
  const app = express();
  app.use(cors({ origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : true }));
  app.use(express.json());

  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  app.use('/api/auth', authRouter);

  app.use('/api', requireAuth); // everything below needs a login
  app.use('/api/dashboard', dashboardRouter);
  app.use('/api/suppliers', suppliersRouter);
  app.use('/api/items', itemsRouter);
  app.use('/api/purchases', purchasesRouter);
  app.use('/api/sales', salesRouter);
  app.use('/api/customers', customersRouter);
  app.use('/api/reports', reportsRouter);

  app.use((_req, res) => res.status(404).json({ error: 'Not found' }));
  app.use(errorHandler);
  return app;
}
