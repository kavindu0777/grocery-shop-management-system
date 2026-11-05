import { Router } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from '../db.js';
import { AppError } from '../lib/errors.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
const loginSchema = z.object({ username: z.string().trim().min(1), password: z.string().min(1) });

// POST /auth/login
router.post('/login', async (req, res) => {
  const { username, password } = loginSchema.parse(req.body);
  const [[u]] = await pool.query('SELECT * FROM users WHERE username = ?', [username]);
  if (!u || !(await bcrypt.compare(password, u.password_hash))) throw new AppError(401, 'Wrong username or password');
  const user = { id: u.id, username: u.username, fullName: u.full_name };
  res.json({ token: jwt.sign(user, process.env.JWT_SECRET, { expiresIn: '12h' }), user });
});

// GET /auth/me
router.get('/me', requireAuth, (req, res) => {
  const { id, username, fullName } = req.user;
  res.json({ id, username, fullName });
});

export default router;
