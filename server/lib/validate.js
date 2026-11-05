import { z } from 'zod';

export const id = z.coerce.number().int().positive();
export const money = z.coerce
  .number()
  .nonnegative()
  .max(1_000_000_000)
  .refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, 'At most 2 decimal places');
export const qty = z.coerce.number().positive().max(10_000_000);
export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');
export const optionalText = z.string().trim().max(255).optional().nullable();
