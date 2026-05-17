import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { query } from '../config/database';
import { AppError } from '../middleware/error.middleware';
import { User, toPublicUser } from '../models/user.model';

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  company_name: z.string().min(2).max(200),
  stellar_public_key: z.string().optional(),
  role: z.enum(['sme', 'lender']).default('sme'),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

function signToken(userId: string, email: string, role: string): string {
  const secret = process.env['JWT_SECRET'];
  if (!secret) throw new AppError(500, 'JWT secret not configured');
  return jwt.sign({ userId, email, role }, secret, {
    expiresIn: process.env['JWT_EXPIRES_IN'] ?? '7d',
  });
}

export async function register(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = registerSchema.parse(req.body);

    const existing = await query<User>(
      'SELECT id FROM users WHERE email = $1',
      [body.email]
    );
    if (existing.length > 0) {
      throw new AppError(409, 'Email already registered');
    }

    const password_hash = await bcrypt.hash(body.password, 12);

    const [user] = await query<User>(
      `INSERT INTO users (email, password_hash, company_name, stellar_public_key, role)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [
        body.email,
        password_hash,
        body.company_name,
        body.stellar_public_key ?? null,
        body.role,
      ]
    );

    if (!user) throw new AppError(500, 'Failed to create user');

    const token = signToken(user.id, user.email, user.role);

    res.status(201).json({ token, user: toPublicUser(user) });
  } catch (err) {
    next(err);
  }
}

export async function login(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = loginSchema.parse(req.body);

    const [user] = await query<User>(
      'SELECT * FROM users WHERE email = $1',
      [body.email]
    );

    if (!user) {
      throw new AppError(401, 'Invalid email or password');
    }

    const valid = await bcrypt.compare(body.password, user.password_hash);
    if (!valid) {
      throw new AppError(401, 'Invalid email or password');
    }

    const token = signToken(user.id, user.email, user.role);

    res.json({ token, user: toPublicUser(user) });
  } catch (err) {
    next(err);
  }
}

export async function getMe(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'Unauthenticated');

    const [user] = await query<User>(
      'SELECT * FROM users WHERE id = $1',
      [req.user.userId]
    );

    if (!user) throw new AppError(404, 'User not found');

    res.json({ user: toPublicUser(user) });
  } catch (err) {
    next(err);
  }
}
