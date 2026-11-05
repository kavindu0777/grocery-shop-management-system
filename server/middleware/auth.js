import jwt from 'jsonwebtoken';
import { AppError } from '../lib/errors.js';

export function requireAuth(req, _res, next) {
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw new AppError(401, 'Not logged in');
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    throw new AppError(401, 'Not logged in');
  }
  next();
}
